import { displayArtwork } from './artwork.js'
import { policy, decision, describe, initialState } from './automation.js'
import { drawArea, reserveSeries, launchSeries } from './runway-chart.js'
import { types, bands, stage, cost, runway, make, step, verify, validStudy, totals } from './model.js'
import { coverageBands, coverage, policyFor, summary, rankRows } from './metrics.js'
import { icon, esc } from './ui.js'
import { getWallets } from '@wallet-standard/app'
import { cell } from './cell.js'
import {
  vaultChanges,
  amount,
  address,
  policies,
  registry,
  receipt,
  listings,
  json,
  pairFor,
  units,
  candles,
  rpc,
} from './records.js'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('dialog'),
  wallets = getWallets()
const git = 'https://github.com/cianmanrun/metabol',
  config = 'https://raw.githubusercontent.com/cianmanrun/metabol/settings/public.json'
const nav = {
  home: 'Home',
  market: 'Market',
  launch: 'Launch',
  fees: 'Creator fees',
  liquidity: 'Liquidity',
  activity: 'Activity',
  analytics: 'Analytics',
  guide: 'How it works',
}
const chain = () => import('./chain.js')
const short = (s) => (s ? s.slice(0, 5) + '…' + s.slice(-5) : '')
const route = (path, t, c = '') => `<a class="${c}" href="#/${path}">${esc(t)}</a>`
const out = (u, t) => `<a rel="noopener noreferrer" target="_blank" href="${esc(u)}">${esc(t)}</a>`
const addr = (a) => out('https://solscan.io/account/' + a, short(a))
const txlink = (a, t = short(a)) => out('https://solscan.io/tx/' + a, t)
const pump = (m) => out('https://pump.fun/coin/' + m, 'Trade on pump.fun')
const btn = (a, t, c = 'outline') =>
  `<button type="button" class="button ${c}" data-act="${a}">${esc(t)}</button>`
const ico = (a, t, i) =>
  `<button type="button" class="iconbtn" data-act="${a}" aria-label="${t}" title="${t}">${icon(i, 16)}</button>`
const entries = (rows) =>
  '<dl>' + rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('') + '</dl>'
const stat = (k, v) => `<div class="stat"><div>${k}</div><strong>${v}</strong></div>`
const notice = (t) => `<p class="empty">${esc(t)}</p>`
const money = (n, d = 2) =>
  n == null || !Number.isFinite(+n)
    ? 'Unavailable'
    : +n === 0
      ? '$0'
      : +n < 0.01
        ? '$' + Number(n).toPrecision(4)
        : '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
const when = (t) => new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
let wallet,
  anim,
  zoom,
  official = '',
  handle = '',
  page,
  id,
  version = 0,
  period = 24,
  marketRows = [],
  nextPage,
  noticeTimer,
  refresh,
  signing = false,
  liveMint,
  plotKey = 0
const xlogo =
  '<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.9 2H22l-7.2 8.2L23.3 22h-6.6l-5.2-6.8L5.6 22H2.4l7.6-8.7L1.8 2h6.8l4.7 6.3L18.9 2Zm-1.1 18h1.8L7.6 3.9H5.7L17.8 20Z"/></svg>'
function notify(t) {
  $('#toast').textContent = t
  $('#toast').classList.add('show')
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => $('#toast').classList.remove('show'), 4200)
}
function show(title, html) {
  modal.innerHTML = `<div class="modhead"><h2 id="modal-title">${esc(title)}</h2>${ico('close', 'Close', 'close')}</div>${html}`
  if (!modal.open) modal.showModal()
}
function error(e) {
  let t = e?.message || 'Please try again.'
  if (/reject|denied|cancel/i.test(t)) t = 'Your wallet declined the request.'
  return esc(t.slice(0, 320))
}
function download(name, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function header() {
  $('header').classList.remove('open')
  $('header').innerHTML =
    `<div class="bar"><a class="brand" href="#/"><img src="enzymemm.png" width="21" height="21" alt="">EnzymeMM</a><nav aria-label="Main">${Object.entries(
      nav,
    )
      .map(
        ([k, v]) =>
          `<a href="#/${k === 'home' ? '' : k}" ${(page === 'token' ? 'market' : page) === k ? 'aria-current="page"' : ''}>${v}</a>`,
      )
      .join(
        '<span>/</span>',
      )}</nav><div class="actions"><div id="ca"></div><div id="social"></div>${btn('wallet', wallet ? short(wallet.address) : 'Connect wallet', 'primary')}${ico('menu', 'Menu', 'menu')}</div></div>`
  settingsView()
  $('footer').innerHTML =
    `<div>EnzymeMM · Solana mainnet &nbsp; / &nbsp; ${route('guide', 'How it works')} &nbsp; / &nbsp; ${out(git, 'GitHub')}</div><span>Wallet approval required for every transaction.</span>`
}
function settingsView() {
  $('#ca').innerHTML = official
    ? `<button type="button" data-act="copy" title="${official}">CA &nbsp;${short(official)} ${icon('copy', 12)}</button>`
    : 'CA &nbsp; TBA'
  $('#social').innerHTML = handle
    ? `<a href="https://x.com/${handle}" rel="noreferrer" target="_blank" aria-label="EnzymeMM on X">${xlogo}</a>`
    : `<span title="X account not linked yet" aria-label="X account not linked yet">${xlogo}</span>`
  if ($('#contract'))
    $('#contract').innerHTML = official
      ? `<p class="hash">${out('https://solscan.io/token/' + official, official)}</p>${pump(official)} · ${btn('copy', 'Copy CA', 'aslink')}`
      : 'The official token address has not been announced.'
}
let fetching = false
async function settings() {
  if (document.hidden || fetching) return
  fetching = true
  try {
    const x = await json(config + '?t=' + Math.floor(Date.now() / 2000), {
      cache: 'no-store',
      signal: AbortSignal.timeout(5500),
    })
    if (!(x.mint === '' || address(x.mint)) || !/^\w{0,15}$/.test(x.x)) return
    const changed = official !== x.mint
    if (!changed && handle === x.x) return
    official = x.mint
    handle = x.x
    settingsView()
    if (changed && page === 'home') {
      focusMode = official ? 'market' : 'budget'
      renderOverview()
    }
  } catch {
  } finally {
    fetching = false
  }
}
let inputs = { held: '', spend: '' },
  browseAt = 0,
  lastIndex = [],
  feeRows = [],
  vaultKey = '',
  vaultBefore,
  feeSource = '',
  vaultBusy = false
const extra = {
  ecosystem: 'Ecosystem',
  survival: 'Survival rankings',
  research: 'Strategy research',
  metabolism: 'Fee ledger',
  automation: 'Liquidity automation',
}
function sidebar() {
  $('#margin').innerHTML =
    `<section><h3>Get started</h3>${route('launch', 'Launch a token')}${route('market', 'Browse the market')}${route('fees', 'Check creator fees')}${route('liquidity', 'Manage liquidity')}${route('automation', 'Automate liquidity')}</section>
 <section><h3>Current reading <small>Reserve</small></h3><div id="reading"></div>${btn('calculate', 'Calculate runway', 'aslink')}</section>
 <section><h3>Reserve levels</h3><div class="rungs">${coverageBands.map(([label], i) => `<button data-act="band:${i}"><i></i><span>${label}</span><small>${['120h +', '72–120h', '24–72h', '0–24h', '0h'][i]}</small></button>`).join('')}</div><div class="coverage">Reserve health <b id="health"></b></div><div class="muted">Measured against 120 hours of expenses.</div></section>
 <section id="side-plan"></section>
 <section><h3>Appendices</h3>${route('metabolism', 'I.    Creator fee ledger')}${route('market', 'II.   Token directory')}${route('ecosystem', 'III.  Ecosystem statistics')}${route('survival', 'IV.   Survival rankings')}${route('research', 'V.    Strategies & experiments')}${route('guide', 'VI.   Methods & workflow')}</section>
 <section><h3>Browse tokens</h3><div id="browse"></div></section>
 <section><h3>Verification &amp; files</h3>${btn('verify-jump', 'Verify a launch', 'aslink')}${btn('print', 'Print / save as PDF', 'aslink')}${btn('report-json', 'Download report (JSON)', 'aslink')}${btn('report-csv', 'Download launches (CSV)', 'aslink')}${btn('cite', 'Cite this report', 'aslink')}${btn('experiments', 'Open private study', 'aslink')}${out('https://solscan.io/account/' + registry, 'Public launch index')}${out(git, 'Source code on GitHub')}</section>
 <section><h3>Record totals</h3><div id="record-counts"></div></section>
 <section><h3>Official token <small>$ENZYMEMM</small></h3><div id="contract"></div></section>
 <section><h3>Wallet</h3><div id="funds">${wallet ? addr(wallet.address) : 'Connect to view your SOL and creator fees.'}</div>${btn('wallet', wallet ? 'Manage wallet' : 'Connect wallet', 'aslink')}</section>`
  settingsView()
  updateBudget()
  showIndex()
  if (wallet) balances()
}
function showReading() {
  const result = coverage(inputs.held, inputs.spend)
  const stage = result ? coverageBands[result.index][0] : 'Not calculated'
  $('#reading').innerHTML =
    `<div class="reading">${result ? result.label : 'Enter costs'}</div><div class="muted">Runway without new fees · your inputs</div>${entries(
      [
        ['Strategy', policies[chosen][0]],
        ['Reserve', result ? esc(inputs.held) + ' SOL' : '—'],
        ['Hourly cost', result ? esc(inputs.spend) + ' SOL' : '—'],
        ['Stage', stage],
      ],
    )}`
  document.querySelectorAll('.rungs button').forEach((row, i) => {
    row.classList.toggle('now', result?.index === i)
    row.classList.toggle('lit', !!result && result.index <= i)
  })
  $('#health').textContent = result ? result.health + '%' : '—'
}
function showIndex() {
  const ok = indexState === 'ready',
    list = ok ? marketRows : lastIndex,
    available = ok || list.length > 0
  const r = summary(list)
  const active = list.findIndex((x) => x.mint === id)
  if (active !== -1 && page === 'token') browseAt = active
  if (browseAt >= list.length) browseAt = 0
  const t = list[browseAt]
  $('#browse').innerHTML = t
    ? `<div class="browse">${route('token/' + t.mint + '/' + t.sig, t.name + ' · ' + t.symbol)}<span>${browseAt + 1} of ${list.length}</span></div>${list.length > 1 ? '<div class="row">' + btn('prev-token', '‹ Previous', 'aslink') + btn('next-token', 'Next ›', 'aslink') + '</div>' : ''}`
    : ok
      ? 'No confirmed launches yet. ' + route('market', 'View market')
      : indexState === 'error'
        ? 'Index unavailable. ' + route('market', 'Retry')
        : 'Reading Solana…'
  $('#record-counts').innerHTML =
    entries([
      ['Launches', available ? r.count : '—'],
      ['Creators', available ? r.creators : '—'],
      ['Last 24 hours', available ? r.day : '—'],
      ['Budget plans used', available ? r.plans : '—'],
      ['Local receipts', saved().length],
    ]) +
    '<div class="muted">Loaded records only' +
    (available && !ok ? ' · last read' : '') +
    '</div>'
}
function dataFile(name, rows) {
  const clean = (v) => {
    const s = String(v ?? '')
    return '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(clean).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
function reportRows() {
  return indexState === 'ready' ? marketRows : lastIndex
}
function cite() {
  const text =
    '@misc{enzymemm,\n  title = {EnzymeMM: Market making with creator fees},\n  author = {{EnzymeMM}},\n  url = {https://cianmanrun.github.io/metabol/},\n  note = {Accessed ' +
    new Date().toISOString().slice(0, 10) +
    ' UTC}\n}'
  show(
    'Cite this report',
    '<p>EnzymeMM. Market making with creator fees. Solana launch index.</p><code style="white-space:pre-wrap">' +
      esc(text) +
      '</code><p><a download="enzymemm.bib" href="data:text/plain;charset=utf-8,' +
      encodeURIComponent(text) +
      '">Download BibTeX</a></p>',
  )
}
function goTo(path, selector) {
  const focus = () => {
    const el = $(selector)
    if (el) {
      el.scrollIntoView({ block: 'center' })
      el.focus({ preventScroll: true })
    }
  }
  if (page === path) focus()
  else {
    window.addEventListener('hashchange', focus, { once: true })
    location.hash = '/' + (path === 'home' ? '' : path)
  }
}
function hydrateReserve() {
  if (!$('#held')) return
  for (const k of ['held', 'spend']) {
    const box = $('#' + k)
    box.value = inputs[k]
    box.oninput = measure
  }
  if (inputs.held || inputs.spend) measure()
}
function ecosystem() {
  return (
    title(
      'Ecosystem',
      'See which fee plans creators chose and how trading liquidity is distributed across EnzymeMM launches.',
      route('survival', 'View rankings', 'button'),
    ) +
    `<p class="record" id="index-label"></p><div class="stats" id="index-stats"></div><div class="split cohort"><section><div class="section"><h2>Liquidity distribution</h2></div><div id="habitat"></div><p class="caption"><i>Fig. 1.</i> Each circle opens one launch. Size scales with the square root of its leading pool’s USD liquidity. Unpriced tokens are listed separately.</p></section><section><div class="section"><h2>Plans in use</h2></div><div id="mix"></div><h2>Market coverage</h2><div id="depth"></div></section></div>
 <div class="section"><h2>Token directory</h2>${route('analytics', 'Full analytics')}</div><div id="latest">Reading Solana…</div><div id="older"></div>
 <div class="methods"><div><h2>How to read this map</h2><p>Pool liquidity is the value available to traders. A project’s reserve is SOL it sets aside for costs. Liquidity cannot tell you how many hours of reserve remain.</p></div><div><h2>Scope</h2><p>These figures cover confirmed, loaded launches. One creator can launch several tokens. Each token contributes at most one pool. Market data is read from DEX Screener.</p></div></div>`
  )
}
function survival() {
  return (
    title(
      'Survival rankings',
      'Compare launch age and observed market depth. To measure operating runway, enter your own reserve and cost below.',
      route('ecosystem', 'Ecosystem', 'button'),
    ) +
    `
 <p class="record" id="index-label"></p><div class="stats" id="index-stats"></div>
 <div class="section table-controls"><h2>Public records</h2><div class="row"><select id="rank" aria-label="Sort rankings"><option value="oldest">Oldest first</option><option value="liquidity">Pool liquidity</option><option value="volume">24h volume</option><option value="cap">Market cap</option></select>${btn('rank-csv', 'Export rankings', 'aslink')}</div></div>
 <div id="latest">Reading the index…</div><div id="older"></div><p class="caption">A mint’s age starts at its creation slot. Age alone cannot establish that a project still trades or has enough funds to operate.</p>
 ${reserveTool()}
 <section class="notes"><h2>Compare operating runway</h2><p>Save a named reading to compare reserves using your own costs. These private readings are kept in memory until you close or refresh the page. They never enter the public rankings.</p><div class="row"><input id="record-name" maxlength="40" placeholder="Project name" aria-label="Project name">${btn('save-reading', 'Add reading', 'primary')}${btn('clear-readings', 'Clear readings')}</div><div id="readings"></div></section>`
  )
}
let readings = []
function showReadings() {
  $('#readings').innerHTML = readings.length
    ? '<div class="table"><table><thead><tr><th>Project</th><th>Reserve · SOL</th><th>Cost · SOL/h</th><th>Runway</th><th>Stage</th></tr></thead><tbody>' +
      readings
        .sort((a, b) => Number(b.held) / Number(b.spend) - Number(a.held) / Number(a.spend))
        .map(
          (x) =>
            `<tr><td>${esc(x.name)}</td><td>${esc(x.held)}</td><td>${esc(x.spend)}</td><td>${x.result.label}</td><td>${coverageBands[x.result.index][0]}</td></tr>`,
        )
        .join('') +
      '</tbody></table></div>'
    : notice('No private readings added.')
}
function study() {
  return `<section class="notes" id="workbench" tabindex="-1"><div class="section"><h2>03 · What if trading stops?</h2>${btn('lab-info', 'Model assumptions', 'aslink')}</div>
 <p>Set a starting reserve and cost in the calculator above, then start a private study. Add a fee or advance the clock without income. This model changes no wallet balances and cannot list a token.</p>
 <div class="row">${btn('begin-study', 'Start from my inputs', 'primary')}<select id="lab-choose" aria-label="Saved studies"></select><label class="import-study">Import JSON<input type="file" id="load-study" accept="application/json,.json"></label></div>
 <div id="lab-content"></div></section>`
}
let studies = [],
  activeStudy,
  historyFilter = 'all',
  offset = 0,
  horizon = 192
try {
  studies = JSON.parse(localStorage.getItem('metabol:private-studies:v1') || '[]')
    .filter(validStudy)
    .slice(-12)
} catch {
  studies = []
}
activeStudy = studies.at(-1)
function addStudy(item) {
  if (!validStudy(item)) throw Error('The study does not match a verified replay.')
  if (studies.length >= 12) throw Error('Export and remove one study first. You can store up to 12.')
  studies.push(item)
  activeStudy = item
  saveStudy()
}
function saveStudy() {
  try {
    localStorage.setItem('metabol:private-studies:v1', JSON.stringify(studies))
  } catch {
    notify('Only available in this tab. Export your study to keep a copy.')
  }
  offset = 0
  drawStudy()
}
const studyMoney = (n) => units(n) + ' SOL'
function drawStudy() {
  if (!$('#lab-content')) return
  const s = activeStudy,
    menu = $('#lab-choose')
  menu.hidden = !studies.length
  menu.innerHTML = studies
    .map(
      (x, i) =>
        `<option value="${i}" ${x === s ? 'selected' : ''}>${i + 1}. ${policies[x.type][0]} · ${studyMoney(x.initial)}</option>`,
    )
    .join('')
  if (!s) {
    $('#lab-content').innerHTML =
      '<p class="caption">No private study selected. Market listings and wallet transactions are kept separate.</p>'
    return
  }
  const t = totals(s)
  $('#lab-content').innerHTML =
    `<div class="section"><h2>${types[s.type].name} · ${policies[s.type][0]}</h2><span class="muted">Private study · Hour ${s.hour}</span></div>
 <div class="stats">${stat('Reserve · SOL', units(s.balance)) + stat('Hourly spend · SOL', units(cost(s))) + stat('Estimated runway', runway(s).toFixed(1) + 'h') + stat('Stage', bands[stage(s)].label)}</div>
 <div class="split cohort"><div><div class="section"><h2>Fee income</h2></div><div class="row"><input id="study-amount" inputmode="decimal" aria-label="Fee amount" placeholder="Fee in SOL">${btn('lab-add', 'Add fee')}</div><div class="section"><h2>Time without fees</h2></div><div class="row"><input id="study-hours" type="number" min="1" max="720" placeholder="Hours" aria-label="Hours without fees">${btn('lab-advance', 'Advance time')}</div><p class="caption">Fee entries do not advance time. Each elapsed hour deducts the stage-adjusted cost.</p></div>
 <div><div class="section"><h2>Study totals</h2></div>${entries([
   ['Starting reserve', studyMoney(s.initial)],
   ['Base cost per hour', studyMoney(s.rate)],
   ['Fee inputs', studyMoney(t.input)],
   ['To reserve', studyMoney(t.reserve)],
   ['Operating costs', studyMoney(t.spend)],
   ['Liquidity budget', studyMoney(t.liquidity)],
   ['Burn budget', studyMoney(t.burn)],
 ])}</div></div>
 <div class="section"><h2>Reserve over time</h2><small>By event · SOL</small></div><div id="study-plot"></div>
 <div class="section table-controls"><h2>Event log</h2><div class="row"><select id="study-filter" aria-label="Select event type"><option value="all">All events</option><option value="in">Fees</option><option value="out">Expenses</option><option value="change">Stage changes</option></select>${btn('lab-check', 'Verify replay', 'aslink')}</div></div><div id="study-table"></div>
 <div class="section"><h2>04 · Compare all strategies</h2></div><div class="split"><div><h3>No new income</h3><label>Hours without fees · <output id="lab-duration"></output><input type="range" min="0" max="720" id="lab-range" value="${horizon}"></label><p>Start from the current balance and compare how much remains after the same period.</p><div id="study-dry"></div></div><div><h3>Replay the same history</h3><p>Start from your initial reserve. Apply every fee and expense hour in the order you recorded them.</p><div id="study-replay"></div></div></div>
 <div class="interactive row">${btn('study-json', 'Export study (JSON)')}${btn('study-csv', 'Download events (CSV)')}${btn('lab-reset', 'Reset events', 'aslink')}${btn('lab-remove', 'Remove study', 'aslink')}</div>`
  $('#study-filter').value = historyFilter
  $('#study-filter').onchange = (e) => {
    historyFilter = e.target.value
    offset = 0
    studyEvents()
  }
  $('#lab-range').oninput = (e) => {
    horizon = +e.target.value
    stress()
  }
  studyEvents()
  stress()
  $('#study-replay').innerHTML = trials(
    types.map((_, type) => {
      const run = make({ ...s, type })
      for (const e of s.events) step(run, e.input, e.tick)
      return run
    }),
  )
  const points = s.events.map((e) => e.after)
  points.unshift(s.initial)
  const top = Math.max(1, ...points)
  const xy = points.map((v, i) => [10 + (i * 780) / Math.max(1, points.length - 1), 157 - (v / top) * 132])
  const plot = $('#study-plot')
  plot.innerHTML =
    points.length < 2
      ? notice('Add a fee or advance time to plot the reserve.')
      : `<output></output><svg viewBox="0 0 800 170" role="slider" tabindex="0" aria-label="Study event" aria-valuemin="0" aria-valuemax="${points.length - 1}"><polygon points="10,157 ${xy.join(' ')} 790,157" fill="#dfede3"/><polyline points="${xy.join(' ')}" fill="none" stroke="#285638" stroke-width="2"/><circle fill="#18432e" r="5"/></svg>`
  if (points.length > 1) {
    let i = 0
    const svg = plot.querySelector('svg'),
      dot = svg.querySelector('circle')
    const inspect = (k) => {
      i = Math.max(0, Math.min(k, points.length - 1))
      dot.setAttribute('cx', xy[i][0])
      dot.setAttribute('cy', xy[i][1])
      svg.setAttribute('aria-valuenow', i)
      plot.querySelector('output').textContent =
        'Event ' + i + ' · Hour ' + (s.events[i - 1]?.hour || 0) + ' · ' + studyMoney(points[i])
    }
    inspect(points.length - 1)
    svg.onpointermove = (e) =>
      inspect(
        Math.round(
          ((((e.clientX - svg.getBoundingClientRect().left) / svg.clientWidth) * 800 - 10) *
            (points.length - 1)) /
            780,
        ),
      )
    svg.onkeydown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        inspect(i + (e.key === 'ArrowLeft' ? -1 : 1))
      }
    }
  }
}
function trials(runs) {
  const top = Math.max(1, ...runs.map((x) => x.balance))
  return runs
    .map(
      (x) =>
        `<div class="trial"><div>${types[x.type].name}<span>${units(x.balance)} SOL · ${bands[stage(x)].label}</span></div><meter min="0" max="${top}" value="${x.balance}"></meter></div>`,
    )
    .join('')
}
function stress() {
  $('#lab-duration').textContent = horizon + 'h'
  $('#study-dry').innerHTML = trials(
    types.map((_, type) => {
      const x = make({ ...activeStudy, type, initial: activeStudy.balance })
      for (let i = 0; i < horizon; i++) step(x)
      return x
    }),
  )
}
function studyEvents() {
  const s = activeStudy
  const list = s.events
    .map((e, i) => [e, i])
    .filter(
      ([e]) =>
        historyFilter === 'all' ||
        (historyFilter === 'in' && e.input) ||
        (historyFilter === 'out' && e.spend) ||
        (historyFilter === 'change' && stage(s, e.before) !== stage(s, e.after)),
    )
    .reverse()
  $('#study-table').innerHTML = list.length
    ? `<div class="table"><table><thead><tr><th>Event</th><th>Hour</th><th>Fee · SOL</th><th>Cost · SOL</th><th>Reserve · SOL</th><th>Stage</th></tr></thead><tbody>${list
        .slice(offset, offset + 8)
        .map(
          ([e, i]) =>
            `<tr><td>${btn('study-row:' + i, '#' + (i + 1), 'aslink')}</td><td>${e.hour}</td><td>${units(e.input)}</td><td>${units(e.spend)}</td><td>${units(e.after)}</td><td>${bands[stage(s, e.after)].label}</td></tr>`,
        )
        .join(
          '',
        )}</tbody></table></div><div class="pages">${offset ? btn('study-prev', 'Previous') : ''} ${Math.floor(offset / 8) + 1} / ${Math.ceil(list.length / 8)} ${offset + 8 < list.length ? btn('study-next', 'Next') : ''}</div>`
    : notice('No matching events.')
}
function studyButtons() {
  $('#lab-choose').onchange = (e) => {
    activeStudy = studies[+e.target.value]
    offset = 0
    drawStudy()
  }
  $('#load-study').onchange = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    try {
      if (f.size > 3000000) throw Error()
      const x = JSON.parse(await f.text())
      if (!validStudy(x)) throw Error()
      const clean = make({ type: x.type, initial: x.initial, rate: x.rate })
      for (const e of x.events) step(clean, e.input, e.tick)
      addStudy(clean)
    } catch {
      notify('Import failed. Check study data and available space.')
    } finally {
      e.target.value = ''
    }
  }
  drawStudy()
}

