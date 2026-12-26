import test from 'node:test'
import assert from 'node:assert/strict'
import { coverage, policyFor, rankRows, summary } from '../src/metrics.js'
test('reserve thresholds use lamports and exclude invalid or incomplete costs', () => {
  for (const [balance, i] of [
    ['1.2', 0],
    ['0.72', 1],
    ['0.719999999', 2],
    ['0.24', 2],
    ['0.239999999', 3],
    ['0', 4],
  ])
    assert.equal(coverage(balance, '0.01').index, i)
  for (const cost of ['0', '-1', '', '0.0000000001', 'Infinity']) assert.equal(coverage('1', cost), null)
  assert.equal(coverage('0.000000001', '1').label, 'Under one minute')
})
test('only adaptive increases its reserve share below 72h', () => {
  for (let i = 0; i < 3; i++) assert.deepEqual(policyFor(i, true), policyFor(i, false))
  assert.deepEqual(policyFor(3, true).slice(1), [85, 10, 5])
  assert.deepEqual(policyFor(3, false).slice(1), [55, 30, 15])
})
test('launch scope, timestamps, sorting and missing quotes', () => {
  const rows = [
    { time: 100, creator: 'a', plan: 1 },
    { time: 90000, creator: 'a', plan: 2, pair: { liquidity: { usd: 100 }, volume: { h24: 0 } } },
    { time: 84000, creator: 'b', plan: 1, pair: { liquidity: { usd: 0 }, volume: { h24: 1 } } },
  ]
  assert.deepEqual(summary(rows, 90001), { creators: 2, count: 3, day: 2, plans: 2 })
  assert.equal(rankRows(rows, 'liquidity')[0], rows[1])
  assert.equal(rankRows(rows, 'volume')[0], rows[2])
  assert.equal(rankRows(rows, 'volume')[2], rows[0])
  assert.equal(rankRows(rows, 'oldest')[0], rows[0])
})
