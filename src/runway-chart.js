import { make, step } from './model.js'
import { amount, units } from './records.js'

// A normalized starting balance is expressed in full-price hours, never in wallet SOL.
export function reserveSeries(inputs, plan, low, days) {
  const example = !inputs.held && !inputs.spend
  const rate = example ? 1000 : Number(amount(inputs.spend))
  const initial = example
    ? (low ? 48 : 120) * rate
    : /^0(?:\.0{1,9})?$/.test(inputs.held)
      ? 0
      : Number(amount(inputs.held))
  if (![initial, rate].every(Number.isSafeInteger)) throw Error('Out of range')
  const state = make({ type: plan, initial, rate })
  const rows = [{ value: initial, fixed: initial }]
  for (let h = 1; h <= days * 24; h++) {
    step(state)
    rows.push({ value: state.balance, fixed: Math.max(0, rows[h - 1].fixed - rate) })
  }
  return { rows, example, rate }
}

// Count distinct time-stamped mints in each interval, up to the index read time.
export function launchSeries(records, end, days) {
  const start = end - days * 86400
  const seen = new Set()
  const rows = Array.from({ length: days * 24 + 1 }, (_, i) => ({ time: start + i * 3600, value: 0 }))
  for (const { time, mint } of records) {
    if (!mint || seen.has(mint) || !Number.isFinite(time) || time < start || time > end) continue
    seen.add(mint)
    rows[Math.ceil((time - start) / 3600)].value++
  }
  for (let j = 1; j < rows.length; j++) rows[j].value += rows[j - 1].value
  return rows
}
const compact = (n) =>
  n === 0 ? '0' : n < 0.0001 || n >= 1e6 ? n.toExponential(2) : String(+n.toPrecision(4))
const date = (t) => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ')
const r = (n) => +n.toFixed(3)

export function drawArea(host, { rows, example, rate }, days) {
  const launches = !rate
  const peak = launches ? Math.max(1, rows.at(-1).value) : rows[0].value || rate
  const fmt = (v, exact = false) =>
    launches ? String(v) : example ? compact(v / rate) + 'h' : (exact ? units(v) : compact(v / 1e9)) + ' SOL'
  const n = rows.length - 1,
    X = (i) => r((1000 * i) / n),
    Y = (v) => r(200 * (1 - v / peak))
  const line = (key) =>
    rows
      .map((row, i) => (i ? (launches ? 'H' + X(i) + 'V' : 'L' + X(i) + ' ') : 'M0 ') + Y(row[key]))
      .join(' ')
  const marks = Math.min(peak, 4)
  const axis = Array.from({ length: marks + 1 }, (_, i) => {
    const v = Math.round((peak * i) / marks)
    return v
  }).filter((v, i, a) => !i || v !== a[i - 1])
  const label = (i) => (launches ? date(rows[i].time) + ' UTC' : i + 'h')
  const ticks =
    days === 1
      ? [0, 6, 12, 18, 24]
      : days === 3
        ? [0, 24, 48, 72]
        : [0, 48, 96, 168].map((h) => h * (days / 7))
  const area = line('value')
  host.innerHTML = `<div class="area-head"><span>${launches ? 'Confirmed launches' : example ? 'Example · ' + fmt(rows[0].value) + ' start' : 'Your reserve · projection'}</span><output></output></div>
    <div class="area-grid">
    ${axis.map((v) => `<div class="area-tick" style="top:${Y(v) / 2}%"><span>${fmt(v).replace(' SOL', '')}</span></div>`).join('')}
    <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="reserve-ink" x2="0" y2="1"><stop stop-color="#52996b" stop-opacity=".55"/><stop offset="1" stop-color="#b4dfc1" stop-opacity=".23"/></linearGradient></defs>
      <path d="${area}V200H0Z" fill="url(#reserve-ink)"/>
      ${launches ? '' : `<path d="${line('fixed')}" fill="none" stroke="#66796b" stroke-dasharray="4 4" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`}
      <path d="${area}" fill="none" stroke="#226040" stroke-width="2" vector-effect="non-scaling-stroke"/>
    </svg>
    ${ticks.map((i) => `<span class="area-x" style="left:${X(i) / 10}%">${launches ? date(rows[i].time).slice(days === 1 ? 6 : 0, days === 1 ? 11 : 5) : i === 0 ? '0h' : days === 1 ? i + 'h' : i / 24 + 'd'}</span>`).join('')}
    <div class="area-pointer"><i></i></div>
    <div class="area-scrub" role="slider" aria-label="${launches ? 'Launch history UTC' : 'Reserve remaining'}" aria-valuemin="0" aria-valuemax="${n}" tabindex="0"></div></div>
    <div class="area-legend">${launches ? '<span>Launches in window · UTC</span>' : '<span>Reduced <b></b></span><span>Fixed <b></b></span>'}</div>`
  const scrub = host.querySelector('.area-scrub'),
    marker = host.querySelector('.area-pointer')
  let index
  function inspect(i) {
    index = Math.min(n, Math.max(0, i))
    const row = rows[index]
    const value = label(index) + ' · ' + fmt(row.value, true) + (launches ? '' : ' / ' + fmt(row.fixed, true))
    host.querySelector('output').textContent = launches ? value : 'After ' + label(index)
    if (!launches) {
      const amounts = host.querySelectorAll('.area-legend b')
      amounts[0].textContent = fmt(row.value)
      amounts[1].textContent = fmt(row.fixed)
    }
    scrub.setAttribute('aria-valuenow', index)
    scrub.setAttribute(
      'aria-valuetext',
      launches
        ? value
        : label(index) +
            ', reduced spending: ' +
            fmt(row.value, true) +
            ', fixed spending: ' +
            fmt(row.fixed, true),
    )
    marker.style.left = X(index) / 10 + '%'
    marker.firstChild.style.top = Y(row.value) / 2 + '%'
  }
  const initial = launches ? n : Math.min(72, n)
  function point(e) {
    const rect = scrub.getBoundingClientRect()
    inspect(Math.round((n * (e.clientX - rect.left)) / rect.width))
  }
  scrub.onpointermove = point
  scrub.onpointerdown = point
  scrub.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && !scrub.matches(':focus-visible')) inspect(initial)
  }
  scrub.onkeydown = (e) => {
    const keys = {
      Home: 0,
      End: n,
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      ArrowDown: index - 1,
      PageUp: index + 24,
      PageDown: index - 24,
    }
    if (!Object.hasOwn(keys, e.key)) return
    e.preventDefault()
    inspect(keys[e.key])
  }
  inspect(initial)
}