function research() {
  return (
    title(
      'Strategy research',
      'Compare the same creator fees across four plans. Use confirmed fee receipts or enter an amount you have already earned.',
      route('metabolism', 'Read fee ledger', 'button'),
    ) +
    `
 <div class="split cohort"><section id="plan-panel">${budgetChart()}</section><section class="study-text"><h2>01 · What changes?</h2><p>Reserve first keeps the most SOL on hand under normal conditions. Liquidity first puts the largest share toward a two-sided deposit. Steady keeps a fixed middle split.</p><p>Only Adaptive changes with reserve coverage. At exactly 72 hours it keeps 55%. Below that point it keeps 85% and reduces the suggested liquidity and burn budgets.</p><p>The tabs compare rules. Choosing a row does not change any previous launch.</p><div id="research-link"></div></section></div>
 <section class="reserve-study"><div class="section"><h2>02 · Compare one claim</h2></div>
 <p>Enter a SOL claim to see how many lamports each budget sets aside. This calculation never transfers funds.</p><div class="row"><input id="income" inputmode="decimal" aria-label="Creator fees in SOL" placeholder="Claimed SOL">${btn('use-claim', 'Use available fees')}${btn('use-ledger', 'Use vault inflows')}</div><div id="compare"></div></section>
 ${reserveTool()}
 ${study()}<div class="methods"><div><h2>05 · Review the assumptions</h2><p>Runway divides your designated reserve by your hourly expenses. It assumes a constant cost and no new income. Network fees, token price changes and liquidity withdrawals are not estimated.</p></div><div><h2>06 · Reproduce the calculation</h2><p>Convert each claim to integer lamports. Round liquidity and burn budgets down, then keep the remainder in reserve. Read the ${out(git + '/blob/main/src/metrics.js', 'calculation source')} or download the current report from the sidebar.</p></div></div>`
  )
}
function compareClaim() {
  if (!$('#compare')) return
  $('#research-link').innerHTML = route(
    'launch/' + chosen,
    'Launch with ' + policies[chosen][0],
    'button primary',
  )
  let n
  try {
    n = amount($('#income').value.trim())
  } catch {
    $('#compare').innerHTML = notice('Enter a positive SOL amount, up to nine decimal places.')
    return
  }
  $('#compare').innerHTML =
    '<div class="table"><table><thead><tr><th>Plan</th><th>Reserve · SOL</th><th>Liquidity · SOL</th><th>Burn budget · SOL</th></tr></thead><tbody>' +
    policies
      .map((_, i) => {
        const [name, , l, b] = policyFor(i, protective),
          lp = (n * BigInt(l)) / 100n,
          burn = (n * BigInt(b)) / 100n
        return `<tr class="${i === chosen ? 'highlight' : ''}"><td>${name}</td><td>${units(n - lp - burn)}</td><td>${units(lp)}</td><td>${units(burn)}</td></tr>`
      })
      .join('') +
    '</tbody></table></div>'
}
function metabolism() {
  return (
    title(
      'Creator fee ledger',
      'Inspect SOL balance changes in a Pump creator vault. A single creator may receive fees from more than one token.',
      route('fees', 'Claim fees', 'button primary'),
    ) +
    `
 <div class="section"><h2>Read a public creator vault</h2></div>
 <div class="row"><input id="creator" value="${esc(feeSource || wallet?.address || '')}" placeholder="Creator wallet address" aria-label="Creator public key">${btn('open-ledger', 'Read vault', 'primary')}${btn('my-vault', 'Use connected wallet')}</div>
 <p class="caption">Read-only. This ledger covers the direct SOL vault on the bonding curve. PumpSwap’s wrapped SOL account is separate. A vault inflow may also include a direct transfer or account funding.</p><p id="vault-status" role="status"></p><div id="vault-metrics"></div>
 <div class="section table-controls"><h2>Balance changes</h2><div class="row"><select id="flow" aria-label="Ledger direction"><option value="">All changes</option><option value="in">Inflows</option><option value="out">Outflows</option></select>${btn('vault-csv', 'Export CSV', 'aslink')}</div></div><div id="flow-list"></div><div id="vault-more"></div>
 <div class="methods"><div><h2>How to verify a row</h2><p>Follow its signature to Solscan, find the vault under account changes, and compare the ending balance with the starting balance. Each change is measured in lamports, then divided by one billion to display SOL.</p></div><div><h2>How to use these amounts</h2><p>Outflows can include fee collection. Neither direction proves what the creator did with those funds. ${route('research', 'Compare budgets')} to see how a given amount could be allocated.</p></div></div>`
  )
}
function visibleFlows() {
  const f = $('#flow').value
  return feeRows.filter((r) => !f || f === (r.delta > 0 ? 'in' : 'out'))
}
function ledgerView() {
  const plus = feeRows.reduce((s, x) => s + BigInt(Math.max(x.delta, 0)), 0n),
    minus = feeRows.reduce((s, x) => s - BigInt(Math.min(x.delta, 0)), 0n)
  $('#vault-metrics').innerHTML = vaultKey
    ? `<div class="stats">${stat('Vault inflows · SOL', units(plus)) + stat('Outflows · SOL', units(minus)) + stat('Net change · SOL', units(plus - minus)) + stat('Changes loaded', feeRows.length)}</div><p>Creator ${addr(feeSource)} &nbsp; / &nbsp; Vault ${addr(vaultKey)} &nbsp; / &nbsp; ${route('research', 'Compare budgets')}</p>`
    : ''
  const list = visibleFlows()
  $('#flow-list').innerHTML = list.length
    ? '<div class="table"><table><thead><tr><th>Time · UTC</th><th>Change · SOL</th><th>Ending SOL</th><th>Slot</th><th>Signature</th></tr></thead><tbody>' +
      list
        .map(
          (r) =>
            `<tr><td>${r.time ? when(r.time) : 'Unknown'}</td><td>${r.delta > 0 ? '+' : ''}${units(r.delta)}</td><td>${units(r.after)}</td><td>${r.slot}</td><td>${txlink(r.sig)}</td></tr>`,
        )
        .join('') +
      '</tbody></table></div>'
    : notice(
        vaultKey
          ? 'No matching SOL changes in the loaded transactions.'
          : 'Enter a creator address to load the ledger.',
      )
  $('#vault-more').innerHTML = vaultBefore ? btn('more-vault', 'Earlier transactions') : ''
}
async function loadLedger(more = false) {
  if (vaultBusy) return
  const creator = more ? feeSource : $('#creator').value.trim(),
    box = $('#vault-status')
  if (!address(creator)) {
    box.textContent = 'Enter a valid creator wallet address.'
    return
  }
  vaultBusy = true
  box.textContent = 'Checking Solana vault transactions…'
  try {
    const k = (await chain()).creatorAddress(creator)
    const data = await vaultChanges(k, more ? vaultBefore : undefined)
    if (!box.isConnected) return
    feeSource = creator
    vaultKey = k
    vaultBefore = data.next
    feeRows = more ? [...feeRows, ...data.rows] : data.rows
    box.textContent =
      'Read ' + data.checked + ' transaction references. Totals cover loaded balance changes only.'
    ledgerView()
  } catch (e) {
    box.textContent = 'Read failed. ' + (e.message || 'Retry later.')
  } finally {
    vaultBusy = false
  }
}

