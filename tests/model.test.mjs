import test from 'node:test'
import assert from 'node:assert/strict'
import {
  unit,
  make,
  step,
  verify,
  preset,
  initialState,
  stage,
  split,
  cost,
  runway,
  totals,
} from '../src/model.js'

test('all reference histories replay with conserved balances', () => {
  const all = initialState().colony
  assert.equal(all.length, 8)
  for (const s of all) {
    assert.ok(verify(s))
    let t = totals(s)
    assert.equal(s.initial + t.input, s.balance + t.liquidity + t.burn + t.spend)
    assert.equal(s.hour, 168)
    for (const e of s.events) assert.ok(e.after >= 0)
  }
})
test('adaptive allocation uses opening coverage', () => {
  const s = make({ type: 3, initial: 71 * unit, rate: unit })
  assert.deepEqual(split(s), [85, 10, 5])
  step(s, 2 * unit, false)
  assert.deepEqual(split(s), [55, 30, 15])
  assert.equal(s.hour, 0)
  assert.equal(s.balance, 72.7 * unit)
})
test('hour boundaries, depletion and revival', () => {
  const s = make({ type: 0, initial: 120 * unit, rate: unit })
  for (const [hours, index] of [
    [120, 0],
    [119, 1],
    [72, 1],
    [71, 2],
    [24, 2],
    [23, 3],
    [0, 4],
  ])
    assert.equal(stage(s, hours * unit), index)
  while (s.balance > 0) step(s)
  assert.equal(cost(s), 0)
  assert.equal(runway(s), 0)
  step(s, 1e9, false)
  assert.equal(stage(s), 3)
  assert.ok(verify(s))
})
test('runway agrees with independent hourly depletion including a partial last hour', () => {
  for (let i = 0; i < 220; i++) {
    const x = make({ type: i % 4, initial: i * 34112753, rate: 23000000 })
    const predicted = runway(x)
    let hours = 0
    while (x.balance > 0) {
      hours += Math.min(1, x.balance / cost(x))
      step(x)
    }
    assert.ok(Math.abs(predicted - hours) < 1e-8)
  }
})
test('replay detects changed amounts and end-state tampering', () => {
  const x = preset(0)
  x.events[10].burn++
  assert.equal(verify(x), false)
  const y = preset(2)
  y.balance++
  assert.equal(verify(y), false)
})
test('all four models can allocate dust without losing lamports', () => {
  for (let type = 0; type < 4; type++) {
    const s = make({ initial: 0, rate: 1e6, type })
    for (let n = 1; n < 200; n++) step(s, n, false)
    const t = totals(s)
    assert.equal(t.input, s.balance + t.liquidity + t.burn)
    assert.ok(verify(s))
  }
})
