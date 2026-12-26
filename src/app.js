import {
  types,
  bands,
  unit,
  stage,
  cost,
  runway,
  step,
  make,
  verify,
  totals,
  preset,
  presets,
  initialState,
  split,
} from './model.js'
import { icon, git, esc, fmt, duration, glyph } from './ui.js?paper1'
import { cell } from './cell.js?paper1'
const $ = (sel) => document.querySelector(sel),
  all = (sel) => [...document.querySelectorAll(sel)]
const main = $('main'),
  dialog = $('dialog'),
  key = 'metabol:lab:1',
  repo = 'https://github.com/cianmanrun/metabol'
const nav = ['Organism', 'Metabolism', 'Species', 'Ecosystem', 'Survival', 'Research']
const logo = '<a class="brand" href="#/"><img src="./mark.svg" alt="" width="21" height="21">metabol</a>'
let state,
  anim,
  s,
  page,
  zoom = 1,
  period = 168,
  timer,
  rangePage = 0,
  filter = 'all',
  compareHours = 192,
  art = '',
  observer,
  progress = 0,
  temporary = false
try {
  state = JSON.parse(localStorage.getItem(key)) || initialState()
  if (!state.colony?.length || state.colony.some((v) => !verify(v))) throw Error()
} catch {
  state = initialState()
  temporary = true
}
function notify(msg) {
  $('#toast').textContent = msg
  $('#toast').classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => $('#toast').classList.remove('show'), 3300)
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    temporary = false
  } catch {
    temporary = true
    notify('Storage is full or blocked. Changes will last only in this tab.')
  }
}
function exportFile(file, data) {
  const url = URL.createObjectURL(
    new Blob([data], { type: file.endsWith('csv') ? 'text/csv' : 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const btn = (act, text, cls = 'outline') =>
  `<button type="button" class="button ${cls}" data-act="${act}">${text}</button>`
const ico = (act, label, id) =>
  `<button type="button" class="iconbtn" data-act="${act}" aria-label="${label}" title="${label}">${icon(id, 16)}</button>`
const link = (p, t, cls = 'textlink') => `<a class="${cls}" href="#/${p}">${t} ${icon('next', 15)}</a>`
const sim = '<span class="sim" title="Local model, no funds or on-chain transactions">Local simulation</span>'
const pick = () =>
  `<label class="picker">Specimen <select id="specimen">${state.colony.map((x) => `<option value="${x.id}" ${s === x ? 'selected' : ''}>${esc(x.name)} · ${esc(x.symbol)}</option>`).join('')}</select></label>`
const avatar = (x, n = 30) =>
  x.art
    ? `<img src="${x.art}" alt="" class="av" width="${n}" height="${n}">`
    : x.id === 'metabol'
      ? `<img src="./mark.svg" width="${n}" height="${n}" alt="">`
      : glyph(state.colony.indexOf(x), n)
const label = (x) =>
  `<a class="ident" href="#/organism/${x.id}">${avatar(x)}<span>${esc(x.name)}<small>${esc(x.symbol)}</small></span></a>`
const status = (x) => `<span class="stage s${stage(x)}"><i></i>${bands[stage(x)].label}</span>`
const referenceNumber = () => 'MB–' + String(state.colony.indexOf(s) + 1).padStart(3, '0')
const organismLink = () => (s.id === 'metabol' ? '#/' : '#/organism/' + s.id)
const citation = () =>
  `Metabol. A Token with a Metabolism. Experiment ${referenceNumber()}, hour ${s.hour}. Version 1. https://cianmanrun.github.io/metabol/`
function shell() {
  const current = page === 'organism' ? 'Token physiology' : page[0].toUpperCase() + page.slice(1)
  $('header').innerHTML =
    `<div class="bar">${logo}<div class="context"><span>/</span><a href="#/research">Computational Finance</a> &gt; ${current}</div>
 <nav aria-label="Main">${[...nav, 'Launch'].map((x, i) => `<a href="${i ? '#/' + x.toLowerCase() : organismLink()}" ${x.toLowerCase() === page ? 'aria-current="page"' : ''}>${x.toLowerCase()}</a>`).join('<span>/</span>')}<span>/</span><a target="_blank" rel="noreferrer" aria-label="GitHub repository" href="${repo}">${git}</a></nav>
 ${ico('menu', 'Menu', 'menu')}</div>`
  $('footer').innerHTML =
    `<div>Metabol · Interactive research edition &nbsp; / &nbsp; <a href="#/research">Methods</a> &nbsp; / &nbsp; <a href="${repo}" target="_blank" rel="noreferrer">GitHub</a></div><span>Local simulation · No transactions are submitted.</span>`
  margin()
}
function margin() {
  const idx = state.colony.indexOf(s),
    near = (dx) => state.colony[(idx + dx + state.colony.length) % state.colony.length]
  const t = totals(s)
  $('#margin').innerHTML = `
 <section><h3>Access experiment</h3>
 <a href="${organismLink()}">View organism</a><a href="#/research">Research &amp; methods</a><a href="${repo}/blob/main/src/model.js" target="_blank" rel="noreferrer">Model source</a>
 <a href="#/launch">Launch a specimen</a></section>
 <section><h3>Current reading <small>${referenceNumber()}</small></h3>
 <div class="reading">${duration(runway(s))}</div><div class="muted">Estimated runway without new fees</div>
 ${entries([
   ['Organism', esc(s.name)],
   ['Strategy', types[s.type].name],
   ['Clock', 'Hour ' + s.hour],
   ['Life stage', status(s)],
 ])}
 ${['organism', 'metabolism', 'launch'].includes(page) ? '' : '<div class="row">' + btn('side-feed', 'Feed organism', 'primary') + btn('side-advance', 'Run drought') + '</div>'}</section>
 <section><h3>Reserve levels</h3>${levels()}<div class="muted">Thresholds use baseline operating hours.</div></section>
 <section><h3>Next fee allocation</h3>${allocation(split(s))}</section>
 <section><h3>Appendices</h3>
 <a href="#/metabolism">I. &nbsp;Energy ledger</a><a href="#/species">II. &nbsp;Species directory</a><a href="#/ecosystem">III. &nbsp;Population statistics</a><a href="#/survival">IV. &nbsp;Survival rankings</a><a href="#/research">V. &nbsp;Comparative experiments</a></section>
 <section><h3>Browse specimens</h3>
 <div class="browse"><a href="#/organism/${near(-1).id}">&lt; previous</a> &nbsp;|&nbsp; <a href="#/organism/${near(1).id}">next &gt;</a><span>${idx + 1} of ${state.colony.length}</span></div></section>
 <section><h3>Verification &amp; files</h3>
 ${btn('side-verify', 'Verify ledger', 'aslink')}${btn('side-print', 'Print / save as PDF', 'aslink')}${btn('side-export', 'Download experiment (JSON)', 'aslink')}${btn('side-csv', 'Download events (CSV)', 'aslink')}${btn('side-cite', 'Cite this experiment', 'aslink')}</section>
 <section><h3>Record totals</h3>${entries([
   ['Fee inputs', fmt(t.input) + ' SOL'],
   ['Operating costs', fmt(t.spend) + ' SOL'],
   ['Liquidity budget', fmt(t.liquidity) + ' SOL'],
   ['Burn budget', fmt(t.burn) + ' SOL'],
   ['Events', s.events.length],
 ])}</section>
 <section><h3>Contract address</h3>${s.mint ? `<a class="mint" href="https://solscan.io/token/${s.mint}" target="_blank" rel="noreferrer">${esc(s.mint)}</a>` : '<span class="muted">CA: TBA</span>'}</section>`
}
function levels() {
  return `<div class="rungs">${bands.map((b, i) => `<button data-act="band:${i}" class="${i === stage(s) ? 'now' : ''} ${i >= stage(s) ? 'lit' : ''}"><i></i><span>${b.label}</span><small>${['120h +', '72–120h', '24–72h', '0–24h', '0h'][i]}</small></button>`).join('')}</div><div class="coverage">Reserve health <b>${Math.min(100, Math.floor((s.balance / (s.rate * 120)) * 100))}%</b></div>`
}
function paperTop() {
  if (['launch', 'species', 'ecosystem', 'survival'].includes(page))
    return `<div class="record">[Metabol Lab &nbsp;·&nbsp; ${sim}]</div>`
  return `<div class="record">[${referenceNumber()} &nbsp;·&nbsp; ${s.id.startsWith('lab-') ? 'Personal specimen' : 'Reference specimen'} &nbsp;·&nbsp; ${sim}]</div>`
}

const section = (title, right = '', note = '') =>
  `<div class="section"><div><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}</div>${right}</div>`
const title = (t, desc, tools = '') =>
  `<div class="title"><div>${paperTop()}<h1>${t}</h1><p>${desc}</p></div>${tools}</div>`
function stat(name, val, ic, note = '') {
  return `<div class="stat"><div>${icon(ic, 16)} ${name}</div><strong>${val}</strong>${note ? `<small>${note}</small>` : ''}</div>`
}
const health = () => Math.min(1, Math.sqrt(s.balance / (s.rate * 150)))
const metric = () =>
  `<div class="wrap stats">${stat('Energy reserve', fmt(s.balance) + ' <em>SOL</em>', 'power') + stat('Metabolic rate', fmt(cost(s), 5) + ' <em>SOL/h</em>', 'heart') + stat('Estimated runway', duration(runway(s)), 'clock') + stat('Life stage', status(s), 'flask')}</div>`
const plate =
  () => `<div class="plate"><canvas id="organism" aria-label="Procedural cell, ${bands[stage(s)].label} stage"></canvas>
<svg class="labels" viewBox="0 0 650 480" aria-hidden="true">
<path d="M455 142L519 78H608M318 240l55 58h108M203 273l-78 82H31"/>
<g><circle cx="455" cy="142" r="4"/><circle cx="318" cy="240" r="4"/><circle cx="203" cy="273" r="4"/></g>
<text x="509" y="68">Membrane</text><text x="508" y="327">Nucleus</text><text x="10" y="345">Energy store</text></svg>
<div class="optics">${ico('pause', 'Pause motion', 'pause')}<span></span>${ico('out', 'Zoom out', 'minus')}<output>1×</output>${ico('in', 'Zoom in', 'plus')}<span></span>${ico('expand', 'Expand view', 'expand')}</div>
<div class="scale">100 px</div></div>`
function home() {
  const first = s.id === 'metabol'
  return `<article class="paper">
 ${paperTop()}
 <div class="intro">
 <div class="seal">${avatar(s, 78)}</div>
 <div><h1>${first ? 'Metabol: A Token with a Metabolism' : esc(s.name) + ' (' + esc(s.symbol) + '): Specimen Record'}</h1>
 <div class="byline"><a href="#/species">${esc(s.name)}</a> (organism), <a href="#/research">${types[s.type].name}</a> (survival strategy), <a href="#/ecosystem">Metabol Lab</a></div>
 <p class="question">If trading stopped today, how long could this token survive?</p></div></div>
 ${s.id.startsWith('lab-') ? `<section class="profile"><p>${esc(s.description || types[s.type].text)}</p>${['website', 'social'].map((k) => ((s[k] || '').startsWith('https://') ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(s[k]) + '">' + (k === 'social' ? 'X profile' : 'Website') + '</a>' : '')).join(' ')} ${s.mint ? btn('public', 'Market data') : ''} ${btn('export', 'Export JSON', 'aslink')}</section>` : ''}
 <p class="abstract"><b>Abstract.</b> I feed on trading fees. When the market is busy, I store some of that income in a reserve and set aside the rest for liquidity and token burns. When trading slows, I spend less. Below 24 hours of baseline coverage, I enter hibernation. This experiment asks how long my reserve can sustain me without another trade. Feed me a simulated fee, or run a drought and watch my metabolism change. Every step can be replayed from the ledger.</p>
 <div class="metadata"><div><b>Subjects:</b> <a href="#/metabolism">Token economics</a>, <a href="#/survival">Survival analysis</a>, <a href="#/research">Adaptive systems</a></div><div><b>Model:</b> ${types[s.type].name} · ${fmt(s.rate, 6)} SOL/h baseline · <a href="#/research">Model parameters</a></div></div>
 <div class="strip">${metric()}</div>
 <div class="experiment"><section class="specimen"><div class="section"><h2>Organism</h2><span class="muted">${referenceNumber()} · in silico</span></div>
 ${plate()}<p class="caption"><i>Fig. 1.</i> Cell size and motion reflect the available reserve. Move the pointer or zoom in.</p></section>
 ${chartBlock()}</div>
 <div class="interactive"><b>Experiment controls</b><div class="row">${btn('feed', 'Feed organism', 'primary')}${btn('advance', 'Run drought')}${btn('how', 'How it works', 'aslink')}</div><span class="muted">Simulated SOL · no wallet required</span></div>
 <div class="lower"><div>${section('Recent activity', link('metabolism', 'All events'))}<div class="events">${ledger(
   s.events
     .map((e, i) => i)
     .reverse()
     .slice(0, 5),
 )}</div></div>
 <div>${section('Inside the organism', link('research', 'Methods'))}${anatomy()}</div></div>
 <div class="cta"><b>Further experiments</b> ${link('launch', 'Launch a specimen')} ${link('research', 'Compare four strategies')} ${btn('cite', 'Cite this experiment', 'aslink')}</div></article>`
}
function chartBlock() {
  return `<section class="chartgrid"><div class="plot"><div class="section"><h2>Metabolic activity</h2><div class="tabs">${[
    [24, '24h'],
    [72, '3d'],
    [168, '7d'],
    [0, 'All'],
  ]
    .map(([h, n]) => `<button data-act="range:${h}" aria-pressed="${period === h}">${n}</button>`)
    .join('')}</div></div>
 <div class="chartbody"><div class="legend"><span><i></i>Energy reserve</span><span><i></i>Fee intake</span><span>Hour ${s.hour} · SOL</span></div>
 <div class="chart"><svg tabindex="0" role="img" aria-label="Reserve history. Arrow keys inspect samples, Enter opens the event."></svg><output hidden></output></div></div>
 <p class="caption"><i>${page === 'organism' ? 'Fig. 2.' : 'Fig. 1.'}</i> Energy reserve over simulated hours. Select a point to view its record.</p></div></section>`
}

function drawChart() {
  const svg = $('.chart svg')
  if (!svg) return
  const w = svg.clientWidth,
    h = svg.clientHeight
  if (!w || !h) return
  const events = s.events,
    data = [
      { hour: 0, after: s.initial, input: 0, id: -1 },
      ...events.map((x, i) => ({ ...x, id: i })),
    ].filter((e) => !period || e.hour >= s.hour - period)
  const vs = data.map((v) => v.after / unit),
    low = Math.min(...vs),
    high = Math.max(...vs),
    pad = Math.max(0.02, (high - low) * 0.14)
  const lo = Math.max(0, low - pad),
    hi = high + pad,
    format = (y) => +y.toFixed(hi - lo < 0.2 ? 3 : 2)
  const x = (i) => 6 + (i * (w - 66)) / Math.max(1, vs.length - 1),
    y = (n) => 9 + ((h - 39) * (hi - n)) / (hi - lo)
  const line = vs.map((v, i) => [x(i).toFixed(1), y(v).toFixed(1)].join(',')).join(' ')
  let grid = ''
  for (let i = 0; i < 5; i++) {
    const v = lo + ((hi - lo) * i) / 4
    grid += `<path d="M6 ${y(v)}H${w - 57}" stroke="#d7d1c2" stroke-dasharray="2 3"/><text x="${w - 2}" y="${y(v) + 4}" text-anchor="end">${format(v)}</text>`
  }
  const parts = Math.min(data.length - 1, w > 550 ? 6 : 3)
  for (let i = 0; i <= parts; i++) {
    const n = Math.round(((vs.length - 1) * i) / (parts || 1))
    grid += `<text x="${x(n)}" text-anchor="${i ? 'middle' : 'start'}" y="${h - 5}">H${data[n].hour}</text>`
  }
  const last = vs.length - 1
  svg.innerHTML = `<defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#efaf21" stop-opacity=".19"/><stop offset="1" stop-color="#efaf21" stop-opacity="0"/></linearGradient></defs>${grid}<polygon points="6,${h - 30} ${line} ${x(last)},${h - 30}" fill="url(#wash)"/><polyline points="${line}" fill="none" stroke="#362a1b" stroke-width="1.45" stroke-linejoin="round"/>
 ${data.map((v, i) => (v.input ? `<rect x="${x(i) - 2.6}" y="${y(vs[i]) - 2.6}" width="5" height="5" fill="#d99200"/>` : '')).join('')}
 <circle cx="${x(last)}" cy="${y(vs[last])}" r="4" fill="#a56900"/><path id="cursor" stroke="#9e8142" stroke-dasharray="4 3"/>`
  const tip = $('.chart output')
  let index = last
  function at(i) {
    index = Math.max(0, Math.min(last, i))
    const e = data[index]
    $('#cursor').setAttribute('d', `M${x(index)} 4V${h - 28}`)
    tip.hidden = false
    tip.style.left = Math.min(w - 178, Math.max(0, x(index) - 78)) + 'px'
    tip.innerHTML = `Hour ${e.hour}<br>Reserve ${fmt(e.after)} SOL<br>Intake +${fmt(e.input)} SOL`
  }
  const point = (e) => Math.round(((e.clientX - svg.getBoundingClientRect().left - 6) * last) / (w - 66))
  svg.onpointermove = (e) => at(point(e))
  svg.onblur = svg.onpointerleave = () => {
    tip.hidden = true
    $('#cursor').removeAttribute('d')
  }
  svg.onclick = (e) => {
    at(point(e))
    if (data[index].id >= 0) receipt(data[index].id)
  }
  svg.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      at(index + (e.key === 'ArrowLeft' ? -1 : 1))
    }
    if (e.key === 'Enter' && data[index].id >= 0) {
      e.preventDefault()
      receipt(data[index].id)
    }
  }
}
function anatomy() {
  return `<div class="anatomy">${[
    ['Stomach', 'Collects fee inputs and divides each intake across three budgets.'],
    ['Heart', 'Sets aside a share for liquidity to support trading.'],
    ['Fat reserve', 'Stores the remaining energy to pay future operating costs.'],
    ['Brain', 'Chooses a spending rate using the current reserve and strategy.'],
    ['Immune system', 'Slows spending when coverage falls and prevents overdrafts.'],
  ]
    .map(([a, b], i) => `<div>${glyph(i + 1, 27)}<h3>${a}</h3><p>${b}</p></div>`)
    .join('')}</div>`
}
function ledger(ids) {
  return ids.length
    ? `<div class="ledger"><div class="tablehead"><span>Hour</span><span>Event</span><span>Stage</span><span>Change (SOL)</span></div>${ids
        .map((i) => {
          const e = s.events[i]
          return `<button data-act="receipt:${i}"><span class="dim">H${String(e.hour).padStart(3, '0')}</span><span class="eventname ${e.input ? 'green' : ''}">${icon(e.input ? 'plus' : 'heart')}${e.input ? 'Fee intake' : e.spend ? 'Operating cost' : 'Dormant'}</span><span class="small">${bands[stage(s, e.after)].label}</span><span>${e.after > e.before ? '+' : ''}${fmt(e.after - e.before, 6)}</span>${icon('next', 15)}</button>`
        })
        .join('')}</div>`
    : '<p class="empty">No events in this view. Feed the organism or advance the clock.</p>'
}
function anatomyRows(x) {
  const t = totals(x)
  return entries([
    ['Specimen age', x.hour + ' hours'],
    ['Starting reserve', fmt(x.initial, 9)],
    ['Total fee intake', '+ ' + fmt(t.input, 9)],
    ['Liquidity budget', '− ' + fmt(t.liquidity, 9)],
    ['Burn budget', '− ' + fmt(t.burn, 9)],
    ['Operating costs', '− ' + fmt(t.spend, 9)],
    ['Current reserve', fmt(x.balance, 9) + ' SOL'],
  ])
}
function entries(rows) {
  return '<dl>' + rows.map(([l, r]) => `<div><dt>${l}</dt><dd>${r}</dd></div>`).join('') + '</dl>'
}
function metabolism() {
  return `<div class="wrap body">${title('Metabolism', 'Follow every simulated fee from intake to storage, liquidity and burn budgets. Select an event to inspect the arithmetic.', pick())}
 <div class="split"><div><h2>Energy ledger</h2>${anatomyRows(s)}${btn('verify', icon('check') + ' Verify ledger')}</div><div><h2>Next fee allocation</h2>${allocation(split(s))}<p>${types[s.type].name} strategy · ${types[s.type].text} Budgets are allocations in the model. No swaps or burns are submitted.</p><div class="row">${btn('feed', icon('feed') + ' Feed organism', 'primary')}${btn('advance', 'Run drought')}</div></div></div>
 ${chartBlock()}
 ${section('Event log', btn('csv', icon('download') + ' Export CSV', 'quiet'))}<div class="row"><select id="filter" aria-label="Event filter"><option value="all">All events</option><option value="in">Fee intake</option><option value="out">Operating costs</option><option value="change">Stage changes</option></select><span class="dim">All amounts in SOL</span></div>
 <div id="log"></div></div>`
}
function allocation(r) {
  return `<div class="allocation" aria-label="Allocation">${r.map((x) => `<i style="width:${x}%"></i>`).join('')}</div><div class="splitkey">${r.map((x, i) => `<span>${['Reserve', 'Liquidity', 'Burn'][i]} <b>${x}%</b></span>`).join('')}</div>`
}
function log() {
  const a = s.events
    .map((_, i) => i)
    .reverse()
    .filter((i) => {
      let e = s.events[i]
      return (
        filter === 'all' ||
        (filter === 'in' && e.input) ||
        (filter === 'out' && e.spend) ||
        (filter === 'change' && stage(s, e.before) !== stage(s, e.after))
      )
    })
  const total = Math.ceil(a.length / 10)
  rangePage = Math.min(rangePage, Math.max(0, total - 1))
  $('#log').innerHTML =
    ledger(a.slice(rangePage * 10, rangePage * 10 + 10)) +
    (total > 1
      ? `<div class="pages"><button data-act="prev" ${!rangePage ? 'disabled' : ''}>Previous</button> ${rangePage + 1} / ${total} <button data-act="next" ${rangePage + 1 === total ? 'disabled' : ''}>Next</button></div>`
      : '')
}
function launch() {
  return `<div class="wrap body">${title('Launch a specimen.', 'Design a token and test its operating strategy before launch. The lab runs in your browser. No wallet or payment required.')}
 <form id="create" class="split creation"><div>
 <h2>01 &nbsp; Identity</h2><div class="fields"><label>Token name<input name="name" required maxlength="32" placeholder="Your organism" pattern=".*\\S.*"></label><label>Ticker<input name="symbol" required maxlength="10" pattern="[A-Za-z0-9]{1,10}" placeholder="CELL"></label></div>
 <label>Token artwork <small>Optional</small><span class="upload"><input id="file" type="file" accept="image/png,image/jpeg,image/webp">${icon('upload', 20)}<span id="chosen">Choose PNG, JPEG or WebP · up to 4 MB</span></span></label>
 <label>Solana mint <small>Optional · for an existing token</small><input name="mint" pattern="[1-9A-HJ-NP-Za-km-z]{32,44}" placeholder="Paste the public mint address" spellcheck="false"></label>
 <button type="button" class="textlink" data-act="quote">Check public market data ${icon('search', 15)}</button><div id="market" aria-live="polite"></div>
 <details><summary>Token description & links</summary>
 <label>Description<textarea name="description" rows="3" maxlength="300" placeholder="What makes your specimen different?"></textarea></label>
 <label>Website<input type="url" name="website" maxlength="200" placeholder="https://" pattern="https://.+"></label>
 <label>X profile<input type="url" name="social" maxlength="200" placeholder="https://x.com/" pattern="https://x[.]com/.+"></label></details>
 <h2>02 &nbsp; Strategy</h2><div class="strategies">${types.map((v, i) => `<label><input type="radio" name="strategy" value="${i}" ${i === 3 ? 'checked' : ''}><span>${glyph(i, 27)}<b>${v.name}</b><small>${v.tag}</small></span></label>`).join('')}</div>
 <h2>03 &nbsp; Initial conditions</h2><div class="fields"><label>Starting SOL<input type="number" name="reserve" min="0.001" max="10000" step="0.001" required value="5"></label><label>Base cost · SOL/h<input type="number" name="rate" required min="0.0001" max="10" step="0.0001" value="0.05"></label></div></div>
 <aside><div class="review"><div class="kicker">SPECIMEN PREVIEW</div><div id="preview"></div>
 <button class="button primary" type="submit">Review simulation ${icon('next')}</button><p>Saving creates a local specimen only. It does not mint a token or move SOL.</p></div>
 <details><summary>Ready for a real token?</summary><p>Pump.fun has its own creation form and wallet confirmation. You can export your lab settings first. Fee routing and this model do not carry over automatically.</p><a class="textlink" href="https://pump.fun/create" target="_blank" rel="noopener noreferrer">Open pump.fun ${icon('arrow')}</a></details></aside></form></div>`
}
function values() {
  const f = new FormData($('#create')),
    name = f.get('name').trim(),
    symbol = f.get('symbol').trim().toUpperCase()
  return {
    ...editProfile(Object.fromEntries(f)),
    ...make({
      name,
      symbol,
      type: +f.get('strategy'),
      id: 'lab-' + Date.now().toString(36),
      mint: f.get('mint').trim(),
      art,
      initial: Math.round(Math.min(10000, Math.max(0.001, +f.get('reserve'))) * unit),
      rate: Math.round(Math.min(10, Math.max(0.0001, +f.get('rate'))) * unit),
    }),
  }
}
function preview() {
  const x = values()
  $('#preview').innerHTML =
    `<div class="ident">${art ? avatar(x, 46) : glyph(x.type)}<span>${esc(x.name) || 'New specimen'}<small>${esc(x.symbol) || 'TICKER'}</small></span></div>${allocation(split(x))}<p>${types[x.type].text}</p>${entries(
      [
        ['Starting stage', status(x)],
        ['Drought runway', duration(runway(x))],
      ],
    )}`
}
function species() {
  return `<div class="wrap body">${title('Species', 'Browse the reference population and your own experiments. Select any specimen to study its metabolism.', link('launch', 'Launch specimen', 'button primary'))}<div class="filters"><label>${icon('search')}<input type="search" id="search" placeholder="Find a name or ticker" aria-label="Search species"></label><select id="scope" aria-label="Population"><option value="">All specimens</option><option value="lab">My experiments</option><option value="ref">Reference set</option></select><select id="type" aria-label="Strategy"><option value="">All strategies</option>${types.map((t, i) => `<option value="${i}">${t.name}</option>`).join('')}</select><select aria-label="Order" id="order"><option value="new">Newest first</option><option value="energy">Energy reserve</option><option value="life">Longest runway</option></select></div><div id="list"></div></div>`
}
function list() {
  const query = $('#search').value.trim().toLowerCase(),
    type = $('#type').value,
    scope = $('#scope').value
  const matches = state.colony.filter(
    (x) =>
      (x.name + ' ' + x.symbol + ' ' + x.mint).toLowerCase().includes(query) &&
      (type === '' || +type === x.type) &&
      (!scope || (scope === 'lab') === x.id.startsWith('lab-')),
  )
  const order = $('#order').value
  matches.sort((a, b) =>
    order === 'life'
      ? runway(b) - runway(a)
      : order === 'energy'
        ? b.balance - a.balance
        : state.colony.indexOf(b) - state.colony.indexOf(a),
  )
  $('#list').innerHTML =
    `<p class="dim">${matches.length} specimens · local lab</p><div class="species">${matches
      .map(
        (x) =>
          `<article>${label(x)}${entries([
            ['Strategy', types[x.type].name],
            ['Stage', status(x)],
            ['Reserve', fmt(x.balance) + ' SOL'],
            ['Runway', duration(runway(x))],
          ])}<div class="row">${link('organism/' + x.id, 'Inspect')}${x.mint ? `<a href="https://solscan.io/token/${x.mint}" target="_blank" rel="noreferrer">Solscan ↗</a>` : ''}</div></article>`,
      )
      .join(
        '',
      )}</div>${!matches.length ? '<p class="empty">No matching specimens. Adjust your filters or launch a new one.</p>' : ''}`
}
const sum = (fn) => state.colony.reduce((a, x) => a + fn(x), 0)
function ecosystem() {
  const total = sum((x) => x.balance)
  return `<div class="wrap body">${title('Ecosystem', 'Explore the whole population stored on this device. Larger circles indicate more stored energy. Select one to open its record.')}
 <div class="stats">${
   stat('Specimens', state.colony.length, 'flask') +
   stat('Stored energy', fmt(total) + ' <em>SOL</em>', 'power') +
   stat(
     'Active',
     sum((x) => +(stage(x) < 3)),
     'heart',
   ) +
   stat(
     'Hibernating',
     sum((x) => +(stage(x) === 3)),
     'clock',
   )
 }</div>
 <div class="split eco"><div><h2>Energy distribution</h2><div class="habitat">${state.colony.map((x, i) => `<a href="#/organism/${x.id}" title="${esc(x.name)} · ${fmt(x.balance)} SOL" style="--r:${Math.round(56 + 150 * Math.sqrt(x.balance / Math.max(1, total)))}px">${avatar(x, 22)}<span>${esc(x.symbol)}</span></a>`).join('')}</div></div>
 <div><h2>Population by stage</h2>${entries(bands.map((b, i) => [b.label, sum((x) => +(stage(x) === i))]))}<h2>Lifetime allocation</h2>${entries(
   [
     ['Fee intake', fmt(sum((x) => totals(x).input)) + ' SOL'],
     ['Liquidity budget', fmt(sum((x) => totals(x).liquidity)) + ' SOL'],
     ['Burn budget', fmt(sum((x) => totals(x).burn)) + ' SOL'],
     ['Operating costs', fmt(sum((x) => totals(x).spend)) + ' SOL'],
   ],
 )}</div></div>${link('survival', 'View survival rankings')}</div>`
}
function survival() {
  return `<div class="wrap body">${title('Survival', 'If all fee income stopped now, how long could each organism keep operating? Runway includes the automatic spending cuts in each stage.', btn('rankcsv', icon('download') + ' Export rankings'))}
 <div class="row">Rank by <select id="rank" aria-label="Rank by"><option value="run">Estimated runway</option><option value="age">Age in lab hours</option><option value="reserve">Reserve</option></select></div><div id="ranking"></div>
 <p class="hint">Each specimen has an independent clock. This ranks modeled operating time, not token price, investment performance or liquidity guarantees.</p>${link('research', 'See the calculation')}</div>`
}
function sorted() {
  const f = { run: runway, age: (x) => x.hour, reserve: (x) => x.balance }[$('#rank').value]
  return [...state.colony].sort((a, b) => f(b) - f(a))
}
function rank() {
  $('#ranking').innerHTML =
    `<div class="table"><table><thead><tr>${['#', 'Organism', 'Stage', 'Age', 'Reserve', 'Runway'].map((k) => '<th>' + k + '</th>').join('')}</tr></thead><tbody>${sorted()
      .map(
        (x, i) =>
          `<tr><td>${i + 1}</td><td>${label(x)}</td><td>${status(x)}</td><td>${x.hour}h</td><td>${fmt(x.balance)} SOL</td><td>${duration(runway(x))}</td></tr>`,
      )
      .join('')}</tbody></table></div>`
}
function replay() {
  const samples = types.map((v, type) => {
    const run = make({ ...s, type })
    for (const e of s.events) step(run, e.input, e.tick)
    return run
  })
  const top = Math.max(1, ...samples.map((x) => x.balance))
  return `<div class="split lab"><div><div class="kicker">EXPERIMENT 02</div><h2>Replay the same fees</h2><p>Each strategy starts with ${fmt(s.initial)} SOL and faces the same ${s.events.length} inputs from ${esc(s.name)}. The bars compare ending reserves. The second figure is remaining runway without new income.</p>${link('metabolism', 'Inspect input history')}</div>
 <div>${samples.map((x) => `<div class="trial"><div>${types[x.type].name}<span>${fmt(x.balance)} SOL · ${duration(runway(x))}</span></div><meter value="${x.balance}" min="0" max="${top}"></meter></div>`).join('')}</div></div>`
}
async function quote(mint, target) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
    target.textContent = 'Enter a public Solana token mint.'
    return
  }
  target.textContent = 'Reading the most liquid indexed pair…'
  try {
    const r = await fetch('https://api.dexscreener.com/token-pairs/v1/solana/' + mint, {
      signal: AbortSignal.timeout(9500),
      credentials: 'omit',
    })
    if (!r.ok) throw Error()
    const [x] = (await r.json())
      .filter((t) => t.baseToken?.address === mint)
      .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))
    if (
      target.isConnected &&
      target.id === 'market' &&
      $('#create') &&
      $('#create [name=mint]').value.trim() !== mint
    )
      return
    if (!x) {
      target.textContent = 'No indexed base-token pair found. You can still run a local experiment.'
      return
    }
    const usd = (n) =>
      n == null || !isFinite(Number(n))
        ? 'Unavailable'
        : Number(n).toLocaleString('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumSignificantDigits: 7,
          })
    target.innerHTML = `<h3>${esc(x.baseToken.symbol)} / ${esc(x.quoteToken?.symbol || '—')}</h3>${entries([
      ['Price', usd(x.priceUsd)],
      ['Liquidity', usd(x.liquidity?.usd)],
      ['Volume · 24h', usd(x.volume?.h24)],
    ])}
  <small>DEX Screener · retrieved ${new Date().toISOString().slice(11, 19)} UTC</small><p>Public market data is separate from lab balances.</p>
  <a class="textlink" href="https://solscan.io/token/${mint}" target="_blank" rel="noreferrer">Check mint on Solscan ${icon('arrow')}</a>`
  } catch {
    target.textContent = 'Market lookup unavailable. Check your connection and try again.'
  }
}
function editProfile(x) {
  return {
    description: String(x.description || '').slice(0, 300),
    website: String(x.website || '').slice(0, 200),
    social: String(x.social || '').slice(0, 200),
  }
}