const title = (t, desc, act = '') =>
  `<div class="title"><div><div class="record">EnzymeMM &nbsp; / &nbsp; Solana mainnet</div><h1>${t}</h1><p>${desc}</p></div>${act}</div>`
const plate =
  () => `<div class="plate"><canvas id="organism" aria-label="Illustration of market activity"></canvas>
<svg class="labels" viewBox="0 0 650 480" aria-hidden="true">
<path d="M455 142L519 78H608M318 240l55 58h108M203 273l-78 82H31"/>
<g><circle cx="455" cy="142" r="4"/><circle cx="318" cy="240" r="4"/><circle cx="203" cy="273" r="4"/></g>
<text x="509" y="68">Membrane</text><text x="508" y="327">Nucleus</text><text x="10" y="345">Liquidity</text></svg>
<div class="optics">${ico('pause', 'Pause motion', 'pause')}<span></span>${ico('out', 'Zoom out', 'minus')}<output>1×</output>${ico('in', 'Zoom in', 'plus')}<span></span>${ico('expand', 'Expand view', 'expand')}</div>
<div class="scale">100 px</div></div>`

function figures() {
  return `<div class="strip"><div class="stats" id="stats">${stat('Market data', 'Loading…')}</div></div>
 <div class="experiment"><section class="specimen"><div class="section"><h2>Market activity</h2><span class="muted" id="activity-label">24-hour volume</span></div>
 ${plate()}<p class="caption"><i>Fig. 1.</i> The cell illustrates turnover. More volume relative to pool liquidity makes it move faster.</p></section>
 <section class="chartgrid"><div class="plot"><div class="section"><h2 id="pair-title">Price in USD</h2><div class="tabs">${[
   [24, '24h'],
   [72, '3d'],
   [168, '7d'],
 ]
   .map(([n, t]) => `<button data-act="range:${n}" aria-pressed="${period === n}">${t}</button>`)
   .join('')}</div></div>
 <div class="chartbody"><div class="chart" id="plot">Looking up trading pairs…</div></div><p class="caption" id="source"><i>Fig. 2.</i> Candle closes from GeckoTerminal.</p></div></section></div>`
}
const descriptions = [
  'Keep the largest share in SOL. This leaves more of each claim available for future operating costs.',
  'Keep nearly two thirds in SOL and set aside a quarter for matching liquidity.',
  'Assign the largest liquidity share. You still need matching tokens to deposit into the pool.',
  'Keep 55% in SOL at normal coverage. Below 72 hours of costs, the reserve share rises to 85%.',
]
let chosen = 3,
  protective = false,
  indexState = 'loading',
  indexRead,
  focusMode = 'budget'
function home() {
  return `<div class="record">$ENZYMEMM &nbsp; / &nbsp; Market making on Solana</div>
 <div class="intro"><div class="seal"><img src="enzymemm.png" alt="" width="78" height="78"></div><div><h1>EnzymeMM · Market Making Through Token Metabolism</h1><div class="byline">${route('market', 'Token market')} &nbsp; / &nbsp; ${route('analytics', 'Launch analytics')} &nbsp; / &nbsp; ${route('fees', 'Check creator fees')}</div><p class="question">How long can a token keep its market liquid after trading slows down?</p></div></div>
 <p class="abstract"><b>The metabolism of a token.</b> Trading generates creator fees in SOL. EnzymeMM acts like an enzyme, guiding how creators divide those fees among PumpSwap liquidity, operating reserves and an optional burn budget. When reserves cover less than 72 hours of operating costs, the adaptive plan prioritizes survival over growth by raising the recommended reserve share from 55% to 85%.</p>
 <div class="interactive"><div class="row">${route('launch', 'Launch a token', 'button primary')}${route('market', 'View market', 'button')}${route('guide', 'How it works')}</div><span class="muted">You approve each transaction.</span></div>
 <div id="home-data"></div>
 <div class="split home-budget"><section id="plan-panel"></section>${reserveTool()}</div>
 <div class="project-links">${route('ecosystem', 'Ecosystem')}<span>/</span>${route('survival', 'Survival rankings')}<span>/</span>${route('research', 'Compare strategies')}<span>/</span>${route('metabolism', 'Creator fee ledger')}</div> <div class="lower home-columns">
 <section><div class="section"><h2>How market making works</h2>${route('guide', 'Full guide')}</div>
 <ol class="steps"><li><b>Launch on pump.fun.</b> Create a SOL-paired token and choose a public fee budget. Traders buy and sell on the bonding curve.</li>
 <li><b>Claim creator fees.</b> Collect eligible SOL in your wallet. You can keep a reserve before the token graduates.</li>
 <li><b>Supply the pool.</b> Once the curve graduates, deposit SOL and matching tokens into PumpSwap. You receive LP tokens for your share.</li>
 <li><b>Manage your position.</b> The pool quotes both sides of each trade. You decide when to add or remove liquidity. A change in price can leave you with less of either asset.</li></ol></section>
 <section><div class="section"><h2>Inside the fee budget</h2>${route('fees', 'View my fees')}</div>
 <div class="destinations"><div><b>Reserve</b><span>SOL kept in your wallet to pay ongoing costs.</span></div><div><b>Liquidity</b><span>The SOL side of a deposit. Your token balance must cover the other side.</span></div><div><b>Burn</b><span>An optional budget for retiring tokens. A burn destroys tokens you hold and cannot be reversed.</span></div></div>
 <p class="caption"><i>Control.</i> The launch records your chosen plan. Approve each action in your wallet, or authorize a separate runner for fee claims and deposits.</p>
 <div class="row">${route('liquidity', 'Manage liquidity', 'button')}${route('automation', 'Automate liquidity')}${route('activity', 'Verify a transaction')}</div></section></div>
 <section class="notes lab-intro"><div><h2>What if trading stops?</h2><p>Compare how four strategies handle the same fees. Track the reserve hour by hour, stop income for up to 30 days, then replay the recovery.</p></div><div class="row">${btn('experiments', 'Run a reserve study', 'primary')}${route('research', 'Compare strategies')}</div></section>
 <section class="home-log"><div class="section"><h2>Latest EnzymeMM launches</h2>${route('market', 'View market')}</div><div id="latest">Reading the public index…</div>
 <div class="row">${route('analytics', 'Compare projects')}${route('activity', 'Launch history')}${out('https://solscan.io/account/' + registry, 'Solana index')}</div></section>
 <section class="notes"><h2>Reading the records</h2>
 <details><summary>How do I check what a creator chose?</summary><p>Open a token in Market. Its receipt links to the mint, creator, budget and creation transaction. Paste a signature into ${route('activity', 'Activity')} to independently read it from Solana.</p></details>
 <details><summary>Does a budget prove that tokens were burned or liquidity was added?</summary><p>No. It records the creator’s intention at launch. A completed burn or deposit has its own successful transaction. Check the mint, amounts and wallet changes in that receipt.</p></details>
 <details><summary>Why might fees and volume move differently?</summary><p>Market volume belongs to a trading pair. Creator fees are read from the connected wallet’s eligible Pump vaults and can span multiple tokens. Claiming fees reduces that available balance.</p></details>
 <details><summary>What happens before a pool exists?</summary><p>The token can trade on its pump.fun bonding curve. The token page shows the curve account and stage. A price chart needs an indexed trading pair and enough price history.</p></details></section>`
}
function budgetChart() {
  return `<div class="section"><h2>Creator fee allocation</h2><div class="regimes"><button data-act="regime:0" aria-pressed="${!protective}">72h or more</button><button data-act="regime:1" aria-pressed="${protective}">Below 72h</button></div></div>
 <div class="comparison"><div class="keyline"><span>Reserve</span><span>Liquidity</span><span>Burn</span></div>${policies
   .map((_, i) => {
     const [name, r, l, b] = policyFor(i, protective)
     return `<button class="policy-row" data-act="policy:${i}" aria-pressed="${i === chosen}"><span>${name}</span><span class="budgetbar">${[r, l, b].map((n) => `<i style="width:${n}%"></i>`).join('')}</span><span class="nums">${r} / ${l} / ${b}</span></button>`
   })
   .join(
     '',
   )}<div id="policy-note" aria-live="polite"><b>${policies[chosen][0]}.</b> ${descriptions[chosen]}</div></div>
 <p class="caption"><i>Budget.</i> Select a plan. Compare its percentages above and below 72 hours of costs.</p>`
}
function updateBudget() {
  const panel = $('#plan-panel')
  if (panel && page === 'home') {
    panel.innerHTML = budgetChart()
    const [name, r, l, b] = policyFor(chosen, protective)
    if ($('#runway-box')) {
      refreshArea()
      $('#activity-label').textContent = name
      const labels = $('.plate .labels').querySelectorAll('text')
      ;[r, l, b].forEach((n, i) => (labels[i].textContent = ['Reserve ', 'Pool ', 'Burn '][i] + n + '%'))
      anim?.setHealth(r / 100)
    }
  }
  if (page === 'research' && panel) {
    panel.innerHTML = budgetChart()
    compareClaim()
  }
  if ($('#plan-card'))
    $('#plan-card').innerHTML =
      '<h3>' +
      types[chosen].name +
      ' · ' +
      policies[chosen][0] +
      '</h3><p>' +
      descriptions[chosen] +
      '</p>' +
      entries(
        policyFor(chosen, protective)
          .slice(1)
          .map((v, i) => [['Reserve', 'Liquidity', 'Burn budget'][i], v + '%']),
      )
  showReading()
  if ($('#side-plan')) {
    const [name, r, l, b] = policyFor(chosen, protective)
    $('#side-plan').innerHTML =
      `<h3>Next fee allocation <small>${name}</small></h3><div class="allocation">${[r, l, b].map((n) => `<i style="width:${n}%"></i>`).join('')}</div><div class="splitkey">${['Reserve', 'Liquidity', 'Burn'].map((t, i) => `<span>${t}<b>${[r, l, b][i]}%</b></span>`).join('')}</div>${route('launch/' + chosen, 'Launch with this plan')}${route('fees/' + chosen, 'Apply to available fees')}`
  }
}
function indexStats() {
  const el = $('#index-stats')
  if (!el) return
  const { creators, day, count, plans } = summary(marketRows)
  const value = (n) =>
    indexState === 'ready' ? String(n) : indexState === 'loading' ? 'Reading…' : 'Unavailable'
  if (page === 'home') {
    if (areaMode === 'launches') refreshArea()
    el.innerHTML =
      stat(nextPage ? 'Launches in view' : 'Confirmed launches', value(count)) +
      stat('Fee strategies', String(policies.length)) +
      stat('Adaptive threshold', '72 <em>hours</em>') +
      stat('EnzymeMM launch fee', '0 <em>SOL</em>')
  } else
    el.innerHTML =
      stat('Confirmed launches', value(count)) +
      stat('Unique creators', value(creators)) +
      stat('Launched in 24h', value(day)) +
      stat('Fee plans in use', value(plans) + ' <em>/ 4</em>')
  $('#index-label').textContent =
    indexState === 'ready'
      ? (nextPage ? 'EnzymeMM · Latest loaded records' : 'EnzymeMM launch index') + ' · ' + when(indexRead)
      : indexState === 'loading'
        ? 'EnzymeMM · Reading Solana launch records'
        : 'EnzymeMM · Launch index unavailable'
}
let areaMode = 'reserve',
  areaDays = 7
