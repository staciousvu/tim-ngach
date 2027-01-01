// Chọn nhiều video, kênh rồi làm một lần; nút Hoàn tác khi bỏ mẫu, xóa ngách, xóa ý tưởng. Chạy riêng: node tests/e2e.mjs --chon
import assert from 'node:assert/strict'
import { join } from 'node:path'
import ExcelJS from 'exceljs'

export async function picking({ app, p, shot, nav, out }) {
  const main = p.locator('main:not([inert])'), btn = n => main.getByRole('button', { name: n, exact: true }), rows = main.locator('tbody:visible tr'), cards = main.locator('.cards:visible>li'), box = p.getByRole('dialog'), bar = main.locator('.batch:visible'), toast = p.locator('.toast')
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]), roll = y => main.evaluate((e, y) => e.scrollTo(0, y), y), snap = async n => { await p.waitForTimeout(600); await shot(n) }
  const tick = l => l.locator('.tick input'), top = l => l.evaluate(e => Math.round(e.getBoundingClientRect().top)), said = t => toast.getByText(t).waitFor(), undo = () => toast.getByRole('button', { name: 'Hoàn tác' }).click(), kept = main.locator('tbody:visible').getByRole('button', { name: 'Đã lưu' }), act = n => bar.getByRole('button', { name: n, exact: true }).click()
  const save = async (pick, name) => { await act('Lưu vào ngách'); if (pick) await box.locator('select').selectOption({ label: pick }); if (name) await box.getByLabel('Tên ngách mới').fill(name); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await box.waitFor({ state: 'detached' }) }
  await size(1440, 900); await nav('Tìm ngách'); await btn('Thêm nước').click(); for (const c of ['Nhật Bản', 'Việt Nam']) await p.getByRole('checkbox', { name: c }).check(); await btn('Xong').click(); await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).fill('history documentary'); await btn('Quét').click(); await main.getByText('Hiện 84 trong 84 video').waitFor()

  /** Mỗi phần chạy riêng: phần này hỏng thì vẫn chạy phần sau, để một lượt chạy thấy hết chỗ hỏng. */
  const bad = [], part = async (n, f) => { try { await f() } catch (e) { bad.push(`${n}: ${e.message.split('\n').slice(0, 6).join(' | ')} ${/e2e-chon\.mjs:\d+:\d+/.exec(e.stack)?.[0] ?? ''}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }); for (let i = 0; i < 2; i++) await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await bar.count()) await act('Bỏ chọn').catch(() => {}) } }
  p.setDefaultTimeout(8000)

  await part('đánh dấu', async () => {
  // Đánh dấu: thanh nút hiện ở đáy mà danh sách đứng yên, giữ Shift thì chọn cả dãy, ô ở tên cột chọn hết
  assert.equal(await bar.count(), 0); const y = await top(rows.nth(1)); await tick(rows.nth(1)).click(); await bar.getByText('Đã chọn 1 video').waitFor(); assert.equal(await top(rows.nth(1)), y, 'danh sách bị đẩy đi khi thanh nút hiện'); await tick(rows.nth(5)).click({ modifiers: ['Shift'] }); await bar.getByText('Đã chọn 5 video').waitFor(); assert.equal(await main.locator('tbody:visible tr.on').count(), 5); assert.equal(await p.evaluate(() => getSelection().toString()), '')
  { const b = await bar.boundingBox(), m = await main.boundingBox(); assert.ok(b.y + b.height <= m.y + m.height, 'thanh nút phải nằm trong màn hình') } await snap('m1-chon-bang')
  // Mục bị lọc ẩn thì không tính, bỏ lọc là hiện lại
  const word = (await rows.nth(3).locator('a.title').innerText()).split(' ').slice(0, 3).join(' '), text = main.getByLabel('Chữ trong tiêu đề hoặc tên kênh'); await main.getByLabel('Đúng cụm từ').check(); await text.fill(word); await bar.getByText(/mục nữa đang bị bộ lọc ẩn/).waitFor(); assert.equal(+/chọn (\d+)/.exec(await bar.innerText())[1], await main.locator('tbody:visible tr.on').count()); await btn('Bỏ lọc').click(); await bar.getByText('Đã chọn 5 video').waitFor()
  })

  await part('lưu và hoàn tác', async () => {
  // Lưu cả năm vào một ngách mới, rồi hoàn tác
  await act('Lưu vào ngách'); await box.getByText('Đã chọn 5 video').waitFor(); await box.getByLabel('Tên ngách mới').fill('Lịch sử'); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await said('Đã lưu 5 video vào "Lịch sử".'); await bar.waitFor({ state: 'detached' }); await kept.nth(4).waitFor(); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => document.activeElement?.closest('.tick') !== null && document.activeElement !== document.body), true, 'thanh nút biến mất thì con trỏ bàn phím về ô vừa bấm'); await snap('m2-da-luu')
  await undo(); await said('Đã bỏ phần vừa lưu khỏi "Lịch sử".'); await kept.first().waitFor({ state: 'detached' })
  // Lưu vào ngách có sẵn: mục nào có rồi thì nói rõ, hoàn tác không đụng tới chúng
  await tick(rows.nth(0)).click(); await tick(rows.nth(2)).click(); await save('Lịch sử'); await said('Đã lưu 2 video vào "Lịch sử".'); for (const n of [0, 2, 4]) await tick(rows.nth(n)).click(); await save('Lịch sử'); await said('Đã lưu 1 video vào "Lịch sử". 2 mục khác đã có sẵn từ trước.'); await undo(); await said(/Đã bỏ phần vừa lưu/); await p.waitForTimeout(300); assert.equal(await kept.count(), 2)
  })

  await part('xuất Excel, chọn tất cả', async () => {
  // Xuất Excel đúng các video đã chọn. Lời báo không che thanh nút
  const file = join(out, 'chon.xlsx'); await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath }) }, file); for (const n of [6, 7, 8]) await tick(rows.nth(n)).click(); const want = await main.locator('tbody:visible tr.on a.title').evaluateAll(l => l.map(a => a.href)); await act('Xuất Excel'); await said('Đã lưu file Excel.'); await p.waitForTimeout(400); /* lời báo trượt lên xong mới đo */ { const [a, b] = [await toast.locator('p').boundingBox(), await bar.boundingBox()]; assert.ok(a.y + a.height <= b.y, 'lời báo che thanh nút') }
  const x = new ExcelJS.Workbook(); await x.xlsx.readFile(file); const links = []; x.worksheets[0].eachRow(r => r.eachCell(c => { const t = String(c.value?.text ?? c.value); if (t.includes('watch?v=')) links.push(t) })); assert.equal(want.length, 3); assert.deepEqual(links, want, 'Excel phải có đúng các video đã chọn'); await act('Bỏ chọn'); await bar.waitFor({ state: 'detached' })
  const all = main.locator('th:visible').getByRole('checkbox', { name: 'Chọn tất cả' }); await all.click(); await bar.getByText('Đã chọn 84 video').waitFor(); await tick(rows.nth(0)).click(); assert.equal(await all.evaluate(e => e.indeterminate), true); await snap('m3-chon-gan-het'); await bar.getByRole('button', { name: 'Chọn cả 84' }).click(); await bar.getByText('Đã chọn 84 video').waitFor(); await all.click(); await bar.waitFor({ state: 'detached' })
  })

  await part('lưới và ý tưởng', async () => {
  // Lưới: ô chọn hiện khi rê chuột hoặc khi đang chọn. Gộp hai video thành một ý tưởng
  await btn('Dạng lưới').click(); const seen = l => l.locator('.tick').evaluate(e => +getComputedStyle(e).opacity); await p.mouse.move(5, 300); await p.waitForTimeout(400); assert.equal(await seen(cards.nth(3)), 0); await cards.nth(1).hover(); await p.waitForTimeout(400); assert.equal(await seen(cards.nth(1)), 1); await tick(cards.nth(1)).click(); await tick(cards.nth(2)).click(); await p.waitForTimeout(400); assert.equal(await seen(cards.nth(3)), 1); assert.equal(await box.count(), 0); await snap('m4-chon-luoi')
  await act('Lưu thành ý tưởng'); await box.getByText('Đã chọn 2 video').waitFor(); await box.getByLabel('Tên ý tưởng của bạn').fill('Thành phố chết'); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await said('Đã lưu vào ý tưởng "Thành phố chết".'); assert.equal(await toast.getByRole('button', { name: 'Hoàn tác' }).count(), 0, 'ý tưởng mới thì xóa ở trang Ý tưởng, không có nút Hoàn tác')
  await tick(cards.nth(3)).click(); await act('Lưu thành ý tưởng'); await box.locator('select').selectOption({ label: 'Thành phố chết' }); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await said('Đã lưu vào ý tưởng'); await undo(); await said('Đã bỏ phần vừa lưu khỏi "Thành phố chết".'); await btn('Dạng bảng').click()
  })

  await part('kênh', async () => {
  // Kênh cũng chọn được; đổi thẻ rồi quay lại vẫn còn
  await main.getByRole('group', { name: 'Loại kết quả' }).getByRole('button', { name: 'Kênh' }).click(); await tick(rows.nth(0)).click(); await tick(rows.nth(1)).click(); await bar.getByText('Đã chọn 2 kênh').waitFor(); await main.getByRole('group', { name: 'Loại kết quả' }).getByRole('button', { name: 'Video' }).click(); assert.equal(await bar.count(), 0); await main.getByRole('group', { name: 'Loại kết quả' }).getByRole('button', { name: 'Kênh' }).click(); await bar.getByText('Đã chọn 2 kênh').waitFor(); await snap('m5-chon-kenh'); await save('Lịch sử'); await said('Đã lưu 2 kênh vào "Lịch sử".')
  })

  await part('bỏ mẫu, xóa ngách', async () => {
  // Bỏ mẫu rồi lấy lại: về đúng chỗ, còn nguyên mốc báo. Lời báo ở lại đủ lâu để kịp bấm
  await nav('Ngách đã lưu'); const items = main.locator('.items li'), names = () => items.locator('.title').allInnerTexts(); await items.nth(3).waitFor(); const was = await names(); await items.nth(1).getByLabel(/^Mốc/).fill('900000000'); await items.nth(1).getByRole('button', { name: 'Đặt mốc' }).click(); await items.nth(1).getByText('Báo khi đạt 900.000.000').waitFor()
  await items.nth(1).getByRole('button', { name: 'Bỏ mẫu' }).click(); await items.nth(3).waitFor({ state: 'detached' }); await p.waitForTimeout(5000); await snap('m6-bo-mau'); await undo(); await said('Đã lấy lại mẫu.'); await items.nth(3).waitFor(); assert.deepEqual(await names(), was); await items.nth(1).getByText('Báo khi đạt 900.000.000').waitFor()
  // Xóa ngách khi vừa gõ xong ghi chú: lấy lại phải còn cả chữ vừa gõ
  await main.getByLabel('Tên ngách mới').fill('Vũ trụ'); await btn('Thêm').first().click(); await main.locator('.saved aside li button', { hasText: 'Lịch sử' }).click(); await items.nth(3).waitFor(); await main.getByLabel('Ghi chú').fill('Kể bằng bản đồ.'); await btn('Xóa ngách').click(); await box.getByRole('button', { name: /^Xóa/ }).click(); await said('Đã xóa ngách.'); await main.locator('.saved aside li button', { hasText: 'Lịch sử' }).waitFor({ state: 'detached' })
  await undo(); await said('Đã lấy lại ngách.'); await items.nth(3).waitFor(); assert.equal(await main.getByLabel('Tên ngách', { exact: true }).inputValue(), 'Lịch sử'); assert.equal(await main.getByLabel('Ghi chú').inputValue(), 'Kể bằng bản đồ.'); assert.deepEqual(await names(), was); await items.nth(1).getByText('Báo khi đạt 900.000.000').waitFor()
  })

  await part('ý tưởng', async () => {
  // Ý tưởng: bỏ mẫu ngay trong hộp, xóa cả ý tưởng, đều lấy lại được
  await nav('Ý tưởng video'); const card = main.locator('.board li'); await card.getByText('2 video mẫu').waitFor(); await btn('Thành phố chết').click(); const refs = box.locator('.refs .title'), had = await refs.allInnerTexts(); await box.getByRole('button', { name: 'Bỏ mẫu' }).first().click(); await box.getByText('Đã bỏ mẫu.').waitFor(); assert.equal(await refs.count(), 1); await snap('m8-y-tuong'); await box.getByRole('button', { name: 'Hoàn tác' }).click(); assert.deepEqual(await refs.allInnerTexts(), had); await box.getByRole('button', { name: 'Xong' }).click()
  await btn('Thao tác với Thành phố chết').click(); await p.getByRole('menuitem', { name: 'Xóa ý tưởng' }).click(); await box.getByRole('button', { name: 'Xóa ý tưởng' }).click(); await said('Đã xóa ý tưởng.'); await card.first().waitFor({ state: 'detached' }); await undo(); await said('Đã lấy lại ý tưởng.'); await card.getByText('2 video mẫu').waitFor()
  })

  await part('cửa sổ nhỏ, nền tối', async () => {
  // Cửa sổ nhỏ nhất và nền tối
  await nav('Tìm ngách'); await main.getByRole('group', { name: 'Loại kết quả' }).getByRole('button', { name: 'Video' }).click(); await size(900, 600); await roll(400); for (const n of [2, 3]) await tick(rows.nth(n)).click(); await act('Xuất Excel'); await said('Đã lưu file Excel.'); await p.waitForTimeout(400); { const [a, b] = [await toast.locator('p').boundingBox(), await bar.boundingBox()]; assert.ok(a.y + a.height <= b.y, 'cửa sổ nhỏ: lời báo che thanh nút') } await snap('m9-nho'); await size(1440, 900); await p.emulateMedia({ colorScheme: 'dark' }); await roll(0); await snap('m10-toi'); await btn('Dạng lưới').click(); await snap('m11-toi-luoi'); await p.emulateMedia({ colorScheme: 'light' })
  })

  assert.deepEqual(bad, [])
}
