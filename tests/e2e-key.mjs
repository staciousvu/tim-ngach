// Key dự phòng: thêm nhiều key cho một AI, key hết lượt thì app tự sang key kế. Chạy riêng: node tests/e2e.mjs --key
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { keyCard, putKey, talk } from './e2e-ai.mjs'

const A = 'AQ.khoa-gemini-gia-thu-nhat-aaaa', B = 'AQ.khoa-gemini-gia-thu-hai-bbbb', C = 'AQ.khoa-gemini-gia-thu-ba-cccc'
export async function spareKeys({ app, p, data, shot, nav, cfg }) {
  const main = p.locator('main:not([inert])'), box = p.locator('dialog:not(.leaving *)'), card = keyCard(p, 'Gemini'), rows = card.locator('.ring li'), more = card.getByLabel('API key Gemini dự phòng'), add = async k => { await more.fill(k); await card.getByRole('button', { name: 'Thêm key', exact: true }).click() }
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForFunction(w => Math.abs(innerWidth - w) < 24, w); await p.waitForTimeout(200) }
  const used = () => app.evaluate(() => globalThis.used.splice(0)), dead = d => app.evaluate((_e, d) => { globalThis.dead = d }, d), states = () => rows.locator('small').allInnerTexts()
  const fits = async () => assert.deepEqual(await card.evaluate(c => [...c.querySelectorAll('*')].filter(e => e.checkVisibility() && e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.closest('.sr')).map(e => e.className + ' tràn: ' + e.textContent.slice(0, 40))), [])
  // Mỗi key trả lời một kiểu: dead ghi key nào đang hỏng vì sao, used ghi lại đuôi của key đã được gọi
  await talk(app); await app.evaluate(({ net }) => { const real = net.fetch; globalThis.used = []; globalThis.dead = {}; net.fetch = async (u, o) => { const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o)
    const tail = new Headers(o.headers).get('x-goog-api-key').slice(-4), why = globalThis.dead[tail], no = (status, code) => new Response(JSON.stringify({ error: { code, message: 'x' } }), { status }); if (url.includes('/models?')) return why === 'sai' ? no(401, 'x') : new Response('{"models":[]}')
    globalThis.used.push(tail); await new Promise(r => setTimeout(r, 300)); if (why) return why === 'het' ? no(429, 'quota_exceeded') : why === 'sai' ? no(401, 'x') : no(429, 'rate_limit')
    const chu = /<chu_de>(.*)<\/chu_de>/.exec(JSON.parse(o.body).input[0].text)[1]; return globalThis.say('gemini', JSON.stringify({ branches: Array.from({ length: 6 }, (_, i) => ({ name: `${chu} nhánh ${i + 1}`, who: 'Người xem thử', phrases: Array.from({ length: 5 }, (_, k) => ({ text: `${chu} long phrase ${i + 1}${k + 1}`, vi: 'nghĩa' })) })) })) } })
  const split = async word => { await nav('Tìm ngách'); await main.getByLabel('Từ khóa', { exact: true }).fill(word); await main.getByRole('button', { name: 'Chia nhỏ', exact: true }).click() }, shut = async () => { await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }) }

  // Có một key thì hiện key chính và ô thêm key dự phòng; key YouTube không có ô này
  await cfg('API key'); await putKey(p, 'Gemini', A); await p.getByText('Đã lưu key.').waitFor(); assert.equal(await rows.count(), 1); await rows.first().getByText('Key chính …aaaa').waitFor(); assert.deepEqual(await states(), ['Đang dùng']); await card.locator('.state-key', { hasText: 'Đã có key' }).waitFor(); await fits(); await shot('y1-mot-key')
  assert.equal(await keyCard(p, 'YouTube').getByText('dự phòng').count(), 0)
  // Key trùng, key sai thì không thêm
  await add(A); await p.getByText('Key này đã có trong danh sách rồi.').waitFor(); await dead({ bbbb: 'sai' }); await add(B); await p.getByText('Google không nhận key Gemini này.').waitFor(); assert.equal(await rows.count(), 1); await dead({})
  await add(B); await p.getByText('Đã thêm key dự phòng.').waitFor(); await add(C); await card.getByText('Đã có 3 key').waitFor(); assert.deepEqual(await states(), ['Đang dùng', 'Chờ sẵn', 'Chờ sẵn']); assert.equal(await more.inputValue(), ''); await fits(); await shot('y2-ba-key')
  const file = readFileSync(join(data, 'keys.json'), 'utf8'); assert.ok([A, B, C].every(k => !file.includes(k)), 'key phải được mã hóa'); assert.ok(!(await p.content()).includes('khoa-gemini-gia'), 'giao diện không được nhận cả key')

  // Key chính hết lượt: cùng một lần bấm, app tự sang key kế và câu trả lời vẫn tới
  await dead({ aaaa: 'het' }); await split('history'); await box.getByRole('button', { name: /history nhánh 6/ }).waitFor(); assert.equal(await box.getByRole('alert').count(), 0); await p.waitForTimeout(600); await shot('y3-van-tra-loi'); assert.equal(await p.getByText('App đang dùng key dự phòng').count(), 0, 'hộp đang mở thì chưa báo, vì hộp che mất'); await shut(); await p.getByText('Một key Gemini đã hết lượt hôm nay. App đang dùng key dự phòng 1.').waitFor(); await p.waitForTimeout(300); await shot('y3-da-chuyen'); assert.deepEqual(await used(), ['aaaa', 'bbbb'])
  await split('travel'); await box.getByRole('button', { name: /travel nhánh 6/ }).waitFor(); await shut(); assert.deepEqual(await used(), ['bbbb'], 'lần sau đi thẳng tới key còn lượt')
  await cfg('API key'); if (!await card.evaluate(e => e.open)) await card.locator('summary').click(); await p.waitForTimeout(500); const now = await states(); assert.match(now[0], /^Hết lượt hôm nay với Gemini Helium\. Dùng lại từ .*\d/); assert.deepEqual(now.slice(1), ['Đang dùng', 'Chờ sẵn']); await fits(); await shot('y4-key-chinh-het')
  await size(900, 600); await app.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'dark' }); await card.evaluate(e => e.scrollIntoView()); await p.waitForTimeout(300); await fits(); await shot('y5-hep-toi'); await app.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'light' }); await size(1320, 880)

  // Cả ba key đều hỏng thì nói rõ, không chờ vô ích
  await dead({ aaaa: 'het', bbbb: 'sai', cccc: 'het' }); await split('cooking'); await box.getByRole('alert').getByText('Cả 3 key Gemini đều chưa dùng được.').waitFor(); await p.waitForTimeout(300); await shot('y6-het-ca-ba'); await shut(); await p.waitForTimeout(600); assert.equal(await p.getByText('App đang dùng key dự phòng 2').count(), 0); assert.deepEqual(await used(), ['bbbb', 'cccc'])
  await cfg('API key'); if (!await card.evaluate(e => e.open)) await card.locator('summary').click(); await card.getByText('Tạm chưa dùng được').waitFor(); await p.waitForTimeout(500); assert.match((await states())[1], /^Bị từ chối/); await shot('y7-tam-chua-dung')

  // Tải lại trang thì danh sách còn nguyên. Xóa key chính thì key dự phòng lên thay
  await p.reload(); await cfg('API key'); await card.locator('summary').click(); await p.waitForTimeout(500); await card.getByRole('button', { name: 'Xóa key: Key chính' }).click(); await rows.nth(2).waitFor({ state: 'detached' }); await rows.first().getByText('Key chính …bbbb').waitFor()
  await card.getByRole('button', { name: 'Xóa key: Key dự phòng 1' }).click(); await rows.nth(1).waitFor({ state: 'detached' }); await card.getByRole('button', { name: 'Xóa key: Key chính' }).click(); await card.getByText('Chưa có key').waitFor(); await card.getByText('Cách lấy key').waitFor()
}
