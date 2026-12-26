import { readdirSync, unlinkSync, mkdirSync } from 'node:fs'
mkdirSync('public', { recursive: true })
for (const f of readdirSync('public'))
  if (/^(chain|storage|chunk)-[A-Z0-9]{8}\.js(\.LEGAL\.txt)?$/.test(f)) unlinkSync('public/' + f)
import { build } from 'esbuild'
await build({
  entryPoints: ['src/app.js'],
  outdir: 'public',
  entryNames: 'enzymemm',
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
  define: { global: 'globalThis', 'process.env.NODE_ENV': '"production"', 'process.browser': 'true' },
  inject: ['src/polyfill.js'],
  logLevel: 'info',
})
