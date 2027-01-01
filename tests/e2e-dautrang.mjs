// Trang Dành cho bạn trên dữ liệu mẫu, Gemini là giả. Chạy riêng: node tests/e2e.mjs --dau-trang
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { hold, putKey, talk } from './e2e-ai.mjs'
import { fakeWiki } from './e2e-do-ben.mjs'

/** Gemini giả: nhận ra việc được nhờ qua thẻ trong câu hỏi, và giữ lại câu hỏi để soát xem app đã gửi gì. */
async function fakeAi(app) {
  await talk(app); await app.evaluate(({ net }) => {
    const real = net.fetch; globalThis.hoi = []
    net.fetch = async (u, o) => {
      const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o); if (url.includes('/models?')) return new Response('{"models":[]}')
      const body = JSON.parse(o.body), ask = body.input[0].text, form = JSON.stringify(body); globalThis.hoi.push(ask); await new Promise(r => setTimeout(r, 300))
      const idea = i => ({ title: ['Vì sao thành phố này biến mất sau một đêm', 'Người thợ đồng hồ đã lừa cả châu Âu', 'Con đường sắt nguy hiểm nhất từng được xây'][i % 3], why: 'Câu chuyện có thật, nhiều tư liệu miễn phí và người xem tò mò tới phút cuối.', keyword: ['lost city', 'clockmaker hoax', 'deadliest railway'][i % 3] })
      const hot = [...(/<dang_len>\n([^]*?)\n<\/dang_len>/.exec(ask)?.[1] ?? '').matchAll(/^- ([^:\n]+)/gm)].map(m => m[1].trim())
      const said = form.includes('"angle"') ? { ...idea(ask.includes('chọn chủ đề khác hẳn') ? 1 : 0), angle: 'Kể ngược từ buổi sáng người ta phát hiện thành phố trống không.' } : ask.includes('<cau_hoi>') ? { say: 'Nên bắt đầu từ các câu chuyện lịch sử ít người kể, vì tư liệu nhiều và không cần lộ mặt.', ideas: [0, 1, 2].map(idea) }
        : ask.includes('<tu_khoa>') ? { vi: 'Cách gọi dễ hiểu bằng tiếng Việt', what: 'Một chuyện đang được nhắc tới nhiều tuần này.', why: 'Có tin mới nên nhiều người tìm hiểu lại từ đầu.', ideas: [0, 1, 2].map(idea) }
          : { say: 'Hôm nay người ta tìm nhiều về thể thao và phim ảnh. Kênh kể chuyện nên chọn từ có bối cảnh lịch sử.', words: hot.slice(0, 6).map((text, i) => ({ text, vi: 'Nghĩa tiếng Việt của từ này', why: 'Vừa có tin mới nên được tìm nhiều.', fit: i % 2 === 1 })) }
      return globalThis.say('gemini', JSON.stringify(said))
    }
  })
}
export async function front({ app, p, shot, nav, cfg, out }) {
  const main = p.locator('main:not([inert])'), part = n => main.getByRole('region', { name: n, exact: true }), btn = (n, at = main) => at.getByRole('button', { name: n, exact: true }), dlg = p.locator('dialog[open]'), top = async (y = 0) => { await main.evaluate((e, y) => e.scrollTo(0, y), y); await p.waitForTimeout(300) }
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(500) }, theme = v => app.evaluate(({ nativeTheme }, v) => { nativeTheme.themeSource = v }, v), see = async at => { await at.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300) }
  // Bước này hỏng thì các bước sau vẫn chạy, để một lần chạy thấy hết mọi chỗ sai.
  const bad = [], step = async (name, f) => { try { await f() } catch (e) { bad.push(`${name}: ${e.message.split('\n').slice(0, 4).join(' | ')} @${/e2e-dautrang\.mjs:(\d+:\d+)/.exec(e.stack)?.[1]}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }); await hold(app, null); await p.keyboard.press('Escape'); await p.waitForTimeout(200) } }
  await fakeWiki(app); await fakeAi(app); await size(1320, 880)
  await step('Mở lần đầu, chưa có key AI', async () => {
    await nav('Dành cho bạn'); await main.getByRole('heading', { level: 1, name: /^Chào buổi/ }).waitFor(); await part('Việc hôm nay').locator('li').nth(2).waitFor(); await part('Video đang nhiều view').locator('.cards > li').nth(3).waitFor(); await p.waitForTimeout(900); await shot('d1-lan-dau')
    assert.equal(await part('Việc hôm nay').locator('li').count(), 3); await btn('Thêm key Gemini để nhờ AI', part('Chủ đề hôm nay')).waitFor(); await top(700); await shot('d2-lan-dau-duoi')
  })
  await step('Chủ đề hôm nay tự viết, chữ hiện dần', async () => {
    await cfg('API key'); await putKey(p, 'Gemini', 'AQ.khoa-gemini-gia-de-kiem-tra-0000'); await p.getByText('Đã lưu key.').waitFor(); await hold(app, .6); await nav('Dành cho bạn'); await top(); await part('Chủ đề hôm nay').locator('.typing').first().waitFor(); await shot('d3-dang-viet'); await hold(app, null)
    await btn('Ý khác', part('Chủ đề hôm nay')).waitFor(); await part('Chủ đề hôm nay').getByText('Vì sao thành phố này').waitFor(); const sent = (await app.evaluate(() => globalThis.hoi)).join('\n'); assert.doesNotMatch(sent, /view\b.*\d|\d+ view/, 'không gửi số liệu YouTube cho AI')
  })
  await step('Mục tiêu tuần, lưu ý tưởng thì tự đánh dấu', async () => {
    await btn('Đặt mục tiêu', part('Tuần này')).click(); await dlg.getByLabel('Việc cần đếm').selectOption('ytuong'); await dlg.getByLabel('Mỗi tuần').selectOption('1'); await shot('d4-dat-muc-tieu'); await dlg.getByRole('button', { name: 'Lưu', exact: true }).click(); await dlg.waitFor({ state: 'detached' }); await part('Tuần này').getByText('0 trong 1').waitFor()
    await btn('Lưu ý tưởng', part('Chủ đề hôm nay')).click(); await part('Tuần này').getByText('1 trong 1').waitFor(); await part('Việc hôm nay').getByRole('button', { name: 'Đã xong: Lưu một ý tưởng mới' }).waitFor(); await p.waitForTimeout(150); await shot('d5-dat-duoc'); await btn('Đã lưu', part('Chủ đề hôm nay')).waitFor(); await part('Tuần này').getByText('Chuỗi 1 ngày làm kênh.').waitFor()
  })
  await step('Ô hỏi AI', async () => {
    await main.getByLabel('Hỏi AI', { exact: true }).fill('Nên làm video gì về lịch sử?'); await hold(app, .6); await btn('Hỏi').click(); await dlg.locator('.typing').first().waitFor(); await shot('d6-hoi-dang-viet'); await hold(app, null); await dlg.getByRole('button', { name: 'Lưu ý tưởng' }).nth(2).waitFor(); await shot('d7-hoi-xong')
    await dlg.getByRole('button', { name: 'Lưu ý tưởng' }).nth(1).click(); await dlg.getByRole('button', { name: 'Đã lưu' }).first().waitFor(); await dlg.getByLabel('Hỏi câu khác').fill('Còn gì nữa?'); await dlg.getByRole('button', { name: 'Hỏi', exact: true }).click(); await dlg.getByRole('heading', { name: 'Còn gì nữa?' }).waitFor(); await dlg.getByRole('button', { name: 'Lưu ý tưởng' }).nth(1).waitFor(); await btn('Đóng', dlg).last().click(); await dlg.waitFor({ state: 'detached' })
  })
  await step('Điểm tin rồi giải nghĩa', async () => {
    await see(part('Từ khóa đang lên')); await btn('Điểm tin', part('Từ khóa đang lên')).click(); await dlg.getByText('Hợp kênh bạn').first().waitFor(); await btn('Điểm tin lại', dlg).waitFor(); await shot('d8-diem-tin'); await dlg.getByRole('button', { name: 'Giải nghĩa' }).first().click(); await dlg.getByText('Vì sao đang được quan tâm').waitFor(); await btn('Giải nghĩa lại', dlg).waitFor(); await shot('d9-giai-nghia'); await btn('Đóng', dlg).last().click(); await dlg.waitFor({ state: 'detached' })
  })
  await step('Hàng kéo ngang, rê chuột là xem nhanh', async () => {
    const row = part('Video đang nhiều view'); await see(row); const card = row.locator('.cards > li').nth(1); await card.hover(); await p.waitForTimeout(500); await shot('d10-re-chuot'); await card.getByRole('button', { name: /^Lấy kịch bản/ }).waitFor()
    await btn('Xem phần sau: Video đang nhiều view', row).click(); await btn('Xem phần trước: Video đang nhiều view', row).waitFor(); await p.waitForTimeout(700); await shot('d11-keo-sang')
  })
  await step('Góc theo kiểu kênh và chủ đề được đọc nhiều', async () => {
    await btn('Lịch sử', part('Góc theo kiểu kênh')).click(); await main.getByText('Từ khóa của góc này:').waitFor(); await see(part('Góc theo kiểu kênh')); await p.waitForTimeout(900); await shot('d12-goc-lich-su'); assert.equal(await btn('Lịch sử', part('Góc theo kiểu kênh')).getAttribute('aria-pressed'), 'true'); await btn('Lịch sử', part('Góc theo kiểu kênh')).click()
    await see(part('Chủ đề đang được đọc nhiều')); await part('Chủ đề đang được đọc nhiều').locator('.hot li').first().waitFor(); await shot('d13-doc-nhieu')
  })
  await step('Nút lọc gộp', async () => { await top(); await main.locator('.locate').click(); await p.getByRole('dialog', { name: 'Chọn nội dung muốn xem' }).waitFor(); await p.waitForTimeout(300); await shot('d14-nut-loc'); await p.keyboard.press('Escape') })
  await step('Viết kịch bản rồi quay lại làm tiếp', async () => {
    await btn('Viết kịch bản', part('Chủ đề hôm nay')).click(); await main.getByRole('heading', { level: 1, name: /Viết kịch bản|thành phố/ }).first().waitFor(); await nav('Dành cho bạn'); await part('Làm tiếp').waitFor(); await see(part('Làm tiếp')); await shot('d15-lam-tiep')
  })
  await step('Xem tất cả', async () => {
    await see(part('Video đang nhiều view')); await btn('Xem tất cả: Video đang nhiều view').click(); await main.locator('.sift').waitFor(); await p.waitForTimeout(600); await shot('d16-xem-tat-ca'); const view = main.getByRole('button', { name: 'Dạng bảng' }); if (await view.count()) { await view.first().click(); await p.waitForTimeout(400); await shot('d17-bang') }
    await main.getByRole('button', { name: /^Bộ lọc/ }).click(); await main.getByLabel('View từ').fill('1000'); await main.getByRole('button', { name: 'Bộ lọc (1 đang bật)' }).waitFor(); await shot('d18-mo-bo-loc'); await btn('Bỏ lọc').click(); await main.getByRole('button', { name: 'Bộ lọc', exact: true }).click()
  })
  await step('Nền động không bị mảng sáng cắt ngang', async () => {
    await cfg('Chung'); await p.getByRole('group', { name: 'Cảnh nền' }).getByRole('button', { name: 'Đêm sao', exact: true }).click(); await theme('dark'); await nav('Dành cho bạn'); await p.waitForTimeout(1500); await shot('d19-toi-xem-tat-ca'); await top(500); await shot('d20-toi-da-cuon')
    await top(); await btn('Quay lại').click(); await top(); await p.waitForTimeout(800); await shot('d21-toi'); await size(900, 600); await top(); await shot('d22-nho-toi'); await theme('light'); await see(part('Việc hôm nay')); await shot('d23-nho-sang'); await see(part('Video đang nhiều view')); await shot('d24-nho-hang'); await btn('Xem tất cả: Video đang nhiều view').click(); await p.waitForTimeout(600); await shot('d25-nho-xem-tat-ca')
  })
  await step('Mới ở ngách của bạn, cuối bảng không bị mèo che, và bản tiếng Anh', async () => {
    await size(1320, 880); const end = main.locator('tbody tr').last().locator('.dots, .tool').last(); await main.evaluate(e => e.scrollTo(0, e.scrollHeight)); await p.waitForTimeout(400); await shot('d26-cuoi-bang'); const [a, b] = [await end.boundingBox(), await p.locator('.pal').boundingBox()]; assert.ok(a.y + a.height <= b.y || a.x + a.width <= b.x, 'mèo che nút cuối bảng')
    // Dữ liệu mẫu chưa có ngách nào theo dõi, nên lấy video đang có làm video mới
    await app.evaluate(({ ipcMain }) => { const l = ipcMain._invokeHandlers, f = l.get('api'); l.set('api', async (e, name, x) => { const r = await f(e, name, x); if (name === 'trending' && r.ok) globalThis.few = r.data.rows; if (name !== 'today' || !r.ok || !globalThis.few) return r; const d = structuredClone(r.data); d.news = [{ niche: 0, name: '', count: 9, rows: globalThis.few.slice(0, 5) }, { niche: 7, name: 'Thành phố cổ', count: 4, rows: globalThis.few.slice(5, 9) }]; return { ok: true, data: d } }) })
    await btn('Quay lại').click(); await btn('Làm mới').click(); await p.waitForTimeout(600); await nav('Tìm ngách'); await nav('Dành cho bạn'); await part('Mới ở ngách của bạn').locator('.cards > li').nth(8).waitFor(); await top(); await main.getByText('Có 9 video mới ở kênh theo dõi và 4 ở ngách đã lưu.').waitFor(); await btn('Đã lưu', part('Chủ đề hôm nay')).waitFor(); await see(part('Mới ở ngách của bạn')); await shot('d27-moi-o-ngach')
    await p.evaluate(() => window.api.call('setPrefs', { lang: 'en' })); await p.reload(); await p.locator('nav').getByRole('button', { name: 'For you', exact: true }).click(); await p.getByRole('region', { name: 'This week', exact: true }).waitFor(); await p.waitForTimeout(1500); await shot('d28-tieng-anh')
  })
  assert.deepEqual(bad, [])
}
