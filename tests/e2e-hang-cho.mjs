// Trang Danh sách chờ trên dữ liệu mẫu, Gemini là giả. Chạy riêng: node tests/e2e.mjs --hang-cho
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { hold, putKey, talk } from './e2e-ai.mjs'
import { fakeWiki } from './e2e-do-ben.mjs'

/** Gemini giả: nhận ra việc được nhờ qua thẻ trong câu hỏi. */
async function fakeAi(app) {
  await talk(app); await app.evaluate(({ net }) => {
    const real = net.fetch; globalThis.hoi = []
    net.fetch = async (u, o) => {
      const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o); if (url.includes('/models?')) return new Response('{"models":[]}')
      const body = JSON.parse(o.body), ask = body.input[0].text, form = JSON.stringify(body); globalThis.hoi.push(ask); await new Promise(r => setTimeout(r, 300)); if (globalThis.aiOff) return new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'x' } }), { status: 429 })
      const words = (n, from = 1) => Array.from({ length: n }, (_, i) => ({ text: ['fall of burger chains', 'kfc secret history', 'why subway is closing', 'pizza hut rise and fall', 'mcdonalds japan story', 'coke vs pepsi war', 'forgotten soda brands', 'inside a chocolate factory', 'the man behind starbucks', 'fast food in the 1950s'][i % 10] + (from + i > 10 ? ` ${from + i}` : ''), vi: `Nghĩa tiếng Việt của từ khóa số ${from + i}` }))
      const said = ask.includes('<loi_nhan>') ? { group: 'Đồ ăn nhanh', countries: ['US', 'JP'], days: 90, words: words(10) } : ask.includes('Nước cần dịch') ? { rows: [...ask.matchAll(/^(\d+)[.:)]\s*(.+)$/gm)].map(m => ({ n: +m[1], US: m[2], JP: `日本語の ${m[2]}` })) }
        : form.includes('"groups"') ? { groups: [{ name: 'Chuỗi cửa hàng', items: [1, 2, 3, 4] }, { name: 'Nước ngọt', items: [5, 6] }] } : ask.includes('<tu_khoa>') ? { words: words(5) } : { words: words(8, 11) }
      return globalThis.say('gemini', JSON.stringify(said))
    }
  })
}
/** Dữ liệu mẫu quét xong ngay và từ nào cũng nhiều video, nên muốn thấy lúc đang quét hay mục ra ít video thì sửa câu trả lời của phần chạy nền. */
const tweak = (app, x) => app.evaluate(({ BrowserWindow, ipcMain }, x) => {
  globalThis.fix = x; if (!globalThis.wrapped) { const l = ipcMain._invokeHandlers, f = l.get('api'); globalThis.wrapped = true; l.set('api', async (e, name, a) => { const r = await f(e, name, a), x = globalThis.fix; if (name !== 'queue' || !x || !r.ok) return r
    const d = structuredClone(r.data); for (const i of d.items) { const t = Object.values(i.query.terms)[0]; if (x.few?.includes(t) && i.state === 'xong') i.count = 0; if (x.bad === t) Object.assign(i, { state: 'loi', note: 'Mất mạng giữa chừng.', count: null }); if (x.run === t) { Object.assign(d, { running: i.id, step: { country: 'JP', at: 2, of: 2, got: 31 }, got: 31, since: Date.now() - 3000, usual: 9 }); i.state = 'cho' } } return { ok: true, data: d } }) }
  BrowserWindow.getAllWindows()[0].webContents.send('queue')
}, x)

