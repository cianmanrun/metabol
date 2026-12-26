import {
  PublicKey,
  Connection,
  Transaction,
  TransactionInstruction,
  ComputeBudgetProgram,
  Keypair,
} from '@solana/web3.js'
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  NATIVE_MINT,
  getAssociatedTokenAddressSync,
  createBurnCheckedInstruction,
} from '@solana/spl-token'
import {
  creatorVaultPda,
  PUMP_SDK,
  OnlinePumpSdk,
  canonicalPumpPoolPda,
  bondingCurvePda,
  PUMP_PROGRAM_ID,
} from '../node_modules/@pump-fun/pump-sdk/src/index.ts'
import { PUMP_AMM_SDK as amm } from '../node_modules/@pump-fun/pump-sdk/src/swap/offlinePumpAmm.ts'
import { OnlinePumpAmmSdk } from '../node_modules/@pump-fun/pump-sdk/src/swap/onlinePumpAmm.ts'
import { noop, registry, rpcUrl, marker, policies, amount, units, rpc } from './records.js'
import BN from 'bn.js'
import bs58 from 'bs58'
const conn = new Connection(rpcUrl, {
  commitment: 'confirmed',
  disableRetryOnRateLimit: true,
  fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(18000) }),
})
const pump = new OnlinePumpSdk(conn)
const key = (v) => new PublicKey(v)
export async function create(d, address) {
  const mint = Keypair.generate(),
    user = key(address)
  if (
    !policies[d.plan] ||
    !d.name ||
    !d.symbol ||
    Buffer.byteLength(d.name) > 32 ||
    Buffer.byteLength(d.symbol) > 10 ||
    Buffer.byteLength(d.uri) > 200 ||
    !/^https:\/\//.test(d.uri)
  )
    throw Error('Invalid token details.')
  const ix = await PUMP_SDK.createV2Instruction({
    mint: mint.publicKey,
    user,
    creator: user,
    name: d.name,
    symbol: d.symbol,
    uri: d.uri,
    mayhemMode: false,
  })
  const tag = new TransactionInstruction({
    programId: key(noop),
    keys: [{ pubkey: key(registry), isWritable: false, isSigner: false }],
    data: Buffer.from(marker(d.plan)),
  })
  return { instructions: [ix, tag], mint: mint.publicKey.toString(), signer: mint }
}
export async function vault(address) {
  return units(await pump.getCreatorVaultBalanceBothPrograms(key(address)))
}
export async function claim(address) {
  if ((await vault(address)) === '0') throw Error('No direct SOL creator fees available for this wallet.')
  return {
    instructions: await pump.collectCoinCreatorFeeInstructions(key(address)),
    summary: 'Collect direct SOL creator fees across all your eligible Pump tokens into this wallet.',
  }
}
export async function curve(mint) {
  const p = key(mint),
    curve = bondingCurvePda(p),
    a = await conn.getAccountInfo(curve)
  if (!a || !a.owner.equals(PUMP_PROGRAM_ID)) return null
  const b = PUMP_SDK.decodeBondingCurve(a)
  return {
    creator: b.creator.toString(),
    sol:
      b.quoteMint.equals(PublicKey.default) || b.quoteMint.equals(NATIVE_MINT)
        ? units(b.realQuoteReserves)
        : null,
    complete: b.complete,
    curve: curve.toString(),
    pool: canonicalPumpPoolPda(p).toString(),
  }
}
export async function poolInfo(mint, address) {
  const pool = canonicalPumpPoolPda(key(mint)),
    acc = await conn.getAccountInfo(pool)
  if (!acc) throw Error('No canonical PumpSwap SOL pool yet. Liquidity opens after graduation.')
  const s = await new OnlinePumpAmmSdk(conn).liquiditySolanaState(pool, key(address))
  if (!s.pool.baseMint.equals(key(mint)) || !s.pool.quoteMint.equals(NATIVE_MINT))
    throw Error('Pool mints do not match.')
  const [baseSupply, lpSupply] = await conn.getMultipleAccountsInfo([key(mint), s.pool.lpMint])
  const decimals = baseSupply.data[44],
    lpDecimals = lpSupply.data[44]
  return {
    s,
    decimals,
    lpDecimals,
    pool: pool.toString(),
    lp: s.userPoolAccountInfo?.data.readBigUInt64LE(64) || 0n,
    base: s.userBaseAccountInfo?.data.readBigUInt64LE(64) || 0n,
  }
}
export async function liquidity(mint, address, value, withdraw) {
  const { s, decimals, lpDecimals, pool, lp, base } = await poolInfo(mint, address)
  const a = new BN(amount(value, withdraw ? lpDecimals : 9).toString())
  if (withdraw) {
    if (a.gt(new BN(lp.toString()))) throw Error('Amount exceeds your LP balance.')
    const q = amm.withdrawInputs(s, a, 0.5)
    if (q.minBase.isZero() || q.minQuote.isZero()) throw Error('Withdrawal too small.')
    return {
      instructions: await amm.withdrawInstructionsInternal(s, a, q.minBase, q.minQuote),
      summary:
        'Redeem ' +
        value +
        ' LP. Receive at least ' +
        units(q.minBase, decimals) +
        ' tokens and ' +
        units(q.minQuote) +
        ' SOL. Pool ' +
        pool,
    }
  }
  const q = amm.depositQuoteInput(s, a, 0.5)
  if (q.lpToken.isZero() || q.base.isZero()) throw Error('Deposit too small.')
  if (q.maxBase.gt(new BN(base.toString())))
    throw Error('You need up to ' + units(q.maxBase, decimals) + ' tokens alongside SOL.')
  return {
    instructions: await amm.depositInstructionsInternal(s, q.lpToken, q.maxBase, q.maxQuote),
    summary:
      'Deposit up to ' +
      units(q.maxQuote) +
      ' SOL and ' +
      units(q.maxBase, decimals) +
      ' tokens for ' +
      units(q.lpToken, lpDecimals) +
      ' LP. Pool ' +
      pool,
  }
}
export async function burn(mint, address, value) {
  const m = key(mint),
    u = key(address),
    a = await conn.getAccountInfo(m)
  if (
    !a ||
    ![TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID].some((x) => x.equals(a.owner)) ||
    m.equals(NATIVE_MINT)
  )
    throw Error('Unsupported mint.')
  const d = a.data[44],
    ata = getAssociatedTokenAddressSync(m, u, false, a.owner)
  return {
    instructions: [createBurnCheckedInstruction(ata, m, u, amount(value, d), d, [], a.owner)],
    summary: 'Permanently destroy ' + value + ' tokens from your own account. This cannot be undone.',
  }
}
export async function prepare(action, address) {
  const payer = key(address)
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash()
  const tx = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight }).add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 500000 }),
    ...action.instructions,
  )
  if (action.signer) tx.partialSign(action.signer)
  const bytes = tx.serialize({ requireAllSignatures: false })
  const [sim, fee, balance] = await Promise.all([
    rpc('simulateTransaction', [
      bytes.toString('base64'),
      {
        encoding: 'base64',
        sigVerify: false,
        commitment: 'confirmed',
        accounts: { encoding: 'base64', addresses: [address] },
      },
    ]),
    conn.getFeeForMessage(tx.compileMessage()),
    conn.getBalance(payer),
  ])
  if (!balance || balance < (fee.value || 1))
    throw Error('This wallet needs SOL for network fees and account rent.')
  if (sim.value.err || fee.value === null)
    throw Error(
      'Solana preflight failed. ' +
        (sim.value.logs?.find((x) => x.includes('Error Message')) || JSON.stringify(sim.value.err)) +
        ' No transaction was sent.',
    )
  const after = sim.value.accounts?.[0]?.lamports
  return {
    tx,
    lastValidBlockHeight,
    fee: units(fee.value),
    delta: after == null ? null : units(BigInt(after) - BigInt(balance)),
  }
}
export async function send(prepared, wallet, onSigned) {
  const { tx, lastValidBlockHeight } = prepared
  const expected = tx.serializeMessage()
  if ((await conn.getBlockHeight()) >= lastValidBlockHeight - 8) throw Error('Quote expired. Review again.')
  const signed = Transaction.from(await wallet.sign(tx))
  if (!signed.serializeMessage().equals(expected) || !signed.verifySignatures())
    throw Error('Wallet signature or message mismatch.')
  if ((await conn.getBlockHeight()) >= lastValidBlockHeight)
    throw Error('Signature expired. No transaction sent.')
  const sig = bs58.encode(signed.signature)
  onSigned(sig)
  const sent = await conn.sendRawTransaction(signed.serialize(), {
    maxRetries: 3,
    preflightCommitment: 'confirmed',
  })
  if (sent !== sig) throw Error('RPC signature mismatch.')
  for (let i = 0; i < 32; i++) {
    await new Promise((r) => setTimeout(r, 1800))
    const r = (await conn.getSignatureStatus(sig)).value
    if (r?.err) throw Error('Transaction failed on Solana. Check the receipt.')
    if (['confirmed', 'finalized'].includes(r?.confirmationStatus)) return sig
  }
  throw Error('Confirmation pending. Check the transaction before retrying.')
}

export const creatorAddress = (address) => creatorVaultPda(key(address)).toString()
