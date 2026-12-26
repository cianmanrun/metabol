import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import {
  initialState,
  decision,
  checkQuote,
  checkSimulation,
  settle,
  describe,
  printable,
} from '../src/automation.js'
export const policyId = (p) =>
  createHash('sha256')
    .update(JSON.stringify(p, Object.keys(p).sort()))
    .digest('hex')
export function ledger(path, p) {
  const db = new DatabaseSync(path)
  const id = policyId(p),
    owner = p.creator
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;
 CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY,owner TEXT,revision INTEGER,body TEXT);
 CREATE TABLE IF NOT EXISTS funding(sig TEXT PRIMARY KEY, plan TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS log(id TEXT,at TEXT,entry TEXT);`)
  const insert = db.prepare('INSERT OR IGNORE INTO plans VALUES (?,?,0,?)')
  insert.run(id, owner, printable(initialState()))
  const lookup = db.prepare('SELECT revision,body FROM plans WHERE id=?')
  function get() {
    const row = lookup.get(id)
    return { rev: row.revision, state: JSON.parse(row.body) }
  }
  function save(rev, state, event) {
    db.exec('BEGIN IMMEDIATE')
    try {
      if (
        state.pending &&
        db
          .prepare(
            "SELECT 1 FROM plans WHERE owner=? AND id<>? AND json_extract(body,'$.pending') IS NOT NULL",
          )
          .get(owner, id)
      )
        throw Error('A different plan has a pending signature for this wallet.')
      if (p.mode === 'funded' && event.event === 'submitted') {
        if (state.pending?.action !== 'deposit' || state.pending.fundingSig !== p.fundingSig)
          throw Error('Funded plans may only deposit against their selected receipt.')
        if (!db.prepare('INSERT OR IGNORE INTO funding VALUES (?,?)').run(p.fundingSig, id).changes)
          throw Error('Transfer already reserved. Inspect the original transaction.')
      }
      const result = db
        .prepare('UPDATE plans SET revision=revision+1,body=? WHERE id=? AND revision=?')
        .run(printable(state), id, rev)
      if (!result.changes) throw Error('State changed during preparation. Discarding this operation.')
      db.prepare('INSERT INTO log VALUES (?,?,?)').run(id, new Date().toISOString(), printable(event))
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  return {
    get,
    save,
    used: () => p.mode === 'funded' && !!db.prepare('SELECT 1 FROM funding WHERE sig=?').get(p.fundingSig),
    close: () => db.close(),
    history: () =>
      db
        .prepare('SELECT at,entry FROM log WHERE id=? ORDER BY rowid DESC LIMIT 100')
        .all(id)
        .map((x) => ({ at: x.at, ...JSON.parse(x.entry) })),
  }
}
export async function cycle(p, store, io, live = false) {
  const { rev, state } = store.get()
  if (state.pending) {
    const result = await io.receipt(state.pending)
    if (!result) return 'Awaiting finalization. No retry: ' + state.pending.signature
    const next = settle(state, result)
    if (live) store.save(rev, next, { ...state.pending, ...result })
    return (
      (live ? 'Reconciled ' : 'Observed ') +
      state.pending.action +
      ' ' +
      result.signature +
      (next.paused ? ' · paused' : '')
    )
  }
  if (state.paused || Date.now() >= p.expires) return state.paused ? 'Paused' : 'Plan expired'
  if (store.used()) return 'Transfer already reserved. Check the original plan history.'
  const read = await io.read(p)
  const plan = decision(p, state, read)
  if (plan.action === 'wait') return plan.reason
  // Before collecting anything, check that a deposit is possible at the current price.
  const quote = await io.quote(read, plan.limit)
  checkQuote(quote, plan, read)
  const action = plan.action === 'claim' ? await io.claim(read) : quote
  const prepared = await io.prepare(action, p.creator)
  checkSimulation(p, read, prepared, plan.action, plan.limit)
  const summary = describe(plan, read) + ' ' + quote.summary
  if (!live) return 'Read only. ' + summary
  if (Date.now() >= p.expires) throw Error('Plan expired during preparation.')
  const pending = {
    ...(p.mode === 'funded'
      ? {
          fundingSig: p.fundingSig,
          sender: read.sender,
          received: String(read.received),
          fundingSlot: read.fundingSlot,
        }
      : {}),
    owner: p.creator,
    action: plan.action,
    share: plan.split.shares[1],
    mint: p.mint,
    pool: read.pool,
    maxSol: String(quote.maxQuote),
    maxTokens: String(quote.maxBase),
    lastValidBlockHeight: prepared.lastValidBlockHeight,
  }
  // send invokes this synchronously after signature verification and BEFORE submitting any bytes.
  let recorded = false
  await io.send(prepared, (signature) => {
    if (recorded || Date.now() >= p.expires) throw Error('Plan expired or duplicate submission.')
    const job = { ...pending, signature }
    store.save(rev, { ...state, pending: job }, { ...job, event: 'submitted' })
    recorded = true
  })
  if (!recorded) throw Error('Missing signature journal entry.')
  return summary + ' Waiting for finalization.'
}
