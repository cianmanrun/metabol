import '@dha-team/arbundles/bundle'
import bs58 from 'bs58'
export async function upload(wallet, data, type) {
  if (!wallet.message)
    throw Error('Your wallet does not support message signing. Use an existing metadata URI.')
  const signer = {
    signatureType: 4,
    ownerLength: 32,
    signatureLength: 64,
    publicKey: Buffer.from(bs58.decode(wallet.address)),
    sign: (bytes) => wallet.message(Buffer.from(Buffer.from(bytes).toString('hex'))),
  }
  const item = globalThis.arbundles.createData(data, signer, {
    tags: [
      { name: 'Content-Type', value: type },
      { name: 'App-Name', value: 'EnzymeMM' },
    ],
  })
  await item.sign(signer)
  const res = await fetch('https://turbo.ardrive.io/tx/solana', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: item.getRaw(),
    signal: AbortSignal.timeout(45000),
  })
  if (!res.ok) throw Error('Arweave upload rejected (' + res.status + '). Retry or use a hosted JSON file.')
  if ((await res.json()).id !== item.id) throw Error('Unexpected upload receipt.')
  return 'https://arweave.net/' + item.id
}
