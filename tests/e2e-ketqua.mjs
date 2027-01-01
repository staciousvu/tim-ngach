// Trang kết quả: ô tìm thu gọn, tên cột đứng yên, dấu Đã lưu và Đã xem, tìm gần đây, khung chờ. Chạy riêng: node tests/e2e.mjs --ket-qua
import assert from 'node:assert/strict'

export async function results({ app, p, shot, nav }) {
  const main = p.locator('main:not([inert])'), btn = n => main.getByRole('button', { name: n, exact: true }), word = main.getByRole('combobox', { name: 'Từ khóa', exact: true }), asked = main.locator('.asked'), rows = main.locator('tbody:visible tr'), box = p.getByRole('dialog')
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]), roll = y => main.evaluate((e, y) => e.scrollTo(0, y), y), snap = async n => { await p.waitForTimeout(600); await shot(n) }, here = () => p.evaluate(() => document.activeElement?.textContent || document.activeElement?.value)
  // Link không mở trình duyệt thật. Làm chậm việc quét để thấy khung chờ; bad: lần quét này hỏng
  await app.evaluate(({ shell, ipcMain }) => { globalThis.links = []; shell.openExternal = async u => { globalThis.links.push(u) }; const m = ipcMain._invokeHandlers, real = m.get('api'); globalThis.slow = 0; globalThis.asks = []
    m.set('api', async (e, name, a) => { if (name === 'scan') { globalThis.asks.push(a[1] ?? ''); const c = Object.keys(a[0].terms); if (globalThis.slow) for (const [i, x] of c.entries()) { e.sender.send('ai', 'quet:' + JSON.stringify(a[0]), { country: x, at: i + 1, of: c.length }); await new Promise(r => setTimeout(r, globalThis.slow)) } if (globalThis.bad) return { ok: false, message: 'Lần quét thử này hỏng.' } }
      return real(e, name, a) }) })
  const set = o => app.evaluate((_, o) => { Object.assign(globalThis, o) }, o)
  /** Vị trí so với mép trên của vùng nội dung. */
  const seat = () => main.evaluate(m => { const t = m.getBoundingClientRect(), of = s => { const e = [...m.querySelectorAll(s)].find(e => e.offsetHeight); return e && Math.round(e.getBoundingClientRect().top - t.top) }; return { bar: of('.results .filters'), head: of('.results th'), rows: [...m.querySelectorAll('tbody tr')].filter(r => { const b = r.getBoundingClientRect(); return b.height && b.bottom <= t.bottom && b.top >= t.top }).length, wide: m.scrollWidth > m.clientWidth } })
  await size(1440, 900)

  // Đang quét: ô tìm thu lại ngay, khung chờ và câu báo đang ở nước nào
  await nav('Tìm ngách'); assert.equal(await main.locator('.recents').count(), 0); await btn('Thêm nước').click(); for (const c of ['Nhật Bản', 'Việt Nam']) await p.getByRole('checkbox', { name: c }).check(); await btn('Xong').click(); await word.fill('history documentary')
  await set({ slow: 900 }); await btn('Quét').click(); await main.getByText('Đang quét Mỹ (1 trong 3 nước)…').waitFor(); assert.ok(await main.locator('.waiting .pic').count() >= 8); await asked.getByText('history documentary').waitFor(); assert.equal(await word.count(), 0); await snap('k1-dang-quet'); await main.getByText('Đang quét Việt Nam (3 trong 3 nước)…').waitFor(); await set({ slow: 0 })
  await main.getByText('Hiện 84 trong 84 video').waitFor(); assert.equal(await main.locator('.waiting:visible').count(), 0); assert.match(await asked.innerText(), /Mỹ\s+Nhật Bản\s+Việt Nam\s+30 ngày/); assert.match(await here(), /Sửa/, 'nút Quét đã ẩn nên con trỏ phải sang nút Sửa'); let at = await seat(); assert.ok(at.rows >= 6, 'số hàng thấy được: ' + at.rows); assert.equal(at.wide, false); await snap('k2-thu-gon')

  // Cuộn: bộ lọc ở trên cùng, tên cột nằm sát dưới. Bấm tên cột khi đang cuộn vẫn xếp lại được
  await roll(900); at = await seat(); assert.ok(at.bar >= 0 && at.bar < 30, 'bộ lọc: ' + at.bar); assert.ok(at.head > at.bar && at.head < 230, 'tên cột: ' + at.head); await snap('k3-cuon'); await main.locator('th:visible').getByRole('button', { name: 'Sub' }).click(); assert.equal(await main.locator('th:visible[aria-sort=descending]').innerText().then(t => t.trim().startsWith('Sub')), true); await main.locator('th:visible').getByRole('button', { name: 'View' }).click(); await roll(0)

  // Đi ngược lên bằng bàn phím: thứ đang được chọn không được khuất sau thanh lọc hay hàng tên cột
  const clear = async (l, n) => { await roll(0); await l.evaluate(e => { const m = e.closest('main'); m.scrollTo(0, e.getBoundingClientRect().top - m.getBoundingClientRect().top - 60) }); /* nằm ngay dưới thanh lọc, chỗ trình duyệt tưởng là đang nhìn thấy */ await l.evaluate(e => e.focus()); await p.waitForTimeout(150); assert.ok(await l.evaluate(e => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + 2); return e === hit || e.contains(hit) }), n + ' bị che khi chọn bằng bàn phím') }
  await clear(rows.nth(5).locator('.dots'), 'nút ở bảng'); await clear(rows.nth(5).locator('a.title'), 'tên video ở bảng'); await btn('Dạng lưới').click(); await clear(main.locator('.cards:visible li').nth(4).locator('.dots'), 'nút ở lưới'); await btn('Dạng bảng').click(); await roll(0)

  // Lưu thì nút đổi chữ, vẫn lưu thêm được. Mở video ở trình duyệt hay xem trong app đều thành đã xem; chỉ xem ảnh bìa thì chưa
  const r = n => rows.nth(n), saved = r(0).getByRole('button', { name: 'Đã lưu' }); await r(0).getByRole('button', { name: 'Lưu', exact: true }).click(); await box.getByLabel('Tên ngách mới').fill('Lịch sử'); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await saved.waitFor(); assert.match(await saved.getAttribute('title'), /Đang ở ngách "Lịch sử"/); await saved.click(); await box.getByText('Đang ở ngách "Lịch sử".').waitFor(); await box.getByRole('button', { name: 'Đóng' }).click()
  const seen = n => r(n).getByText('Đã xem'); assert.equal(await main.getByText('Đã xem').count(), 0); await r(1).locator('a.title').click(); await seen(1).waitFor(); assert.equal(await app.evaluate(() => globalThis.links.length), 1)
  await r(2).locator('.mini').click(); await box.getByText('Ảnh 3 trong 84').waitFor(); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); assert.equal(await seen(2).count(), 0); await r(2).locator('.dots').click(); await p.getByRole('menuitem', { name: 'Xem video' }).click(); await box.waitFor(); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); await seen(2).waitFor()
  await r(2).locator('.dots').click(); await p.getByRole('menuitem', { name: 'Bỏ dấu đã xem' }).click(); await seen(2).waitFor({ state: 'detached' }); await snap('k4-dau-bang'); await btn('Dạng lưới').click(); assert.equal(await main.locator('.cards:visible li').nth(1).getByText('Đã xem').count(), 1); assert.equal(await main.locator('.cards:visible li').nth(0).getByRole('button', { name: 'Đã lưu' }).count(), 1); await snap('k5-dau-luoi'); await btn('Dạng bảng').click()

  // Sửa: ô tìm mở lại, con trỏ ở ô từ khóa, kết quả vẫn còn. Thu gọn thì về như cũ
  await btn('Sửa').click(); assert.equal(await here(), 'history documentary'); assert.equal(await rows.count(), 84); await main.locator('.recents li').first().waitFor(); await btn('Thu gọn ô tìm').click(); assert.match(await here(), /Sửa/); assert.equal(await word.count(), 0)
  // Trang đang cuộn một chút mà nút Sửa vẫn thấy: bấm vào thì phải thấy ngay ô từ khóa
  for (const y of [40, 90, 110]) { await roll(y); await btn('Sửa').evaluate(e => e.click()); await p.waitForTimeout(300); const top = await word.evaluate(e => Math.round(e.getBoundingClientRect().top - e.closest('main').getBoundingClientRect().top)); assert.ok(top >= 0, `cuộn ${y} rồi bấm Sửa mà ô từ khóa nằm ngoài màn hình: ${top}`); await btn('Thu gọn ô tìm').click(); await roll(0) }
  // Gõ từ khác rồi thu gọn mà chưa quét: nút Chia nhỏ chia đúng từ đang ghi trên dòng thu gọn
  await btn('Sửa').click(); await word.fill('chưa quét từ này'); await btn('Thu gọn ô tìm').click(); await asked.getByRole('button', { name: 'Chia nhỏ' }).click(); assert.equal(await box.getByLabel('Chủ đề lớn').inputValue(), 'history documentary'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })
  // Quét hỏng: ô tìm mở lại với từ vừa gõ, kết quả cũ vẫn ở dưới và ghi rõ là của từ nào
  await btn('Sửa').click(); await set({ bad: true }); await word.fill('space facts'); await btn('Quét').click(); await p.getByText('Lần quét thử này hỏng.').waitFor(); assert.equal(await word.inputValue(), 'space facts'); await main.getByText('Kết quả của: history documentary.').waitFor(); assert.equal(await main.locator('.recents li').count(), 1); await set({ bad: false })

  // Tìm gần đây: mới nhất đứng đầu, bấm là có lại cả nước và kết quả mà không gọi YouTube, bỏ được, mở lại app vẫn còn
  await btn('Bỏ Việt Nam').click(); await btn('Quét').click(); await asked.getByText('space facts').waitFor(); await main.getByText('Hiện 56 trong 56 video').waitFor(); await btn('Sửa').click(); const recent = main.locator('.recents li'); assert.deepEqual(await recent.locator('b').allInnerTexts(), ['space facts', 'history documentary']); await snap('k6-gan-day')
  await recent.nth(1).getByRole('button').first().click(); await main.getByText('Hiện 84 trong 84 video').waitFor(); assert.equal(await app.evaluate(() => globalThis.asks.at(-1)), 'cu'); await btn('Sửa').click(); assert.equal(await word.inputValue(), 'history documentary'); await btn('Bỏ Việt Nam').waitFor(); assert.deepEqual(await recent.locator('b').allInnerTexts(), ['history documentary', 'space facts'])
  await p.reload(); await nav('Tìm ngách'); await recent.nth(1).waitFor(); await main.getByRole('button', { name: 'Bỏ khỏi Tìm gần đây: space facts' }).click(); await recent.nth(1).waitFor({ state: 'detached' }); await recent.first().getByRole('button').first().click(); await rows.nth(83).waitFor(); await saved.waitFor(); await seen(1).waitFor()

  // Xóa ngách ở trang khác thì nút trở lại là Lưu
  await nav('Ngách đã lưu'); await btn('Xóa ngách').click(); await box.getByRole('button', { name: /^Xóa/ }).click(); await p.getByText('Đã xóa ngách.').waitFor(); await nav('Tìm ngách'); await r(0).getByRole('button', { name: 'Lưu', exact: true }).waitFor()

  // Cửa sổ nhỏ nhất: thanh lọc không chiếm hết chỗ, không tràn ngang. Nền tối vẫn đủ
  await size(900, 600); await p.waitForTimeout(300); await roll(600); at = await seat(); assert.ok(at.bar < 0, 'cửa sổ thấp thì thanh lọc cuộn đi'); assert.equal(at.wide, false); await snap('k7-nho'); await roll(0); await size(1440, 900); await p.emulateMedia({ colorScheme: 'dark' }); await roll(500); await snap('k8-toi'); await btn('Sửa').click(); await snap('k9-toi-gan-day'); await p.emulateMedia({ colorScheme: 'light' })
}
