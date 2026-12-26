import test from 'node:test'
import assert from 'node:assert/strict'
import { reserveSeries, launchSeries } from '../src/runway-chart.js'
import { make, step } from '../src/model.js'

test('reserve projection follows the research model, including low-reserve spending', () => {
  for (const plan of [0, 1, 2, 3]) {
    const { rows, example } = reserveSeries({ held: '1.2', spend: '0.01' }, plan, false, 14)
    assert.equal(example, false)
    const state = make({ type: plan, rate: 10000000, initial: 1200000000 })
    for (let i = 1; i <= 336; i++) {
      step(state)
      assert.equal(rows[i].value, state.balance)
      assert.equal(rows[i].fixed, Math.max(0, (120 - i) * 10000000))
    }
    assert.ok(rows[120].value > 0)
  }
})
test('blank inputs use labeled hours only, incomplete entries never fall back to the example', () => {
  assert.equal(reserveSeries({}, 3, false, 7).example, true)
  assert.equal(reserveSeries({}, 3, true, 7).rows[0].value, 48000)
  assert.throws(() => reserveSeries({ held: '1', spend: '' }, 3, false, 7))
  assert.throws(() => reserveSeries({ held: '2', spend: '0' }, 3, false, 7))
  assert.deepEqual(reserveSeries({ held: '0', spend: '0.000000001' }, 3, false, 1).rows[24], {
    value: 0,
    fixed: 0,
  })
})
test('launch series counts ordered UTC buckets, rejects duplicate, missing and out-of-window observations', () => {
  const end = 2000000,
    start = end - 86400
  const rows = launchSeries(
    [
      ['a', start],
      ['b', start + 1],
      ['c', end],
      ['b', start + 9],
      ['d', start - 1],
      ['e', null],
      ['f', end + 1],
    ].map(([mint, time]) => ({ mint, time })),
    end,
    1,
  )
  assert.equal(rows.length, 25)
  assert.deepEqual(
    rows.map((r) => r.value),
    [1, ...Array(23).fill(2), 3],
  )
  assert.ok(launchSeries([], end, 14).every((r) => r.value === 0))
})
