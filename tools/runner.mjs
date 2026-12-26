// Operator-only entry. Never imported by the website.
import { readFileSync, statSync, realpathSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, resolve, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { Keypair } from '@solana/web3.js'
import { policy, mainnet, printable } from '../src/automation.js'
import { policyId, ledger, cycle } from './auto-engine.mjs'
import { rpcUrl } from '../src/records.js'
const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'))
const [cmd, file, approval] = process.argv.slice(2)
const url = process.env.ENZYMEMM_RPC || rpcUrl
const delay = (ms) => new Promise((r) => setTimeout(r, ms))
async function network(method, params = []) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
    signal: AbortSignal.timeout(18000),
  })
  if (!res.ok) throw Error('RPC HTTP ' + res.status)
  const data = await res.json()
  if (data.error || !('result' in data)) throw Error('RPC failed: ' + method)
  return data.result
}
async function finalized(job) {
  const t = await network('getTransaction', [
    job.signature,
    { encoding: 'json', commitment: 'finalized', maxSupportedTransactionVersion: 1 },
  ])
  if (!t) {
    if ((await network('getBlockHeight', [{ commitment: 'finalized' }])) > job.lastValidBlockHeight)
      throw Error(
        'Signature expired or unavailable. Pending is locked. Inspect on an archival RPC: ' + job.signature,
      )
    return null
  }
  const { preBalances, postBalances, err } = t.meta
  if (![preBalances[0], postBalances[0]].every(Number.isSafeInteger)) throw Error('Unsafe wallet delta')
  return {
    owner: t.transaction.message.accountKeys[0],
    signature: t.transaction.signatures[0],
    finalized: true,
    slot: t.slot,
    error: err,
    delta: String(BigInt(postBalances[0]) - BigInt(preBalances[0])),
  }
}
async function adapter(p, live) {
  if (new URL(url).protocol !== 'https:' || (await network('getGenesisHash')) !== mainnet)
    throw Error('Expected a Solana mainnet HTTPS RPC.')
  const bundle = await build({
    absWorkingDir: root,
    entryPoints: ['src/chain.js'],
    platform: 'node',
    bundle: true,
    format: 'cjs',
    write: false,
    define: { ENZYME_RUNNER_RPC: JSON.stringify(url) },
  })
  const m = { exports: {} }
  new Function('module', 'require', 'exports', '__filename', '__dirname', bundle.outputFiles[0].text)(
    m,
    createRequire(import.meta.url),
    m.exports,
    fileURLToPath(import.meta.url),
    dirname(fileURLToPath(import.meta.url)),
  )
  const api = m.exports
  let signer
  if (live) {
    const path = realpathSync(process.env.ENZYMEMM_KEYPAIR || '')
    if (
      path.startsWith(root + sep) ||
      !statSync(path).isFile() ||
      (process.platform !== 'win32' && statSync(path).mode & 0o077)
    )
      throw Error('Use an owner-only Solana keypair file outside the repository.')
    const bytes = JSON.parse(readFileSync(path, 'utf8'))
    if (
      !Array.isArray(bytes) ||
      bytes.length !== 64 ||
      bytes.some((x) => !Number.isInteger(x) || x < 0 || x > 255)
    )
      throw Error('Invalid Solana CLI keypair file.')
    signer = Keypair.fromSecretKey(Uint8Array.from(bytes))
    bytes.fill(0)
    if (signer.publicKey.toBase58() !== p.creator) throw Error('Wrong operator keypair for this plan.')
  }
  return {
    receipt: finalized,
    read: () => api.automationRead(p.mint, p.creator),
    quote: api.automationQuote,
    claim: api.automationClaim,
    prepare: api.prepare,
    send: (tx, record) => {
      if (!live || !signer) throw Error('Read-only session.')
      return api.send(
        tx,
        {
          sign: async (t) => {
            t.partialSign(signer)
            return t.serialize()
          },
        },
        record,
      )
    },
  }
}
async function main() {
  if (!file || !['check', 'run', 'status', 'pause', 'resume'].includes(cmd))
    throw Error('Use: node tools/runner.mjs check|run|status|pause|resume plan.json [approved-plan-hash]')
  const p = policy(JSON.parse(readFileSync(file, 'utf8')))
  const id = policyId(p)
  const dir = join(homedir(), '.enzymemm')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const store = ledger(join(dir, 'ledger.sqlite'), p)
  const live = cmd === 'run'
  try {
    const { state, rev } = store.get()
    if (cmd === 'status') {
      console.log(printable({ id, plan: p, state, history: store.history() }))
      return
    }
    if (cmd === 'pause' || cmd === 'resume') {
      if (cmd === 'resume' && approval !== id)
        throw Error('Review the plan and pass its full hash to resume.')
      store.save(rev, { ...state, paused: cmd === 'pause' }, { event: cmd })
      console.log(
        cmd === 'pause'
          ? 'Paused. Pending transactions still settle.'
          : 'Resumed. Start the runner if it is stopped.',
      )
      return
    }
    if (!live) console.log(printable({ plan: p, id, state }))
    if (live && (approval !== id || !process.env.ENZYMEMM_KEYPAIR))
      throw Error('Live use requires the reviewed plan hash and ENZYMEMM_KEYPAIR.')
    if (!state.pending && (p.expires <= Date.now() || p.expires > Date.now() + 31 * 86400000))
      throw Error('Choose a future expiry within 31 days.')
    const io = await adapter(p, live)
    do {
      try {
        const msg = await cycle(p, store, io, live)
        console.log(new Date().toISOString(), msg)
      } catch (e) {
        if (!live) throw e
        console.error(new Date().toISOString(), e.message)
        if (
          !store.get().state.pending &&
          !/HTTP (?:408|429|5[0-9][0-9])|timeout|timed out|fetch failed|Too Many Requests|socket hang up/i.test(
            e.message,
          )
        )
          throw Error('Stopped before broadcast. Check the plan, balances and RPC before restarting.')
      }
      if (!live) break
      const { state: next } = store.get()
      if (!next.pending && (next.paused || p.expires <= Date.now())) break
      await delay(next.pending ? 15000 : 60000)
    } while (live)
  } finally {
    store.close()
  }
}
main().catch((e) => {
  console.error(e.message || e.stack)
  process.exitCode = 1
})
