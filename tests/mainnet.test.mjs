import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { Keypair, Transaction, ComputeBudgetProgram, PublicKey } from '@solana/web3.js'
import bs58 from 'bs58'
import { decode, registry, noop, units, amount, policies, address, program } from '../src/records.js'
const bundle = await build({
  entryPoints: ['src/chain.js'],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
})
const lib = { exports: {} }
new Function('module', 'require', 'exports', bundle.outputFiles[0].text)(
  lib,
  createRequire(import.meta.url),
  lib.exports,
)
const { create } = lib.exports
const payer = Keypair.generate()
const d = { name: 'Launch receipt check', symbol: 'CHECK', plan: 3, uri: 'https://example.org/test.json' }
async function fixture(data = d) {
  const action = await create(data, payer.publicKey.toString())
  const tx = new Transaction({
    feePayer: payer.publicKey,
    recentBlockhash: Keypair.generate().publicKey.toString(),
  }).add(ComputeBudgetProgram.setComputeUnitLimit({ units: 500000 }), ...action.instructions)
  tx.sign(payer, action.signer)
  const message = tx.compileMessage()
  const record = {
    meta: { err: null },
    slot: 123,
    blockTime: 123456,
    transaction: {
      message: {
        header: message.header,
        accountKeys: message.accountKeys.map((x) => x.toBase58()),
        instructions: message.instructions,
      },
      signatures: tx.signatures.map((s) => bs58.encode(s.signature)),
    },
  }
  return { record, tx, action }
}
test('signed SDK creation round-trips through the public launch reader', async () => {
  const { record, tx, action } = await fixture()
  assert(tx.verifySignatures())
  const x = decode(record)
  assert.equal(x.name, d.name)
  assert.equal(x.symbol, d.symbol)
  assert.equal(x.creator, payer.publicKey.toString())
  assert.equal(x.mint, action.mint)
  assert.equal(x.plan, d.plan)
  assert.equal(x.uri, d.uri)
  assert.deepEqual(
    action.instructions.map((ix) => ix.programId.toBase58()),
    [program, noop],
  )
  assert.equal(
    PublicKey.findProgramAddressSync([Buffer.from('metabol:launches:1')], new PublicKey(noop))[0].toBase58(),
    registry,
  )
})
test('new mints use the EnzymeMM tag and historical receipts remain readable', async () => {
  const { record } = await fixture()
  const tag = record.transaction.message.instructions[2]
  assert.equal(Buffer.from(bs58.decode(tag.data)).toString(), 'EnzymeMM:v1:3')
  tag.data = bs58.encode(Buffer.from('Metabol:v1:3'))
  assert.equal(decode(record).plan, 3)
  tag.data = bs58.encode(Buffer.from('EnzymeMM:v1:4'))
  assert.equal(decode(record), null)
})
test('reject unrelated, failed, unsigned, malformed and duplicate launches', async () => {
  const { record } = await fixture()
  for (const mutate of [
    (r) => (r.meta.err = { InstructionError: [1, 1] }),
    (r) => (r.transaction.message.header.numRequiredSignatures = 1),
    (r) => r.transaction.message.instructions.pop(),
    (r) => r.transaction.message.instructions.push(r.transaction.message.instructions.at(-1)),
    (r) => (r.transaction.message.instructions[2].data = bs58.encode(Buffer.from('Metabol:v1:9'))),
    (r) => (r.transaction.message.instructions[1].data = '0'),
    (r) => (r.transaction.message.instructions[1].accounts[5] = 1),
    (r) =>
      (r.transaction.message.accountKeys[r.transaction.message.accountKeys.indexOf(registry)] =
        payer.publicKey.toString()),
  ]) {
    const v = structuredClone(record)
    mutate(v)
    assert.equal(decode(v), null)
  }
})
test('largest allowed launch fits a single Solana packet', async () => {
  const { tx } = await fixture({
    name: 'a'.repeat(32),
    symbol: 'ABCDEFGHIJ',
    uri: 'https://' + 'a'.repeat(192),
    plan: 0,
  })
  assert(tx.serialize().length <= 1232)
  await assert.rejects(() => fixture({ ...d, name: '中'.repeat(12) }))
})
test('exact decimal handling, dust, overflow, precision and invalid inputs', () => {
  for (const v of ['1', '1.1', '0.000000001', '10.09', '100', '18446744073.709551615'])
    assert.equal(units(amount(v)), v)
  for (const v of ['-1', '2e5', '0', '1.00100000001', '18446744073.709551616', '10.', '0.00'])
    assert.throws(() => amount(v))
  assert.equal(units(-1n), '-0.000000001')
  assert.equal(units(120n, 0), '120')
  assert.equal(amount('33.1', 6), 33100000n)
})
test('sensible policy totals and valid mint addresses', () => {
  for (const [, a, b, c] of policies) assert.equal(a + b + c, 100)
  assert(address(payer.publicKey.toString()))
  assert(!address('TBA'))
  assert(!address('11111'))
  assert(!address('0'.repeat(44)))
})

test('isolated operator signature is verified and journal failure prevents broadcast', async () => {
  const { action } = await fixture()
  const tx = new Transaction({
    feePayer: payer.publicKey,
    recentBlockhash: Keypair.generate().publicKey.toString(),
  }).add(...action.instructions)
  tx.partialSign(action.signer)
  const original = globalThis.fetch
  let observed
  const calls = []
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body)
    calls.push(body.method)
    assert.equal(body.method, 'getBlockHeight')
    return new Response(JSON.stringify({ id: body.id, jsonrpc: '2.0', result: 1 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    await assert.rejects(
      lib.exports.send(
        { tx, lastValidBlockHeight: 100 },
        {
          sign: async (t) => {
            t.partialSign(payer)
            return t.serialize()
          },
        },
        (sig) => {
          observed = sig
          throw Error('journal unavailable')
        },
      ),
      /journal unavailable/,
    )
    assert.deepEqual(calls, ['getBlockHeight', 'getBlockHeight'])
    assert.equal(observed, bs58.encode(tx.signature))
    assert.ok(tx.verifySignatures())
  } finally {
    globalThis.fetch = original
  }
})
