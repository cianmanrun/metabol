import bs58 from 'bs58'
export const rpcUrl =
  typeof ENZYME_RUNNER_RPC === 'string' ? ENZYME_RUNNER_RPC : 'https://solana-rpc.publicnode.com'
export const registry = 's1uQJec3J5Wp5LQn838j3UW3jF3744C6BZ68EXhJqNx'
export const noop = 'noopb9bkMVfRPU8AsbpTUg8AQkHtKwMYZiFUjNRtMmV'
export const program = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
export const policies = [
  ['Reserve first', 78, 17, 5],
  ['Steady', 65, 25, 10],
  ['Liquidity first', 50, 35, 15],
  ['Adaptive', 55, 30, 15],
]
export function address(v) {
  try {
    return typeof v === 'string' && v.length <= 44 && bs58.decode(v).length === 32
  } catch {
    return false
  }
}
export function amount(s, d = 9) {
  if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(s) || s.length > 32) throw Error('Enter a positive decimal amount.')
  const [w, f = ''] = s.split('.')
  if (f.length > d) throw Error('Use at most ' + d + ' decimal places.')
  const v = BigInt(w + f.padEnd(d, '0'))
  if (v < 1n || v > 18446744073709551615n) throw Error('Amount outside the supported range.')
  return v
}
export function units(n, d = 9) {
  if (n.toString().startsWith('-')) return '-' + units(n.toString().slice(1), d)
  const a = n.toString().padStart(d + 1, '0')
  return d ? (a.slice(0, -d) + '.' + a.slice(-d)).replace(/\.?0+$/, '') : a
}
export async function json(url, opts = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(14000), ...opts })
  if (!r.ok) throw Error('Request failed (HTTP ' + r.status + '). Please retry.')
  return r.json()
}
export async function rpc(method, params) {
  const o = await json(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  if (o.error) throw Error(o.error.message)
  return o.result
}
export function decode(tx) {
  if (!tx?.meta || tx.meta.err) return null
  try {
    const m = tx.transaction.message,
      keys = m.accountKeys,
      signer = keys.slice(0, m.header.numRequiredSignatures)
    const ix = m.instructions.filter(
      (i) =>
        keys[i.programIdIndex] === program &&
        Buffer.from(bs58.decode(i.data)).subarray(0, 8).toString('hex') === 'd6904cec5f8b31b4',
    )
    const tags = m.instructions.filter(
      (i) => keys[i.programIdIndex] === noop && keys[i.accounts[0]] === registry,
    )
    if (tags.length !== 1 || ix.length !== 1) return null
    const tag = Buffer.from(bs58.decode(tags[0].data))
      .toString()
      .match(/^(?:EnzymeMM|Metabol):v1:([0-3])$/)
    if (!tag) return null
    const create = ix[0],
      mint = keys[create.accounts[0]],
      user = keys[create.accounts[5]]
    const b = Buffer.from(bs58.decode(create.data))
    let pos = 8
    function read(max) {
      const n = b.readUInt32LE(pos)
      pos += 4
      if (n < 1 || n > max || pos + n > b.length) throw Error()
      pos += n
      return b.subarray(pos - n, pos).toString()
    }
    const name = read(32),
      symbol = read(10),
      uri = read(200)
    if (
      !signer.includes(mint) ||
      !signer.includes(user) ||
      user !== keys[0] ||
      bs58.encode(b.subarray(pos, pos + 32)) !== user ||
      b[pos + 32] !== 0 ||
      !address(mint)
    )
      return null
    return {
      name,
      symbol,
      mint,
      uri,
      creator: user,
      plan: Number(tag[1]),
      time: tx.blockTime,
      slot: tx.slot,
      sig: tx.transaction.signatures[0],
    }
  } catch {
    return null
  }
}
export const receipt = async (sig) =>
  decode(
    await rpc('getTransaction', [
      sig,
      { encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 1 },
    ]),
  )
export async function listings(before) {
  const rows = await rpc('getSignaturesForAddress', [
    registry,
    { commitment: 'confirmed', limit: 12, before },
  ])
  const items = []
  for (let i = 0; i < rows.length; i += 3) {
    await Promise.all(
      rows
        .slice(i, i + 3)
        .filter((r) => !r.err)
        .map(async (r) => {
          const t = await receipt(r.signature)
          if (t) items.push(t)
        }),
    )
  }
  return {
    items: items.sort((a, b) => b.slot - a.slot),
    next: rows.length === 12 ? rows.at(-1).signature : null,
  }
}
export async function pairFor(mint) {
  if (!address(mint)) throw Error('Enter a Solana token mint.')
  const data = await json('https://api.dexscreener.com/tokens/v1/solana/' + mint)
  return (
    (data || [])
      .filter((p) => p.baseToken.address === mint && address(p.pairAddress))
      .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0] || null
  )
}
export async function candles(pair, n) {
  const r = await json(
    'https://api.geckoterminal.com/api/v2/networks/solana/pools/' +
      pair +
      '/ohlcv/' +
      (n === 24 ? 'minute?aggregate=15&limit=96' : 'hour?aggregate=1&limit=' + n) +
      '&currency=usd&token=base',
  )
  return r.data.attributes.ohlcv_list.reverse().filter((row) => Number.isFinite(row[4]))
}
export const marker = (plan) => 'EnzymeMM:v1:' + plan

export function balanceChange(t, key) {
  if (!t?.meta || t.meta.err) return null
  const k = [
    ...t.transaction.message.accountKeys,
    ...(t.meta.loadedAddresses?.writable || []),
    ...(t.meta.loadedAddresses?.readonly || []),
  ].indexOf(key)
  if (k < 0) return null
  const before = t.meta.preBalances[k],
    after = t.meta.postBalances[k]
  if (!Number.isSafeInteger(before) || !Number.isSafeInteger(after))
    throw Error('Balance is outside the exact range.')
  return before === after
    ? null
    : {
        time: t.blockTime,
        sig: t.transaction.signatures[0],
        slot: t.slot,
        before,
        after,
        delta: after - before,
      }
}
export async function vaultChanges(key, before) {
  const refs = await rpc('getSignaturesForAddress', [key, { before, limit: 10, commitment: 'confirmed' }])
  const rows = []
  for (let i = 0; i < refs.length; i += 2) {
    const part = await Promise.all(
      refs
        .slice(i, i + 2)
        .filter((x) => !x.err)
        .map(async (x) => {
          const t = await rpc('getTransaction', [
            x.signature,
            { commitment: 'confirmed', encoding: 'json', maxSupportedTransactionVersion: 1 },
          ])
          if (!t) throw Error('RPC history incomplete. Try again.')
          return balanceChange(t, key)
        }),
    )
    rows.push(...part.filter(Boolean))
  }
  return { rows, checked: refs.length, next: refs.length === 10 ? refs.at(-1).signature : null }
}
