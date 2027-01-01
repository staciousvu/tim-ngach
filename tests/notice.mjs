// Chạy app thật với key giả và YouTube giả lập, để thử phần báo video mới. node tests/notice.mjs [đường dẫn .exe]
import { enter } from './e2e-vao.mjs'
import { _electron } from 'playwright-core'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { cleanShortcuts } from './shortcuts.mjs'
const exe = process.argv[2], data = mkdtempSync(join(tmpdir(), 'timngach-bao-')), CH = 'UC' + 'k'.repeat(22), HOUR = 3_600_000
const sql = (file, f) => { const db = new DatabaseSync(join(data, file)); try { return f(db) } finally { db.close() } }
const setting = (file, k, v) => sql(file, db => v === undefined ? db.prepare('select v from setting where k=?').get(k)?.v : db.prepare('insert or replace into setting values(?,?)').run(k, v))
/** uploads, found: video kênh đăng và video tìm thấy. Không có gì ra ngoài mạng. */
async function start(uploads, found) {
  const app = await _electron.launch({ colorScheme: null, ...(exe ? { executablePath: exe, args: [] } : { args: ['.'] }), env: { ...process.env, TIMNGACH_DATA: data } }), p = await app.firstWindow(); await enter(p)
  await app.evaluate(({ protocol, Notification }, { uploads, found, CH }) => {
    globalThis.pops = []; Notification.prototype.show = function () { globalThis.pops.push(this) }
    const day = n => new Date(Date.now() - n * 86_400_000).toISOString(), age = id => id.startsWith('moi') ? new Date().toISOString() : day(5)
    protocol.handle('https', r => {
      const u = new URL(r.url), what = u.pathname.split('/').pop(), ids = (u.searchParams.get('id') ?? '').split(','), items = !u.hostname.endsWith('googleapis.com') ? null
        : what === 'videoCategories' ? [{ id: '1', snippet: { assignable: true, title: 'Phim' } }] : what === 'playlistItems' ? uploads.map(v => ({ contentDetails: { videoId: v } })) : what === 'search' ? found.map(v => ({ id: { videoId: v } }))
        : what === 'channels' ? ids.map(id => ({ id, snippet: { title: 'Kênh ' + id.slice(0, 3), publishedAt: day(400) }, statistics: { subscriberCount: '10', viewCount: '10', videoCount: '3' }, contentDetails: { relatedPlaylists: { uploads: 'UU' + id.slice(2) } } }))
        : ids.map(id => ({ id, snippet: { channelId: CH, channelTitle: 'Kênh', title: id, publishedAt: age(id) }, statistics: { viewCount: '900' }, contentDetails: { duration: 'PT12M' } }))
      return new Response(JSON.stringify({ items: items ?? [] }), { status: items ? 200 : 404, headers: { 'content-type': 'application/json' } })
    })
  }, { uploads, found, CH })
  return { app, p, api: (...a) => p.evaluate(async a => { const r = await window.api.call(...a); if (!r.ok) throw new Error(r.message); return r.data }, a), pops: () => app.evaluate(() => globalThis.pops.map(x => x.title + '|' + x.body)) }
}
const until = async (f, why, ms = 30_000) => { for (const end = Date.now() + ms; ; await new Promise(r => setTimeout(r, 250))) { if (await f()) return; if (Date.now() > end) throw new Error('chờ quá lâu: ' + why) } }
/** Giả như đã sang ngày hôm sau: số liệu cũ đi và chưa cập nhật hôm nay. */
const nextDay = () => sql('data.db', db => { for (const t of ['search', 'video', 'channel']) db.prepare(`update ${t} set at = at - ?`).run(2 * HOUR); db.prepare("delete from setting where k='lastDaily'").run() })
const away = async () => { await until(() => x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), 'cửa sổ hiện ra'); await x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize()) }
const ran = () => setting('data.db', 'lastDaily')

// Ngày 1: chỉ ghi nhớ những gì đang có, chưa báo gì
let x = await start(['cu1', 'cu2'], ['cu1', 'cu3'])
await x.api('setBackground', false); await x.api('setPrefs', { start: 'ytuong' }); assert.equal((await x.api('setKey', 'youtube', 'AIzaSyKeyGiaDeKiemTra0000000000000000000')).sample, false)
await x.api('follow', CH, true); const n = await x.api('createNiche', 'Ngách thử'); await x.api('patchNiche', n.id, { autoScan: true, query: { terms: { US: 'rome' }, days: 30, durations: ['long'], order: 'viewCount' } })
await until(ran, 'cập nhật ngày 1'); await new Promise(r => setTimeout(r, 1500)); assert.deepEqual(await x.pops(), []); await x.app.close()

// Ngày 2: cửa sổ đang thu nhỏ, có video mới ở cả hai chỗ
nextDay(); x = await start(['moi1', 'cu1', 'cu2'], ['cu1', 'cu3', 'moi2', 'moi3']); await away()
await until(async () => (await x.pops()).length, 'thông báo video mới'); assert.deepEqual(await x.pops(), ['Có video mới|1 ở Kênh theo dõi, 2 ở Ngách đã lưu'])
await x.app.evaluate(() => globalThis.pops[0].emit('click')); await x.p.locator('h1', { hasText: 'Kênh theo dõi' }).waitFor(); assert.equal(await x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized()), false)
await x.p.locator('mark.new').first().waitFor(); await x.app.close()

// Ngày 3: không có gì mới thì không báo lại 2 video ở ngách mà người dùng chưa xem
nextDay(); x = await start(['moi1', 'cu1', 'cu2'], ['cu1', 'cu3', 'moi2', 'moi3']); await away()
await until(ran, 'cập nhật ngày 3'); await new Promise(r => setTimeout(r, 1500)); assert.deepEqual(await x.pops(), []); await x.app.close()

// Ngày 4: đang giờ yên tĩnh thì giữ lại, kể cả sau khi tắt app; phóng to cửa sổ rồi tắt
const h = new Date().getHours(), mine = q => setting('prefs.db', 'canhan', JSON.stringify({ start: 'ytuong', tell: { niche: false, quiet: q, from: h, to: (h + 2) % 24 } }))
nextDay(); mine(true); x = await start(['moi4', 'moi1', 'cu1', 'cu2'], ['cu1', 'moi5']); await until(() => x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), 'cửa sổ hiện ra'); await x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].maximize()); await x.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].isFocused = () => false })
await until(ran, 'cập nhật ngày 4'); await until(() => /"news":true/.test(setting('prefs.db', 'chobao') ?? ''), 'giữ lại thông báo'); assert.deepEqual(await x.pops(), []); await x.app.close()
mine(false); x = await start([], []); await until(() => x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), 'cửa sổ hiện ra'); assert.equal(await x.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized()), true, 'nhớ cửa sổ phóng to')
await until(async () => (await x.pops()).length, 'thông báo sau giờ yên tĩnh'); assert.deepEqual(await x.pops(), ['Có video mới|1 ở Kênh theo dõi']); await cleanShortcuts(x.app); await x.app.close() // đã tắt báo của ngách
console.log('Báo video mới: đạt.')
