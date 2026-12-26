import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, step, runway, verify, validStudy, stage, totals } from '../src/model.js'
import { balanceChange } from '../src/records.js'
test('four strategies conserve balances, deplete, restart and reject tampering', () => {
  for (let type = 0; type < 4; type++) {
    const x = make({ type, initial: 121000, rate: 1000 })
    const h = runway(x)
    let count = 0
    while (x.balance > 0 && count < 1000) {
      step(x)
      count++
    }
    assert.equal(count, Math.ceil(h))
    assert.equal(stage(x), 4)
    step(x, 10001, false)
    assert.ok(x.balance > 0)
    assert.ok(validStudy(x))
    const t = totals(x)
    assert.equal(x.initial + t.input, x.balance + t.spend + t.burn + t.liquidity)
    x.events[1].after++
    assert.equal(verify(x), false)
  }
})
test('smallest amounts cannot cause infinite runway and corrupt study files cannot replay', () => {
  const x = make({ type: 3, initial: 3, rate: 1 })
  assert.equal(runway(x), 3)
  assert.ok(!validStudy({ ...x, rate: 0 }))
  assert.ok(!validStudy({ ...x, events: [null] }))
  assert.ok(!validStudy({ ...x, type: 5 }))
})
test('direct and lookup-table vault accounts, failed and unchanged records', () => {
  const t = {
    blockTime: 1,
    slot: 1,
    transaction: { signatures: ['sig'], message: { accountKeys: ['payer'] } },
    meta: { loadedAddresses: { writable: ['vault'] }, preBalances: [10, 110], postBalances: [10, 100] },
  }
  assert.equal(balanceChange(t, 'vault').delta, -10)
  assert.equal(balanceChange(t, 'payer'), null)
  t.meta.err = 'failed'
  assert.equal(balanceChange(t, 'vault'), null)
})
