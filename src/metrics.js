import { policies, amount } from './records.js'
export const coverageBands = [
  ['Growth', '120h or more', 'At least five days of expenses are covered.'],
  ['Balanced', '72 to under 120h', 'Your reserve covers at least three days.'],
  ['Defense', '24 to under 72h', 'The plan keeps a larger share of your next claim.'],
  ['Hibernation', 'Under 24h', 'Less than one day of expenses remains.'],
  ['Depleted', '0h', 'No SOL is set aside for ongoing costs.'],
]
export function policyFor(i, low) {
  return i === 3 && low ? ['Adaptive', 85, 10, 5] : policies[i]
}
export function coverage(s, r) {
  try {
    const funds = /^0(?:\.0{1,9})?$/.test(s) ? 0n : amount(s),
      cost = amount(r)
    const h = funds / cost,
      index = funds === 0n ? 4 : h >= 120n ? 0 : h >= 72n ? 1 : h >= 24n ? 2 : 3
    const m = (funds * 60n) / cost
    const label = !funds
      ? '0h'
      : !m
        ? 'Under one minute'
        : (h >= 24n ? h / 24n + 'd ' : '') + (h % 24n) + 'h ' + (m % 60n) + 'm'
    return { index, label, health: Math.min(100, Number((funds * 100n) / (cost * 120n))) }
  } catch {
    return null
  }
}
export function summary(rows, now = Date.now() / 1000) {
  return {
    creators: new Set(rows.map((x) => x.creator)).size,
    count: rows.length,
    day: rows.filter((x) => x.time && x.time <= now && x.time > now - 86400).length,
    plans: new Set(rows.map((x) => x.plan)).size,
  }
}
export function rankRows(rows, field) {
  const val = (x) =>
    field === 'oldest'
      ? x.time
      : field === 'liquidity'
        ? x.pair?.liquidity?.usd
        : field === 'volume'
          ? x.pair?.volume?.h24
          : x.pair?.marketCap
  return [...rows].sort((a, b) =>
    val(a) == null
      ? val(b) == null
        ? b.slot - a.slot
        : 1
      : val(b) == null
        ? -1
        : (field === 'oldest' ? 1 : -1) * (val(a) - val(b)) || b.slot - a.slot,
  )
}