function areaPanel() {
  return `<section id="runway-box"><div class="section"><div class="regimes area-mode" role="group" aria-label="Project chart">
 <button data-act="area:reserve">Reserve runway</button><button data-act="area:launches">Launches</button></div>
 <div class="regimes" role="group" aria-label="Chart period">${[1, 3, 7, 14].map((d) => `<button data-act="window:${d}">${d}D</button>`).join('')}</div></div>
 <div id="runway-area"></div><p class="caption" id="area-caption"></p></section>`
}
function refreshArea() {
  const host = $('#runway-area')
  if (!host) return
  const note = $('#area-caption')
  for (const el of $('#runway-box').querySelectorAll('button[data-act]')) {
    el.setAttribute('aria-pressed', ['window:' + areaDays, 'area:' + areaMode].includes(el.dataset.act))
  }
  if (areaMode === 'launches') {
    note.innerHTML =
      '<i>Fig. 2.</i> Cumulative launches in the loaded Solana records. ' + route('market', 'View market')
    if (indexState !== 'ready') {
      host.innerHTML = notice(
        indexState === 'loading'
          ? 'Reading the launch index…'
          : 'Index unavailable. Try refreshing the page.',
      )
      return
    }
    const rows = launchSeries(marketRows, indexRead, areaDays)
    const dated = marketRows.filter((x) => Number.isFinite(x.time)).length
    if (nextPage || dated !== marketRows.length)
      note.innerHTML += '. Only loaded, dated launches are counted.'
    if (!dated && (marketRows.length || nextPage)) {
      host.innerHTML = notice('No dated launches in the loaded records.')
      return
    }
    drawArea(host, { rows }, areaDays)
    return
  }
  note.innerHTML =
    '<i>Fig. 2.</i> With no new fees, spending falls as reserves run low. ' +
    btn('calculate', 'Use my costs', 'aslink')
  try {
    const series = reserveSeries(inputs, chosen, protective, areaDays)
    drawArea(host, series, areaDays)
  } catch {
    host.innerHTML = notice('Enter a reserve and a positive hourly cost in SOL to plot your runway.')
  }
}
function renderOverview() {
  if (page !== 'home') return
  ++plotKey
  ++chartSeq
  liveMint = ''
  activePair = null
  anim?.stop()
  zoom = 1
  document.body.classList.remove('expanded')
  const live = !!official && focusMode === 'market'
  $('#home-data').innerHTML =
    `<div class="overview-top"><div class="record" id="${live ? 'market-label' : 'index-label'}"></div>${official ? btn('switch-home', live ? 'Compare budgets' : 'Official token chart', 'aslink') : ''}</div>` +
    (live
      ? figures()
      : `<div class="strip"><div id="index-stats" class="stats"></div></div>
 <div class="experiment"><section class="specimen"><div class="section"><h2>EnzymeMM’s fee model</h2><span class="muted" id="activity-label"></span></div>${plate()}<p class="caption"><i>Fig. 1.</i> The cell illustrates your fee budget. Its outline grows with the reserve share.</p></section>${areaPanel()}</div>`)
  anim = cell($('#organism'), 0)
  if (live) {
    marketData(official)
    updateBudget()
  } else {
    $('#organism').setAttribute('aria-label', 'Illustration of the selected fee budget')
    indexStats()
    updateBudget()
  }
}
function reserveTool() {
  return `<section class="reserve-study"><div class="section"><h2>How long will my reserve last?</h2>${route('fees/3', 'Adaptive plan')}</div>
 <div class="split"><div><p>Use the SOL you have set aside and your actual hourly expenses. Coverage measures how long those funds would last without new fees.</p>
 <div class="fields"><label>Reserve · SOL<input id="held" inputmode="decimal" placeholder="Available SOL"></label><label>Hourly cost · SOL<input id="spend" inputmode="decimal" placeholder="Cost per hour"></label></div>
 <div class="row">${btn('wallet-reserve', 'Use wallet balance')}${btn('clear-reserve', 'Clear', 'aslink')}</div>
 <p class="caption">Your numbers stay in this tab. Wallet balance includes funds you may need for other purposes.</p></div>
 <div><div class="reading" id="coverage-time" aria-live="polite">Reserve ÷ hourly cost</div>
 <div id="coverage-list">${coverageBands.map(([label, limit]) => `<div><span>${label}</span><span>${limit}</span></div>`).join('')}</div>
 <p id="coverage-guide">Only Adaptive changes its budget at the 72-hour threshold. The other levels help you interpret coverage.</p></div></div></section>`
}
function measure() {
  inputs = { held: $('#held').value.trim(), spend: $('#spend').value.trim() }
  const result = coverage(inputs.held, inputs.spend)
  protective = !!result && result.index >= 2
  updateBudget()
  $('#coverage-time').textContent = result
    ? result.label
    : $('#held').value && $('#spend').value
      ? 'Check both amounts'
      : 'Reserve ÷ hourly cost'
  $('#coverage-list')
    .querySelectorAll('div')
    .forEach((row, i) => row.classList.toggle('hit', result?.index === i))
  $('#coverage-guide').textContent = result
    ? coverageBands[result.index][2] +
      ' Adaptive budget · ' +
      policyFor(3, result.index >= 2)
        .slice(1)
        .join(' / ') +
      '.'
    : 'Only Adaptive changes its budget at the 72-hour threshold. The other levels help you interpret coverage.'
}
function analytics() {
  return (
    title(
      'Launch analytics',
      'Compare tokens created through EnzymeMM. Each record links to its original Solana transaction.',
      btn('reload', 'Refresh'),
    ) +
    `
 <p class="record" id="index-label"></p><div class="stats" id="index-stats"></div>
 <div class="split cohort"><section><div class="section"><h2>Budgets chosen at launch</h2></div><div id="mix"></div><p class="caption">Counts come from each launch instruction. Each bar shows the share of launches using that plan.</p></section>
 <section><div class="section"><h2>Market coverage</h2></div><div id="depth"></div><p class="caption">Market figures use the highest-liquidity indexed pair per mint. A missing quote stays unavailable until the provider returns data.</p></section></div>
 <div class="section table-controls"><h2>Project rankings</h2><div class="row"><select id="rank" aria-label="Rank projects"><option value="liquidity">Pool liquidity</option><option value="volume">24h volume</option><option value="cap">Market cap</option><option value="oldest">Oldest first</option></select>${btn('export', 'Download JSON', 'aslink')}</div></div>
 <div id="latest">Reading the launch index…</div><div id="older"></div><div class="methods"><div><h2>What gets counted?</h2><p>We read successful Pump creation transactions with the EnzymeMM budget tag. Each distinct mint counts once. One wallet can launch several tokens. A creator is a wallet, not a verified individual.</p></div><div><h2>How far back does this go?</h2><p>Each request scans up to 12 indexed transactions. Load earlier launches to extend the report. All figures and rankings use the same loaded records. Age measures time since launch, not solvency or continuous trading.</p></div></div>`
  )
}
function drawReport() {
  indexStats()
  const ready = indexState === 'ready',
    rows = marketRows,
    indexed = rows.filter((x) => x.pair)
  if ($('#mix')) {
    $('#mix').innerHTML = policies
      .map(([name], i) => {
        const n = rows.filter((x) => x.plan === i).length,
          percent = rows.length ? (100 * n) / rows.length : 0
        return `<div class="mixrow"><b>${name}</b><span><i style="width:${percent}%"></i></span><small>${ready ? n : '—'}${rows.length ? ' · ' + percent.toFixed(0) + '%' : ''}</small></div>`
      })
      .join('')
    const sum = (get) => {
      const vals = indexed.map(get).filter(Number.isFinite)
      return vals.length
        ? money(
            vals.reduce((a, b) => a + b, 0),
            0,
          ) +
            ' (' +
            vals.length +
            ')'
        : '—'
    }
    $('#depth').innerHTML = entries([
      [
        'Mints with a quote',
        !ready ? '—' : rows.some((x) => !x.quoteRead) ? 'Checking…' : indexed.length + ' / ' + rows.length,
      ],
      ['Pool liquidity (pairs)', sum((x) => x.pair.liquidity?.usd)],
      ['24h volume (pairs)', sum((x) => x.pair.volume?.h24)],
      [
        'Oldest launch',
        rows.filter((x) => x.time).length
          ? when(Math.min(...rows.map((x) => x.time || Infinity))).slice(0, 10)
          : '—',
      ],
    ])
  }
  if (page === 'ecosystem') {
    const rated = indexed.filter((x) => Number.isFinite(x.pair?.liquidity?.usd))
    const max = Math.max(1, ...rated.map((x) => x.pair.liquidity.usd))
    $('#habitat').innerHTML =
      (rated.length
        ? '<div class="habitat">' +
          rated
            .map(
              (x) =>
                `<a style="--r:${78 + Math.round(70 * Math.sqrt(x.pair.liquidity.usd / max))}px" href="#/token/${x.mint}/${x.sig}"><b>${esc(x.symbol)}</b><span>${money(x.pair.liquidity.usd, 0)}</span></a>`,
            )
            .join('') +
          '</div>'
        : notice(
            rows.length
              ? 'No priced pools in the loaded records.'
              : 'The map fills as EnzymeMM tokens launch and acquire liquidity.',
          )) +
      '<p class="muted">Without a liquidity reading · ' +
      (rows.length - rated.length) +
      '</p>'
    renderRows()
    return
  }
  const ordered = rankRows(rows, $('#rank').value)
  $('#latest').innerHTML = !ready
    ? notice('Reading the launch index…')
    : !ordered.length
      ? notice('No confirmed launches in these records.') + route('launch', 'Launch a token')
      : `<div class="table"><table><thead><tr><th>Token</th><th>Age</th><th>Budget</th><th>Pool liquidity</th><th>24h volume</th><th>Market cap</th><th>Receipt</th></tr></thead><tbody>${ordered.map((x) => `<tr><td>${route('token/' + x.mint + '/' + x.sig, x.symbol)} · ${short(x.mint)}</td><td>${x.time ? Math.max(0, Math.floor((Date.now() / 1000 - x.time) / 86400)) + 'd' : '—'}</td><td>${policies[x.plan][0]}</td><td>${money(x.pair?.liquidity?.usd, 0)}</td><td>${money(x.pair?.volume?.h24, 0)}</td><td>${money(x.pair?.marketCap, 0)}</td><td>${txlink(x.sig)}</td></tr>`).join('')}</tbody></table></div>`
}

