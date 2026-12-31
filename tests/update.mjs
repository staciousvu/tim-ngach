// Thử cập nhật thật từ đầu tới cuối: đóng gói hai bản app thử, cài bản cũ, bấm Cập nhật, chờ app tự mở lại ở bản mới. node tests/update.mjs
// Bản cũ mang tên cũ của app, bản mới mang tên mới: đổi tên thì vẫn phải nâng cấp tại chỗ, lối tắt được đổi tên chứ không đẻ thêm.
// App thử có tên, mã và chỗ cài riêng, lấy bản mới từ máy này, nên không đụng tới app đang dùng.
import { _electron } from 'playwright-core'
import { build, Platform } from 'electron-builder'
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

const root = resolve('release/thu-cap-nhat'), at = (...a) => join(root, ...a), OLD = '1.98.0', NEW = '1.99.0', NAME = 'tim-ngach-thu', EXE = 'TimNgachThu'
/** Tên hiện ra và tên file cài của từng bản. */
const CALLED = { [OLD]: ['Tim Ngach Thu', 'TimNgach-Setup-'], [NEW]: ['Creator Manager Thu', 'CreatorManager-Setup-'] }, link = v => join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs', CALLED[v][0] + '.lnk'), file = v => at('ban', `${CALLED[v][1]}${v}.exe`)
const cache = join(process.env.LOCALAPPDATA, NAME + '-updater'), data = at('data'), home = at('app'), exe = join(home, EXE + '.exe'), shots = process.env.SHOTS
/** Các tiến trình của app thử đang chạy, nhận ra bằng đúng đường dẫn cài. */
const running = () => JSON.parse(spawnSync('powershell', ['-NoProfile', '-C', `ConvertTo-Json @(Get-CimInstance Win32_Process -Filter "Name='${EXE}.exe'" | Where-Object { $_.ExecutablePath -eq '${exe}' } | ForEach-Object { $_.ProcessId })`], { encoding: 'utf8' }).stdout || '[]')
const stop = () => { for (const id of running()) try { process.kill(id) } catch {} }
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, why, ms) => { for (const end = Date.now() + ms; ; await wait(500)) { if (await f()) return; if (Date.now() > end) throw new Error('chờ quá lâu: ' + why) } }
const version = () => { if (!existsSync(join(data, 'prefs.db'))) return null; const db = new DatabaseSync(join(data, 'prefs.db')); try { return db.prepare("select v from setting where k='phienban'").get()?.v ?? null } finally { db.close() } }
const setup = (file, ...args) => new Promise((ok, no) => spawn(file, args, { stdio: 'ignore', windowsVerbatimArguments: true }).on('error', no).on('exit', c => c ? no(new Error('bộ cài trả về ' + c)) : ok()))

stop(); if (!process.argv.includes('--giu')) rmSync(root, { recursive: true, force: true }); for (const d of [data, home]) rmSync(d, { recursive: true, force: true }); rmSync(cache, { recursive: true, force: true }); mkdirSync(data, { recursive: true })

// Máy chủ thay cho GitHub: trả file và từng khúc của file, giống trang phát hành
let live = false, sent = 0
const server = createServer((q, r) => {
  const name = decodeURIComponent(new URL(q.url, 'http://x').pathname.slice(1)), file = at('ban', name), part = /^bytes=(\d+)-(\d+)$/.exec(q.headers.range ?? '')
  assert.ok(!q.headers['x-user-staging-id'], 'không được gửi mã nhận diện máy')
  if (!live || !existsSync(file)) { r.writeHead(404).end(); return }
  const size = statSync(file).size, from = part ? +part[1] : 0, to = part ? +part[2] : size - 1; sent += to - from + 1
  r.writeHead(part ? 206 : 200, { 'content-length': to - from + 1, 'accept-ranges': 'bytes', ...(part ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) }); createReadStream(file, { start: from, end: to }).pipe(r)
}); await new Promise(r => server.listen(47831, '127.0.0.1', r))

