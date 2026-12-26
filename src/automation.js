import { amount, address, units } from './records.js'
import { validSig } from './funding.js'
import { policyFor } from './metrics.js'

export const mainnet = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
export function policy(raw) {
  const p = { ...raw }
  const fields = [
    'creator',
    'mint',
    'mode',
    'plan',
    'hourly',
    'floor',
    'minClaim',
    'perDeposit',
    'totalSol',
    'totalTokens',
    'expires',
    'walletWide',
  ]
  if (p.mode === 'funded') {
    fields.push('fundingSig')
    if (!validSig(p.fundingSig)) throw Error('A manual funding plan needs its transfer signature.')
  }
  if (!p || Object.keys(p).some((k) => !fields.includes(k)) || fields.some((k) => !Object.hasOwn(p, k)))
    throw Error('Use the complete exported plan with no extra fields.')
  if (
    typeof p.creator !== 'string' ||
    typeof p.mint !== 'string' ||
    !address(p.creator) ||
    !address(p.mint) ||
    p.creator === p.mint
  )
    throw Error('Enter different valid creator and token addresses.')
  if (!Number.isInteger(p.plan) || p.plan < 0 || p.plan > 3) throw Error('Choose a fee budget.')
  if (!['direct', 'sole', 'funded'].includes(p.mode) || p.walletWide !== (p.mode === 'direct'))
    throw Error('Acknowledge the exact source of creator fees.')
  for (const k of ['hourly', 'floor', 'minClaim', 'perDeposit', 'totalSol', 'totalTokens']) {
    if (typeof p[k] !== 'string') throw Error('Enter amounts as decimal text.')
    amount(p[k])
  }
  if (amount(p.floor) < 10000000n) throw Error('Keep at least 0.01 SOL for fees and account rent.')
  if (amount(p.minClaim) < 1000000n) throw Error('The minimum claim must be at least 0.001 SOL.')
  if (amount(p.perDeposit) > amount(p.totalSol))
    throw Error('The per-deposit limit exceeds the full SOL budget.')
  if (!Number.isSafeInteger(p.expires) || p.expires <= 0) throw Error('Set a valid expiry.')
  return p
}
export function initialState() {
  return { pending: null, credit: '0', solUsed: '0', tokensUsed: '0', cycles: 0, paused: false }
}
const min = (a, b) => (a < b ? a : b)
export function allocate(p, balance, proceeds) {
  const [name, rs, ls, bs] = policyFor(p.plan, balance < 72n * amount(p.hourly))
  const liquidity = (proceeds * BigInt(ls)) / 100n,
    burn = (proceeds * BigInt(bs)) / 100n
  return { name, shares: [rs, ls, bs], liquidity, burn, reserve: proceeds - liquidity - burn }
}
export function decision(p, s, read, now = Date.now()) {
  const wait = (reason) => ({ action: 'wait', reason })
  if (s.pending) return wait('Waiting for a finalized receipt. No second transaction will be sent.')
  if (s.paused) return wait('Paused. Review the latest receipt before resuming.')
  if (now >= p.expires) return wait('Plan expired.')
  if (read.creator !== p.creator || read.mint !== p.mint || read.mode !== p.mode || !read.sol)
    throw Error('The creator, token or SOL quote does not match the approved plan.')
  const manual = p.mode === 'funded'
  if (manual && (s.cycles || s.credit !== '0')) return wait('This transfer has already been used.')
  if (
    manual &&
    (read.fundingSig !== p.fundingSig || typeof read.received !== 'bigint' || read.received <= 0n)
  )
    throw Error('Funding receipt mismatch.')
  if (!read.complete) return wait('Waiting for graduation to the canonical PumpSwap SOL pool.')
  if (read.wrapped)
    return wait('Existing wrapped SOL account detected. Use manual review to avoid closing it.')
  if (read.balance < amount(p.floor)) return wait('Wallet is below the protected SOL reserve.')
  const avail = amount(p.totalSol) - BigInt(s.solUsed)
  const tokens = amount(p.totalTokens, read.decimals) - BigInt(s.tokensUsed)
  if (avail < 10000n || tokens <= 0n)
    return wait('Plan budget reached. Unused funds stay in the creator wallet.')
  if (s.cycles >= 1000) return wait('Plan cycle limit reached.')
  if (!read.inventory) return wait('Matching tokens are required. No swap will be placed.')
  const credit = BigInt(s.credit)
  const action = manual || credit ? 'deposit' : 'claim'
  const proceeds = manual ? read.received : read.fees
  if (!credit && proceeds < amount(p.minClaim))
    return wait(
      manual ? 'Transfer below the selected minimum.' : 'Waiting for the minimum creator fee balance.',
    )
  const split = allocate(p, read.balance, proceeds)
  const cap = min(min(credit || split.liquidity, amount(p.perDeposit)), avail)
  const limit = manual ? min(cap, read.balance - amount(p.floor) - 5000000n) : cap
  if (limit < 10000n) return wait('The available liquidity allocation is too small.')
  return { action, limit, tokens, split }
}
export function checkQuote(quote, plan, read) {
  if (
    quote.pool !== read.pool ||
    quote.maxQuote > plan.limit ||
    quote.maxBase > plan.tokens ||
    quote.maxBase > read.inventory ||
    quote.maxQuote <= 0n ||
    quote.maxBase <= 0n ||
    quote.lpOut <= 0n
  )
    throw Error('Quote exceeds the SOL, token or pool limits. No transaction sent.')
}
export function checkSimulation(p, read, prepared, action, limit) {
  if (prepared.delta === null || !prepared.fee || amount(prepared.fee) > 50000n)
    throw Error('Missing balance simulation or excessive network fee.')
  const d = prepared.delta
  const delta = d === '0' ? 0n : d.startsWith('-') ? -amount(d.slice(1)) : amount(d)
  if (read.balance + delta < amount(p.floor))
    throw Error('Simulation would breach the protected SOL reserve.')
  if (action === 'claim' && delta <= 0n) throw Error('Claim would not increase the wallet balance.')
  if (action === 'deposit' && (delta >= 0n || -delta > limit + 5000000n))
    throw Error('Unexpected deposit or rent debit.')
}
export function settle(s, result) {
  const job = s.pending
  if (
    !job ||
    !result ||
    result.signature !== job.signature ||
    result.owner !== job.owner ||
    !result.finalized
  )
    throw Error('Receipt is missing, mismatched or not final.')
  const next = { ...s, pending: null }
  if (result.error) return { ...next, paused: true }
  if (job.action === 'claim') {
    const net = BigInt(result.delta)
    if (net <= 0n) return { ...next, paused: true }
    next.credit = ((net * BigInt(job.share)) / 100n).toString()
  } else if (job.action === 'deposit') {
    next.credit = '0'
    // Charge signed maxima to the cumulative caps even if the pool used less.
    next.solUsed = (BigInt(s.solUsed) + BigInt(job.maxSol)).toString()
    next.tokensUsed = (BigInt(s.tokensUsed) + BigInt(job.maxTokens)).toString()
    next.cycles++
  } else throw Error('Unknown receipt type.')
  return next
}
export const printable = (object) =>
  JSON.stringify(object, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2)
export function describe(plan, read) {
  return plan.action === 'wait'
    ? plan.reason
    : plan.action === 'claim'
      ? 'Claim eligible fees, then allocate up to ' +
        units(plan.limit) +
        ' SOL to liquidity after finalization.'
      : 'Deposit up to ' + units(plan.limit) + ' SOL with matching tokens into ' + read.pool + '.'
}
