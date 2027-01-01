// Hộp Kịch bản mở từ menu ba chấm: Gemini viết tới đâu hiện tới đó. Chạy riêng: node tests/e2e.mjs --lay-kich-ban
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { hold, putKey, talk } from './e2e-ai.mjs'

export async function fetching({ app, p, data, shot, nav }) {
  const main = p.locator('main:not([inert])'), box = p.getByRole('dialog', { name: 'Kịch bản', exact: true }), page = box.locator('.lines'), btn = n => box.getByRole('button', { name: n, exact: true }), gone = () => box.waitFor({ state: 'detached' })
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]), sent = () => app.evaluate(() => globalThis.gem), films = async () => (await sent()).filter(b => b.includes('"type":"video"')), mode = m => app.evaluate((_e, m) => { globalThis.gemMode = m }, m)
  const db = new DatabaseSync(join(data, 'mau.db')), one = db.prepare('select json from video limit 1').get()
  for (const [i, id] of ['phimthu0001', 'phimthu0002', 'phimthu0003'].entries()) db.prepare('insert or replace into video values(?,?,?)').run(id, JSON.stringify({ ...JSON.parse(one.json), id, title: `Phim thử ${i + 1}`, views: 9e6 - i, durationSec: 1200 }), Date.now())
  db.close(); await talk(app)
  await app.evaluate(({ net }) => { const real = net.fetch; globalThis.gem = []; globalThis.gemMode = 'ok'; net.fetch = async (u, o) => { const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o)
    if (url.includes('/models?')) return new Response('{"models":[]}'); const b = JSON.parse(o.body), ask = b.input[0]; globalThis.gem.push(o.body)
    if (globalThis.gemMode === 'het') return new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'x' } }), { status: 429 })
    if (ask.type === 'text') { const l = JSON.parse(/<kich_ban>\n(.*)\n<\/kich_ban>/s.exec(ask.text)[1]); return globalThis.say('gemini', JSON.stringify({ lines: l.map(x => ({ n: x.n, vi: `Lời dịch của câu ${x.n}, thêm vài chữ cho đủ một câu.` })) })) }
    return globalThis.say('gemini', Array.from({ length: 10 }, (_, i) => `[${i * 2}:00] ${Array.from({ length: 8 }, (_, k) => `Sentence ${i * 8 + k} says something about the long war and a few more words.`).join(' ')}`).join('\n\n'), { bits: 60 }) } })
  // Chữ không tràn ngang, mọi nút nằm gọn trong hộp và không đè lên nhau
  const tidy = async () => assert.deepEqual(await box.evaluate(d => { const r = d.getBoundingClientRect(), all = [...d.querySelectorAll('button, .lines, .script-end>p')].map(e => e.getBoundingClientRect()); return { in: all.every(b => b.left >= r.left && b.right <= r.right && b.bottom <= r.bottom), wide: [d, ...d.querySelectorAll('.dlg, .solo, .lines')].some(e => e.scrollWidth > e.clientWidth), over: all.some((a, i) => all.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)) } }), { in: true, wide: false, over: false })
  const open = async n => { const r = main.locator('tbody tr', { hasText: `Phim thử ${n}` }); await r.locator('.dots').click(); await p.waitForTimeout(250); if (n === 2) await shot('k1-menu'); await p.getByRole('menuitem', { name: 'Lấy kịch bản' }).click(); await box.waitFor() }
  const find = async () => { await nav('Tìm trong kho'); await main.locator('.switch button').first().click(); await main.getByLabel('Chữ trong tiêu đề hoặc tên kênh').fill('Phim thử'); await main.locator('tbody tr', { hasText: 'Phim thử 2' }).waitFor() }
  const at = () => page.evaluate(e => ({ top: Math.round(e.scrollTop), end: e.scrollHeight - e.scrollTop - e.clientHeight < 4, long: e.scrollHeight > e.clientHeight }))

  // Trang đầu cũng có mục này, không riêng bảng kết quả
  await main.locator('.cards li').nth(7).waitFor(); await main.locator('.cards .dots').first().click(); await p.getByRole('menuitem', { name: 'Lấy kịch bản' }).waitFor(); await p.keyboard.press('Escape')
  // Chưa có key: chỉ đường đi thêm key, và vẫn dán tay được
  await find(); await open(2); await box.getByText('Phim thử 2', { exact: true }).waitFor(); await box.getByLabel('Dán kịch bản').waitFor(); await p.waitForTimeout(300); await tidy(); await shot('k2-chua-co-key'); await btn('Thêm key Gemini').click(); await gone()
  assert.ok(await p.getByLabel('API key Gemini').evaluate(e => e === document.activeElement), 'con trỏ phải nằm sẵn ở ô nhập key'); await putKey(p, 'Gemini', 'khoa-gemini-gia-de-kiem-tra-00000'); await p.getByText('Đã lưu key.').waitFor()

  // Bấm là gửi ngay, chờ thì có khung mờ, rồi chữ hiện dần và trang đi theo chữ mới
  await find(); await hold(app, 0); await open(2); await box.getByText('Đã gửi link cho Gemini, đang chờ trả lời…').waitFor(); await p.waitForTimeout(300); await tidy(); await shot('k3-dang-cho')
  await hold(app, .5); await box.getByText(/^Gemini đang viết, đã tới \d+:\d\d trong 20:00…$/).waitFor(); await p.waitForTimeout(1200); const half = await page.innerText(); assert.match(half, /^Sentence 0 says/); assert.ok(half.length > 1000 && !half.includes('Sentence 79'), 'phải hiện phần đã viết'); assert.equal(await page.locator('.typing').count(), 1); const a = await at(); assert.ok(a.long && a.end, 'chữ mới phải nằm trong tầm nhìn'); await tidy(); await shot('k4-dang-viet')
  // Kéo lên đọc thì trang đứng yên
  await page.evaluate(e => { e.scrollTop = 40 }); await p.waitForTimeout(150); await hold(app, .7); await p.waitForTimeout(900); assert.equal((await at()).top, 40, 'đang đọc phần trên thì trang không tự cuộn'); assert.ok((await page.innerText()).length > half.length); await page.evaluate(e => { e.scrollTop = e.scrollHeight }); await p.waitForTimeout(150)
  await hold(app, null); await box.getByText(/^Đã lấy và dịch xong\./).waitFor(); assert.equal(await page.locator('p').count(), 10); assert.match(await page.innerText(), /^Lời dịch của câu 0,/); assert.equal(await page.locator('.typing').count(), 0); assert.equal((await at()).top, 0, 'viết xong thì về đầu bài'); await tidy(); await shot('k5-xong')
  // Chỉ gửi link và câu bảo lấy kịch bản
  const [ask, ...more] = await films(), b = JSON.parse(ask); assert.equal(more.length, 0); assert.equal(b.input[0].uri, 'https://www.youtube.com/watch?v=phimthu0002'); assert.equal(b.input[1].text, 'Get the transcript of this video.'); assert.doesNotMatch(ask, /Phim thử|khoa-gemini/)

  await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t } }); await btn('Sao chép').click(); await box.getByText('Đã sao chép kịch bản.').waitFor(); assert.match(await p.evaluate(() => window.copied), /^Lời dịch của câu 0,/)
  await btn('Xem bản gốc').click(); assert.match(await page.innerText(), /^Sentence 0 says/); await btn('Theo phút').click(); await page.locator('li').nth(79).waitFor(); assert.equal(await page.getByRole('button').count(), 0, 'không có video bên cạnh thì câu không phải là nút'); await tidy(); await shot('k6-theo-phut')
  await size(900, 600); await p.waitForTimeout(400); await tidy(); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(300); await shot('k7-nho-toi'); await btn('Đoạn văn').click(); await p.waitForTimeout(200); await shot('k8-nho-toi-doan'); await p.emulateMedia({ colorScheme: null }); await size(1320, 880)
  // Mở lại thì có ngay, không hỏi nữa
  await btn('Đóng').click(); await gone(); await open(2); await page.locator('p').nth(9).waitFor(); await p.waitForTimeout(300); assert.equal((await films()).length, 1); await p.keyboard.press('Escape'); await gone()
  assert.ok(await main.locator('tbody tr', { hasText: 'Phim thử 2' }).locator('.dots').evaluate(e => e === document.activeElement), 'đóng hộp thì con trỏ về nút ba chấm')

  // Đóng hộp giữa chừng: mở lại thì thấy tiếp, không gửi câu hỏi thứ hai
  await hold(app, .4); await open(1); await page.locator('p').nth(1).waitFor(); await p.keyboard.press('Escape'); await gone(); await open(1); await hold(app, null); await box.getByText(/^Đã lấy và dịch xong\./).waitFor(); assert.equal((await films()).length, 2); await btn('Đóng').click(); await gone()
  // Hết lượt: nói rõ, có nút thử lại và ô dán
  await mode('het'); await open(3); await box.getByRole('alert').getByText('hết lượt của hôm nay').waitFor(); await box.getByLabel('Dán kịch bản').waitFor(); await p.waitForTimeout(300); await tidy(); await shot('k9-het-luot'); await size(900, 600); await p.waitForTimeout(400); await tidy(); await size(1320, 880); await mode('ok'); await btn('Tự lấy kịch bản').click(); await box.getByText(/^Đã lấy và dịch xong\./).waitFor(); await btn('Đóng').click(); await gone()
}
