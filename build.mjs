import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist', { recursive: true })
const common = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning' }
await build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs', platform: 'node', format: 'cjs', target: 'node22', external: ['electron'] })
await build({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/preload.cjs', platform: 'node', format: 'cjs', external: ['electron'] })
await build({ ...common, entryPoints: ['src/ui/index.tsx'], outfile: 'dist/ui.js', platform: 'browser', format: 'iife', target: 'chrome130', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: 'fonts/[name]-[hash]' })
cpSync('src/ui/index.html', 'dist/index.html'); cpSync('assets/icon.png', 'dist/icon.png')
