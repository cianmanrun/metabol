import test from 'node:test'
import assert from 'node:assert/strict'
import { originalArtwork } from '../src/artwork.js'
test('verified Arweave metadata must match the on-chain name and ticker', async (t) => {
  const uri = 'https://turbo-gateway.com/' + 'x'.repeat(43),
    image = 'https://arweave.net/' + 'y'.repeat(43)
  const row = { uri, name: 'Example', symbol: 'EX' }
  const reader = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(JSON.stringify({ ...row, image })),
  )
  assert.equal(await originalArtwork({ ...row, uri: 'https://untrusted.invalid/file' }), null)
  assert.equal(await originalArtwork(row), image)
  assert.equal(await originalArtwork({ ...row, symbol: 'BAD' }), null)
  assert.equal(await originalArtwork({ ...row, name: 'BAD' }), null)
  assert.equal(reader.mock.calls.length, 1)
})
test('oversized responses and arbitrary external image targets are rejected', async (t) => {
  const row = { uri: 'https://arweave.net/' + 'a'.repeat(43), name: 'A', symbol: 'A' }
  t.mock.method(
    globalThis,
    'fetch',
    async (u) =>
      new Response(
        u === row.uri ? 'x'.repeat(65537) : JSON.stringify({ ...row, image: 'https://example.org/file.png' }),
      ),
  )
  assert.equal(await originalArtwork(row), null)
  assert.equal(await originalArtwork({ ...row, uri: row.uri.replace(/a$/, 'b') }), null)
})