let activePair
async function marketData(mint) {
  const tick = ++plotKey,
    ver = version
  const fresh = liveMint !== mint
  liveMint = mint
  $('#market-label').textContent =
    (page === 'home' ? '$ENZYMEMM · Official token · ' : 'Trading data · ') + mint
  if (fresh) {
    chartSeq++
    activePair = null
    $('#stats').innerHTML = stat('Market data', 'Loading…')
    $('#plot').textContent = 'Looking up trading pairs…'
    $('#pair-title').textContent = 'Price in USD'
    anim?.setHealth(0)
    $('#activity-label').textContent = 'Awaiting data'
    $('#source').textContent = 'DEX Screener · GeckoTerminal'
  }
  try {
    const p = await pairFor(mint)
    if (ver !== version || tick !== plotKey) return
    if (!p) {
      chartSeq++
      activePair = null
      anim?.setHealth(0)
      $('#activity-label').textContent = 'Turnover unavailable'
      $('#stats').innerHTML = stat('Market data', 'No indexed pair')
      $('#pair-title').textContent = 'Awaiting first indexed pair'
      $('#source').innerHTML = pump(mint) + ' · ' + route('token/' + mint, 'Token details')
      $('#plot').innerHTML = notice('No indexed trading pair yet. Check the bonding curve on pump.fun.')
      return
    }
    activePair = p
    const ratio = p.liquidity?.usd > 0 && p.volume?.h24 != null ? p.volume.h24 / p.liquidity.usd : null
    anim?.setHealth(ratio == null ? 0 : Math.min(1, Math.log10(1 + ratio)))
    $('#activity-label').textContent =
      ratio == null ? 'Turnover unavailable' : ratio.toFixed(2) + '× daily turnover'
    $('#stats').innerHTML =
      stat('Price · USD', money(p.priceUsd, 6)) +
      stat('24h volume', money(p.volume?.h24, 0)) +
      stat('Pool liquidity', money(p.liquidity?.usd, 0)) +
      stat('Market cap', money(p.marketCap, 0))
    $('#pair-title').textContent = p.baseToken.symbol + ' / ' + p.quoteToken.symbol
    $('#source').innerHTML =
      `<i>Fig. 2.</i> USD closes · ${out('https://www.geckoterminal.com/solana/pools/' + p.pairAddress, 'GeckoTerminal')} · ${out('https://dexscreener.com/solana/' + p.pairAddress, 'DEX Screener')} · ${new Date().toISOString().slice(11, 19)} UTC`
    await plot()
  } catch (e) {
    if (ver === version && tick === plotKey) {
      $('#stats').innerHTML = stat('Market data', 'Unavailable')
      $('#plot').innerHTML = notice('Market provider unavailable.') + btn('reload', 'Retry')
      $('#source').textContent = 'Quote refresh failed. Previous data may be stale.'
    }
  }
}
let chartSeq = 0
async function plot() {
  const pair = activePair,
    el = $('#plot'),
    seq = ++chartSeq
  if (!pair || !el) return
  document
    .querySelectorAll('.tabs button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.act === 'range:' + period))
  try {
    const rows = await candles(pair.pairAddress, period)
    if (seq !== chartSeq || !el.isConnected || pair !== activePair) return
    if (rows.length < 2) {
      el.innerHTML = notice('Waiting for more price history.')
      return
    }
    const v = rows.map((r) => r[4]),
      min = Math.min(...v),
      hi = Math.max(...v),
      span = hi - min || 1
    const pts = v.map((n, i) => [10 + (435 * i) / (v.length - 1), 225 - (197 * (n - min)) / span])
    el.innerHTML = `<output></output><svg viewBox="0 0 550 255" tabindex="0" role="slider" aria-label="USD close" aria-valuemin="0" aria-valuemax="${v.length - 1}">${[0, 0.25, 0.5, 0.75, 1].map((t) => `<path d="M10 ${225 - 197 * t}h435" stroke="#c1cfc6" stroke-dasharray="2 4"/><text x="454" y="${229 - 197 * t}" font-size="11">${money(min + span * t, 5)}</text>`).join('')}<polygon points="10,225 ${pts.join(' ')} 445,225" fill="#cfead9" opacity=".58"/><polyline points="${pts.join(' ')}" stroke="#1b271f" stroke-width="1.7" fill="none"/><circle fill="#408e5c" r="4"/>${[0, 0.5, 1].map((t) => `<text x="${10 + t * 435}" y="246" text-anchor="${t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}" font-size="11">${when(rows[Math.round(t * (v.length - 1))][0]).slice(5, 16)}</text>`).join('')}</svg>`
    let i = 0
    const svg = el.querySelector('svg')
    function set(n) {
      i = Math.min(v.length - 1, Math.max(0, n))
      const c = svg.querySelector('circle')
      c.setAttribute('cx', pts[i][0])
      c.setAttribute('cy', pts[i][1])
      svg.setAttribute('aria-valuenow', i)
      el.querySelector('output').textContent = when(rows[i][0]).slice(5, 16) + ' UTC · ' + money(v[i], 6)
    }
    set(v.length - 1)
    svg.onpointermove = (e) =>
      set(
        Math.round(
          ((((e.clientX - svg.getBoundingClientRect().left) / svg.clientWidth) * 550 - 10) / 435) *
            (v.length - 1),
        ),
      )
    svg.onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        set(i + (e.key === 'ArrowLeft' ? -1 : 1))
      }
    }
  } catch {
    if (el.isConnected && seq === chartSeq)
      el.innerHTML =
        notice('Price history is unavailable from GeckoTerminal.') + btn('retry-chart', 'Try again')
  }
}
function market() {
  return (
    title(
      'Market',
      'Tokens launched through EnzymeMM on Solana. Select a token to view its market, creator and transaction.',
      route('launch', 'Launch a token', 'button primary'),
    ) +
    `
 <div class="filters"><input id="search" type="search" aria-label="Find a token" placeholder="Name, ticker or mint"><select id="scope" aria-label="Filter launches"><option value="">All launches</option><option value="mine">My launches</option></select><select id="plan-filter" aria-label="Fee budget"><option value="">All budgets</option>${policies.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select><select id="order" aria-label="Sort launches"><option value="slot">Newest first</option><option value="marketCap">Market cap</option><option value="volume">24h volume</option></select>${btn('reload', 'Refresh')}</div><div id="latest">Reading confirmed transactions…</div><div id="older"></div>
 <h2>Look up any Solana token</h2><p>External tokens open separately and stay out of the EnzymeMM launch list.</p><form id="lookup" class="row"><input name="mint" placeholder="Paste a token address" required aria-label="Token mint"><button class="button">View token</button></form>`
  )
}
function renderRows() {
  const box = $('#latest')
  if (!box) return
  const q = $('#search')?.value.trim().toLowerCase() || '',
    mine = $('#scope')?.value === 'mine',
    order = $('#order')?.value || 'slot'
  if (mine && !wallet) {
    box.innerHTML = notice('Connect your wallet to filter by creator.') + btn('wallet', 'Connect wallet')
    return
  }
  const filtered = marketRows.filter(
    (x) =>
      (!mine || x.creator === wallet.address) &&
      (!$('#plan-filter')?.value || x.plan === Number($('#plan-filter').value)) &&
      [x.name, x.symbol, x.mint].some((v) => v.toLowerCase().includes(q)),
  )
  const value = (x) =>
    order === 'slot' ? x.slot : order === 'volume' ? x.pair?.volume?.h24 : x.pair?.marketCap
  filtered.sort((a, b) => (value(b) ?? -1) - (value(a) ?? -1))
  if (!filtered.length) {
    box.innerHTML =
      notice(
        marketRows.length || nextPage
          ? 'No matching launches in these records.'
          : 'No confirmed EnzymeMM launches yet.',
      ) + route('launch', 'Launch a token')
    return
  }
  box.innerHTML =
    '<div class="species">' +
    filtered
      .slice(0, page === 'home' ? 4 : filtered.length)
      .map(
        (x) =>
          `<article><a class="ident" href="#/token/${x.mint}/${x.sig}"><b class="stamp">${esc(x.symbol.slice(0, 2))}</b><span>${esc(x.name)}<small>${esc(x.symbol)} · ${short(x.mint)}</small></span></a>${
            page === 'home'
              ? '<span>' + esc(policies[x.plan][0]) + '</span>'
              : entries([
                  ['Market cap', money(x.pair?.marketCap, 0)],
                  ['24h volume', money(x.pair?.volume?.h24, 0)],
                  ['Budget', policies[x.plan][0]],
                ])
          }${route('token/' + x.mint + '/' + x.sig, 'View token')}</article>`,
      )
      .join('') +
    '</div>'
  box.querySelectorAll('.ident .stamp').forEach((el, i) => displayArtwork(el, filtered[i]))
}
let reading = 0
async function loadRows(older = false) {
  const v = version,
    n = ++reading
  try {
    const data = await listings(older ? nextPage : undefined)
    if (version !== v || reading !== n) return
    marketRows = older
      ? [...marketRows, ...data.items.filter((x) => !marketRows.some((y) => y.mint === x.mint))]
      : data.items
    nextPage = data.next
    if ($('#older')) $('#older').innerHTML = nextPage ? btn('older', 'Load earlier launches') : ''
    indexState = 'ready'
    indexRead = Math.floor(Date.now() / 1000)
    lastIndex = marketRows
    showIndex()
    if (['analytics', 'survival', 'ecosystem'].includes(page)) drawReport()
    else if (page === 'activity') renderActivity()
    else {
      renderRows()
      indexStats()
    }
    if (['market', 'analytics', 'survival', 'ecosystem'].includes(page) && data.items.length) {
      const pairs = await json(
        'https://api.dexscreener.com/tokens/v1/solana/' + data.items.map((x) => x.mint).join(','),
      ).catch(() => [])
      if (version !== v || reading !== n) return
      for (const item of data.items) {
        item.quoteRead = true
        item.pair = pairs
          .filter((x) => x.baseToken.address === item.mint)
          .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0]
      }
      lastIndex = marketRows
      showIndex()
      if (['analytics', 'survival', 'ecosystem'].includes(page)) drawReport()
      else renderRows()
    }
  } catch (e) {
    if (v === version && n === reading) {
      indexState = 'error'
      showIndex()
      indexStats()
      if (page === 'analytics') {
        $('#mix').textContent = 'Index unavailable'
        $('#depth').textContent = 'Index unavailable'
      }
      if ($('#latest'))
        $('#latest').innerHTML =
          notice('The mainnet launch index could not be read.') + btn('reload', 'Retry')
    }
  }
}
function activity() {
  return (
    title(
      'Activity',
      'Review confirmed launches and check wallet receipts on Solscan.',
      btn('reload', 'Refresh'),
    ) +
    `<h2>Public launch history</h2><div id="latest">Reading the launch index…</div><div id="older"></div><h2>Your transaction receipts</h2><p>Signatures submitted from this browser. Check the on-chain status before retrying a transaction.</p><div id="personal"></div><h2>Verify a launch</h2><form id="verify" class="row"><input name="signature" placeholder="Solana transaction signature" required aria-label="Signature"><button class="button">Verify launch</button></form><div id="result"></div>`
  )
}
function renderActivity() {
  $('#latest').innerHTML = marketRows.length
    ? `<div class="table"><table><thead><tr><th>Time · UTC</th><th>Token</th><th>Creator</th><th>Slot</th><th>Transaction</th></tr></thead><tbody>${marketRows.map((x) => `<tr><td>${x.time ? when(x.time) : 'Unknown'}</td><td>${route('token/' + x.mint + '/' + x.sig, x.symbol)}</td><td>${addr(x.creator)}</td><td>${x.slot}</td><td>${txlink(x.sig)}</td></tr>`).join('')}</tbody></table></div>${btn('export', 'Download records', 'aslink')}`
    : notice('No confirmed launch records in this range.')
}
function saved() {
  try {
    return JSON.parse(localStorage.getItem('metabol.mainnet.receipts') || '[]')
      .filter((x) => /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(x.sig))
      .slice(0, 80)
  } catch {
    return []
  }
}
function remember(r) {
  try {
    localStorage.setItem('metabol.mainnet.receipts', JSON.stringify([r, ...saved()].slice(0, 80)))
  } catch {}
}
async function personal() {
  const rows = saved(),
    box = $('#personal')
  if (!rows.length) {
    box.innerHTML = notice('No submissions from this browser.')
    return
  }
  const statuses = await rpc('getSignatureStatuses', [
    rows.map((x) => x.sig),
    { searchTransactionHistory: true },
  ]).catch(() => null)
  box.innerHTML = rows
    .map((x, i) => {
      const r = statuses?.value?.[i]
      return `<p>${esc(x.action)} · ${r ? (r.err ? 'Failed' : esc(r.confirmationStatus)) : 'Status unavailable'} · ${txlink(x.sig)}</p>`
    })
    .join('')
}
function token(mint) {
  return (
    title('Token details', 'Solana mainnet · ' + mint) +
    `<div id="info">Reading token records…</div><div class="interactive"><div class="row">${pump(mint)}${out('https://solscan.io/token/' + mint, 'Solscan')}${route('liquidity/' + mint, 'Manage liquidity', 'button')}${route('automation/' + mint, 'Automate liquidity')}${btn('copy-token', 'Copy address')}</div></div><div id="market-label" class="record"></div>${figures()}<div class="split"><section><h2>Launch record</h2><div id="proof">Looking up launch…</div></section><section><h2>Bonding curve</h2><div id="curve">Reading Pump accounts…</div></section></div>`
  )
}
async function tokenInfo(mint, sig) {
  const v = version
  const proof = $('#proof'),
    curve = $('#curve')
  ;(async () => {
    try {
      const x = await (await chain()).curve(mint)
      curve.innerHTML = x
        ? entries([
            ['Creator', addr(x.creator)],
            ['Curve account', addr(x.curve)],
            ['Stage', x.complete ? 'Complete' : 'Trading on curve'],
            ['Real SOL reserves', x.sol === null ? 'Non-SOL quote' : esc(x.sol) + ' SOL'],
          ])
        : notice('No Pump bonding curve found.')
    } catch (e) {
      curve.innerHTML = notice('Unable to read the curve.') + btn('reload', 'Retry')
    }
  })()
  try {
    const x = sig && /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(sig) ? await receipt(sig) : null
    if (v !== version) return
    if (x && x.mint === mint) {
      const heading = $('h1')
      heading.textContent = x.name + ' · ' + x.symbol
      const slot = document.createElement('span')
      heading.prepend(slot)
      displayArtwork(slot, x, 44)
      $('#info').textContent = 'Confirmed EnzymeMM launch · ' + policies[x.plan][0] + ' budget'
      proof.innerHTML =
        entries([
          ['Created', x.time ? when(x.time) : 'Unknown'],
          ['Slot', x.slot],
          ['Creator', addr(x.creator)],
          ['Transaction', txlink(x.sig)],
          ['Metadata', /^https:\/\//.test(x.uri) ? out(x.uri, 'Open JSON') : 'Unavailable'],
        ]) + route('fees/' + x.plan, 'View fee budget')
    } else {
      $('#info').textContent = 'Address lookup · No verified EnzymeMM receipt supplied'
      proof.innerHTML = route('activity', 'Verify a launch transaction')
    }
  } catch {
    if (v === version) {
      $('#info').textContent = 'Launch could not be verified.'
      proof.innerHTML = btn('reload', 'Retry')
    }
  }
}
function plans(selected = 3) {
  return policies
    .map(
      ([name, res, lp, burn], i) =>
        `<option value="${i}" ${i === selected ? 'selected' : ''}>${name} · ${res} / ${lp} / ${burn}</option>`,
    )
    .join('')
}
function launch() {
  return (
    title(
      'Launch a token',
      'Create a SOL-paired token on pump.fun. Your wallet is the creator and pays the network fees and account rent.',
    ) +
    `
 <form id="launch" class="split creation"><section><h2>1. Token details</h2>
 <div class="fields"><label>Token name<input name="name" required maxlength="32" placeholder="Up to 32 bytes"></label><label>Ticker<input name="symbol" required pattern="[A-Za-z0-9]{1,10}" maxlength="10" placeholder="Up to 10 characters"></label></div>
 <label>Metadata<select id="mode"><option value="upload">Upload artwork and description</option><option value="uri">Use a published JSON file</option></select></label>
 <div id="files"><label class="upload"><span id="filename">Choose artwork · PNG, JPEG or WebP</span><input name="file" type="file" accept="image/png,image/jpeg,image/webp" required></label>
 <label>Description<textarea name="description" rows="3" maxlength="700" placeholder="What does the project do?"></textarea></label>
 <div class="fields"><label>Website <small>Optional</small><input name="website" type="url" maxlength="160" placeholder="https://"></label><label>X <small>Optional</small><input name="twitter" type="url" maxlength="120" placeholder="https://x.com/"></label></div>
 <p class="muted">Artwork is resized to a square. Two wallet messages publish the image and metadata to Arweave before the launch transaction. Uploaded files can remain public even if you cancel.</p></div>
 <label id="hosted" hidden>Metadata JSON URL<input name="uri" type="url" placeholder="https://" maxlength="200" disabled><small>Use publicly readable HTTPS metadata with the same name and ticker.</small></label>
 <h2>2. Choose a fee budget</h2>
 <label>Reserve / Liquidity / Burn (%)<select name="plan">${plans(/^[0-3]$/.test(id) ? Number(id) : 3)}</select></label><p>This public plan suggests how to use creator fees. You keep control of the funds. Adaptive increases the reserve share when SOL covers less than 72 hours of expenses.</p><div id="plan-card"></div><details class="launch-costs"><summary>Optional reserve &amp; operating costs</summary><p class="muted">For your private calculation only. These values are not published or spent.</p>${reserveTool()}</details></section>
 <section class="review"><h2>3. Review your launch</h2><div class="ident"><img id="art" src="enzymemm.png" width="55" height="55" alt=""><b id="namePreview">Your token</b></div>
 ${entries([
   ['Network', 'Solana mainnet'],
   ['Market', 'pump.fun · SOL'],
   ['First buy', 'None'],
   ['Creator', wallet ? addr(wallet.address) : 'Connect a wallet'],
   ['EnzymeMM fee', '0 SOL'],
   ['Creator fees', 'Paid to the creator'],
 ])}
 <p>After the curve completes, you can provide liquidity on PumpSwap. For automation, use a dedicated creator wallet from the start. Trading, fee income and graduation are not guaranteed.</p>
 <p>Check all details. The mint and public metadata reference are permanent.</p>
 <button class="button primary" id="prepare">${wallet ? 'Review launch' : 'Connect wallet'}</button><p class="feedback" role="status"></p></section></form>`
  )
}
function fees() {
  const plan = /^[0-3]$/.test(id) ? Number(id) : 3
  return (
    title(
      'Creator fees',
      'Read and claim direct SOL fees associated with your connected creator wallet across pump.fun and PumpSwap.',
    ) +
    `
 <div class="split"><section><h2>Available to claim</h2><div id="rewards">${wallet ? 'Looking up vaults…' : notice('Connect the wallet you used to launch.')}</div>
 ${wallet ? btn('claim', 'Review fee claim', 'primary') + ' ' + btn('reload', 'Refresh') : btn('wallet', 'Connect wallet', 'primary')}<p>Balances can include several tokens. This balance excludes fee-sharing accounts and other quote currencies.</p><p>Expecting a fee from a particular mint? ${route('automation', 'Look up the fee recipient')} and review a claim for a single-recipient configuration.</p>
 <h2>What happens after a claim?</h2><p>SOL goes to your wallet. You can keep it there, pair it with tokens for liquidity, or buy tokens separately and burn them. A claim does not spend your SOL budget.</p>${route('liquidity', 'Manage liquidity', 'button')} &nbsp; ${route('automation', 'Automate liquidity')}</section>
 <section><h2>Plan this claim</h2><p>Budget percentages are recommendations. Only the available balance read from the two vaults is used.</p><label>Reserve / Liquidity / Burn (%)<select id="budget">${plans(plan)}</select></label>
 <div id="allocation">Connect a funded creator account to see calculated amounts.</div><p>The adaptive budget increases the reserve share to 85% when your current SOL balance covers less than 72 hours of your stated expenses.</p><label>Operating cost in SOL per hour <small>For the adaptive budget</small><input type="number" min="0" step="any" id="rate" placeholder="Enter your actual hourly costs"></label></section></div>`
  )
}
let currentBalance
async function balances() {
  const w = wallet,
    v = version
  try {
    const [solBalance, claimable] = await Promise.all([
      rpc('getBalance', [w.address, { commitment: 'confirmed' }]),
      chain().then((m) => m.vault(w.address)),
    ])
    if (v !== version || w !== wallet) return
    currentBalance = { balance: solBalance.value, claimable }
    $('#funds').innerHTML = entries([
      ['Connected', addr(w.address)],
      ['SOL balance', units(solBalance.value)],
      ['Direct fees · SOL', claimable],
    ])
    if ($('#rewards')) {
      $('#rewards').innerHTML = '<div class="reading">' + claimable + ' SOL</div>' + addr(w.address)
      allocation()
    }
  } catch {
    if (v === version && wallet === w) {
      $('#funds').innerHTML = addr(w.address) + ' · Balance unavailable'
      if ($('#rewards')) $('#rewards').textContent = 'Could not read creator fees. Please refresh.'
    }
  }
}
function allocation() {
  if (!currentBalance || !$('#allocation')) return
  const i = +$('#budget').value,
    rate = Number($('#rate').value)
  protective = rate > 0 && currentBalance.balance / 1e9 < rate * 72
  updateBudget()
  const [, r, l, b] = policyFor(i, protective)
  const c = BigInt(
    currentBalance.claimable.replace('.', '').padEnd(currentBalance.claimable.split('.')[0].length + 9, '0'),
  )
  const lp = (c * BigInt(l)) / 100n,
    burn = (c * BigInt(b)) / 100n
  $('#allocation').innerHTML =
    `<div class="allocation"><i style="width:${r}%"></i><i style="width:${l}%"></i><i style="width:${b}%"></i></div>` +
    entries([
      ['Reserve · ' + r + '%', units(c - lp - burn) + ' SOL'],
      ['Liquidity · ' + l + '%', units(lp) + ' SOL'],
      ['Burn budget · ' + b + '%', units(burn) + ' SOL'],
    ])
}
function automation() {
  const value = address(id) ? id : official
  return (
    title(
      'Liquidity automation',
      'Add liquidity to one PumpSwap pool using claimed fees or a verified SOL transfer. The signing wallet keeps the LP tokens.',
      route('liquidity', 'Manual controls', 'button'),
    ) +
    `<div class="split robot">
 <section><h2>01 · Inspect a token</h2>
 <p>Check public balances and pool eligibility without connecting a wallet.</p>
 <label>Funding source<select id="auto-source"><option value="fees">Claim creator fees</option><option value="funded">SOL transferred to a separate wallet</option></select></label>
 <div id="auto-funding" hidden>
 <label>Operator wallet<input id="auto-owner" autocomplete="off" placeholder="Public Solana address"></label>
 <label>Incoming SOL transaction<input id="auto-sig" autocomplete="off" placeholder="Paste the transfer signature"></label>
 <p class="caption">One finalized transfer funds at most one deposit. This verifies receipt of SOL, not its origin as creator fees. Never paste a private key.</p>
 </div>
 <label>Token address<input id="auto-mint" autocomplete="off" placeholder="Paste the mint" value="${esc(value)}"></label>
 <div class="row">${btn('inspect-auto', 'Check eligibility', 'primary')}${btn('watch-auto', 'Watch every minute')}</div>
 <p id="auto-message" role="status">Read only · Monitoring off</p><div id="auto-read"></div><div class="feedback" role="status"></div>
 <h2>Execution sequence</h2><ol class="steps"><li><b>Check.</b> Look for a graduated SOL pool, sufficient SOL and matching token inventory.</li>
 <li><b>Verify funds.</b> Claim eligible fees or verify a direct SOL transfer. A funded plan never claims fees.</li>
 <li><b>Reinvest.</b> Quote the deposit again. Add SOL and tokens within the plan’s limits. Confirm the LP deposit before the next cycle.</li>
 <li><b>Keep the rest.</b> Reserve and burn allocations remain in the wallet. No automated swaps, withdrawals or burns.</li></ol>
 <p class="caption">Monitoring here only refreshes readings. The separate runner signs on your own machine, even when this page is closed.</p>
 </section>
 <section><h2>02 · Set a budget</h2><form id="auto-plan">
 <label>Reserve / Liquidity / Burn (%)<select name="plan">${plans(chosen)}</select></label>
 <div id="auto-bars"></div>
 <div class="fields">
 ${[
   ['hourly', 'Hourly cost · SOL', 'Cost per hour'],
   ['floor', 'Keep at least · SOL', 'Minimum 0.01'],
   ['minClaim', 'Minimum funding · SOL', 'Minimum 0.001'],
   ['perDeposit', 'Per deposit · SOL', 'Maximum'],
   ['totalSol', 'Plan limit · SOL', 'All deposits'],
   ['totalTokens', 'Plan limit · tokens', 'Matching inventory'],
 ]
   .map(
     ([k, l, h]) => `<label>${l}<input inputmode="decimal" name="${k}" required placeholder="${h}"></label>`,
   )
   .join('')}
 </div>
 <label>Authorization period<select name="days"><option value="1">24 hours</option><option value="7">7 days</option><option value="30">30 days</option></select></label>
 <p class="caption">The period starts when you export. Caps include the 0.5% price tolerance on deposits. Fees and account rent are separate. Pool positions can lose value.</p>
 <label class="ack"><input name="walletWide" type="checkbox" required><span id="scope-label">I have checked the fee recipient and will use a dedicated wallet.</span></label>
 <div id="auto-decision" role="status"></div>
 <button type="submit" class="button primary">Export runner plan</button>
 <p id="auto-result" role="status"></p>
 </form></section></div>
 <section class="notes"><h2>03 · Run on your own machine</h2><p>Export contains public addresses and budget limits only. The download cannot move funds. Use Node.js 24 and the repository’s locked dependencies to check the plan before enabling a signer.</p>
 <div class="split"><div><h3>Check the plan</h3><code class="run-code">node tools/runner.mjs check enzymemm-plan.json</code><p>Verify the creator, pool, budget and expiry. Keep all keys outside this site and the repository.</p>
 ${out(git + '/blob/main/AUTOMATION.md', 'Setup and operator guide')}</div>
 <div><h3>Pause execution</h3><code class="run-code">node tools/runner.mjs pause enzymemm-plan.json</code><p>Pause stops new submissions on the runner host. An already submitted transaction can still settle. Use <code>status</code> on that host for the signature history.</p>
 ${route('metabolism', 'Inspect creator fee history')} · ${route('activity', 'Activity')}</div></div></section>`
  )
}
function automationEvents() {
  const box = $('#auto-mint'),
    source = $('#auto-source'),
    owner = $('#auto-owner'),
    sig = $('#auto-sig'),
    form = $('#auto-plan'),
    status = $('#auto-message'),
    result = $('#auto-result'),
    readout = $('#auto-read'),
    info = $('#auto-decision'),
    watch = $('[data-act="watch-auto"]'),
    inspect = $('[data-act="inspect-auto"]')
  let snapshot = null,
    at = 0,
    busy = false,
    timer,
    request = 0
  function stop() {
    clearInterval(timer)
    timer = undefined
    watch.textContent = 'Watch every minute'
    watch.setAttribute('aria-pressed', 'false')
  }
  function getPlan() {
    const data = Object.fromEntries(new FormData(form))
    if (!snapshot || at < Date.now() - 90000) throw Error('Check eligibility again for a fresh reading.')
    if (!data.walletWide) throw Error('Acknowledge the fee source first.')
    const { days, ...fields } = data
    return policy({
      ...fields,
      ...(snapshot.mode === 'funded' ? { fundingSig: snapshot.fundingSig } : {}),
      mint: snapshot.mint,
      creator: snapshot.creator,
      plan: +fields.plan,
      expires: Date.now() + Number(days) * 86400000,
      mode: snapshot.mode,
      walletWide: snapshot.mode === 'direct',
    })
  }
  function view() {
    const i = Number(form.elements.plan.value)
    let low = false
    try {
      low = snapshot && snapshot.balance < amount(form.elements.hourly.value) * 72n
    } catch {}
    const [name, r, l, b] = policyFor(i, low)
    $('#auto-bars').innerHTML =
      `<div class="allocation">${[r, l, b].map((n) => `<i style="width:${n}%"></i>`).join('')}</div><div class="splitkey">${['Reserve', 'Liquidity', 'Burn budget'].map((label, j) => `<span>${label}<b>${[r, l, b][j]}%</b></span>`).join('')}</div>`
    if (!snapshot) {
      info.textContent = 'Inspect a mint to calculate the next action.'
      return
    }
    try {
      const p = getPlan(),
        next = decision(p, initialState(), snapshot)
      info.textContent = 'New plan · ' + describe(next, snapshot)
    } catch (e) {
      info.textContent = form.matches(':valid')
        ? e.message
        : 'Complete the limits to preview the next action.'
    }
  }
  async function load() {
    if (busy || signing || !box.isConnected) return
    const mint = box.value.trim(),
      n = ++request
    busy = true
    inspect.disabled = true
    status.textContent = 'Checking Solana…'
    snapshot = null
    readout.textContent = ''
    result.textContent = ''
    view()
    try {
      if (!address(mint)) throw Error('Enter a valid Solana token address.')
      const api = await chain()
      const curve = await api.curve(mint)
      if (!curve) throw Error('No Pump bonding curve was found for this mint.')
      if (!box.isConnected || n !== request) return
      readout.innerHTML = entries([
        ['Fee account', addr(curve.creator)],
        ['Pool', curve.complete ? addr(curve.pool) : 'Not graduated'],
        ['Quote', curve.sol === null ? 'Other' : 'SOL'],
      ])
      if (curve.sol === null) throw Error('Only SOL pools are supported.')
      const funded = source.value === 'funded'
      if (funded && (!address(owner.value.trim()) || !sig.value.trim()))
        throw Error('Enter an operator address and funding transaction signature.')
      const read = funded
        ? await api.automationRead(mint, owner.value.trim(), sig.value.trim())
        : await api.automationRead(mint)
      if (!box.isConnected || n !== request) return
      if (read.feeAccount !== curve.creator || !read.sol)
        throw Error('The creator or quote changed. Check again.')
      snapshot = read
      at = Date.now()
      const scope =
        read.mode === 'funded'
          ? 'I verified this transfer and the operator wallet. This plan can deposit once, without claiming fees.'
          : read.mode === 'direct'
            ? 'I understand that this wallet can claim fees across multiple tokens. I will use a dedicated creator wallet.'
            : 'I have checked the sole recipient of this mint’s fees. I will use a dedicated wallet.'
      if ($('#scope-label').textContent !== scope) {
        form.elements.walletWide.checked = false
        $('#scope-label').textContent = scope
      }
      const values =
        read.mode === 'funded'
          ? [
              ['Operator wallet', addr(read.creator)],
              ['Sender', addr(read.sender)],
              ['Wallet SOL', units(read.balance)],
              ['Received · SOL', units(read.received)],
              [
                'Finalized transfer',
                out('https://solscan.io/tx/' + read.fundingSig, 'Slot ' + read.fundingSlot),
              ],
            ]
          : [
              ['Fee source', read.mode === 'direct' ? 'Wallet-wide' : 'This mint only'],
              ['Recipient', addr(read.creator)],
              ['Wallet SOL', units(read.balance)],
              ['Estimated fees · SOL', units(read.fees)],
            ]
      if (read.complete)
        values.push(
          ['Token balance', units(read.inventory, read.decimals)],
          ['LP balance', units(read.lp, read.lpDecimals)],
        )
      readout.innerHTML +=
        entries(values) +
        '<p class="caption">Only the displayed recipient can sign this plan. Review the full addresses before enabling the runner.</p>'
      if (read.mode !== 'funded' && read.fees > 0n)
        readout.innerHTML +=
          btn('claim-mint', read.mode === 'sole' ? 'Review mint fee claim' : 'Review wallet-wide claim') +
          '<p class="caption">Manual claim only. It does not launch the runner or add liquidity.</p>'
      status.textContent = (timer ? 'Watching' : 'Read only') + ' · ' + when(at / 1000)
      view()
    } catch (e) {
      if (box.isConnected && n === request) {
        status.textContent = e.message
        stop()
      }
    } finally {
      if (n === request) {
        busy = false
        inspect.disabled = false
      }
    }
  }
  source.onchange =
    owner.oninput =
    sig.oninput =
    box.oninput =
      () => {
        $('#auto-funding').hidden = source.value !== 'funded'
        request++
        stop()
        form.elements.walletWide.checked = false
        busy = false
        inspect.disabled = false
        snapshot = null
        readout.textContent = ''
        result.textContent = ''
        status.textContent = 'Read only · Monitoring off'
        view()
      }
  form.oninput = () => {
    result.textContent = ''
    view()
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    try {
      const p = getPlan()
      if (snapshot.complete) amount(p.totalTokens, snapshot.decimals)
      const next = decision(p, initialState(), snapshot)
      download('enzymemm-plan', p)
      result.textContent =
        'Exported. Execution is off until you enable the runner. ' + describe(next, snapshot)
    } catch (e) {
      result.textContent = e.message
    }
  }
  inspect.onclick = load
  watch.onclick = () => {
    if (timer) {
      stop()
      status.textContent = 'Monitoring stopped. The runner has separate controls.'
      return
    }
    watch.textContent = 'Stop watching'
    watch.setAttribute('aria-pressed', 'true')
    timer = refresh = setInterval(() => {
      if (!document.hidden) load()
    }, 60000)
    load()
  }
  view()
  if (box.value) load()
}

function liquidity() {
  return (
    title(
      'Liquidity',
      'Make a market by depositing both tokens and SOL into a graduated PumpSwap pool. Your wallet receives LP tokens representing your share.',
    ) +
    `
 <div class="split"><form id="pool"><h2>Manage a position</h2><label>Token address<input name="mint" required placeholder="Solana token mint" value="${address(id) ? id : ''}"></label>${btn('pool-info', 'Check pool and balances')}<div id="pool-status" role="status"></div><label>Action<select id="operation"><option value="deposit">Add liquidity</option><option value="withdraw">Remove liquidity</option><option value="burn">Burn my tokens</option></select></label>
 <label><span id="amount-label">SOL to deposit</span><input name="value" required inputmode="decimal" placeholder="0.00"></label>
 <div id="risk"><p>Matching tokens are required. Maximum amounts allow 0.5% slippage. The wallet also pays network fees and any account rent.</p></div>
 <button type="submit" class="button primary">${wallet ? 'Review transaction' : 'Connect wallet'}</button><p class="feedback" role="status"></p></form>
 <section><h2>How market making works</h2><p>Your deposit sits in a shared liquidity pool. Buyers send SOL to take tokens out. Sellers put tokens back and take SOL out. PumpSwap updates the exchange rate as those balances change.</p>
 <h2>Understand the risks</h2><p>Trading can leave you with fewer tokens or less SOL than you deposited. A pool position can lose value relative to holding the same assets separately. Fees may not offset those losses.</p>
 <p>Use the same wallet and keep your LP tokens to withdraw. The Pump SDK may unwrap your existing wrapped SOL account into native SOL. Check the final wallet preview.</p><h2>Reinvest creator fees</h2><p>Use a dedicated creator wallet and a spending plan to automate deposits after graduation.</p>${route('automation/' + (address(id) ? id : ''), 'Set up automation', 'button')} &nbsp; ${route('fees', 'Check creator fees')}</section></div>`
  )
}
function guide() {
  return (
    title('How it works', 'EnzymeMM is a wallet-operated market-making tool for Solana token creators.') +
    `<div class="methods"><div>
 <h2>01 · Launch on pump.fun</h2><p>Choose a name, ticker and budget. Sign a Pump create_v2 instruction with a public EnzymeMM tag in the same transaction. Your connected wallet remains the creator. There is no mandatory first purchase.</p>
 <h2>02 · Find your token</h2><p>Open Market after confirmation. Anyone can read the launch record without a wallet. A new token can appear here before trading services publish its first price.</p>
 <h2>03 · Collect your fees</h2><p>When trades generate eligible SOL creator fees, claim them from the Creator fees page. A creator vault can be shared by several tokens. The balance excludes rent and does not measure lifetime earnings.</p>
 <h2>04 · Make a market</h2><p>When the bonding curve graduates, add your own tokens and SOL to the canonical PumpSwap pool. Traders interact with the pool without waiting for you to place orders. You sign every change to your position.</p>
 <h2>05 · Keep a reserve</h2><p>Set aside SOL for future expenses. In a quiet market the adaptive budget can reduce the amount suggested for new liquidity. To burn, choose tokens you already hold and verify the mint. Burns cannot be reversed.</p></div><div>
 <h2>Fee budgets</h2><p>Percent of a claim suggested for reserve, liquidity and optional burn spending.</p>${entries(policies.map(([name, ...r]) => [name, r.join(' / ')]))}<p>These are public spending intentions. The creator controls the funds. The website never signs for you.</p><h2>Optional liquidity automation</h2><p>Run the open-source executor on your own machine to reinvest a limited share of finalized creator fees. It only claims fees and deposits paired assets. Withdrawals, burns and trading stay outside the runner.</p>${route('automation', 'Review automation rules')}
 <h2>Verify a listing</h2><p>Activity reads Solana transactions referencing ${addr(registry)}. We check the Pump program, creation instruction, creator, mint signers and budget marker. Anyone can reproduce this public format. Listings are not endorsements.</p>
 <h2>Where numbers come from</h2><p>DEX Screener supplies market statistics, GeckoTerminal supplies USD candles and PublicNode serves Solana RPC reads. Data can lag. Pool liquidity is not the creator’s wallet balance. Turnover divides 24-hour trading volume by current liquidity.</p>
 <h2>Wallet safety</h2><p>Review the full token address, account changes and fees in your wallet. Never enter a private key or recovery phrase. Signed storage uploads are public. If confirmation times out, check Activity before retrying.</p>
 ${route('launch', 'Launch a token', 'button primary')} ${route('market', 'View market', 'button')}</div></div>`
  )
}
let choices = []
function picker() {
  if (wallet) {
    show(
      'Connected wallet',
      '<p class="hash">' + esc(wallet.address) + '</p>' + btn('disconnect', 'Disconnect'),
    )
    return
  }
  choices = wallets
    .get()
    .filter(
      (w) =>
        w.features['standard:connect'] &&
        w.features['solana:signTransaction'] &&
        w.chains.includes('solana:mainnet'),
    )
    .map((w) => ({
      name: w.name,
      connect: async () => {
        const { accounts } = await w.features['standard:connect'].connect()
        const a = accounts.find(
          (a) => a.chains.includes('solana:mainnet') && a.features.includes('solana:signTransaction'),
        )
        if (!a) throw Error('Select a Solana mainnet account.')
        const check = () => {
          if (!w.accounts.some((r) => r.address === a.address))
            throw Error('Wallet changed. Reconnect before signing.')
        }
        return {
          address: a.address,
          disconnect: () => w.features['standard:disconnect']?.disconnect(),
          sign: async (tx) => {
            check()
            const [r] = await w.features['solana:signTransaction'].signTransaction({
              account: a,
              chain: 'solana:mainnet',
              transaction: tx.serialize({ requireAllSignatures: false }),
            })
            check()
            return r.signedTransaction
          },
          message: w.features['solana:signMessage']
            ? async (message) => {
                check()
                const [r] = await w.features['solana:signMessage'].signMessage({ account: a, message })
                check()
                return r.signature
              }
            : null,
        }
      },
    }))
  for (const [name, p] of [
    ['Phantom', window.phantom?.solana],
    ['Solflare', window.solflare],
    ['Backpack', window.backpack?.solana],
    ['OKX', window.okxwallet?.solana],
  ]) {
    if (!p?.signTransaction || choices.some((x) => x.name.toLowerCase().includes(name.toLowerCase())))
      continue
    choices.push({
      name,
      connect: async () => {
        await p.connect()
        const address = p.publicKey.toString()
        const check = () => {
          if (p.publicKey?.toString() !== address) throw Error('Wallet changed. Reconnect.')
        }
        return {
          vaultChanges,
          amount,
          address,
          disconnect: () => p.disconnect(),
          sign: async (tx) => {
            check()
            const signed = await p.signTransaction(tx)
            check()
            return signed.serialize()
          },
          message: p.signMessage
            ? async (msg) => {
                check()
                const v = await p.signMessage(msg, 'utf8')
                return v.signature || v
              }
            : null,
        }
      },
    })
  }
  show(
    'Connect a Solana wallet',
    '<p>Connecting only shares your public address. You review transactions separately.</p>' +
      (choices.length
        ? choices.map((w, i) => btn('choose:' + i, w.name, 'walletoption')).join('')
        : '<p>No compatible wallet detected. Install ' +
          out('https://phantom.com/download', 'Phantom') +
          ' or ' +
          out('https://www.solflare.com/', 'Solflare') +
          ', or open this site in your wallet browser.</p>') +
      '<div role="status" id="wallet-error"></div>',
  )
}
function walletChange() {
  currentBalance = null
  if (page === 'fees') {
    render()
    return
  }
  header()
  sidebar()
  if (page === 'metabolism' && wallet && !$('#creator').value) $('#creator').value = wallet.address
  if (page === 'launch') {
    $('#prepare').textContent = wallet ? 'Review launch' : 'Connect wallet'
    $('.review dl').children[3].querySelector('dd').innerHTML = wallet
      ? addr(wallet.address)
      : 'Connect a wallet'
  } else if (page === 'liquidity') {
    $('#pool [type=submit]').textContent = wallet ? 'Review transaction' : 'Connect wallet'
    $('#pool-status').textContent = ''
  } else if (page === 'market') renderRows()
}
let artwork, artUrl
async function resize(file) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5000000)
    throw Error('Use a PNG, JPEG or WebP up to 5 MB.')
  const bitmap = await createImageBitmap(file)
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d'),
    s = Math.min(bitmap.width, bitmap.height)
  ctx.drawImage(bitmap, (bitmap.width - s) / 2, (bitmap.height - s) / 2, s, s, 0, 0, 512, 512)
  bitmap.close()
  for (const q of [0.91, 0.78, 0.63, 0.5, 0.35]) {
    const b = await new Promise((r) => c.toBlob(r, 'image/webp', q))
    if (b && b.size < 95000) return b
  }
  throw Error('Artwork is too complex. Please choose a smaller image.')
}
function launchEvents() {
  const f = $('#launch'),
    a = f.elements
  f.oninput = () => {
    $('#namePreview').textContent = (a.name.value || 'Your token') + ' · ' + a.symbol.value.toUpperCase()
  }
  $('#mode').onchange = () => {
    const url = $('#mode').value === 'uri'
    $('#hosted').hidden = !url
    $('#files').hidden = url
    for (const el of $('#files').querySelectorAll('input,textarea')) el.disabled = url
    a.uri.disabled = !url
    a.uri.required = url
    $('#art').src = url ? 'enzymemm.png' : artUrl || 'enzymemm.png'
  }
  a.file.onchange = async () => {
    artwork = null
    const file = a.file.files[0]
    try {
      const b = await resize(file)
      if (a.file.files[0] !== file) return
      artwork = b
      if (artUrl) URL.revokeObjectURL(artUrl)
      artUrl = URL.createObjectURL(b)
      $('#art').src = artUrl
      $('#filename').textContent = file.name
    } catch (e) {
      $('#filename').textContent = e.message
      a.file.value = ''
    }
  }
}
function confirmDialog(title, body, button) {
  return new Promise((resolve) => {
    show(
      title,
      body + '<div class="row">' + btn('confirm', button, 'primary') + btn('close', 'Cancel') + '</div>',
    )
    const accept = modal.querySelector('[data-act="confirm"]')
    let approved = false
    accept.onclick = () => {
      approved = true
      modal.close()
    }
    modal.addEventListener('close', () => resolve(approved), { once: true })
  })
}
async function launchAction(w, update) {
  const form = $('#launch'),
    a = form.elements
  const d = {
    name: a.name.value.trim(),
    symbol: a.symbol.value.trim().toUpperCase(),
    plan: Number(a.plan.value),
    uri: a.uri.disabled ? '' : a.uri.value.trim(),
  }
  if (!d.name || Buffer.byteLength(d.name) > 32 || !d.symbol)
    throw Error('Enter a name up to 32 bytes and a valid ticker.')
  if (!d.uri) {
    if (!artwork) throw Error('Choose artwork first.')
    const blob = artwork
    const meta = {
      name: d.name,
      symbol: d.symbol,
      description: a.description.value.trim(),
      showName: true,
      createdOn: location.origin + location.pathname,
    }
    for (const k of ['twitter', 'website'])
      if (a[k].value) {
        const url = new URL(a[k].value)
        if (url.protocol !== 'https:' || url.username || url.password)
          throw Error('Use HTTPS links without credentials.')
        meta[k] = url.href
      }
    if (
      !(await confirmDialog(
        'Publish token details?',
        `<p>${esc(d.name)} · ${esc(d.symbol)} · ${policies[d.plan][0]}</p><p>Two wallet messages authorize permanent, public storage on Arweave. No launch transaction is sent until you approve it separately.</p>`,
        'Publish files',
      ))
    )
      return
    const { upload } = await import('./storage.js')
    update('Sign the artwork storage message in your wallet.')
    meta.image = await upload(w, new Uint8Array(await blob.arrayBuffer()), blob.type)
    update('Sign the metadata storage message in your wallet.')
    d.uri = await upload(w, new TextEncoder().encode(JSON.stringify(meta)), 'application/json')
    if (form.isConnected) {
      a.uri.value = d.uri
      $('#mode').value = 'uri'
      $('#mode').onchange()
      $('#art').src = artUrl || 'enzymemm.png'
    }
  } else {
    if (!/^https:\/\//.test(d.uri) || Buffer.byteLength(d.uri) > 200)
      throw Error('Use an HTTPS metadata URL up to 200 bytes.')
    const meta = await json(d.uri, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (meta.name !== d.name || meta.symbol !== d.symbol || !/^https:\/\/|^ipfs:\/\//.test(meta.image))
      throw Error('Metadata must match the name and uppercase ticker and include a public image URL.')
  }
  const action = await (await chain()).create(d, w.address)
  action.summary =
    'Create ' +
    d.name +
    ' (' +
    d.symbol +
    ') on pump.fun with no initial buy. Your wallet is the creator. Budget: ' +
    policies[d.plan][0] +
    '. Metadata: ' +
    d.uri
  return action
}
async function run(action) {
  if (signing) return
  if (!wallet) return picker()
  const w = wallet,
    ver = version,
    box = $('.feedback') || $('#rewards')
  const form = box.closest('form')

  const update = (t) => {
    if (ver !== version || wallet !== w) throw Error('Page or wallet changed. Review again.')
    box.textContent = t
  }
  const label = {
    launch: 'Launch token',
    claim: 'Claim creator fees',
    'claim-mint': 'Review creator fee distribution',
    burn: 'Burn tokens',
    deposit: 'Add liquidity',
    withdraw: 'Remove liquidity',
  }[action]
  let sig = '',
    draft
  try {
    signing = true
    update('Preparing your transaction…')
    const m = await chain()
    if (action === 'launch') draft = await launchAction(w, update)
    else if (action === 'claim') draft = await m.claim(w.address)
    else if (action === 'claim-mint') {
      const mint = $('#auto-mint').value.trim()
      if (!address(mint)) throw Error('Check the token address again.')
      const read = await m.automationRead(mint, w.address)
      if (!read.fees) throw Error('No fees are available for the selected source.')
      if (read.wrapped && read.mode === 'direct')
        throw Error('Review the existing wrapped SOL account before claiming.')
      draft = await m.automationClaim(read)
      if (ver !== version || $('#auto-mint').value.trim() !== mint)
        throw Error('The selection changed. Check again.')
      draft.mint = mint
      if (read.mode === 'sole')
        draft.summary =
          'Distribute this mint’s eligible SOL fees to its single verified recipient. No liquidity deposit.'
    } else {
      const f = $('#pool').elements,
        mint = f.mint.value.trim()
      if (!address(mint)) throw Error('Enter a valid mint.')
      const value = f.value.value.trim()
      draft =
        action === 'burn'
          ? await m.burn(mint, w.address, value)
          : await m.liquidity(mint, w.address, value, action === 'withdraw')
      draft.mint = mint
    }
    if (!draft) {
      update('Canceled.')
      return
    }
    update('Checking mainnet fees and simulating account changes…')
    if (form) form.inert = true
    const p = await m.prepare(draft, w.address)
    update('Waiting for review.')
    if (
      !(await confirmDialog(
        label,
        `<p>${esc(draft.summary)}</p><p>Wallet</p><code>${w.address}</code>${draft.mint ? '<p>Mint</p><code>' + draft.mint + '</code>' : ''}${entries(
          [
            ['Network', 'Solana mainnet'],
            ['Network fee', p.fee + ' SOL'],
            ['Estimated wallet change', p.delta == null ? 'Unavailable' : p.delta + ' SOL'],
          ],
        )}<p>The wallet change includes fees and account rent. Review all assets in your wallet.</p>`,
        'Review in wallet',
      ))
    ) {
      update('Canceled before signing.')
      return
    }
    update('Confirm in your wallet.')
    const result = await m.send(p, w, (s) => {
      sig = s
      remember({ sig: s, mint: draft.mint, action: label })
      box.innerHTML = 'Checking confirmation · ' + txlink(s)
    })
    if (action === 'launch') {
      location.hash = '/token/' + draft.mint + '/' + result
      notify('Token launch confirmed.')
    } else {
      show(
        'Transaction confirmed',
        '<p>' +
          esc(label) +
          ' · ' +
          txlink(result, 'View transaction') +
          '</p>' +
          route('activity', 'View receipts'),
      )
      if (ver === version) {
        box.textContent = 'Confirmed'
        balances()
      }
    }
  } catch (e) {
    const html = error(e) + (sig ? ' · ' + txlink(sig, 'Check status before retrying') : '')
    if (box?.isConnected) box.innerHTML = html
    else show('Transaction status', html)
  } finally {
    signing = false
    if (form) form.inert = false
  }
}
function render() {
  const [key = '', arg = '', sig = ''] = location.hash.replace(/^#\/?/, '').split('/')
  const aliases = {
    species: 'market',

    organism: 'home',
  }
  page = Object.hasOwn(nav, key) || Object.hasOwn(extra, key) ? key : aliases[key] || 'home'
  if (key === 'token' && address(arg)) page = 'token'
  if (typeof page !== 'string') page = 'home'
  id = arg
  if (['fees', 'launch'].includes(page) && /^[0-3]$/.test(id)) chosen = +id
  if (['fees', 'launch'].includes(page) && !id) chosen = 3
  version++
  clearInterval(refresh)
  anim?.stop()
  anim = null
  zoom = 1
  liveMint = ''
  activePair = null
  marketRows = []
  indexState = 'loading'
  nextPage = null
  artwork = null
  if (artUrl) URL.revokeObjectURL(artUrl)
  artUrl = ''
  document.body.classList.remove('expanded')
  if (modal.open) modal.close()
  header()
  document.title = 'EnzymeMM · ' + (nav[page] || extra[page] || 'Token')
  main.innerHTML =
    '<article class="' +
    (page === 'home' ? 'paper' : 'body') +
    '">' +
    {
      home,
      market,
      fees,
      liquidity,
      launch,
      activity,
      guide,
      token,
      analytics,
      research,
      survival,
      ecosystem,
      metabolism,
      automation,
    }[page](arg) +
    '</article>'
  sidebar()
  window.scrollTo(0, 0)
  if (page === 'home') {
    focusMode = official ? 'market' : 'budget'
    renderOverview()
  } else if (page === 'token') {
    anim = cell($('#organism'), 0)
    marketData(arg)
  }
  hydrateReserve()
  if (page === 'survival') showReadings()
  if (page === 'research') {
    $('#income').oninput = compareClaim
    studyButtons()
  }
  if (page === 'metabolism') {
    $('#flow').onchange = ledgerView
    ledgerView()
  }
  if ($('#latest') || !indexRead || Date.now() / 1000 - indexRead > 60) loadRows()
  else {
    indexState = 'ready'
    marketRows = lastIndex
    showIndex()
  }
  if ($('#rank')) {
    $('#rank').onchange = () => {
      if (indexState === 'ready') drawReport()
    }
    indexStats()
  }
  if (page === 'home' || page === 'token' || $('#latest')) {
    refresh = setInterval(
      () => {
        if (document.hidden) return
        if (page === 'token') marketData(arg)
        if (page === 'home' && official && focusMode === 'market') marketData(official)
        if ($('#latest') && (page === 'home' || (marketRows.length <= 12 && !nextPage))) loadRows()
      },
      page === 'home' || page === 'token' ? 60000 : 30000,
    )
  }
  if (page === 'market') {
    for (const selector of ['#search', '#scope', '#plan-filter', '#order']) $(selector).oninput = renderRows
  }
  if (page === 'launch') {
    launchEvents()
    $('[name=plan]').onchange = (e) => {
      chosen = +e.target.value
      updateBudget()
    }
  }
  if (page === 'fees') {
    $('#rate').oninput = allocation
    $('#budget').onchange = (e) => {
      chosen = +e.target.value
      updateBudget()
      allocation()
    }
  }
  if (page === 'automation') automationEvents()
  if (page === 'activity') personal()
  if (page === 'token') tokenInfo(arg, sig)
  if (page === 'liquidity') {
    const pool = $('#pool')
    pool.elements.mint.oninput = () => ($('#pool-status').textContent = '')
    $('#operation').onchange = () => {
      const op = $('#operation').value
      $('#amount-label').textContent = {
        burn: 'Tokens to permanently burn',
        deposit: 'SOL to deposit',
        withdraw: 'LP tokens to redeem',
      }[op]
      $('#risk').textContent =
        op === 'burn'
          ? 'This permanently destroys tokens from your own account. Check the mint and amount.'
          : op === 'deposit'
            ? 'Your wallet needs both tokens and SOL. Maximum slippage 0.5%.'
            : 'You receive both tokens and SOL. Maximum slippage 0.5%.'
      pool.elements.value.value = ''
    }
  }
}
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const a = e.target.elements
  switch (e.target.id) {
    case 'launch':
      return run('launch')
    case 'pool':
      return run($('#operation').value)
    case 'lookup':
      if (address(a.mint.value.trim())) location.hash = '/token/' + a.mint.value.trim()
      else notify('Enter a valid Solana mint.')
      break
    case 'verify': {
      const box = $('#result'),
        sig = a.signature.value.trim()
      box.textContent = 'Verifying…'
      try {
        const r = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(sig) && (await receipt(sig))
        box.innerHTML = r
          ? '<p>Confirmed · ' + route('token/' + r.mint + '/' + sig, r.name) + ' · ' + txlink(sig) + '</p>'
          : notice('No matching confirmed EnzymeMM creation found.')
      } catch (e) {
        box.innerHTML = error(e)
      }
      break
    }
  }
})
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]')
  if (!el) {
    if (e.target.closest('a')) {
      $('header').classList.remove('open')
      if (modal.open) modal.close()
    }
    return
  }
  const [a, i] = el.dataset.act.split(':')
  try {
    switch (a) {
      case 'menu':
        $('header').classList.toggle('open')
        break
      case 'close':
        modal.close()
        break
      case 'print':
        window.print()
        break
      case 'copy':
      case 'copy-token':
        await navigator.clipboard.writeText(a === 'copy' ? official : id)
        notify('Address copied.')
        break
      case 'wallet':
        if (!signing) picker()
        break
      case 'choose':
        el.disabled = true
        try {
          const w = await choices[i].connect()
          if (!address(w.address)) throw Error('Invalid wallet account.')
          wallet = w
          modal.close()
          walletChange()
        } catch (e) {
          if ($('#wallet-error')) $('#wallet-error').innerHTML = error(e)
        } finally {
          el.disabled = false
        }
        break
      case 'disconnect': {
        const w = wallet
        wallet = null
        modal.close()
        walletChange()
        await w?.disconnect()
        break
      }
      case 'claim-mint':
      case 'claim':
        await run(a)
        break
      case 'pool-info': {
        if (!wallet) return picker()
        const box = $('#pool-status'),
          mint = $('#pool').elements.mint.value.trim()
        box.textContent = 'Reading the PumpSwap pool…'
        try {
          if (!address(mint)) throw Error('Enter a valid token address.')
          const p = await (await chain()).poolInfo(mint, wallet.address)
          if (mint === $('#pool')?.elements.mint.value.trim())
            box.innerHTML = entries([
              ['Pool', addr(p.pool)],
              ['Pool tokens', units(p.s.poolBaseTokenAccount.amount, p.decimals)],
              ['SOL vault balance', units(p.s.poolQuoteTokenAccount.amount) + ' SOL'],
              ['Your tokens', units(p.base, p.decimals)],
              ['Your LP tokens', units(p.lp, p.lpDecimals)],
            ])
        } catch (e) {
          box.innerHTML = error(e)
        }
        break
      }
      case 'band': {
        const [name, limit, detail] = coverageBands[Number(i)]
        show(
          name + ' · ' + limit,
          '<p>' +
            detail +
            '</p><p>Reserve coverage equals SOL set aside divided by the hourly operating cost. These bands describe the estimate. Only the 72-hour boundary changes the adaptive fee plan.</p>' +
            btn('calculate', 'Calculate runway', 'primary'),
        )
        break
      }
      case 'experiments':
        goTo('research', '#workbench')
        break
      case 'calculate':
        modal.close()
        goTo($('#held') ? page : 'home', '#held')
        break
      case 'verify-jump':
        goTo('activity', '#verify input')
        break
      case 'cite':
        cite()
        break
      case 'prev-token':
      case 'next-token': {
        const list = reportRows()
        if (list.length) {
          browseAt = (browseAt + (a === 'prev-token' ? -1 : 1) + list.length) % list.length
          const x = list[browseAt]
          location.hash = '/token/' + x.mint + '/' + x.sig
        }
        break
      }
      case 'report-json':
        download('enzymemm-report', {
          asOf: indexRead || null,
          source: registry,
          scope: 'Loaded launches only',
          plan: policyFor(chosen, protective),
          launches: reportRows(),
          vault: vaultKey || null,
          changes: feeRows,
        })
        break
      case 'report-csv':
      case 'rank-csv': {
        const rows = a === 'rank-csv' ? rankRows(marketRows, $('#rank').value) : reportRows()
        dataFile('enzymemm-launches', [
          [
            'UTC',
            'name',
            'symbol',
            'mint',
            'creator',
            'budget',
            'slot',
            'signature',
            'liquidityUsd',
            'volume24hUsd',
            'marketCapUsd',
          ],
          ...rows.map((x) => [
            x.time ? when(x.time) : '',
            x.name,
            x.symbol,
            x.mint,
            x.creator,
            policies[x.plan][0],
            x.slot,
            x.sig,
            x.pair?.liquidity?.usd,
            x.pair?.volume?.h24,
            x.pair?.marketCap,
          ]),
        ])
        break
      }
      case 'open-ledger':
        await loadLedger()
        break
      case 'my-vault':
        if (!wallet) return picker()
        $('#creator').value = wallet.address
        await loadLedger()
        break
      case 'more-vault':
        await loadLedger(true)
        break
      case 'vault-csv':
        dataFile('enzymemm-vault', [
          ['vault', 'slot', 'signature', 'beforeLamports', 'afterLamports', 'deltaLamports'],
          ...visibleFlows().map((r) => [vaultKey, r.slot, r.sig, r.before, r.after, r.delta]),
        ])
        break
      case 'use-claim':
        if (!wallet) return picker()
        if (!currentBalance || currentBalance.claimable === '0')
          return notify('No available claim to compare.')
        $('#income').value = currentBalance.claimable
        compareClaim()
        break
      case 'use-ledger': {
        const sum = feeRows.reduce((s, r) => s + BigInt(Math.max(r.delta, 0)), 0n)
        if (!sum) {
          show(
            'No loaded inflows',
            '<p>Read a creator vault to compare its SOL inflows. This can include funding other than trading fees.</p>' +
              route('metabolism', 'Read vault'),
          )
          break
        }
        $('#income').value = units(sum)
        compareClaim()
        notify('Loaded vault inflows, including any direct transfers.')
        break
      }
      case 'save-reading': {
        const result = coverage(inputs.held, inputs.spend),
          name = $('#record-name').value.trim()
        if (!result || !name) return notify('Enter a name, reserve and positive hourly cost.')
        readings.push({ name, ...inputs, result })
        showReadings()
        $('#record-name').value = ''
        break
      }
      case 'clear-readings':
        readings = []
        showReadings()
        break

      case 'begin-study': {
        const ok = coverage(inputs.held, inputs.spend)
        if (!ok) {
          $('#held').focus()
          return notify('Enter your reserve and hourly cost first.')
        }
        const initial = Number(inputs.held) * 1e9,
          rate = Number(inputs.spend) * 1e9
        addStudy(make({ type: chosen, initial: Math.round(initial), rate: Math.round(rate) }))
        break
      }
      case 'lab-info':
        show(
          'Model assumptions',
          '<p>With no incoming fees, the study reduces hourly costs as coverage falls. Growth uses 100% of base cost, Balanced 85%, Defense 60%. Hibernation uses 25% for Tortoise, 35% for Ant, 12% for Bear and 40% for Octopus. The minimum nonzero spend is one lamport.</p><p>At zero reserve spending stops. A new fee can restart the study. The model does not control your wallet.</p>' +
            out(git + '/blob/main/src/model.js', 'Read the model source'),
        )
        break
      case 'lab-add':
      case 'lab-advance': {
        const s = activeStudy,
          n = a === 'lab-add' ? 1 : Number($('#study-hours').value)
        if (!Number.isInteger(n) || n < 1 || n > 720 || s.events.length + n > 10000)
          throw Error('Use 1–720 hours and up to 10,000 events per study.')
        const fee = a === 'lab-add' ? Number(amount($('#study-amount').value.trim())) : 0
        if (s.initial + totals(s).input + fee > Number.MAX_SAFE_INTEGER / 100)
          throw Error('Amount too large for this model.')
        for (let j = 0; j < n; j++) step(s, fee, a === 'lab-advance')
        saveStudy()
        break
      }
      case 'lab-check':
        show(
          'Verify replay',
          verify(activeStudy)
            ? '<p>All ' +
                activeStudy.events.length +
                ' events match. Replaying fees and costs from the opening balance gives ' +
                studyMoney(activeStudy.balance) +
                '. This check only covers the private calculation.</p>'
            : 'The replay does not match.',
        )
        break
      case 'study-json':
        download('enzymemm-study', activeStudy)
        break
      case 'study-csv':
        dataFile('enzymemm-study', [
          ['hour', 'input_lamports', 'opening', 'reserve', 'liquidity', 'burn', 'spend', 'closing'],
          ...activeStudy.events.map((e) => [
            e.hour,
            e.input,
            e.before,
            e.reserve,
            e.liquidity,
            e.burn,
            e.spend,
            e.after,
          ]),
        ])
        break
      case 'study-row': {
        const e = activeStudy.events[+i]
        show(
          'Study event #' + (+i + 1),
          entries([
            ['Opening balance', studyMoney(e.before)],
            ['Fee', studyMoney(e.input)],
            ['To reserve', studyMoney(e.reserve)],
            ['Liquidity budget', studyMoney(e.liquidity)],
            ['Burn budget', studyMoney(e.burn)],
            ['Hourly cost', studyMoney(e.spend)],
            ['Closing balance', studyMoney(e.after)],
          ]),
        )
        break
      }
      case 'study-next':
        offset += 8
        studyEvents()
        break
      case 'study-prev':
        offset = Math.max(0, offset - 8)
        studyEvents()
        break
      case 'lab-reset':
      case 'lab-remove': {
        if (
          !(await confirmDialog(
            a === 'lab-reset' ? 'Reset this study?' : 'Remove this study?',
            '<p>Only this private study is affected. This cannot be undone.</p>',
            'Continue',
          ))
        )
          break
        const pos = studies.indexOf(activeStudy)
        if (a === 'lab-reset') studies[pos] = activeStudy = make(activeStudy)
        else {
          studies.splice(pos, 1)
          activeStudy = studies.at(-1)
        }
        saveStudy()
        break
      }

      case 'area':
        areaMode = i
        refreshArea()
        break
      case 'window':
        areaDays = Number(i)
        refreshArea()
        break
      case 'switch-home':
        focusMode = focusMode === 'budget' ? 'market' : 'budget'
        renderOverview()
        break
      case 'policy':
        chosen = Number(i)
        updateBudget()
        document.querySelector('[data-act="policy:' + i + '"]').focus({ preventScroll: true })
        break
      case 'regime':
        protective = i === '1'
        updateBudget()
        document.querySelector('[data-act="regime:' + i + '"]').focus({ preventScroll: true })
        break
      case 'wallet-reserve': {
        if (!wallet) {
          picker()
          break
        }
        const w = wallet,
          box = $('#held')
        const result = await rpc('getBalance', [w.address, { commitment: 'confirmed' }])
        if (w === wallet && box.isConnected) {
          box.value = units(result.value)
          measure()
        }
        break
      }
      case 'clear-reserve':
        $('#held').value = $('#spend').value = ''
        measure()
        break
      case 'reload':
        render()
        break
      case 'older':
        el.disabled = true
        await loadRows(true)
        el.disabled = false
        break
      case 'export':
        download('enzymemm-launches', marketRows)
        break
      case 'pause': {
        const paused = anim.pause()
        el.innerHTML = icon(paused ? 'play' : 'pause')
        el.title = paused ? 'Resume motion' : 'Pause motion'
        el.setAttribute('aria-label', el.title)
        break
      }
      case 'in':
      case 'out':
        zoom = Math.min(2, Math.max(0.75, zoom + (a === 'in' ? 0.25 : -0.25)))
        anim.magnify(zoom)
        $('.optics output').textContent = zoom + '×'
        $('.plate').classList.toggle('zoomed', zoom !== 1)
        break
      case 'expand':
        document.body.classList.toggle('expanded')
        break
      case 'range':
        period = +i
        await plot()
        break
      case 'retry-chart':
        await plot()
        break
    }
  } catch (e) {
    notify(e.message || 'Please try again.')
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.body.classList.remove('expanded')
    $('header').classList.remove('open')
  }
})
window.addEventListener('hashchange', render)
document.addEventListener('visibilitychange', settings)
render()
settings()
setInterval(settings, 2000)
