// Trang Soi kênh trên dữ liệu mẫu, AI giả. Chạy riêng: node tests/e2e.mjs --soi-kenh
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { hold, putKey, talk } from './e2e-ai.mjs'

const MOLD = { name: 'Dựng lên rồi đánh sập', open: 'Nêu cái kết trước, rồi quay về lúc mọi thứ còn yên.', parts: [{ name: 'Lời hứa', does: 'Nói người xem sẽ biết điều gì.' }, { name: 'Ba nấc thang', does: 'Mỗi nấc khó hơn nấc trước.' }, { name: 'Cú lật', does: 'Lật lại điều vừa tin.' }], hooks: [{ at: 'Hết mỗi phần', how: 'Để ngỏ một câu hỏi.' }], slow: [{ at: 'Giữa phần hai', how: 'Kể tên người quá nhiều.' }], learn: ['Mở bằng cái kết.', 'Mỗi phần một câu hỏi.'] }
const HARD = { lean: 'vua', line: 'Làm theo được, khó nhất là tìm hình cho đủ mười phút.', face: 'khong', faceWhy: 'Cả video chỉ có giọng kể.', need: [{ what: 'Giọng đọc', how: 'Giọng AI đọc chậm, có ngắt nghỉ.', ai: 'duoc' }, { what: 'Hình tư liệu', how: 'Ảnh cũ hết hạn bản quyền và vài bản đồ.', ai: 'mot' }, { what: 'Kiểm tra dữ kiện', how: 'Đối chiếu ít nhất hai nguồn.', ai: 'khong' }], first: ['Viết thử phần mở đầu một phút.', 'Gom 20 ảnh cho một cảnh.'] }
const IDEAS = { videos: Array.from({ length: 10 }, (_, i) => ({ title: `Ý tưởng thử số ${i + 1}: kinh đô bị quên`, angle: 'Kể từ phía người ở lại sau khi thành trống.', why: 'Khác góc với các video đã đọc.', level: ['de', 'vua', 'kho'][i % 3] })) }
export async function inspecting({ app, p, shot, nav, cfg, out, errs }) {
  const main = p.locator('main:not([inert])'), btn = (n, at = main) => at.getByRole('button', { name: n, exact: true }), dlg = p.locator('dialog[open]'), api = (...a) => p.evaluate(a => window.api.call(...a).then(r => { if (!r.ok && r.ok !== undefined) throw new Error(JSON.stringify(r)); return r.data }), a), toast = t => p.locator('.toast').getByText(t).first().waitFor()
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(500) }, top = async () => { await main.evaluate(e => e.scrollTo(0, 0)); await p.waitForTimeout(250) }, see = async at => { await at.evaluate(e => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300) }
  const bad = [], step = async (name, f) => { try { await f() } catch (e) { bad.push(`${name}: ${e.message.split('\n').slice(0, 4).join(' | ')} @${/e2e-kenh\.mjs:(\d+:\d+)/.exec(e.stack)?.[1]}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }); await hold(app, null); await p.keyboard.press('Escape'); await p.waitForTimeout(200) } }
  const wide = async where => assert.deepEqual(await main.evaluate(m => { const w = m.clientWidth; return m.scrollWidth > w + 1 ? [...m.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > m.getBoundingClientRect().left + w + 1).slice(0, 3).map(e => e.className || e.tagName) : [] }), [], `${where} không được tràn ngang`)
  const box = main.getByRole('textbox', { name: 'Link kênh', exact: true }), open = async l => { await box.fill(l); await box.press('Enter'); await main.locator('.profile h2').waitFor(); return main.locator('.profile h2').innerText() }, tab = n => main.locator('.ktabs button').filter({ hasText: n }).click(), tile = n => main.locator('.ktiles article').nth(n)
  await talk(app); await app.evaluate(({ net }, { MOLD, HARD, IDEAS }) => { const real = net.fetch; globalThis.hoi = []; net.fetch = async (u, o) => { const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o); if (url.includes('/models?')) return new Response('{"models":[]}'); const body = JSON.parse(o.body), ask = body.input[0].text, all = JSON.stringify(body); globalThis.hoi.push(ask); await new Promise(r => setTimeout(r, 300)); return globalThis.say('gemini', JSON.stringify(all.includes('faceWhy') ? HARD : all.includes('angle') ? IDEAS : MOLD)) } }, { MOLD, HARD, IDEAS })
  await cfg('API key'); await putKey(p, 'Gemini', 'AQ.khoa-gemini-gia-de-kiem-tra-0000'); await size(1320, 880)
  let one = ''

  await step('trang lúc mới mở và bốn con số', async () => {
    await nav('Soi kênh'); await main.getByText('Dán link kênh ở trên').or(main.locator('.kcards')).first().waitFor(); await shot('k1-moi-mo')
    one = await open('youtube.com/@mau001'); await main.locator('.ktiles').waitFor(); await top(); await shot('k2-kenh'); await wide('một kênh')
    const first = await tile(0).locator('.kbig').innerText(), dial = tile(0).getByRole('slider'); await dial.focus(); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700); assert.notEqual(await tile(0).locator('.kbig').innerText(), first, 'kéo mốc thì số phải đổi')
    await tile(0).locator('.kbig').click(); await main.locator('.narrow').waitFor(); const n = Number((await tile(0).locator('.kbig').innerText()).match(/^[\d.]+/)[0].replaceAll('.', '')); assert.match(await main.locator('.narrow').innerText(), new RegExp(`${n} video`)); await shot('k3-loc-video'); await btn('Xem tất cả').click(); await main.locator('.narrow').waitFor({ state: 'detached' })
  })
  await step('kết luận hiện ở chỗ khác và hoàn tác', async () => {
    await btn('Học theo').click(); await toast('Đã ghi'); const why = main.getByRole('textbox', { name: 'Lý do' }); await why.fill('Kể chuyện chậm mà cuốn'); await why.press('Enter'); await p.waitForTimeout(300); assert.equal(Object.values(await api('chanNotes'))[0].why, 'Kể chuyện chậm mà cuốn')
    await btn('Bỏ').click(); await p.waitForTimeout(300); await p.locator('.toast').getByRole('button', { name: 'Hoàn tác' }).first().click(); await p.waitForTimeout(400); assert.equal(await btn('Học theo').getAttribute('aria-pressed'), 'true')
  })
  await step('tổng quan và đi tiếp', async () => {
    await tab('Tổng quan'); await main.locator('.kcal').waitFor(); assert.equal(await main.locator('.kcal>div').count(), 13); await see(main.locator('.ktabs')); await shot('k4-tong-quan')
    await btn('Tìm kênh giống vậy').click(); await main.locator('.kkin .kcards, .kkin .muted').first().waitFor(); await see(main.locator('.konward')); await shot('k5-kenh-giong')
    await btn('Biến kênh thành ngách').click(); await dlg.getByText(`Kênh ${one} được lưu vào ngách làm mẫu.`).waitFor(); await shot('k6-thanh-ngach'); await p.keyboard.press('Escape')
  })
  await step('cách họ làm', async () => { await tab('Cách họ làm'); await main.locator('.kwall li').first().waitFor(); await see(main.locator('.ktabs')); await shot('k7-cach-lam'); await see(main.locator('.kwall')); await shot('k8-tuong-anh'); await wide('cách họ làm'); await main.locator('.kwords li button').first().click(); await main.locator('.narrow').waitFor() })
  await step('AI đọc kịch bản', async () => {
    await tab(/^AI$/); const pick = main.locator('.kpick li input'); await pick.first().waitFor(); const c = await api('profile', 'youtube.com/@mau001'), ids = [...c.videos].filter(v => v.durationSec > 180).sort((a, b) => b.views - a.views).slice(0, 2).map(v => v.id)
    for (const id of ids) await api('saveScript', id, '0:00 Mở đầu bằng một câu hỏi lớn về thành phố này\n0:20 Rồi kể lại từ lúc mọi thứ còn yên ổn\n0:40 Đến khi tường thành sụp trong một đêm')
    await nav('Từ khóa'); await nav('Soi kênh'); await hold(app, .5); await btn('Mổ xẻ video này').click(); await main.locator('.kout .how').waitFor(); await shot('k9-ai-dang-viet'); await hold(app, null); await main.locator('.kout').getByText('Chỗ dài dòng, nên tránh').waitFor(); await top(); await see(main.locator('.ktabs')); await shot('k10-mo-xe')
    await main.locator('.kjobs button').filter({ hasText: 'Rút khuôn' }).click(); await main.locator('.kout').getByRole('button', { name: 'Rút khuôn', exact: true }).click(); await main.locator('.kname').getByText(MOLD.name).waitFor(); await btn('Viết theo khuôn này').waitFor(); await shot('k11-khuon')
    await main.locator('.kjobs button').filter({ hasText: '10 ý tưởng' }).click(); await btn('Gợi ý 10 video').click(); await main.locator('.kideas li').nth(9).waitFor(); await main.locator('.kideas li').first().getByRole('button', { name: 'Lưu ý tưởng' }).click(); await main.locator('.kideas li').first().getByRole('button', { name: 'Đã lưu' }).waitFor(); await shot('k12-y-tuong')
    await main.locator('.kjobs button').filter({ hasText: 'Khó làm' }).click(); await btn('Xem độ khó').click(); await btn('Ghi câu này vào kết luận').waitFor(); await shot('k13-do-kho'); await wide('thẻ AI')
    const sent = (await app.evaluate(() => globalThis.hoi)).join('\n'); assert.ok(!sent.includes(one) && !c.videos.some(v => sent.includes(v.title)), 'không gửi tên kênh, tên video')
    await main.locator('.kjobs button').filter({ hasText: 'Rút khuôn' }).click(); await btn('Viết theo khuôn này').click(); await dlg.getByRole('textbox').fill('Kinh đô bị quên'); await dlg.getByRole('button', { name: 'Bắt đầu viết' }).click(); await main.locator('select').filter({ hasText: `Khuôn: ${MOLD.name}` }).waitFor(); await shot('k14-viet-theo-khuon')
  })
  await step('nhiều link và so cạnh nhau', async () => {
    await nav('Soi kênh'); await btn('Kênh vừa soi').click(); await main.locator('.kcards').first().waitFor(); await top(); await shot('k15-trang-dau')
    await box.fill('youtube.com/@mau002 youtube.com/@mau003 youtube.com/@mau004'); await btn('Đọc 3 kênh').click(); await main.getByText('Đọc xong.').waitFor(); await shot('k16-nhieu-link'); await wide('nhiều link')
    const ticks = main.locator('.kmany input[type=checkbox]'); for (let i = 0; i < 3; i++) await ticks.nth(i).evaluate(e => e.click()); await p.getByRole('button', { name: 'So cạnh nhau', exact: true }).last().click(); await main.locator('.kvs thead th').nth(2).waitFor(); await p.waitForTimeout(400); await top(); await shot('k17-so-canh-nhau'); await wide('so kênh')
    await btn('Thêm kênh').click(); await dlg.locator('li').first().waitFor(); await shot('k18-them-kenh'); await p.keyboard.press('Escape')
  })
  await step('tìm theo tên', async () => { await btn('Kênh vừa soi').click(); await box.fill(one.slice(0, 5)); await box.press('Enter'); await main.locator('.namelist li').first().waitFor(); await shot('k19-tim-ten'); await main.locator('.namelist button').filter({ hasText: one }).first().click(); await main.locator('.ktiles').waitFor() })
  await step('cửa sổ nhỏ, nền tối, tiếng Anh', async () => {
    await size(900, 600); await top(); await shot('k20-nho'); await wide('một kênh, cửa sổ nhỏ'); await tab(/^AI$/); await main.locator('.kpick li').first().waitFor(); await see(main.locator('.ktabs')); await shot('k21-nho-ai'); await wide('thẻ AI, cửa sổ nhỏ'); await tab('Tổng quan'); await size(1320, 880)
    await app.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'dark' }); await p.waitForTimeout(400); await top(); await shot('k22-toi'); await tab('Cách họ làm'); await see(main.locator('.ktabs')); await shot('k23-toi-cach-lam'); await app.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'light' })
    await api('setPrefs', { lang: 'en' }); await p.reload(); await p.locator('nav').waitFor(); await p.waitForTimeout(800); await p.locator('nav').getByRole('button', { name: 'Inspect channel', exact: true }).click(); await main.locator('.kcards').first().waitFor(); await shot('k24-anh-trang-dau'); await main.locator('.kcards .title').first().click(); await main.locator('.ktiles').waitFor(); await shot('k25-anh'); await wide('tiếng Anh')
  })
  assert.deepEqual(errs, []); assert.deepEqual(bad, [], 'các phần hỏng')
}
