import { icon, esc } from './ui.js'
import { getWallets } from '@wallet-standard/app'
import { cell } from './cell.js'
import {
  address,
  policies,
  registry,
  receipt,
  listings,
  json,
  pairFor,
  sol,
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
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function header() {
  $('header').classList.remove('open')
  $('header').innerHTML =
    `<div class="bar"><a class="brand" href="#/"><img src="mark.svg" width="21" height="21" alt="">metabol</a><nav aria-label="Main">${Object.entries(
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
    `<div>Metabol · Solana mainnet &nbsp; / &nbsp; ${route('guide', 'How it works')} &nbsp; / &nbsp; ${out(git, 'GitHub')}</div><span>Wallet approval required for every transaction.</span>`
}
function settingsView() {
  $('#ca').innerHTML = official
    ? `<button type="button" data-act="copy" title="${official}">CA &nbsp;${short(official)} ${icon('copy', 12)}</button>`
    : 'CA &nbsp; TBA'
  $('#social').innerHTML = handle
    ? `<a href="https://x.com/${handle}" rel="noreferrer" target="_blank" aria-label="Metabol on X">${xlogo}</a>`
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
    if (changed && page === 'home') marketData(official || sol)
  } catch {
  } finally {
    fetching = false
  }
}
function sidebar() {
  $('#margin').innerHTML =
    `<section><h3>Get started</h3>${route('launch', 'Launch a token')}${route('market', 'Browse the market')}${route('fees', 'Check creator fees')}${route('liquidity', 'Manage liquidity')}</section>
 <section><h3>Official token</h3><div id="contract"></div></section>
 <section><h3>Wallet</h3><div id="funds">${wallet ? addr(wallet.address) : 'Connect to view your SOL and creator fees.'}</div>${btn('wallet', wallet ? 'Manage wallet' : 'Connect wallet', 'aslink')}</section>
 <section><h3>Market making</h3><div class="workflow"><p><b>01 · Launch</b> Create a token paired with SOL on pump.fun.</p><p><b>02 · Collect</b> Claim eligible creator fees into your wallet.</p><p><b>03 · Provide liquidity</b> After graduation, deposit tokens and SOL in the pool.</p><p><b>04 · Adjust</b> Hold more SOL back when trading slows.</p></div>${route('guide', 'Read the full process')}</section>
 <section><h3>Verify on Solana</h3>${out('https://solscan.io/account/' + registry, 'Public launch index')}${route('activity', 'Transaction records')}${out(git, 'Source code on GitHub')}${btn('print', 'Print / save as PDF', 'aslink')}</section>`
  settingsView()
  if (wallet) balances()
}
const title = (t, desc, act = '') =>
  `<div class="title"><div><div class="record">Metabol &nbsp; / &nbsp; Solana mainnet</div><h1>${t}</h1><p>${desc}</p></div>${act}</div>`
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
function home() {
  return `<div class="record">Metabol &nbsp; / &nbsp; Market making on Solana</div>
 <div class="intro"><div class="seal"><img src="mark.svg" alt="" width="78" height="78"></div><div><h1>Market making with creator fees</h1><div class="byline">Solana &nbsp; / &nbsp; pump.fun &nbsp; / &nbsp; PumpSwap</div><p class="question">When trading slows down, how much SOL should you keep in reserve?</p></div></div>
 <p class="abstract">Launch on pump.fun and earn creator fees when people trade. After your token graduates, pair some of that SOL with your tokens in PumpSwap. The pool lets people buy and sell against your deposit. Keep the rest in reserve so you can add liquidity later, even on quiet days.</p>
 <div class="interactive"><div class="row">${route('launch', 'Launch a token', 'button primary')}${route('market', 'View market', 'button')}${route('guide', 'How it works')}</div><span class="muted">You approve each transaction.</span></div>
 <div id="market-label" class="record"></div>${figures()}
 <div class="lower"><section><div class="section"><h2>Latest launches</h2>${route('market', 'All tokens')}</div><div id="latest">Reading the launch index…</div></section>
 <section class="anatomy"><h2>Where the fees go</h2><div><b>Reserve</b><span>SOL you leave in your wallet for future use.</span></div><div><b>Liquidity</b><span>SOL plus matching tokens deposited into the trading pool.</span></div><div><b>Burn</b><span>Optional permanent removal of tokens you already own.</span></div><p>Metabol calculates a budget. You choose what to spend. No automatic orders or transfers.</p></section></div>`
}
let activePair
async function marketData(mint) {
  const tick = ++plotKey,
    ver = version
  const fresh = liveMint !== mint
  liveMint = mint
  $('#market-label').textContent =
    page === 'home'
      ? mint === sol
        ? 'SOL / USDC · Reference market on Raydium · External to Metabol'
        : 'Official token · ' + mint
      : 'Trading data · ' + mint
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
      stat(
        mint === sol ? '24h change' : 'Market cap',
        mint === sol ? (p.priceChange?.h24 ?? '—') + '%' : money(p.marketCap, 0),
      )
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
    el.innerHTML = `<output></output><svg viewBox="0 0 550 255" tabindex="0" role="slider" aria-label="USD close" aria-valuemin="0" aria-valuemax="${v.length - 1}">${[0, 0.25, 0.5, 0.75, 1].map((t) => `<path d="M10 ${225 - 197 * t}h435" stroke="#dacfb6" stroke-dasharray="2 4"/><text x="454" y="${229 - 197 * t}" font-size="11">${money(min + span * t, 5)}</text>`).join('')}<polygon points="10,225 ${pts.join(' ')} 445,225" fill="#ffecba" opacity=".58"/><polyline points="${pts.join(' ')}" stroke="#312511" stroke-width="1.7" fill="none"/><circle fill="#ce8100" r="4"/>${[0, 0.5, 1].map((t) => `<text x="${10 + t * 435}" y="246" text-anchor="${t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}" font-size="11">${when(rows[Math.round(t * (v.length - 1))][0]).slice(5, 16)}</text>`).join('')}</svg>`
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
      'Tokens launched through Metabol on Solana. Select a token to view its market, creator and transaction.',
      route('launch', 'Launch a token', 'button primary'),
    ) +
    `
 <div class="filters"><input id="search" type="search" aria-label="Find a token" placeholder="Name, ticker or mint"><select id="scope" aria-label="Filter launches"><option value="">All launches</option><option value="mine">My launches</option></select><select id="order" aria-label="Sort launches"><option value="slot">Newest first</option><option value="marketCap">Market cap</option><option value="volume">24h volume</option></select>${btn('reload', 'Refresh')}</div><div id="latest">Reading confirmed transactions…</div><div id="older"></div>
 <h2>Look up any Solana token</h2><p>External tokens open separately and stay out of the Metabol launch list.</p><form id="lookup" class="row"><input name="mint" placeholder="Paste a token address" required aria-label="Token mint"><button class="button">View token</button></form>`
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
          : 'No confirmed Metabol launches yet.',
      ) + route('launch', 'Launch a token')
    return
  }
  box.innerHTML =
    '<div class="species">' +
    filtered
      .slice(0, page === 'home' ? 4 : filtered.length)
      .map(
        (x) =>
          `<article><a class="ident" href="#/token/${x.mint}/${x.sig}">${x.pair?.info?.imageUrl?.startsWith('https://cdn.dexscreener.com/') ? `<img width="34" height="34" src="${esc(x.pair.info.imageUrl)}" alt="">` : `<b class="stamp">${esc(x.symbol.slice(0, 2))}</b>`}<span>${esc(x.name)}<small>${esc(x.symbol)} · ${short(x.mint)}</small></span></a>${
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
    if (page === 'activity') renderActivity()
    else renderRows()
    if (page === 'market' && data.items.length) {
      const pairs = await json(
        'https://api.dexscreener.com/tokens/v1/solana/' + data.items.map((x) => x.mint).join(','),
      ).catch(() => [])
      if (version !== v || reading !== n) return
      for (const item of data.items)
        item.pair = pairs
          .filter((x) => x.baseToken.address === item.mint)
          .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0]
      renderRows()
    }
  } catch (e) {
    if (v === version && n === reading)
      $('#latest').innerHTML = notice('The mainnet launch index could not be read.') + btn('reload', 'Retry')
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
    `<div id="info">Reading token records…</div><div class="interactive"><div class="row">${pump(mint)}${out('https://solscan.io/token/' + mint, 'Solscan')}${route('liquidity/' + mint, 'Manage liquidity', 'button')}${btn('copy-token', 'Copy address')}</div></div><div id="market-label" class="record"></div>${figures()}<div class="split"><section><h2>Launch record</h2><div id="proof">Looking up launch…</div></section><section><h2>Bonding curve</h2><div id="curve">Reading Pump accounts…</div></section></div>`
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
      $('h1').textContent = x.name + ' · ' + x.symbol
      $('#info').textContent = 'Confirmed Metabol launch · ' + policies[x.plan][0] + ' budget'
      proof.innerHTML =
        entries([
          ['Created', x.time ? when(x.time) : 'Unknown'],
          ['Slot', x.slot],
          ['Creator', addr(x.creator)],
          ['Transaction', txlink(x.sig)],
          ['Metadata', /^https:\/\//.test(x.uri) ? out(x.uri, 'Open JSON') : 'Unavailable'],
        ]) + route('fees/' + x.plan, 'View fee budget')
    } else {
      $('#info').textContent = 'Address lookup · No verified Metabol receipt supplied'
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
 <label>Reserve / Liquidity / Burn (%)<select name="plan">${plans()}</select></label><p>This public plan suggests how to use creator fees. You keep control of the funds. Adaptive increases the reserve share when SOL covers less than 72 hours of expenses.</p></section>
 <section class="review"><h2>3. Review your launch</h2><div class="ident"><img id="art" src="mark.svg" width="55" height="55" alt=""><b id="namePreview">Your token</b></div>
 ${entries([
   ['Network', 'Solana mainnet'],
   ['Market', 'pump.fun · SOL'],
   ['First buy', 'None'],
   ['Creator', wallet ? addr(wallet.address) : 'Connect a wallet'],
   ['Metabol fee', '0 SOL'],
   ['Creator fees', 'Paid to the creator'],
 ])}
 <p>After the curve completes, you can provide liquidity on PumpSwap. Trading, fee income and graduation are not guaranteed.</p>
 <p>Check all details. The mint and public metadata reference are permanent.</p>
 <button class="button primary" id="prepare">${wallet ? 'Review launch' : 'Connect wallet'}</button><p class="feedback" role="status"></p></section></form>`
  )
}
function fees() {
  const plan = /^[0-3]$/.test(id) ? Number(id) : 3
  return (
    title(
      'Creator fees',
      'Read and claim SOL fees associated with your connected creator wallet across pump.fun and PumpSwap.',
    ) +
    `
 <div class="split"><section><h2>Available to claim</h2><div id="rewards">${wallet ? 'Looking up vaults…' : notice('Connect the wallet you used to launch.')}</div>
 ${wallet ? btn('claim', 'Review fee claim', 'primary') + ' ' + btn('reload', 'Refresh') : btn('wallet', 'Connect wallet', 'primary')}<p>Balances can include several tokens. Split-fee accounts, third-party rewards and other quote currencies are outside this balance.</p>
 <h2>What happens after a claim?</h2><p>SOL goes to your wallet. You can keep it there, pair it with tokens for liquidity, or buy tokens separately and burn them. A claim does not spend your SOL budget.</p>${route('liquidity', 'Manage liquidity', 'button')}</section>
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
      ['Claimable SOL', claimable],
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
  const [, r, l, b] =
    i === 3 && rate > 0 && currentBalance.balance / 1e9 < rate * 72 ? ['Adaptive', 85, 10, 5] : policies[i]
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
 <p>Use the same wallet and keep your LP tokens to withdraw. The Pump SDK may unwrap your existing wrapped SOL account into native SOL. Check the final wallet preview.</p>${route('fees', 'Check creator fees')}</section></div>`
  )
}
function guide() {
  return (
    title('How it works', 'Metabol is a wallet-operated market-making tool for Solana token creators.') +
    `<div class="methods"><div>
 <h2>01 · Launch on pump.fun</h2><p>Choose a name, ticker and budget. Sign a Pump create_v2 instruction with a public Metabol tag in the same transaction. Your connected wallet remains the creator. There is no mandatory first purchase.</p>
 <h2>02 · Find your token</h2><p>Open Market after confirmation. Anyone can read the launch record without a wallet. A new token can appear here before trading services publish its first price.</p>
 <h2>03 · Collect your fees</h2><p>When trades generate eligible SOL creator fees, claim them from the Creator fees page. A creator vault can be shared by several tokens. The balance excludes rent and does not measure lifetime earnings.</p>
 <h2>04 · Make a market</h2><p>When the bonding curve graduates, add your own tokens and SOL to the canonical PumpSwap pool. Traders interact with the pool without waiting for you to place orders. You sign every change to your position.</p>
 <h2>05 · Keep a reserve</h2><p>Set aside SOL for future expenses. In a quiet market the adaptive budget can reduce the amount suggested for new liquidity. To burn, choose tokens you already hold and verify the mint. Burns cannot be reversed.</p></div><div>
 <h2>Fee budgets</h2><p>Percent of a claim suggested for reserve, liquidity and optional burn spending.</p>${entries(policies.map(([name, ...r]) => [name, r.join(' / ')]))}<p>These are public spending intentions. The creator controls the funds. No automated buybacks, burns or trading bots run on this site.</p>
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
    $('#art').src = url ? 'mark.svg' : artUrl || 'mark.svg'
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
      $('#art').src = artUrl || 'mark.svg'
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
    else {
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
    ecosystem: 'market',
    survival: 'market',
    metabolism: 'activity',
    research: 'guide',
    organism: 'home',
  }
  page = Object.hasOwn(nav, key) ? key : aliases[key] || 'home'
  if (key === 'token' && address(arg)) page = 'token'
  if (typeof page !== 'string') page = 'home'
  id = arg
  version++
  clearInterval(refresh)
  anim?.stop()
  anim = null
  zoom = 1
  liveMint = ''
  activePair = null
  marketRows = []
  nextPage = null
  artwork = null
  if (artUrl) URL.revokeObjectURL(artUrl)
  artUrl = ''
  document.body.classList.remove('expanded')
  if (modal.open) modal.close()
  header()
  document.title = 'Metabol · ' + (nav[page] || 'Token')
  main.innerHTML =
    '<article class="' +
    (page === 'home' ? 'paper' : 'body') +
    '">' +
    { home, market, fees, liquidity, launch, activity, guide, token }[page](arg) +
    '</article>'
  sidebar()
  window.scrollTo(0, 0)
  if ($('#organism')) {
    anim = cell($('#organism'), 0)
    const reload = () => marketData(page === 'token' ? arg : official || sol)
    reload()
    refresh = setInterval(() => {
      if (!document.hidden) reload()
    }, 60000)
  }
  if ($('#latest')) {
    loadRows()
    if (page !== 'home')
      refresh = setInterval(() => {
        if (!document.hidden && marketRows.length <= 12 && !nextPage) loadRows()
      }, 30000)
  }
  if (page === 'market') {
    for (const selector of ['#search', '#scope', '#order']) $(selector).oninput = renderRows
  }
  if (page === 'launch') launchEvents()
  if (page === 'fees') {
    $('#rate').oninput = allocation
    $('#budget').onchange = allocation
  }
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
          : notice('No matching confirmed Metabol creation found.')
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
      case 'claim':
        await run('claim')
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
      case 'reload':
        render()
        break
      case 'older':
        el.disabled = true
        await loadRows(true)
        el.disabled = false
        break
      case 'export':
        download('metabol-launches', marketRows)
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
