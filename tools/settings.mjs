import { execFileSync } from 'node:child_process'
import { address, rpc } from '../src/records.js'
const endpoint = 'repos/cianmanrun/metabol/contents/public.json'
const gh = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8' }))
const current = gh(endpoint + '?ref=settings')
const data = JSON.parse(Buffer.from(current.content, 'base64').toString())
const [key, v] = process.argv.slice(2)
if (!key) {
  console.log(data)
  process.exit()
}
if (!['mint', 'x'].includes(key) || !v) throw Error('Choose mint or x, then a value or --clear')
const value = v === '--clear' ? '' : v
if (key === 'mint' && value) {
  if (!address(value)) throw Error('Invalid public key')
  const acc = (await rpc('getAccountInfo', [value, { encoding: 'jsonParsed', commitment: 'confirmed' }]))
    .value
  if (
    acc?.data?.parsed?.type !== 'mint' ||
    !acc.data.parsed.info.isInitialized ||
    !['spl-token', 'spl-token-2022'].includes(acc.data.program)
  )
    throw Error('Not an initialized Solana mint')
}
if (key === 'x' && !/^\w{0,15}$/.test(value)) throw Error('Pass just the handle')
data[key] = value
const r = gh(
  endpoint,
  '-X',
  'PUT',
  '-f',
  'branch=settings',
  '-f',
  'message=Update public ' + key,
  '-f',
  'sha=' + current.sha,
  '-f',
  'content=' + Buffer.from(JSON.stringify(data) + '\n').toString('base64'),
)
console.log(r.commit.html_url)
for (let i = 0; i < 10; i++) {
  const latest = await fetch(
    'https://raw.githubusercontent.com/cianmanrun/metabol/settings/public.json?t=' + Date.now(),
  ).then((r) => r.json())
  if (latest[key] === value) {
    console.log('Public feed confirmed', latest)
    process.exit()
  }
  await new Promise((resolve) => setTimeout(resolve, 1500))
}
throw Error('Write committed but CDN has not refreshed yet.')