function research() {
  return `<div class="wrap body">${title('Research', 'What happens after the last trade? Change one assumption at a time and compare the four strategies under the same conditions.', pick())}
 <div class="split lab"><div><div class="kicker">EXPERIMENT 01</div><h2>Simulate a drought</h2><p>Start all four strategies with the current reserve and base cost of ${esc(s.name)}. No new fees arrive. Move the slider to compare their remaining balances.</p>
 <label>Drought length <output id="hours"></output><input type="range" id="compare" min="0" max="720" step="1" value="${compareHours}"></label>
 <p>${fmt(s.balance)} SOL starting reserve · ${fmt(s.rate, 6)} SOL/h baseline. This comparison leaves the ledger untouched.</p></div><div id="results"></div></div>${replay()}
 ${section('Model anatomy')}${anatomy()}
 ${section('Methods & assumptions')}
 <div class="methods"><div><h3>01 / Conservation of energy</h3><p>F is a simulated creator fee in SOL. Fractions r and l fund reserves and liquidity. The remainder is earmarked for burns. We track allocations only. There is no real trading or token supply change.</p><code>Reserve′ = Reserve + r × F − Cost</code><p>All balances use integer lamports. The model rounds reserve and liquidity shares down and sends any remainder to the burn budget.</p></div>
 <div><h3>02 / Measuring runway</h3><p>At the start of every hour the ratio of reserve to baseline cost selects the stage. Reserve health is baseline coverage as a percentage of the 120-hour growth threshold, capped at 100%. The lab spends the smaller of the stage budget and the current reserve. Runway counts the final partially funded hour as a fraction.</p><code>Coverage = Reserve ÷ Base hourly cost</code>${entries(bands.map((b, i) => [b.label, ['≥ 120h · 100%', '72–120h · 85%', '24–72h · 60%', '0–24h · by strategy', 'Empty · 0%'][i]]))}</div>
 <div><h3>03 / Strategy parameters</h3><p>Each line lists reserve, liquidity and burn percentages, followed by the fraction of base cost used in hibernation.</p>${entries(types.map((t) => [t.name, t.split.join(' / ') + ' · ' + Math.round(t.slow * 100) + '%']))}<p>Octopus switches to 85 / 10 / 5 when pre-intake coverage is below 72h. Strategy labels describe fixed rules, not trained AI.</p></div>
 <div><h3>04 / Reproducing results</h3><p>Eight reference specimens start with 168 hours of deterministic generated fee inputs. Feeding adds one event without advancing time. Running a drought advances the selected clock with zero fees. No background spending occurs.</p><p>Export a complete record or check it by replaying each input and comparing all computed balances. This verifies model consistency only, not on-chain provenance.</p><div class="row">${btn('verify', 'Verify ledger') + btn('export', 'Export JSON')}</div></div></div>
 ${section('Lab storage')}<p>Changes stay on this browser. A reset affects only the selected specimen. Export a copy first if you want to keep the history.</p><div class="row">${btn('reset', s.id.startsWith('lab-') ? 'Remove specimen' : 'Reset specimen') + btn('import', 'Import experiment')}<input id="importer" type="file" accept=".json" hidden><a href="${repo}/blob/main/src/model.js" class="textlink" target="_blank" rel="noreferrer">Read model source ${icon('arrow')}</a></div>
 </div>`
}
function compare() {
  compareHours = +$('#compare').value
  $('#hours').textContent = compareHours + 'h'
  $('#results').innerHTML = types
    .map((v, type) => {
      const x = make({ ...s, type, initial: s.balance })
      for (let i = 0; i < compareHours; i++) step(x)
      return `<div class="trial"><div>${v.name} <span>${fmt(x.balance, 5)} SOL · ${bands[stage(x)].label}</span></div><meter value="${x.balance}" min="0" max="${s.balance || 1}"></meter></div>`
    })
    .join('')
}
function modal(t, html) {
  dialog.innerHTML = `<div class="modhead"><h2 id="modal-title">${t}</h2>${ico('close', 'Close', 'close')}</div>${html}`
  if (!dialog.open) dialog.showModal()
}
function receipt(i) {
  const e = s.events[i]
  if (!e) return
  modal(
    'Event #' + (i + 1),
    `<p>${esc(s.name)} · Hour ${e.hour} · ${e.tick ? 'Hourly step' : 'Manual feed'}</p>${entries([
      ['Incoming fees', fmt(e.input, 9) + ' SOL'],
      ['Liquidity budget', fmt(e.liquidity, 9)],
      ['Burn budget', fmt(e.burn, 9)],
      ['Opening reserve', fmt(e.before, 9)],
      ['Stored fees', '+ ' + fmt(e.reserve, 9)],
      ['Operating cost', '− ' + fmt(e.spend, 9)],
      ['Closing reserve', fmt(e.after, 9) + ' SOL'],
      ['Stage', bands[stage(s, e.after)].label],
    ])}<p>Local model record · SOL units</p>${btn('verify', 'Verify full ledger')}`,
  )
}
function render(reset = false) {
  const [, route, id] = location.hash.split('/')
  anim?.stop()
  observer?.disconnect()
  dialog.close()
  document.body.classList.remove('expanded')
  const map = { organism: home, launch, species, metabolism, ecosystem, survival, research }
  page = Object.hasOwn(map, route) ? route : 'organism'
  if (page === 'organism' && reset) state.active = state.colony.find((x) => x.id === id)?.id || 'metabol'
  s = state.colony.find((x) => x.id === state.active) || state.colony[0]
  zoom = 1
  art = ''
  document.title =
    'Metabol — ' + (page === 'organism' ? 'A token with a metabolism' : page[0].toUpperCase() + page.slice(1))
  shell()
  main.innerHTML =
    (temporary ? '<div class="warning">Storage unavailable. Export before closing this page.</div>' : '') +
    map[page]()
  if ($('#organism')) {
    anim = cell($('#organism'), health(), s.type)
    if (anim.paused) pauseUI(true)
  }
  if ($('.chart')) {
    observer = new ResizeObserver(drawChart)
    observer.observe($('.chart'))
    drawChart()
  }
  if ($('#specimen'))
    $('#specimen').onchange = (e) => {
      state.active = e.target.value
      rangePage = 0
      render()
    }
  if ($('#filter')) {
    $('#filter').value = filter
    $('#filter').onchange = (e) => {
      filter = e.target.value
      rangePage = 0
      log()
    }
    log()
  }
  if ($('#search')) {
    all('.filters input,.filters select').forEach((el) => (el.oninput = list))
    list()
  }
  if ($('#rank')) {
    $('#rank').onchange = rank
    rank()
  }
  if ($('#compare')) {
    $('#compare').oninput = compare
    compare()
    $('#importer').onchange = importLab
  }
  if ($('#create')) {
    $('#create [name=mint]').oninput = () => {
      $('#market').replaceChildren()
    }
    $('#create').oninput = preview
    preview()
    $('#file').onchange = upload
    $('#create').onsubmit = (e) => {
      e.preventDefault()
      const x = values()
      if (!x.name || !x.symbol) return notify('Enter a name and ticker.')
      if (state.colony.some((y) => y.symbol === x.symbol))
        return notify('This ticker is already in your lab.')
      modal(
        'Review specimen',
        `<p>${esc(x.name)} · ${esc(x.symbol)}</p>${entries([
          ['Strategy', types[x.type].name],
          ['Reserve', fmt(x.balance) + ' SOL'],
          ['Baseline', fmt(x.rate, 6) + ' SOL/h'],
          ['Runway', duration(runway(x))],
        ])}<p>This creates a local simulation only. It will appear in Species, Ecosystem and Survival on this device.</p>${btn('create', 'Launch in lab', 'primary')}`,
      )
    }
  }
  if (reset) {
    scrollTo(0, 0)
    main.focus({ preventScroll: true })
  }
}
async function upload(e) {
  const f = e.target.files[0]
  if (!f) return
  const form = $('#create'),
    name = $('#chosen')
  art = ''
  form.querySelector('[type=submit]').disabled = true
  try {
    if (!['image/jpeg', 'image/webp', 'image/png'].includes(f.type) || f.size > 4194304) throw Error()
    const img = await createImageBitmap(f),
      cv = document.createElement('canvas'),
      k = Math.min(img.width, img.height)
    cv.width = cv.height = 192
    cv.getContext('2d').drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, 192, 192)
    img.close()
    if (!form.isConnected) return
    art = cv.toDataURL('image/webp', 0.9)
    name.textContent = f.name
  } catch {
    name.textContent = 'Choose another PNG, JPEG or WebP under 4 MB'
    e.target.value = ''
  } finally {
    form.querySelector('[type=submit]').disabled = false
    if (form.isConnected) preview()
  }
}
function add(x) {
  state.colony.push(x)
  state.active = x.id
  save()
  dialog.close()
  location.hash = '/organism/' + x.id
}
async function importLab(e) {
  try {
    const f = e.target.files[0]
    if (!f) return
    if (f.size > 4000000) throw Error()
    const v = JSON.parse(await f.text())
    if (
      !v.name ||
      typeof v.name !== 'string' ||
      v.name.length > 32 ||
      !/^[A-Z0-9]{1,10}$/.test(v.symbol) ||
      !Number.isInteger(v.type) ||
      v.type < 0 ||
      v.type > 3 ||
      ![v.initial, v.rate].every(Number.isSafeInteger) ||
      v.rate < 1e5 ||
      v.rate > 1e10 ||
      v.initial < 1e6 ||
      v.initial > 1e13 ||
      !Array.isArray(v.events) ||
      v.events.length > 20000
    )
      throw Error()
    const x = {
      ...editProfile(v),
      ...make({
        ...v,
        id: 'lab-' + Date.now().toString(36),
        name: v.name,
        symbol: String(v.symbol),
        art:
          typeof v.art === 'string' && /^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i.test(v.art)
            ? v.art
            : '',
        mint: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v.mint) ? String(v.mint) : '',
      }),
    }
    for (const t of v.events) {
      if (!Number.isSafeInteger(t.input) || t.input < 0 || t.input > 1e11 || typeof t.tick !== 'boolean')
        throw Error()
      step(x, t.input, t.tick)
    }
    if (!verify(v)) throw Error()
    add(x)
  } catch {
    notify('Cannot import. Select a valid, unmodified Metabol JSON export.')
  }
  e.target.value = ''
}
function pauseUI(stopped) {
  const el = $('[data-act="pause"]')
  el.innerHTML = icon(stopped ? 'play' : 'pause', 16)
  el.title = stopped ? 'Resume motion' : 'Pause motion'
  el.setAttribute('aria-label', el.title)
}
function actionModal(feed) {
  modal(
    feed ? 'Feed organism' : 'Run a drought',
    `<p>${feed ? 'Add one simulated creator fee. No SOL will be transferred.' : 'Advance the lab clock without fee income. Each hour is recorded in the ledger.'}</p>
 <form id="change"><label>${feed ? 'Simulated fee · SOL' : 'Duration · hours'}<input type="number" id="amount" required min="${feed ? 0.001 : 1}" step="${feed ? 0.001 : 1}" max="${feed ? 100 : 720}" value="${feed ? 1 : 24}"></label>
 <div class="row">${(feed ? [0.1, 0.5, 1, 5] : [6, 24, 72, 168]).map((v) => btn('quick:' + v, v + (feed ? ' SOL' : 'h'), 'quiet')).join('')}</div><div id="estimate"></div><button type="submit" class="button primary">${feed ? 'Feed organism' : 'Advance clock'} ${icon('next')}</button></form>`,
  )
  function calc() {
    const input = $('#amount')
    if (!input.checkValidity()) {
      $('#estimate').textContent = 'Choose an amount within the allowed range.'
      return
    }
    const v = Number(input.value),
      x = { ...s, events: [] }
    if (feed) step(x, Math.round(v * unit), false)
    else for (let i = 0; i < v; i++) step(x)
    const e = x.events[0]
    $('#estimate').innerHTML = entries([
      ...(feed
        ? [
            ['To reserve', fmt(e.reserve, 6)],
            ['Liquidity budget', fmt(e.liquidity, 6)],
            ['Burn budget', fmt(e.burn, 6)],
          ]
        : [['Spent', fmt(s.balance - x.balance, 6) + ' SOL']]),
      ['Resulting reserve', fmt(x.balance, 6) + ' SOL'],
      ['New stage', status(x)],
      ['Estimated runway', duration(runway(x))],
    ])
    return x
  }
  $('#amount').oninput = calc
  calc()
  $('#change').onsubmit = (e) => {
    e.preventDefault()
    const x = calc()
    if (!x) return
    s.events.push(...x.events)
    s.balance = x.balance
    s.hour = x.hour
    save()
    rangePage = 0
    dialog.close()
    if (page === 'organism') {
      anim.setHealth(health())
      if (feed) anim.feed()
      $('#organism').setAttribute('aria-label', 'Procedural cell, ' + bands[stage(s)].label + ' stage')
      $('.strip').innerHTML = metric()
      margin()
      $('.events').innerHTML = ledger(
        s.events
          .map((_, i) => i)
          .reverse()
          .slice(0, 5),
      )
      observer.disconnect()
      $('.chartgrid').outerHTML = chartBlock()
      observer.observe($('.chart'))
      drawChart()
    } else render()
    notify(
      feed
        ? stage(s, x.events[0].before) >= 3 && stage(s) < 3
          ? 'Awakening · the organism is active again.'
          : 'Fee recorded in the local ledger.'
        : 'Clock advanced by ' + x.events.length + ' hours.',
    )
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (!el) {
    if (e.target.closest('header a') && $('header.open')) $('[data-act="menu"]').click()
    return
  }
  const [a, v] = el.dataset.act.replace(/^side-/, '').split(':')
  switch (a) {
    case 'print':
      window.print()
      break
    case 'cite':
      modal(
        'Cite this experiment',
        '<p>' +
          esc(citation()) +
          '</p><p>Include the exported input record to reproduce this run on another device.</p>' +
          btn('bib', 'Export BibTeX') +
          ' ' +
          btn('export', 'Export record'),
      )
      break
    case 'bib': {
      const data =
        '@misc{metabol' +
        referenceNumber().replace('–', '') +
        ',\n  title = {Metabol: A Token with a Metabolism},\n  author = {{Metabol Lab}},\n  howpublished = {Interactive model},\n  url = {https://cianmanrun.github.io/metabol/},\n  note = {Specimen ' +
        referenceNumber() +
        ', lab hour ' +
        s.hour +
        '}\n}\n'
      const url = URL.createObjectURL(new Blob([data], { type: 'application/x-bibtex' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'metabol.bib'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      break
    }
    case 'menu': {
      const open = $('header').classList.toggle('open')
      el.setAttribute('aria-expanded', open)
      el.innerHTML = icon(open ? 'close' : 'menu', 19)
      break
    }
    case 'feed':
    case 'advance':
      actionModal(a === 'feed')
      break
    case 'quick':
      $('#amount').value = v
      $('#amount').oninput()
      break
    case 'how':
      modal(
        'How it works',
        `<p>${sim} · No wallet required</p><h3>01 &nbsp; Feed</h3><p>Use Feed organism to add a simulated trading fee. It is split into energy reserves and budgets for liquidity and burns.</p><h3>02 &nbsp; Observe</h3><p>The cell grows with its reserve. Its movement slows as energy runs out. Select a point on the chart to inspect its record.</p><h3>03 &nbsp; Remove the income</h3><p>Run a drought to advance time without fees. The cell cuts spending as reserves drop and hibernates below 24 hours of baseline coverage. Feed it to revive it.</p><div class="row">${btn('advance', 'Run drought', 'primary')}${link('research', 'Full model')}</div>`,
      )
      break
    case 'close':
      dialog.close()
      break
    case 'pause':
      pauseUI(anim.pause())
      break
    case 'out':
    case 'in':
      zoom = Math.min(2, Math.max(0.5, zoom + (a === 'in' ? 0.25 : -0.25)))
      anim.magnify(zoom)
      $('.optics output').textContent = zoom + '×'
      $('.plate').classList.toggle('zoomed', zoom !== 1)
      $('.scale').textContent = +(100 / zoom).toFixed(1) + ' px'
      $('[data-act="in"]').disabled = zoom === 2
      $('[data-act="out"]').disabled = zoom === 0.5
      break
    case 'expand': {
      const full = document.body.classList.toggle('expanded')
      el.title = full ? 'Exit view' : 'Expand view'
      el.setAttribute('aria-label', el.title)
      el.innerHTML = icon(full ? 'close' : 'expand', 16)
      break
    }
    case 'range':
      period = +v
      all('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b === el))
      drawChart()
      break
    case 'band': {
      const b = bands[v]
      modal(
        b.label,
        `<p>${b.detail}</p>${entries([
          ['Baseline threshold', v === '4' ? 'Empty' : fmt(s.rate * b.floor, 6) + ' SOL'],
          ['Hourly cost', fmt(Math.round(s.rate * (b.mult ?? types[s.type].slow)), 6) + ' SOL'],
          ['Current coverage', (s.balance / s.rate).toFixed(1) + ' hours'],
        ])}${link('research', 'Stage definitions')}`,
      )
      break
    }
    case 'receipt':
      receipt(+v)
      break
    case 'prev':
    case 'next':
      rangePage += a === 'next' ? 1 : -1
      log()
      $('#log').scrollIntoView({ block: 'start' })
      break
    case 'verify': {
      const valid = verify(s)
      modal(
        valid ? 'Ledger verified' : 'Ledger mismatch',
        `<p>${valid ? 'All ' + s.events.length + ' local events reproduced the recorded balances.' : 'The stored ledger differs from the model.'} This check does not establish a blockchain transaction.</p>${anatomyRows(s)}${btn('export', 'Export JSON')}`,
      )
      break
    }
    case 'csv':
      exportFile(
        s.symbol + '.csv',
        [
          'hour,fee_lamports,open_lamports,saved_lamports,liquidity_lamports,burn_lamports,cost_lamports,close_lamports',
          ...s.events.map((t) =>
            [t.hour, t.input, t.before, t.reserve, t.liquidity, t.burn, t.spend, t.after].join(','),
          ),
        ].join('\n'),
      )
      break
    case 'rankcsv':
      exportFile(
        'survival.csv',
        [
          'rank,ticker,hours,reserve_lamports,runway_hours',
          ...sorted().map((x, i) => [i + 1, x.symbol, x.hour, x.balance, runway(x)].join(',')),
        ].join('\n'),
      )
      break
    case 'export':
      exportFile(s.symbol + '.json', JSON.stringify(s, null, 2))
      break
    case 'quote':
      quote($('#create [name=mint]').value.trim(), $('#market'))
      break
    case 'public':
      modal('Market observation', '<div id="market"></div>')
      quote(s.mint, $('#market'))
      break
    case 'create':
      add(values())
      break
    case 'reset':
      modal(
        'Reset this experiment?',
        `<p>Changes to ${esc(s.name)} will be lost. Other specimens stay unchanged.</p>${btn('confirmreset', 'Confirm', 'primary')} ${btn('close', 'Cancel')}`,
      )
      break
    case 'confirmreset': {
      let i = state.colony.indexOf(s)
      if (i < presets.length) state.colony[i] = preset(i)
      else {
        state.colony.splice(i, 1)
        state.active = 'metabol'
      }
      save()
      render()
      break
    }
    case 'import':
      $('#importer').click()
      break
  }
})
dialog.addEventListener('click', (e) => {
  const r = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    dialog.close()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open) {
    if (document.body.classList.contains('expanded')) $('[data-act="expand"]').click()
    else if ($('header.open')) $('[data-act="menu"]').click()
  }
})
window.addEventListener('hashchange', () => {
  rangePage = 0
  filter = 'all'
  render(true)
})
window.addEventListener('storage', (e) => {
  if (e.key === key && e.newValue) notify('Lab updated in another tab. Reload before editing.')
})
render(true)