const main = readFileSync('dist/main.cjs', 'utf8'), base = JSON.parse(readFileSync('package.json', 'utf8')).build
for (const v of [OLD, NEW]) {
  const src = at('nguon', v); if (existsSync(file(v))) continue
  cpSync('dist', join(src, 'dist'), { recursive: true })
  // App tự mở lại sau khi cài thì không còn biến môi trường của bài thử, nên ghi sẵn vào bản thử.
  writeFileSync(join(src, 'dist/main.cjs'), `process.env.TIMNGACH_DATA=${JSON.stringify(data)};process.env.TIMNGACH_UPDATE='1';` + main)
  writeFileSync(join(src, 'package.json'), JSON.stringify({ name: NAME, productName: CALLED[v][0], version: v, description: 'Bản thử cập nhật', author: 'Tim Ngach', main: 'dist/main.cjs' }))
  await build({ targets: Platform.WINDOWS.createTarget('nsis'), publish: 'never', config: { ...base, appId: 'vn.timngach.capnhatthu', productName: CALLED[v][0], directories: { app: src, output: at('ban') }, win: { ...base.win, executableName: EXE, artifactName: CALLED[v][1] + '${version}.${ext}' }, nsis: { ...base.nsis, createDesktopShortcut: false },
    publish: { ...base.publish, url: 'http://127.0.0.1:47831' }, releaseInfo: { releaseNotes: `## ${NEW}\n- Điểm mới để thử\n- Điểm mới thứ hai\n\n## ${OLD}\n- Điểm cũ\n` } } })
}
let app
try {
  await setup(file(OLD), '/S', '/currentuser', `/D=${home}`); assert.ok(existsSync(exe), 'cài được bản cũ'); assert.deepEqual([OLD, NEW].map(v => existsSync(link(v))), [true, false], 'lối tắt mang tên cũ')
  const open = async () => { app = await _electron.launch({ executablePath: exe, args: [], colorScheme: null }); const p = await app.firstWindow(); await p.locator('nav').waitFor(); return p }, shot = (p, n) => shots ? p.screenshot({ path: join(shots, n + '.png') }) : null
  let p = await open(); const no = () => p.getByRole('button', { name: 'Không chạy nền' }), set = async () => { await p.locator('nav').getByRole('button', { name: 'Cài đặt' }).click(); await p.getByRole('button', { name: 'Giới thiệu', exact: true }).click(); return p.locator('section', { has: p.getByRole('heading', { name: 'Phiên bản' }) }) }
  await no().click(); let box = await set(); await box.getByText(`Bạn đang dùng bản ${OLD}.`).waitFor()

  // Chưa đăng bản nào thì không có nút; đăng rồi thì bấm kiểm tra là tải về
  await box.getByText('Chưa có bản nào mới hơn.').waitFor({ timeout: 30_000 }); assert.equal(await p.locator('nav .rise').count(), 0); live = true; await box.getByRole('button', { name: 'Kiểm tra bản mới' }).click()
  const button = p.locator('nav').getByRole('button', { name: `Cập nhật lên bản ${NEW}` }); await button.waitFor({ timeout: 120_000 }); await box.getByText(`Bản ${NEW} đã tải xong.`).waitFor(); await box.scrollIntoViewIfNeeded(); await shot(p, 'u1-co-ban-moi')
  await button.click(); const ask = p.locator('dialog'); assert.deepEqual(await ask.locator('.news li').allInnerTexts(), ['Điểm mới để thử', 'Điểm mới thứ hai']); await shot(p, 'u2-hoi'); await ask.getByRole('button', { name: 'Để sau' }).click(); await button.waitFor()

  // Đóng app rồi mở lại: nút hiện lại mà không phải tải lại
  assert.equal(version(), OLD); await app.close(); sent = 0; p = await open(); const again = p.locator('nav').getByRole('button', { name: `Cập nhật lên bản ${NEW}` }); await again.waitFor({ timeout: 60_000 }); assert.ok(sent < 1_000_000, `không tải lại, đã gửi ${sent}`)
  await again.click(); const t = Date.now(), closed = app.waitForEvent('close'); await p.getByRole('button', { name: 'Cập nhật ngay' }).click(); await closed; app = null
  await until(() => version() === NEW, 'app mở lại ở bản mới', 180_000); console.log(`Từ lúc bấm tới lúc mở lại: ${Math.round((Date.now() - t) / 1000)} giây.`); await wait(3000); assert.ok(running().length > 0, 'app tự mở lại'); assert.deepEqual([OLD, NEW].map(v => existsSync(link(v))), [false, true], 'lối tắt đổi sang tên mới, không còn cái cũ'); assert.deepEqual(readdirSync(home).filter(f => f.endsWith('.exe')).sort(), [EXE + '.exe', `Uninstall ${EXE}.exe`], 'vẫn nằm đúng chỗ cũ'); stop(); await wait(1500)

  // Lên bản mới rồi: báo một lần, không còn nút
  { const db = new DatabaseSync(join(data, 'prefs.db')); db.prepare("update setting set v=? where k='phienban'").run(OLD); db.close() }
  p = await open(); await p.getByText(`Đã cập nhật lên bản ${NEW}.`).waitFor(); assert.equal(await no().count(), 0, 'giữ nguyên lựa chọn cũ'); box = await set(); await box.getByText(`Bạn đang dùng bản ${NEW}.`).waitFor(); await box.getByText('Chưa có bản nào mới hơn.').waitFor({ timeout: 30_000 }); await shot(p, 'u3-moi-nhat')
  await box.getByLabel('Tự kiểm tra và tải bản mới').uncheck(); await wait(500); await app.close(); app = null
  console.log('Cập nhật app: đạt.')
} finally {
  await app?.close().catch(() => {}); stop(); server.close(); server.closeAllConnections(); await wait(1000)
  const off = existsSync(home) && readdirSync(home).find(f => /^Uninstall .*\.exe$/.test(f)); if (off) await setup(join(home, off), '/S', '/currentuser', `_?=${home}`).catch(e => console.error('gỡ app thử:', e.message))
  for (const v of [OLD, NEW]) rmSync(link(v), { force: true })
  rmSync(cache, { recursive: true, force: true }); for (const d of [data, home]) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
}
