const cache = new Map()
const allowed = /^https:\/\/(?:arweave\.net|turbo-gateway\.com)\/[A-Za-z0-9_-]{43}$/
async function read(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok || Number(response.headers.get('content-length')) > 65536)
    throw Error('Metadata unavailable')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let size = 0,
    text = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 65536) {
      await reader.cancel()
      throw Error('Metadata limit')
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}
export async function originalArtwork(row) {
  if (!allowed.test(row.uri)) return null
  let task = cache.get(row.uri)
  if (!task) {
    if (cache.size >= 128) cache.delete(cache.keys().next().value)
    task = read(row.uri).catch(() => {
      cache.delete(row.uri)
      return null
    })
    cache.set(row.uri, task)
  }
  const data = await task
  return data &&
    data.name === row.name &&
    data.symbol === row.symbol &&
    typeof data.image === 'string' &&
    allowed.test(data.image)
    ? data.image
    : null
}
export async function displayArtwork(slot, row, size = 34) {
  const cdn = row.pair?.info?.imageUrl
  const urls = []
  if (typeof cdn === 'string' && cdn.startsWith('https://cdn.dexscreener.com/')) urls.push(cdn)
  for (let i = 0; i < 2; i++) {
    const url = i === 0 ? urls[0] : await originalArtwork(row)
    if (!slot.isConnected) return
    if (!url) continue
    const img = new Image(size, size)
    img.alt = ''
    img.referrerPolicy = 'no-referrer'
    img.style.objectFit = 'cover'
    if (size > 34) {
      img.style.marginRight = '10px'
      img.style.verticalAlign = 'middle'
    }
    img.src = url
    try {
      await img.decode()
    } catch {
      continue
    }
    if (slot.isConnected) slot.replaceWith(img)
    return
  }
}
