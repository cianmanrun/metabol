// All money inside this deterministic model is in integer lamports.
// No time passes on its own. A tick debits one hour of operating costs.
export const unit = 1e9
export const types = [
  {
    name: 'Tortoise',
    tag: 'Long horizon',
    text: 'Keep the largest share in reserve. Reduce operating costs early.',
    split: [78, 17, 5],
    slow: 0.25,
  },
  {
    name: 'Ant',
    tag: 'Accumulation',
    text: 'Build the reserve steadily while adding to liquidity.',
    split: [65, 25, 10],
    slow: 0.35,
  },
  {
    name: 'Bear',
    tag: 'Hibernation',
    text: 'Spend more during growth. Cut hourly costs sharply in a drought.',
    split: [50, 35, 15],
    slow: 0.12,
  },
  {
    name: 'Octopus',
    tag: 'Adaptive',
    text: 'Send more to reserves when coverage falls below 72 hours.',
    split: [55, 30, 15],
    slow: 0.4,
  },
]
export const bands = [
  { floor: 120, label: 'Growth', mult: 1, detail: 'Full operating budget. Surplus can build up.' },
  { floor: 72, label: 'Balanced', mult: 0.85, detail: 'Operating spend drops to 85% of baseline.' },
  { floor: 24, label: 'Defense', mult: 0.6, detail: 'Only 60% of baseline is spent each hour.' },
  { floor: 0, label: 'Hibernation', detail: 'The survival strategy sets a reduced hourly budget.' },
  { floor: 0, label: 'Depleted', mult: 0, detail: 'Spending stops until new energy arrives.' },
]
export const stage = (s, v = s.balance) => (v <= 0 ? 4 : bands.findIndex((x) => v >= x.floor * s.rate))
export const cost = (s, v = s.balance) => Math.round(s.rate * (bands[stage(s, v)].mult ?? types[s.type].slow))
export function split(s) {
  return s.type === 3 && s.balance < s.rate * 72 ? [85, 10, 5] : types[s.type].split
}
export function runway(s) {
  let v = s.balance,
    h = 0
  while (v > 0) {
    const step = cost(s, v),
      floor = bands[stage(s, v)].floor * s.rate
    const n = Math.floor((v - floor) / step) + 1
    if (n * step >= v) return h + v / step
    h += n
    v -= n * step
  }
  return h
}
export function step(s, input = 0, tick = true) {
  const before = s.balance
  const [save, lp] = split(s)
  const reserve = Math.floor((input * save) / 100),
    liquidity = Math.floor((input * lp) / 100),
    burn = input - reserve - liquidity
  const spend = tick ? Math.min(before + reserve, cost(s, before + reserve)) : 0
  const after = before + reserve - spend
  if (tick) s.hour++
  s.balance = after
  s.events.push({ hour: s.hour, input, before, reserve, liquidity, burn, spend, after, tick })
}
export function make({ name, symbol, type, initial, rate, id, art = '', mint = '' }) {
  return { id, name, symbol, type, initial, rate, balance: initial, hour: 0, events: [], art, mint }
}
export function verify(s) {
  const replay = make(s)
  for (const e of s.events) {
    step(replay, e.input, e.tick)
    const expected = replay.events.at(-1)
    if (Object.keys(expected).some((k) => expected[k] !== e[k])) return false
  }
  return s.hour === replay.hour && s.balance === replay.balance
}
export function totals(s) {
  const t = { input: 0, liquidity: 0, burn: 0, spend: 0, reserve: 0 }
  for (const e of s.events) for (const k of Object.keys(t)) t[k] += e[k]
  return t
}
export const presets = [
  ['Metabol', 'METABOL', 3, 5.2, 0.082],
  ['Helix', 'HELIX', 1, 4.2, 0.094],
  ['Moss', 'MOSS', 0, 2.4, 0.073],
  ['Ursa', 'URSA', 2, 3.8, 0.138],
  ['Spore', 'SPORE', 1, 2.2, 0.119],
  ['Nautilus', 'NAUT', 3, 3.5, 0.081],
  ['Lichen', 'LICH', 0, 1.2, 0.109],
  ['Mycelium', 'MYCO', 2, 3.7, 0.066],
]
// Reproducible lab scenarios. They are not fetched trades, tokens or financial estimates.
export function preset(i) {
  const [name, symbol, type, v, r] = presets[i]
  const s = make({
    id: symbol.toLowerCase(),
    name,
    symbol,
    type,
    initial: Math.round(v * unit),
    rate: Math.round(r * unit),
  })
  let seed = 193 + i * 719
  function noise() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let h = 1; h <= 168; h++) {
    const wave = Math.sin(h * 0.16 + i) + 0.5 * Math.cos(h * 0.41)
    const rain = noise() < 0.32 + wave * 0.21 && h <= [168, 157, 142, 150, 108, 159, 40, 145][i]
    const fee = rain
      ? Math.round((0.2 + noise() * 0.91) * [1, 0.68, 0.57, 0.85, 0.63, 0.44, 0.4, 0.79][i] * 1000) * 1e6
      : 0
    step(s, fee)
  }
  return s
}
export function initialState() {
  return { active: 'metabol', colony: presets.map((_, i) => preset(i)) }
}
