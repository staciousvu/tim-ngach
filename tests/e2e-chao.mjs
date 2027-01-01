// Màn hình chào, đồng ý điều khoản, báo lỗi, gửi và mở ngách. Chạy riêng: node tests/e2e.mjs --chao
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { keyCard } from './e2e-ai.mjs'
import { cleanShortcuts } from './shortcuts.mjs'

const KEY = 'khoa-youtube-gia-de-kiem-tra-0001', BAD = 'khoa-youtube-gia-bi-tu-choi-0002', VIDEO = 'vid00000001'
/** start: mở app với cùng thư mục dữ liệu. Bài này tự đóng mở app vài lần nên tự giữ app của mình. */
export async function welcoming({ app, p, start, data, out, errs }) {
  const bad = [], prefs = f => { const d = new DatabaseSync(join(data, 'prefs.db')); try { return f(d) } finally { d.close() } }
  const setting = k => prefs(d => d.prepare('select v from setting where k=?').get(k)?.v ?? null)
  /** Mỗi phần chạy riêng: phần này hỏng thì vẫn chạy phần sau, để một lượt chạy thấy hết chỗ hỏng. */
  const step = async (n, f) => { try { await f() } catch (e) { bad.push(`${n}: ${e.message.split('\n').slice(0, 8).join(' | ')} ${/e2e-chao\.mjs:\d+:\d+/.exec(e.stack)?.[0] ?? ''}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }).catch(() => {}); await p.keyboard.press('Escape').catch(() => {}) } }
  const shot = n => p.waitForTimeout(350).then(() => p.screenshot({ path: join(out, n + '.png') })), btn = n => p.getByRole('button', { name: n, exact: true }), box = p2 => p2.locator('dialog:not(.leaving *)'), h1 = n => p.getByRole('heading', { level: 1, name: n }).waitFor()
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForFunction(w => Math.abs(innerWidth - w) < 24, w); await p.waitForTimeout(250) }, tone = t => app.evaluate(({ nativeTheme }, t) => { nativeTheme.themeSource = t }, t)
  const wide = sel => p.evaluate(sel => [...document.querySelectorAll(sel + ' *')].filter(e => e.checkVisibility() && e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.closest('.sr') && !['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow !== 'ellipsis' && e.tagName !== 'INPUT').map(e => `${e.tagName}.${e.className} tràn: ${e.textContent.slice(0, 40)}`), sel)
  /** Bước nào của màn hình chào cũng phải vừa một màn hình ở cửa sổ nhỏ nhất, để nút đi tiếp luôn nằm trong tầm mắt. */
  const fits = async n => { await p.waitForTimeout(350); assert.deepEqual(await wide('.welcome'), [], n); const over = await p.locator('.welcome-body').evaluate(e => e.scrollHeight - e.clientHeight); assert.ok(over <= 1, `${n}: phải cuộn thêm ${over}px`) }
  /** Chặn mọi thứ chạm ra ngoài: YouTube, trình duyệt, hộp chọn file, thư mục, mục khởi động cùng Windows, bộ nhớ tạm. */
  const fence = async () => {
    await app.evaluate(({ app, net, shell, dialog, BrowserWindow }, bad) => {
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true) // người ngồi máy lỡ bấm vào cửa sổ thử cũng không làm hỏng bài; cú bấm của bài thử không đi qua chuột thật
      Object.assign(globalThis, { links: [], folder: '', login: 0, saveTo: '', openFrom: '', asked: '' }); app.setLoginItemSettings = () => { globalThis.login++ }; shell.openExternal = async u => { globalThis.links.push(u) }; shell.showItemInFolder = f => { globalThis.folder = f }
      dialog.showSaveDialog = async (_w, o) => { globalThis.asked = o.defaultPath; return globalThis.saveTo ? { canceled: false, filePath: globalThis.saveTo } : { canceled: true, filePath: '' } }; dialog.showOpenDialog = async () => globalThis.openFrom ? { canceled: false, filePaths: [globalThis.openFrom] } : { canceled: true, filePaths: [] }
      const real = net.fetch; net.fetch = async (u, o) => { const url = String(u?.url ?? u); if (url.includes('/v1/search/title')) return new Response('{"pages":[]}'); if (!url.startsWith('https://www.googleapis.com/youtube/')) return /^https?:/.test(url) ? new Response('{}', { status: 503 }) : real(u, o)
        if (new Headers(o.headers).get('x-goog-api-key') === bad) return new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid.', errors: [{ reason: 'badRequest' }], details: [{ reason: 'API_KEY_INVALID' }] } }), { status: 400 })
        const q = new URL(url), ids = (q.searchParams.get('id') ?? '').split(',').filter(Boolean); return new Response(JSON.stringify({ items: q.pathname.endsWith('/videos') ? ids.map(id => ({ id, snippet: { title: 'Video thử ' + id, channelTitle: 'Kênh thử', channelId: 'UC' + 'a'.repeat(22), publishedAt: '2026-12-20T00:00:00Z' }, contentDetails: { duration: 'PT12M' }, statistics: { viewCount: '1200' } })) : [] })) }
    }, BAD)
    await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t } })
  }
  const set = o => app.evaluate((_e, o) => { Object.assign(globalThis, o) }, o), get = k => app.evaluate((_e, k) => globalThis[k], k), api = (...a) => p.evaluate(a => window.api.call(...a), a)
  const reopen = async () => { app = await start(); p = await app.firstWindow(); p.setDefaultTimeout(8_000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.locator('.welcome, nav').first().waitFor(); await fence(); await size(900, 600) }
  const nav = n => p.locator('nav').getByRole('button', { name: n, exact: true }).click(), main = () => p.locator('main:not([inert])'), close = async () => { await cleanShortcuts(app, false); await app.close() }

  await p.locator('.welcome').waitFor(); await fence(); await size(900, 600); await tone('light')
  await step('bước 1: ngôn ngữ và điều khoản', async () => {
    await h1('Chào mừng bạn tới Creator Manager'); assert.equal(await p.locator('nav').count(), 0, 'chưa đồng ý thì chưa vào app'); assert.equal(setting('dongy'), null); await fits('bước 1'); await shot('v01-chao')
    for (const n of ['Điều khoản dịch vụ của YouTube', 'Chính sách quyền riêng tư của Google']) await p.getByRole('link', { name: n }).click(); await p.waitForTimeout(200); assert.deepEqual(await get('links'), ['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy'])
    await p.getByText('Xem đủ những gì app gửi ra ngoài').click(); await p.getByText('Trình phát YouTube:').waitFor(); await shot('v02-gui-gi'); await p.getByText('Xem đủ những gì app gửi ra ngoài').click()
    await p.getByLabel('Ngôn ngữ (Language)').selectOption('en'); await h1('Welcome to Creator Manager'); await fits('bước 1 tiếng Anh'); await shot('v03-tieng-anh')
  })
  await step('bước 2 đến 4 bằng tiếng Anh, nền tối', async () => {
    await tone('dark'); await btn('Agree and continue').click(); await h1('Get a YouTube key'); assert.ok(JSON.parse(setting('dongy')).v >= 1); await fits('bước 2 tiếng Anh'); await shot('v04-key-tieng-anh')
    await btn('Later, look around with sample data').click(); await h1('Add AI, if you like'); await fits('bước 3 tiếng Anh'); await shot('v05-ai-tieng-anh'); await btn('Later').click(); await h1('All set. Where would you like to start?'); await fits('bước 4 tiếng Anh'); await shot('v06-bat-dau-tieng-anh'); await tone('light')
  })
  await step('đã đồng ý rồi tắt giữa chừng: mở lại vào thẳng bước 2', async () => {
    const r = await api('setPrefs', { lang: 'vi' }); assert.ok(r.ok); await close(); await reopen(); await h1('Lấy key YouTube'); assert.equal(await p.locator('.welcome .passed').count(), 1)
  })
  await step('bước 2: key sai báo ngay tại chỗ, key đúng thì đi tiếp', async () => {
    const put = async k => { await p.getByLabel('API key YouTube').fill(k); await btn('Lưu key').click() }, error = p.locator('#key-error')
    await put('ngan'); await error.filter({ hasText: 'Key này không đúng dạng' }).waitFor(); await put(BAD); await error.filter({ hasText: 'YouTube không nhận API key này' }).waitFor(); assert.ok(!/Cài đặt/.test(await error.innerText()), 'đang ở màn hình chào thì không bảo mở Cài đặt'); await shot('v07-key-sai'); await put(KEY); await p.getByText('Đã có key YouTube, mã hóa trên máy này.').waitFor(); await fits('bước 2 có key'); await shot('v08-key-dung'); await btn('Tiếp tục').click(); await h1('Thêm AI, nếu bạn muốn')
  })
  await step('bước 3 và 4', async () => {
    await fits('bước 3'); for (const ai of ['ChatGPT', 'Claude', 'Gemini']) { await p.getByRole('radio', { name: new RegExp('^' + ai) }).check(); await p.getByRole('heading', { name: `Cách lấy key ${ai}` }).waitFor(); await fits('bước 3 ' + ai) } await shot('v09-ai')
    await btn('Quay lại').click(); await h1('Lấy key YouTube'); await btn('Tiếp tục').click(); await btn('Để sau').click(); await h1('Xong rồi, bạn muốn bắt đầu từ đâu?'); await fits('bước 4'); const left = await p.evaluate(() => document.querySelector('.welcome-body>.acts button').getBoundingClientRect().left - document.querySelector('.starts').getBoundingClientRect().left); assert.ok(Math.abs(left) < 2, 'nút Quay lại nằm bên trái'); await shot('v10-bat-dau')
    await p.getByRole('switch', { name: 'Cập nhật mỗi ngày, kể cả khi đóng cửa sổ' }).check(); await p.getByRole('button', { name: /^Đã có từ khóa/ }).click(); await p.locator('nav [aria-current=page]', { hasText: 'Tìm ngách' }).waitFor(); assert.equal(setting('background'), '1'); assert.equal(await get('login'), 0, 'bản chạy thử không đụng mục khởi động cùng Windows'); assert.equal(await p.locator('.welcome').count(), 0); await shot('v11-vao-app')
  })

  if (await p.locator('.welcome').count()) { await api('setBackground', true); await p.reload(); await p.locator('nav').waitFor(); await fence() } // phần trên hỏng giữa chừng thì vẫn vào app để thử các phần dưới
  const file = join(data, 'ngach gui.json'), NICHE = 'Lịch sử La Mã'
  await step('gửi ngách', async () => {
    await nav('Ngách đã lưu'); await main().getByLabel('Tên ngách mới').fill(NICHE); await main().getByRole('button', { name: 'Thêm', exact: true }).first().click(); await main().locator('.detail .name').waitFor(); const id = (await api('niches')).data[0].id; await api('addItems', id, 'video', [VIDEO]); await api('addIdea', { title: 'Ngày cuối của Pompeii', niche: id }); await nav('Tìm ngách'); await nav('Ngách đã lưu')
    await main().locator('.detail label.block', { hasText: 'Ghi chú' }).locator('textarea').fill('điều riêng tư'); await main().locator('.rate').first().locator('label').nth(3).click(); await main().evaluate(m => { m.scrollTop = 0 }); await shot('g01-trang-ngach'); assert.deepEqual([...await wide('.detail .top'), ...await wide('.head')], [])
    await btn('Gửi ngách').click(); const d = box(p); await d.getByText('Đã chấm 1/6 mục').waitFor(); assert.deepEqual(await d.getByRole('switch').evaluateAll(l => l.map(e => document.getElementById(e.getAttribute('aria-labelledby')).textContent)), ['Ghi chú', 'Điểm bạn tự chấm', 'Ý tưởng video', 'Kênh và video mẫu']); await shot('g02-chon-phan-gui'); await d.getByRole('switch', { name: 'Ghi chú' }).uncheck()
    await d.getByRole('button', { name: 'Lưu file để gửi' }).click(); await p.waitForTimeout(300); assert.ok(await d.getByRole('button', { name: 'Lưu file để gửi' }).isVisible(), 'đổi ý ở hộp lưu thì vẫn ở hộp này'); assert.match(await get('asked'), /Creator Manager - Lịch sử La Mã\.json$/)
    await set({ saveTo: file }); await d.getByRole('button', { name: 'Lưu file để gửi' }).click(); await d.getByText('File tên là "ngach gui.json"').waitFor(); const raw = readFileSync(file, 'utf8'); assert.ok(raw.includes('Pompeii') && raw.includes(VIDEO)); assert.ok(!/riêng tư|Video thử|viewCount|"views"|khoa-youtube/.test(raw), raw); await shot('g03-da-luu-file')
    await d.getByRole('button', { name: 'Sao chép lời nhắn' }).click(); await d.getByRole('button', { name: 'Đã sao chép' }).waitFor(); assert.match(await p.evaluate(() => window.copied), /ngách "Lịch sử La Mã".*Mở ngách được gửi.*releases\/latest$/); await d.getByRole('button', { name: 'Mở thư mục' }).click(); await p.waitForTimeout(200); assert.equal(await get('folder'), file); await d.getByRole('button', { name: 'Xong' }).click(); await d.waitFor({ state: 'detached' })
  })
  await step('mở ngách được gửi', async () => {
    const open = f => set({ openFrom: f }).then(() => btn('Mở ngách được gửi').click()), d = box(p), names = async () => (await api('niches')).data.map(n => n.name).sort()
    const junk = join(data, 'la.json'), copy = join(data, 'sao-luu.json'); writeFileSync(junk, 'xin chào'); writeFileSync(copy, JSON.stringify({ app: 'timngach', format: 1, at: 1 })); await open(''); await p.waitForTimeout(200); assert.equal(await d.count(), 0)
    await open(junk); await p.getByText('không phải file ngách').waitFor(); await shot('g04-file-la'); await open(copy); await p.getByText(/bản sao lưu.*Khôi phục từ file/).waitFor(); await open(file); await d.getByText('Trong file có: 1 video mẫu, 1 ý tưởng, điểm tự chấm 1/6 mục.').waitFor(); await shot('g05-xem-truoc'); await d.getByRole('button', { name: 'Không thêm' }).click(); await d.waitFor({ state: 'detached' }); assert.deepEqual(await names(), [NICHE])
    await open(file); await d.getByRole('button', { name: 'Thêm ngách' }).click(); await d.waitFor({ state: 'detached' }); await p.getByText('Đã thêm ngách "Lịch sử La Mã (2)".').waitFor(); await main().locator('.items').getByText('Video thử ' + VIDEO).first().waitFor(); assert.equal(await main().locator('.detail .name').inputValue(), NICHE + ' (2)'); await main().evaluate(m => { m.scrollTop = 0 }); await shot('g06-da-them')
    await btn('Hoàn tác').click(); await p.getByText('Đã bỏ ngách vừa thêm.').waitFor(); assert.deepEqual(await names(), [NICHE])
  })
  await step('báo lỗi', async () => {
    await p.evaluate(() => window.api.call('fault', String.raw`hỏng ở C:\Users\nguoidung\app, gửi ten@example.com, key AIzaSyA1234567890abcdefghijklmnopqrstu`)); await p.locator('.status').getByRole('button', { name: 'Báo lỗi' }).click(); const d = box(p), text = d.locator('pre'); assert.ok(await d.getByRole('button', { name: 'Sao chép' }).isDisabled(), 'chưa tả thì chưa gửi được'); await d.getByLabel('Chuyện gì xảy ra?').fill('Bấm Quét thì đứng yên, hỏi lại ở ten@example.com'); await d.getByText('Xem nội dung sẽ gửi').click(); await text.filter({ hasText: 'Bấm Quét thì đứng yên' }).waitFor(); const t = (await text.innerText()).trim()
    assert.match(t, /Creator Manager \d+\.\d+\.\d+, Windows 10/); assert.match(t, /Trang: Ngách đã lưu\. Cửa sổ: \d+×\d+/); assert.ok(!/nguoidung|example\.com|AIzaSy|khoa-youtube/.test(t), t); assert.deepEqual(await wide('dialog'), []); await shot('b01-bao-loi')
    await d.getByRole('button', { name: 'Sao chép' }).click(); await d.getByText('Đã sao chép.').waitFor(); assert.equal((await p.evaluate(() => window.copied)).trim(), t); await set({ links: [] }); await d.getByRole('button', { name: 'Đăng lên GitHub' }).click(); await p.waitForTimeout(300); const [link] = await get('links'); assert.ok(link?.startsWith('https://github.com/staciousvu/tim-ngach/issues/new?title='), 'mở trang góp ý: ' + link); assert.ok(!decodeURIComponent(link).includes('example.com')); await tone('dark'); await shot('b02-bao-loi-toi'); await tone('light'); await d.getByRole('button', { name: 'Đóng' }).click(); await d.waitFor({ state: 'detached' })
    await nav('Cài đặt'); await p.getByRole('group', { name: 'Nhóm cài đặt' }).getByRole('button', { name: 'Giới thiệu', exact: true }).click(); await main().getByRole('button', { name: 'Báo lỗi' }).click(); await d.getByText('Xem nội dung sẽ gửi').click(); await text.filter({ hasText: 'Trang: Cài đặt' }).waitFor(); await p.keyboard.press('Escape'); await d.waitFor({ state: 'detached' }); await main().getByRole('heading', { name: 'Liên hệ' }).scrollIntoViewIfNeeded(); await shot('b03-gioi-thieu')
  })
  await step('đang dùng dữ liệu mẫu: nói rõ trước khi gửi và khi mở', async () => {
    await api('clearKey', 'youtube'); await p.reload(); await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t } }); await nav('Ngách đã lưu'); await main().getByLabel('Tên ngách mới').fill('Ngách thử'); await main().getByRole('button', { name: 'Thêm', exact: true }).first().click(); await main().locator('.detail .name').waitFor(); const id = (await api('niches')).data.find(n => n.name === 'Ngách thử').id; await api('addItems', id, 'video', [VIDEO]); await nav('Tìm ngách'); await nav('Ngách đã lưu'); await main().locator('.saved aside').getByRole('button', { name: /^Ngách thử/ }).click()
    await btn('Gửi ngách').click(); const d = box(p); await d.getByText('kênh và video mẫu không gửi kèm được').waitFor(); await shot('g07-gui-ban-mau'); await d.getByRole('button', { name: 'Đóng' }).click(); await d.waitFor({ state: 'detached' }); await set({ openFrom: file }); await btn('Mở ngách được gửi').click(); await d.getByText('Ngách thêm lúc này sẽ không chuyển sang bản thật').waitFor(); await shot('g08-mo-ban-mau'); await d.getByRole('button', { name: 'Thêm key YouTube' }).click(); await keyCard(p, 'YouTube').getByLabel('API key YouTube').waitFor()
  })
  await step('người đang dùng app: chỉ hỏi đồng ý một lần, không đồng ý thì thoát', async () => {
    const before = (await api('niches')).data.length; await close(); prefs(d => d.prepare('delete from setting where k=?').run('dongy')); await reopen(); await h1('Trước khi dùng tiếp'); assert.equal(await p.locator('.welcome ol[class], .welcome aside ol').count(), 0, 'không bắt đi lại bốn bước'); await fits('hỏi lại'); await shot('d01-hoi-lai')
    const gone = app.waitForEvent('close'); await btn('Không đồng ý, thoát').click().catch(() => {}); await gone; assert.equal(setting('dongy'), null)
    await reopen(); await btn('Đồng ý và vào app').click(); await p.locator('nav').waitFor(); assert.equal(setting('background'), '1', 'lựa chọn cũ còn nguyên'); assert.equal((await api('niches')).data.length, before); await close(); await reopen(); await p.locator('nav').waitFor(); assert.equal(await p.locator('.welcome').count(), 0, 'đồng ý rồi thì không hỏi nữa')
  })
  await close().catch(() => {}); assert.deepEqual(bad, []); assert.ok(existsSync(file))
}
