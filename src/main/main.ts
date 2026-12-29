import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, Notification, safeStorage, shell, Tray } from 'electron'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AI_MODEL, aiPrompt, askAi } from '../core/ai.ts'
import { Store } from '../core/db.ts'
import { nichesToExcel, nicheToHtml, rowsToExcel } from '../core/export.ts'
import { refresh, runDaily } from '../core/monitor.ts'
import { QuotaMeter } from '../core/quota.ts'
import { SampleYouTube } from '../core/sample.ts'
import { Service } from '../core/service.ts'
import { AppError, type ItemKind, type Metric, type Niche, type Query, type Row } from '../core/types.ts'
import { YouTubeApi, type YouTube } from '../core/youtube.ts'

const dataDir = process.env.TIMNGACH_DATA || join(app.getPath('appData'), 'TimNgach')
mkdirSync(dataDir, { recursive: true })
app.setPath('userData', dataDir)
app.setAppUserModelId('vn.timngach.app')

// Dùng kết nối mạng của Chromium: theo proxy của Windows và ổn định hơn fetch của Node.
const http = ((u: any, o: any) => net.fetch(u, o)) as typeof fetch
type KeyName = 'youtube' | 'claude'
const keyFile = join(dataDir, 'keys.json')
const readKeys = (): Partial<Record<KeyName, string>> => { try { return JSON.parse(readFileSync(keyFile, 'utf8')) } catch { return {} } }
function getKey(k: KeyName): string | null {
  const v = readKeys()[k]
  try { return v ? safeStorage.decryptString(Buffer.from(v, 'base64')) : null } catch { return null }
}
function storeKey(k: KeyName, value: string | null) {
  const all = readKeys()
  if (value === null) delete all[k]
  else {
    if (!safeStorage.isEncryptionAvailable()) throw new AppError('other', 'Windows không mã hóa được key trên máy này nên app không lưu key.')
    all[k] = safeStorage.encryptString(value).toString('base64')
  }
  writeFileSync(keyFile, JSON.stringify(all))
}

// Dữ liệu mẫu và dữ liệu thật nằm ở hai file riêng, không bao giờ trộn vào nhau.
interface Ctx { sample: boolean; store: Store; meter: QuotaMeter; yt: YouTube; service: Service }
let ctx: Ctx, prefs: Store, win: BrowserWindow | null = null, tray: Tray | null = null, quitting = false, busy = false
function open() {
  const key = getKey('youtube'), sample = !key
  ctx?.store.close()
  const store = new Store(join(dataDir, sample ? 'mau.db' : 'data.db')); store.purge(Date.now())
  const meter = new QuotaMeter(store), yt = key ? new YouTubeApi(key, meter, http) : new SampleYouTube()
  ctx = { sample, store, meter, yt, service: new Service(store, yt) }
}
const background = () => prefs.setting('background') === '1'
const boot = () => ({ sample: ctx.sample, hasClaude: !!getKey('claude'), aiModel: AI_MODEL, background: background(), askedBackground: prefs.setting('background') !== null, version: app.getVersion(), quota: ctx.meter.read() })
const niche = (id: number): Niche => { const n = ctx.store.niche(id); if (!n) throw new AppError('notfound', 'Ngách này đã bị xóa.'); return n }
const detail = (id: number) => { ctx.store.purge(Date.now()); return { niche: niche(id), items: ctx.store.items(id) } }
const EDITABLE = ['name', 'status', 'tags', 'notes', 'ideas', 'ratings', 'preset', 'weights', 'targetViews', 'rpmLow', 'rpmHigh', 'query', 'autoScan'] as const
const LINKS = ['www.youtube.com', 'console.cloud.google.com', 'developers.google.com', 'support.google.com', 'policies.google.com', 'myaccount.google.com', 'platform.claude.com']

