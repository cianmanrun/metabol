import { realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { rpcUrl } from '../src/records.js'
import { mainnet } from '../src/automation.js'
const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'))
const url = process.env.ENZYMEMM_RPC || rpcUrl
export async function network(method, params = []) {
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
export async function verifyNetwork() {
  if (new URL(url).protocol !== 'https:' || (await network('getGenesisHash')) !== mainnet)
    throw Error('Expected a Solana mainnet HTTPS RPC.')
}
export async function sdk() {
  await verifyNetwork()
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
  return m.exports
}
