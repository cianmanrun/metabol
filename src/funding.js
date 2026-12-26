import bs58 from 'bs58'
import { address, rpc } from './records.js'

export function validSig(sig) {
  if (typeof sig !== 'string' || sig.length < 64 || sig.length > 88) return false
  try {
    return bs58.decode(sig).length === 64
  } catch {
    return false
  }
}

export function inbound(tx, owner, sig) {
  if (
    !validSig(sig) ||
    !address(owner) ||
    tx?.transaction?.signatures?.[0] !== sig ||
    !Number.isSafeInteger(tx.slot) ||
    tx.slot < 1 ||
    tx.meta?.err !== null
  )
    throw Error('Missing, failed or mismatched funding transaction.')
  const msg = tx.transaction.message
  const idx = msg.accountKeys.findIndex((k) => k.pubkey === owner)
  if (idx <= 0 || msg.accountKeys[idx].signer || !msg.accountKeys[idx].writable)
    throw Error('Expected an incoming transfer to the operator wallet.')
  const transfers = msg.instructions.filter(
    (ix) =>
      ix.programId === '11111111111111111111111111111111' &&
      ix.parsed?.type === 'transfer' &&
      ix.parsed.info?.destination === owner,
  )
  if (transfers.length !== 1) throw Error('Use one direct native SOL transfer.')
  const { source, lamports } = transfers[0].parsed.info
  const before = tx.meta.preBalances[idx],
    after = tx.meta.postBalances[idx]
  if (
    !address(source) ||
    source === owner ||
    !msg.accountKeys.some((k) => k.pubkey === source && k.signer) ||
    ![lamports, before, after].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    lamports === 0 ||
    after - before !== lamports
  )
    throw Error('The direct transfer does not match the wallet balance increase.')
  return { fundingSig: sig, sender: source, received: BigInt(lamports), fundingSlot: tx.slot }
}
export async function funding(owner, sig, call = rpc) {
  if (!validSig(sig)) throw Error('Enter the Solana transaction signature of the transfer.')
  const tx = await call('getTransaction', [
    sig,
    { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 },
  ])
  if (!tx) throw Error('Funding is not finalized or is unavailable on this RPC.')
  return inbound(tx, owner, sig)
}
