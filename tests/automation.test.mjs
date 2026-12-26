import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Keypair } from '@solana/web3.js'
import {
  allocate,
  decision,
  initialState,
  policy,
  checkQuote,
  checkSimulation,
  settle,
} from '../src/automation.js'
import { cycle, ledger, policyId } from '../tools/auto-engine.mjs'

const key = () => Keypair.generate().publicKey.toString()
const p = policy({
  mint: key(),
  creator: key(),
  mode: 'sole',
  walletWide: false,
  plan: 3,
  hourly: '0.001',
  floor: '0.01',
  minClaim: '0.002',
  perDeposit: '0.01',
  totalSol: '0.02',
  totalTokens: '10',
  expires: Date.now() + 86400000,
})
const r = {
  mint: p.mint,
  creator: p.creator,
  mode: 'sole',
  sol: true,
  complete: true,
  pool: key(),
  balance: 72000000n,
  inventory: 12000000n,
  decimals: 6,
  fees: 20000000n,
}
const quote = { pool: r.pool, maxQuote: 5000000n, maxBase: 6000000n, lpOut: 500n, summary: 'LP' }
function fixtures(store) {
  const calls = []
  const io = {
    read: async () => r,
    claim: async () => ({ summary: 'claim' }),
    quote: async () => quote,
    prepare: async (tx) => ({
      delta: tx === quote ? '-0.005005' : '0.019',
      fee: '0.000005',
      lastValidBlockHeight: 100,
    }),
    receipt: async (job) => ({
      owner: p.creator,
      signature: job.signature,
      finalized: true,
      delta: job.action === 'claim' ? '19000000' : '-5005000',
    }),
    send: async (_, record) => {
      const sig = key()
      record(sig)
      assert.equal(store.get().state.pending.signature, sig)
      calls.push(sig)
    },
  }
  return { io, calls }
}
test('policy binds mint, source scope, limits and expiry to the reviewed hash', () => {
  assert.notEqual(policyId(p), policyId({ ...p, mint: key() }))
  assert.equal(policyId(p), policyId(Object.fromEntries(Object.entries(p).reverse())))
  for (const changes of [
    { mode: 'direct' },
    { mode: 'split' },
    { plan: -1 },
    { rpc: 'bad' },
    { hourly: '0' },
    { floor: '0.009' },
    { minClaim: '0.0001' },
    { perDeposit: '1' },
    { creator: p.mint },
    { expires: null },
  ]) {
    assert.throws(() => policy({ ...p, ...changes }))
  }
  assert.equal(policy({ ...p, mode: 'direct', walletWide: true }).mode, 'direct')
})
test('exact adaptive boundary, no spend when paused, expired, undersupplied or awaiting finality', () => {
  assert.equal(allocate(p, 72000000n, r.fees).liquidity, 6000000n)
  assert.equal(allocate(p, 71999999n, r.fees).liquidity, 2000000n)
  const s = initialState()
  for (const patch of [
    { complete: false },
    { inventory: 0n },
    { wrapped: true },
    { fees: 0n },
    { balance: 9999999n },
  ]) {
    assert.equal(decision(p, s, { ...r, ...patch }).action, 'wait')
  }
  for (const patch of [
    { paused: true },
    { pending: {} },
    { solUsed: '20000000' },
    { tokensUsed: '10000000' },
  ]) {
    assert.equal(decision(p, { ...s, ...patch }, r).action, 'wait')
  }
  for (const patch of [{ creator: key() }, { mint: key() }, { sol: false }, { mode: 'direct' }])
    assert.throws(() => decision(p, s, { ...r, ...patch }))
  assert.equal(decision(p, s, r, p.expires).action, 'wait')
})
test('pool, token, spending, reserve and preflight safeguards fail closed', () => {
  const next = decision(p, initialState(), r)
  for (const patch of [{ pool: key() }, { maxBase: 11000000n }, { maxQuote: 6000001n }, { lpOut: 0n }]) {
    assert.throws(() => checkQuote({ ...quote, ...patch }, next, r))
  }
  for (const sim of [
    { fee: '0.000005', delta: null },
    { fee: '0.0005', delta: '-0.001' },
    { fee: '0.000005', delta: '-0.012' },
  ])
    assert.throws(() => checkSimulation(p, r, sim, 'deposit', next.limit))
  assert.throws(() =>
    checkSimulation(
      p,
      { ...r, balance: 11000000n },
      { fee: '0.000005', delta: '-0.005' },
      'deposit',
      next.limit,
    ),
  )
  assert.throws(() => checkSimulation(p, r, { fee: '0.000005', delta: '0' }, 'claim', next.limit))
})
test('read only and two-step execution, exact net receipts, cap accounting and no replay', async () => {
  const store = ledger(':memory:', p)
  const { io, calls } = fixtures(store)
  await cycle(p, store, io)
  assert.equal(calls.length, 0)
  assert.equal(store.history().length, 0)
  await cycle(p, store, io, true)
  const waiting = store.get().state
  assert.equal(waiting.pending.action, 'claim')
  await cycle(p, store, { ...io, receipt: async () => null }, true)
  assert.equal(calls.length, 1)
  await cycle(p, store, io, true)
  assert.equal(store.get().state.credit, '5700000')
  await cycle(p, store, io, true)
  assert.equal(store.get().state.pending.action, 'deposit')
  await cycle(p, store, io, true)
  const final = store.get().state
  assert.equal(final.credit, '0')
  assert.equal(final.solUsed, '5000000')
  assert.equal(final.tokensUsed, '6000000')
  assert.equal(final.cycles, 1)
  assert.equal(calls.length, 2)
  assert.throws(() => settle(final, { signature: calls[1] }))
  assert.equal(store.history().length, 4)
  store.close()
})
test('interrupted broadcast survives restart and prevents double submission or a second active plan', async (t) => {
  const path = mkdtempSync(join(tmpdir(), 'enzymemm-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  const file = join(path, 'log.sqlite')
  const store = ledger(file, p)
  const { io } = fixtures(store)
  await assert.rejects(
    cycle(
      p,
      store,
      {
        ...io,
        send: async (_, record) => {
          record('sig')
          throw Error('lost response')
        },
      },
      true,
    ),
    /lost response/,
  )
  store.close()
  const recovery = ledger(file, p)
  const other = ledger(file, { ...p, totalSol: '0.03' })
  const { state } = recovery.get()
  assert.equal(state.pending.signature, 'sig')
  assert.throws(() => other.save(0, state, {}), /different plan/)
  assert.throws(() => settle(state, { signature: 'other', owner: p.creator, finalized: true }))
  assert.throws(() => settle(state, { signature: 'sig', owner: p.creator, finalized: false }))
  await cycle(
    p,
    recovery,
    { receipt: async (job) => ({ ...job, error: { code: 1 }, finalized: true }) },
    true,
  )
  assert.equal(recovery.get().state.paused, true)
  assert.equal(recovery.get().state.credit, '0')
  assert.equal(recovery.get().state.pending, null)
  recovery.close()
  other.close()
})
test('pause during preflight discards an otherwise valid transaction before broadcast', async () => {
  const store = ledger(':memory:', p)
  const { io, calls } = fixtures(store)
  const prepare = io.prepare
  io.prepare = async (tx) => {
    store.save(0, { ...initialState(), paused: true }, { event: 'pause' })
    return prepare(tx)
  }
  await assert.rejects(cycle(p, store, io, true), /State changed/)
  assert.equal(calls.length, 0)
  assert.equal(store.get().state.paused, true)
  store.close()
})