async function save(name: string, ext: 'xlsx' | 'pdf', make: () => Promise<Uint8Array>): Promise<string | null> {
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Ngach'
  const r = await dialog.showSaveDialog(win!, { defaultPath: join(app.getPath('documents'), `${safe}.${ext}`), filters: [{ name: ext === 'pdf' ? 'PDF' : 'Excel', extensions: [ext] }] })
  if (r.canceled || !r.filePath) return null
  const data = await make()
  try { writeFileSync(r.filePath, data) } catch { throw new AppError('other', 'Không ghi được file. Nếu file đang mở trong Excel hoặc trình đọc PDF, hãy đóng rồi thử lại.') }
  return r.filePath
}
async function pdf(html: string): Promise<Uint8Array> {
  const tmp = join(dataDir, `bao-cao-${Date.now()}.html`); writeFileSync(tmp, html)
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } })
  try { await w.loadFile(tmp); return await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { top: .7, bottom: .7, left: .7, right: .7 } }) }
  finally { w.destroy(); rmSync(tmp, { force: true }) }
}

const handlers: Record<string, (...a: any[]) => unknown> = {
  boot,
  cost: (q: Query) => ctx.service.cost(q),
  scan: (q: Query) => ctx.service.scan(q),
  profile: (link: string) => ctx.service.profile(link),
  categories: (r: string) => ctx.service.categories(r),
  popular: (r: string, c: string) => ctx.service.popular(r, c),
  niches: () => ctx.store.niches(),
  niche: detail,
  createNiche: (name: string) => { if (!String(name).trim()) throw new AppError('input', 'Đặt tên cho ngách.'); return ctx.store.createNiche(String(name).trim(), Date.now()) },
  patchNiche: (id: number, p: Partial<Niche>) => {
    const clean = Object.fromEntries(EDITABLE.filter(k => k in p).map(k => [k, p[k]]))
    if ('name' in clean && !String(clean.name).trim()) delete clean.name
    const n = { ...niche(id), ...clean, updatedAt: Date.now() } as Niche; ctx.store.saveNiche(n); return n
  },
  deleteNiche: (id: number) => ctx.store.deleteNiche(id),
  addItem: (id: number, k: ItemKind, ref: string) => { niche(id); ctx.store.addItem(id, k, ref) },
  removeItem: (id: number, k: ItemKind, ref: string) => ctx.store.removeItem(id, k, ref),
  addAlert: (k: ItemKind, ref: string, m: Metric, t: number) => { if (!(Number.isFinite(t) && t > 0)) throw new AppError('input', 'Nhập một mốc lớn hơn 0.'); ctx.store.addAlert(k, ref, m, Math.round(t)) },
  deleteAlert: (id: number) => ctx.store.deleteAlert(id),
  refreshNow: async () => { const r = await refresh(ctx.store, ctx.yt, Date.now()); notify(r.fired); return r.refreshed },
  aiPreview: (id: number) => aiPrompt(niche(id)),
  aiAsk: async (id: number, seen: string) => {
    const key = getKey('claude'); if (!key) throw new AppError('key', 'Chưa có API key Claude. Thêm key trong Cài đặt.')
    if (seen !== aiPrompt(niche(id))) throw new AppError('input', 'Ghi chú đã thay đổi sau khi xem trước. Mở lại phần xem trước.')
    const store = ctx.store, aiText = await askAi(key, seen, http)
    if (store !== ctx.store) throw new AppError('other', 'Kho dữ liệu đã đổi trong lúc chờ. Hỏi lại.')
    ctx.store.saveNiche({ ...niche(id), aiText }); return aiText
  },
  exportRows: (rows: Row[]) => save('Kết quả tìm ngách', 'xlsx', () => rowsToExcel(rows, ctx.sample)),
  exportNiches: () => { ctx.store.purge(Date.now()); return save('Ngách đã lưu', 'xlsx', () => nichesToExcel(ctx.store.niches().map(n => ({ niche: n, items: ctx.store.items(n.id) })), ctx.sample)) },
  exportPdf: (id: number) => { const d = detail(id); return save(d.niche.name, 'pdf', () => pdf(nicheToHtml(d.niche, d.items, Date.now(), ctx.sample))) },
  setKey: async (k: KeyName, value: string) => {
    const v = String(value).trim()
    if (k !== 'youtube' && k !== 'claude') throw new AppError('input', 'Loại key không đúng.')
    if (!/^[\x21-\x7e]{20,}$/.test(v)) throw new AppError('input', 'Key này không đúng dạng. Sao chép lại toàn bộ key.')
    if (k === 'youtube') { // thử bằng một lệnh nhẹ, ghi vào hạn mức của kho dữ liệu thật
      const s = new Store(join(dataDir, 'data.db'))
      try { await new YouTubeApi(v, new QuotaMeter(s), http).categories('US') } finally { s.close() }
    }
    storeKey(k, v); if (k === 'youtube') open(); return boot()
  },
  clearKey: (k: KeyName) => { storeKey(k, null); if (k === 'youtube') open(); return boot() },
  setBackground: (on: boolean) => {
    prefs.setSetting('background', on ? '1' : '0')
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] })
    makeTray(); return boot()
  },
  openLink: (url: string) => { const u = new URL(url); if (u.protocol === 'https:' && LINKS.includes(u.hostname)) return shell.openExternal(u.href) },
}
ipcMain.handle('api', async (e, name: string, args: unknown[]) => {
  if (e.sender !== win?.webContents || !Object.hasOwn(handlers, name)) return { ok: false, code: 'other', message: 'Lệnh không hợp lệ.' }
  try { return { ok: true, data: await handlers[name]!(...args) } }
  catch (err) {
    if (err instanceof AppError) return { ok: false, code: err.code, message: err.message }
    console.error(name, (err as Error)?.message); return { ok: false, code: 'other', message: 'Có lỗi trong app. Thử lại; nếu vẫn lỗi, mở lại app.' }
  }
})

