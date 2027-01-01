import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist', { recursive: true })
const common = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning' }
await build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs', platform: 'node', format: 'cjs', target: 'node22', external: ['electron'] })
await build({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/preload.cjs', platform: 'node', format: 'cjs', external: ['electron'] })
await build({ ...common, entryPoints: ['src/ui/index.tsx'], outfile: 'dist/ui.js', platform: 'browser', format: 'iife', target: 'chrome130', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: 'fonts/[name]-[hash]' })
// Windows không hiện được cờ dạng emoji nên app mang theo ảnh cờ của các nước trong danh sách (flag-icons, giấy phép MIT)
const { COUNTRIES } = await import('./src/core/places.ts'), { ZONES } = await import('./src/core/zone.ts')
for (const code of new Set([...COUNTRIES.map(c => c.code), ...ZONES.map(z => z.c)].filter(Boolean))) cpSync(`node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`, `dist/flags/${code.toLowerCase()}.svg`)
cpSync('node_modules/flag-icons/LICENSE', 'dist/flags/LICENSE')
// Trợ lý trong trang Chat với AI tra cách dùng app từ chính tài liệu hướng dẫn
const { GUIDES } = await import('./src/core/guide.ts')
for (const f of GUIDES) cpSync(`docs/huong-dan/${f}`, `dist/huong-dan/${f}`)
cpSync('build/release-notes.md', 'dist/release-notes.md') // phần Có gì mới của bản đang dùng
cpSync('src/ui/index.html', 'dist/index.html'); cpSync('assets/icon.png', 'dist/icon.png')
