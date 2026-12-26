// Read-only operator monitor. No signer, keypair, plan or broadcast path.
import { writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { PublicKey } from '@solana/web3.js'
import { sdk, network, verifyNetwork } from './rpc.mjs'
import { address, units } from '../src/records.js'
import { inbound } from '../src/funding.js'
import { printable } from '../src/automation.js'
const [owner, folder, flag, testMint] = process.argv.slice(2)
if (!address(owner) || !PublicKey.isOnCurve(owner) || !folder || (testMint && flag !== '--once'))
  throw Error('Use watch.mjs PUBLIC_ADDRESS private-state-folder [--once [test-mint]]')
const dir = resolve(folder)
mkdirSync(dir, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(join(dir, 'transfers.sqlite'))
db.exec(
  'PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS receipts(owner TEXT,sig TEXT,slot INTEGER,sender TEXT,lamports TEXT,PRIMARY KEY(owner,sig)); CREATE TABLE IF NOT EXISTS cursor(owner TEXT PRIMARY KEY,sig TEXT)',
)
const feed = 'https://raw.githubusercontent.com/cianmanrun/metabol/settings/public.json'
let client
async function scan() {
  const last = db.prepare('SELECT sig FROM cursor WHERE owner=?').get(owner)?.sig
  let before, newest
  for (;;) {
    const page = await network('getSignaturesForAddress', [
      owner,
      { commitment: 'finalized', limit: 50, before, until: last },
    ])
    if (!page.length) break
    newest ??= page[0].signature
    for (const row of page) {
      if (row.err || db.prepare('SELECT 1 FROM receipts WHERE owner=? AND sig=?').get(owner, row.signature))
        continue
      const tx = await network('getTransaction', [
        row.signature,
        { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 },
      ])
      if (
        !tx ||
        tx.transaction?.signatures?.[0] !== row.signature ||
        tx.slot !== row.slot ||
        tx.meta?.err !== null
      )
        throw Error('Waiting for transaction data. Cursor unchanged.')
      let receipt
      try {
        receipt = inbound(tx, owner, row.signature)
      } catch {
        continue
      }
      db.prepare('INSERT OR IGNORE INTO receipts VALUES (?,?,?,?,?)').run(
        owner,
        row.signature,
        receipt.fundingSlot,
        receipt.sender,
        receipt.received.toString(),
      )
    }
    if (page.length < 50) break
    before = page.at(-1).signature
  }
  if (newest) db.prepare('INSERT OR REPLACE INTO cursor VALUES (?,?)').run(owner, newest)
  return db
    .prepare('SELECT sig,slot,sender,lamports FROM receipts WHERE owner=? ORDER BY slot DESC LIMIT 12')
    .all(owner)
}
async function tick() {
  const result = {
    owner,
    checkedAt: new Date().toISOString(),
    readOnly: true,
    source: testMint ? 'explicit inspection' : 'public CA',
  }
  try {
    await verifyNetwork()
    const bal = await network('getBalance', [owner, { commitment: 'finalized' }])
    if (!Number.isSafeInteger(bal.value)) throw Error('Invalid wallet balance')
    result.balanceSOL = units(bal.value)
    result.slot = bal.context.slot
    result.incoming = await scan()
    const data = testMint
      ? { mint: testMint }
      : await fetch(feed + '?t=' + Date.now(), { signal: AbortSignal.timeout(10000) }).then((r) => {
          if (!r.ok) throw Error('CA feed HTTP ' + r.status)
          return r.json()
        })
    result.mint = data.mint
    if (data.mint === '') result.status = 'Waiting for official CA'
    else {
      if (!address(data.mint)) throw Error('Invalid CA')
      client ??= await sdk()
      const read = await client.automationRead(data.mint, owner, '')
      result.graduated = read.complete
      if (read.complete)
        Object.assign(result, {
          pool: read.pool,
          inventory: units(read.inventory, read.decimals),
          lp: units(read.lp, read.lpDecimals),
        })
      result.status = !read.complete
        ? 'Waiting for graduation'
        : read.wrapped
          ? 'Review existing WSOL account'
          : !result.incoming.length
            ? 'Waiting for direct SOL transfer'
            : !read.inventory
              ? 'Waiting for matching tokens'
              : 'Check funding receipt, limits and simulation'
    }
  } catch (e) {
    result.status = 'Check failed'
    result.error = e.message
  }
  const name = join(dir, testMint ? 'inspection.json' : 'status.json')
  const text = printable(result)
  writeFileSync(name + '.tmp', text + '\n', { mode: 0o600 })
  renameSync(name + '.tmp', name)
  if (flag === '--once') {
    console.log(text)
    if (result.error) process.exitCode = 1
  }
}
do {
  await tick()
  if (flag === '--once') break
  await new Promise((r) => setTimeout(r, 20000))
} while (true)
db.close()