function notify(fired: { title: string; value: number; alert: { metric: string; target: number } }[]) {
  for (const f of fired) {
    const n = new Notification({ title: 'Đã chạm mốc bạn đặt', body: `${f.title}: ${f.value.toLocaleString('vi-VN')} ${f.alert.metric === 'views' ? 'view' : 'sub'} (mốc ${f.alert.target.toLocaleString('vi-VN')})` })
    n.on('click', show); n.show()
  }
}
async function daily() {
  if (busy || ctx.sample) return
  busy = true
  const store = ctx.store
  try {
    const r = await runDaily(store, ctx.yt, ctx.service, Date.now())
    if (r.ran && store === ctx.store) { notify(r.fired); win?.webContents.send('changed', r.scanErrors[0] ?? (r.refreshed ? `Đã cập nhật ${r.refreshed} mục đang theo dõi.` : null)) }
  } catch (e) { win?.webContents.send('changed', e instanceof AppError ? `Chưa cập nhật được hằng ngày. ${e.message}` : null) }
  finally { busy = false }
}
function show() { if (!win) createWindow(); else { if (win.isMinimized()) win.restore(); win.show(); win.focus() } }
function makeTray() {
  if (!background()) { tray?.destroy(); tray = null; return }
  if (tray) return
  tray = new Tray(nativeImage.createFromPath(join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }))
  tray.setToolTip('Tìm Ngách'); tray.on('click', show)
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Mở Tìm Ngách', click: show }, { label: 'Thoát', click: () => { quitting = true; app.quit() } }]))
}
function createWindow(hidden = false) {
  win = new BrowserWindow({ width: 1320, height: 860, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#eef3f1', title: 'Tìm Ngách', icon: join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } })
  win.setMenu(null)
  if (!hidden) win.once('ready-to-show', () => win?.show())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.on('close', e => { if (background() && !quitting) { e.preventDefault(); win?.hide() } })
  win.on('closed', () => { win = null })
  void win.loadFile(join(__dirname, 'index.html'))
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => app.quit())
  void app.whenReady().then(() => {
    prefs = new Store(join(dataDir, 'prefs.db')); open(); makeTray(); createWindow(process.argv.includes('--hidden') && background())
    setTimeout(daily, 15_000); setInterval(daily, 30 * 60_000)
  })
}