export async function queueing({ app, p, shot, nav, cfg, out }) {
  const main = p.locator('main:not([inert])'), add = main.locator('.q-add'), row = t => main.locator('.q-row').filter({ has: p.locator('.q-name b', { hasText: t }) }), btn = (n, at = main) => at.getByRole('button', { name: n, exact: true }), list = main.getByLabel('Danh sách sẽ thêm, mỗi dòng một từ khóa'), now = main.getByRole('region', { name: 'Tiến độ quét' }), toast = t => p.locator('.toast').getByText(t).waitFor()
  const one = row('kfc secret history'), size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(400) }, menu = async (at, n) => { await at.locator('.dots, .tool[aria-haspopup]').last().click(); await p.getByRole('menuitem', { name: n }).first().click() }, undo = async () => { await p.locator('.toast').getByRole('button', { name: 'Hoàn tác' }).click(); await p.waitForTimeout(300) }
  const order = () => main.locator('.q-row .q-name b').allInnerTexts(), top = async () => { await main.evaluate(e => e.scrollTo(0, 0)); await p.waitForTimeout(250) }
  // Bước này hỏng thì các bước sau vẫn chạy, để một lần chạy thấy hết mọi chỗ sai.
  const bad = [], step = async (name, f) => { try { await f() } catch (e) { bad.push(`${name}: ${e.message.split('\n').slice(0, 4).join(' | ')} @${/e2e-hang-cho\.mjs:(\d+:\d+)/.exec(e.stack)?.[1]}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }); await p.keyboard.press('Escape'); await tweak(app, null) } }
  await fakeWiki(app); await fakeAi(app)
  await nav('Danh sách chờ'); await list.waitFor(); await btn('Thêm key Gemini để nhờ AI').waitFor(); await shot('h0-trong')
  await cfg('API key'); await putKey(p, 'Gemini', 'AQ.khoa-gemini-gia-de-kiem-tra-0000'); await p.getByText('Đã lưu key.').waitFor(); await nav('Danh sách chờ')

  // Nói bằng lời: chữ hiện dần, đặt sẵn nước và số ngày, có nút trả lại
  await step('Nói bằng lời', async () => {
    const say = main.getByLabel('Chủ đề hoặc điều bạn muốn quét'); await say.fill('10 từ khóa về đồ ăn nhanh ở Mỹ và Nhật, 90 ngày gần đây'); await hold(app, .5); await btn('Gợi ý', add).click(); await main.locator('.q-ai .typing').waitFor(); await main.locator('.q-ai').getByText(/đang viết từ khóa thứ \d/).waitFor(); await shot('h1-ai-dang-viet'); await hold(app, null)
    await main.getByText('App đã đặt theo lời bạn').waitFor(); await p.locator('.mew').getByText('AI gợi ý xong 10 từ khóa').waitFor(); assert.equal(await add.getByLabel('Đăng trong').inputValue(), '90'); await btn('Bỏ Nhật Bản', add).waitFor()
    await main.locator('.q-ai').getByLabel('kfc secret history').check(); assert.equal(await list.inputValue(), 'kfc secret history'); await btn('Lấy cả 9 từ').click(); assert.equal((await list.inputValue()).split('\n').length, 10)
    await btn('Tìm thêm góc khác').click(); await main.locator('.q-ai').getByText('fall of burger chains 11').waitFor(); await list.fill('kfc secret history\nwhy subway is closing\npizza hut rise and fall\nmcdonalds japan story\ncoke vs pepsi war\nforgotten soda brands\nKFC secret history'); await main.getByText('6 từ khóa, đã bỏ 1 dòng trùng').waitFor()
  })
  // Dịch theo từng nước, sửa được; chia nhóm
  await step('Dịch theo từng nước', async () => {
    await btn('Dịch 6 từ khóa').click(); await main.locator('.q-table').waitFor(); await main.getByText('Xem lại bản dịch').waitFor(); const jp = main.getByLabel('coke vs pepsi war ở Nhật Bản'); assert.equal(await jp.inputValue(), '日本語の coke vs pepsi war'); await jp.fill('コーラ戦争'); await main.getByLabel('coke vs pepsi war ở Mỹ').fill('coke vs pepsi war')
    await btn('Chia nhóm bằng AI').click(); await main.getByText('Sửa tên nhóm thẳng trong ô').waitFor(); await btn('Bỏ chia nhóm').waitFor(); assert.equal(await main.locator('.q-bunches li').count(), 2); await main.locator('.q-turn').first().evaluate(e => e.scrollIntoView({ block: 'center' })); await shot('h2-dich-chia-nhom')
  })
  // Mẫu quét
  await step('Mẫu quét', async () => {
    await btn('Lưu lựa chọn này thành mẫu', add).click(); await main.getByLabel('Tên mẫu').fill('Mỹ Nhật 90 ngày'); await btn('Lưu mẫu').click(); await btn('Mỹ Nhật 90 ngày').waitFor(); await add.getByLabel('Đăng trong').selectOption('30'); await btn('Mỹ Nhật 90 ngày').click(); assert.equal(await add.getByLabel('Đăng trong').inputValue(), '90')
    await btn('Thêm 6 mục').click(); await toast('Đã thêm 6 mục vào danh sách chờ.'); await now.waitFor(); await btn('Tạm dừng').click(); await now.getByText('Đang tạm dừng').waitFor(); assert.equal(await main.locator('.q-group>header').count(), 2); await tweak(app, { run: 'coke vs pepsi war' }).catch(() => {}); await p.waitForTimeout(300); await tweak(app, null)
  })
  // Đổi thứ tự bằng phím và bằng chuột, rồi chạy tiếp
  await step('Đổi thứ tự bằng phím và bằng chuột', async () => {
    const before = await order(); const grip = main.locator('button.q-grip'); await grip.nth(1).focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(300); const after = await order(); assert.notDeepEqual(after, before, 'mũi tên lên phải đổi chỗ'); await grip.nth(0).dragTo(main.locator('.q-row').nth(before.length > 3 ? 2 : 1)); await p.waitForTimeout(400); assert.notDeepEqual(await order(), after, 'kéo thả phải đổi chỗ')
    const run = (await order())[1]; await tweak(app, { run }); await now.getByText(`Đang quét “${run}”`).waitFor(); await now.getByText(/còn khoảng/).waitFor(); await top(); await shot('h3-dang-quet'); await tweak(app, null)
    await btn('Chạy tiếp').click(); await p.locator('.mew').waitFor({ timeout: 15_000 }); await shot('h4-meo-bao'); await now.getByText('Đã quét hết danh sách').waitFor({ timeout: 40_000 })
  })
  // Xem nhanh, mở kết quả gộp
  await step('Xem nhanh', async () => {
    await btn('Xem nhanh', one).click(); await one.locator('.q-top li').nth(4).waitFor(); await one.evaluate(e => e.scrollIntoView({ block: 'center' })); await shot('h5-xem-nhanh'); await btn('Thu gọn', one).click()
    await top(); await shot('h5b-xong-het'); await btn('Gộp kết quả', now).click(); await main.getByRole('heading', { name: 'Kết quả gộp: 6 từ khóa' }).waitFor(); await main.getByText(/mỗi video chỉ hiện một lần/).waitFor(); await main.locator('.results table tbody tr, .results .cards li').first().waitFor(); await shot('h6-gop'); await main.locator('.q-merged').getByLabel('Từ khóa', { exact: true }).selectOption('kfc secret history'); await btn('Quay lại danh sách').click(); await now.waitFor()
  })
  // Ra ít video: gợi ý chung ở trên, từng mục có cách gỡ và nhờ AI
  await step('Ra ít video', async () => {
    await tweak(app, { few: ['pizza hut rise and fall', 'forgotten soda brands'], bad: 'mcdonalds japan story' }); await main.getByText('2 từ khóa ra dưới 10 video').waitFor(); const few = row('pizza hut rise and fall'); await btn('Gỡ giúp', few).click(); await btn('Nhờ AI viết ngắn lại', few).click(); await few.locator('.q-short li').nth(4).waitFor(); await few.evaluate(e => e.scrollIntoView({ block: 'center' })); await shot('h7-go-giup'); await top(); await shot('h8-co-loi'); await tweak(app, null)
  })
  // Chọn nhiều rồi sửa, hoàn tác
  await step('Chọn nhiều rồi sửa', async () => {
    await main.locator('.q-row .tick input').nth(0).check(); await main.locator('.q-row .tick input').nth(2).check(); await p.locator('.batch').getByText('Đã chọn 2 mục').waitFor(); await shot('h9-chon-nhieu'); await btn('Sửa', p.locator('.batch')).click(); const box = p.getByRole('dialog'); await box.getByLabel('Quét lặp lại').selectOption('7'); await box.getByText('Kết quả đang có vẫn giữ nguyên.').waitFor(); await p.waitForTimeout(400); await shot('h10-sua'); await btn('Lưu', box).click(); await toast('Đã sửa 2 mục.'); assert.equal(await main.locator('.q-every').count(), 2); await undo(); assert.equal(await main.locator('.q-every').count(), 0)
  })
  // Quét lại, lọc, tìm, xóa rồi hoàn tác, góc còn thiếu
  await step('Quét lại', async () => {
    await menu(one, 'Quét lại'); await toast('Đang quét lại'); await now.getByText('Đã quét hết danh sách').waitFor({ timeout: 15_000 }); await main.getByPlaceholder('Tìm từ khóa hoặc nhóm (Ctrl+F)').fill('nuoc ngot'); assert.equal(await main.locator('.q-row').count(), 2, 'tìm theo tên nhóm, không cần dấu'); await btn('Bỏ lọc').click(); await menu(one, 'Xóa khỏi danh sách'); await one.waitFor({ state: 'detached' }); await undo(); await one.waitFor()
    const g = main.locator('.q-group').first(); await btn('Tìm góc còn thiếu', g).click(); await btn('Thêm 8 từ vào nhóm', g).waitFor(); await g.locator('.q-words .phrase').first().click(); await btn('Thêm 7 từ vào nhóm', g).waitFor(); await top(); await shot('h11-goc-thieu')
  })
  // Xuất Excel có bước đang làm, mỗi từ khóa một trang
  await step('Xuất Excel có bước đang làm', async () => {
    const file = join(out, 'danh-sach.xlsx'); await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, file); await menu(now, 'Xuất Excel cả danh sách'); await toast('Đã lưu file Excel.'); assert.ok(readFileSync(file).length > 8000); rmSync(file)
  })
  // Nền tối và cửa sổ nhỏ
  await step('Nền tối và cửa sổ nhỏ', async () => {
    await p.emulateMedia({ colorScheme: 'dark' }); await tweak(app, { run: 'coke vs pepsi war', few: ['forgotten soda brands', 'pizza hut rise and fall'] }); await size(900, 600); await top(); await shot('h12-hep-toi'); await btn('Thêm từ khóa').click(); await list.waitFor(); await shot('h13-them-hep-toi'); await btn('Thu gọn', add).click(); await p.emulateMedia({ colorScheme: 'light' }); await size(1320, 880); await tweak(app, null)
  })
  // Tiếng Anh: không sót chữ Việt, nút không tràn
  await step('Tiếng Anh', async () => {
    await cfg('Chung'); await p.getByLabel('Ngôn ngữ (Language)').selectOption('en'); await p.locator('nav').getByRole('button', { name: 'Queue', exact: true }).click(); await main.getByRole('region', { name: 'Scan progress' }).waitFor(); await tweak(app, { run: 'coke vs pepsi war', few: ['pizza hut rise and fall', 'forgotten soda brands'] }); await main.getByText(/Scanning/).first().waitFor(); await top(); await shot('h14-tieng-anh')
    await tweak(app, null); await btn('Add keywords').click(); await main.getByLabel('Keywords to add, one per line').fill('one keyword\ntwo keyword'); await p.waitForTimeout(300); await shot('h15-them-tieng-anh')
    const left = await main.evaluate(m => { const viet = /[ăâđêôơưàằầèềìòồờùừỳáắấéếíóốớúứýảẳẩẻểỉỏổởủửỷãẵẫẽễĩõỗỡũữỹạặậẹệịọộợụựỵ]/i, out = [], w = document.createTreeWalker(m, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.data; if (viet.test(t) && e.checkVisibility() && !/\(mẫu\)|\[Mẫu\]/.test(t) && !e.closest('.q-group>header, .q-mean, .q-add .chips')) out.push(t.trim().slice(0, 80)) } for (const e of m.querySelectorAll('button')) if (e.checkVisibility() && e.scrollWidth > e.clientWidth + 1) out.push('tràn: ' + e.textContent); return out }); assert.deepEqual(left, [])
  })
  const asks = await app.evaluate(() => globalThis.hoi.join('\n')); assert.doesNotMatch(asks, /\d+ video|view:/, 'không gửi số liệu YouTube cho AI')
  assert.deepEqual(bad, [])
}
