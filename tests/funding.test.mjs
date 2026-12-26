import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Keypair } from '@solana/web3.js'
import bs58 from 'bs58'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { funding, inbound } from '../src/funding.js'
import { policy, initialState, decision } from '../src/automation.js'
import { cycle, ledger, policyId } from '../tools/auto-engine.mjs'
const key = () => Keypair.generate().publicKey.toString()
const sig = bs58.encode(randomBytes(64)),
  owner = key(),
  sender = key()
const p = policy({
  creator: owner,
  mint: key(),
  plan: 1,
  mode: 'funded',
  walletWide: false,
  fundingSig: sig,
  hourly: '0.001',
  floor: '0.01',
  minClaim: '0.001',
  totalSol: '0.02',
  perDeposit: '0.02',
  totalTokens: '10',
  expires: Date.now() + 600000,
})
const tx = {
  slot: 300,
  meta: { err: null, preBalances: [1100000000, 10000000], postBalances: [999995000, 110000000] },
  transaction: {
    signatures: [sig],
    message: {
      accountKeys: [
        { pubkey: sender, signer: true },
        { pubkey: owner, writable: true, signer: false },
      ],
      instructions: [
        {
          programId: '11111111111111111111111111111111',
          parsed: { type: 'transfer', info: { source: sender, destination: owner, lamports: 100000000 } },
        },
      ],
    },
  },
}
const read = {
  ...inbound(tx, owner, sig),
  creator: owner,
  mint: p.mint,
  mode: p.mode,
  sol: true,
  complete: true,
  pool: key(),
  fees: 0n,
  balance: 110000000n,
  inventory: 10000000n,
  decimals: 6,
}
test('checks finalized transfer, destination, sender, signature and exact net balance', async () => {
  const f = await funding(owner, sig, async (m, [s, c]) => {
    assert.equal(s, sig)
    assert.equal(m, 'getTransaction')
    assert.equal(c.commitment, 'finalized')
    return tx
  })
  assert.equal(f.received, 100000000n)
  assert.equal(f.sender, sender)
  assert.throws(() => inbound(tx, key(), sig))
  assert.throws(() => inbound(tx, owner, bs58.encode(randomBytes(64))))
  await assert.rejects(funding(owner, sig, async () => null))
  for (const change of [
    (t) => (t.meta.err = {}),
    (t) => t.meta.postBalances[1]++,
    (t) => (t.transaction.message.accountKeys[0].signer = false),
    (t) => (t.transaction.message.instructions[0].programId = key()),
    (t) => t.transaction.message.instructions.push(t.transaction.message.instructions[0]),
  ]) {
    const x = structuredClone(tx)
    change(x)
    assert.throws(() => inbound(x, owner, sig))
  }
})
test('manual source never claims, respects reserve, limits and receipt binding', () => {
  for (const patch of [{ fundingSig: '' }, { mode: 'sole' }, { walletWide: true }])
    assert.throws(() => policy({ ...p, ...patch }))
  assert.notEqual(policyId(p), policyId({ ...p, fundingSig: bs58.encode(randomBytes(64)) }))
  const plan = decision(p, initialState(), read)
  assert.equal(plan.action, 'deposit')
  assert.equal(plan.limit, 20000000n)
  assert.equal(decision(p, initialState(), { ...read, balance: 20000000n }).limit, 5000000n)
  assert.throws(() => decision(p, initialState(), { ...read, fundingSig: 'wrong' }))
  for (const changes of [
    { complete: false },
    { wrapped: true },
    { inventory: 0n },
    { balance: 15000000n },
    { received: 1n },
  ])
    assert.equal(decision(p, initialState(), { ...read, ...changes }).action, 'wait')
})
test('a transfer is single use even after reconnect, re-export, and concurrent reviews', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'enzyme-')),
    path = join(dir, 'state.sqlite')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  let store = ledger(path, p)
  const other = ledger(path, { ...p, expires: p.expires + 1 })
  let calls = 0
  const io = {
    read: async () => read,
    claim: () => assert.fail(),
    quote: async () => ({
      pool: read.pool,
      maxQuote: 19000000n,
      maxBase: 9000000n,
      lpOut: 2n,
      summary: 'LP',
    }),
    prepare: async () => ({ fee: '0.000005', delta: '-0.019005', lastValidBlockHeight: 99 }),
    send: async (_, record) => {
      record('receipt')
      calls++
      throw Error('disconnect')
    },
    receipt: async (j) => ({ ...j, finalized: true, delta: '-19005000' }),
  }
  await cycle(p, store, io)
  assert.equal(calls, 0)
  await assert.rejects(cycle(p, store, io, true), /disconnect/)
  store.close()
  store = ledger(path, p)
  await cycle(p, store, io, true)
  assert.equal(store.get().state.cycles, 1)
  assert.match(await cycle(p, store, io, true), /already/)
  assert.equal(other.used(), true)
  assert.throws(
    () =>
      other.save(
        0,
        { ...initialState(), pending: { action: 'deposit', fundingSig: sig } },
        { event: 'submitted' },
      ),
    /already/,
  )
  assert.equal(calls, 1)
  assert.equal(store.history()[0].fundingSig, sig)
  other.close()
  store.close()
})
