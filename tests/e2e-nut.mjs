// Phần nút, ô chọn, ô đánh dấu, công tắc và ô ngày của bài chạy thử. Chạy riêng: node tests/e2e.mjs --giao-dien
import assert from 'node:assert/strict'

export async function controls({ app, p, shot, nav }) {
  const main = p.locator('main:not([inert])'), size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(350) }, cfg = async t => { await nav('Cài đặt'); await p.getByRole('group', { name: 'Nhóm cài đặt' }).getByRole('button', { name: t, exact: true }).click() }
  const css = (l, k) => l.evaluate((e, k) => getComputedStyle(e)[k], k), isOpen = l => l.evaluate(e => e.matches(':open')), clear = 'rgba(0, 0, 0, 0)'
  // Mọi ô trong trang đang mở đều theo kiểu mới, chữ không bị cắt mất mũi tên, và không trang nào tràn ngang
  const tidy = async where => { await p.waitForFunction(() => document.getAnimations().every(a => a.effect.getTiming().iterations === Infinity)) // đo lúc trang đã đứng yên
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('select')].filter(e => e.checkVisibility()).flatMap(e => { const b = e.getBoundingClientRect(); return [getComputedStyle(e).appearance !== 'base-select' && 'kiểu cũ', e.scrollWidth > e.clientWidth + 1 && 'tràn chữ', b.height !== 32 && `cao ${b.height}`].filter(Boolean).map(x => `${e.getAttribute('aria-label') ?? e.closest('label')?.innerText.split('\n')[0]}: ${x}`) })), [], 'ô chọn ở ' + where)
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('input[type=checkbox]')].filter(e => e.checkVisibility()).map(e => { const b = e.getBoundingClientRect(); return `${getComputedStyle(e).appearance} ${b.width}x${b.height}` }).filter(x => !/^none (20x20|40x20)$/.test(x))), [], 'ô đánh dấu ở ' + where); assert.equal(await main.evaluate(e => e.scrollWidth > e.clientWidth), false, 'tràn ngang ở ' + where) }
  assert.match(await p.evaluate(() => navigator.language), /^vi/, 'ô ngày phải hiện ngày/tháng/năm')

  // Ô chọn nước: bấm mở, có cờ, chọn bằng chuột, Esc chỉ đóng danh sách, phím mũi tên chạy được
  await nav('Dành cho bạn'); await p.locator('.locate:visible').click(); const land = p.locator('#chon-xem select').first(), item = n => land.locator('option', { hasText: n }); await main.locator('.cards li').nth(7).waitFor(); const was = await land.inputValue()
  await land.click(); assert.ok(await isOpen(land)); assert.equal(await item('Nhật Bản').locator('img.flag').count(), 1); await p.waitForTimeout(250); await shot('n1-mo-o-chon'); await item('Nhật Bản').click(); assert.equal(await land.inputValue(), 'JP'); assert.equal(await isOpen(land), false)
  await land.click(); await p.keyboard.press('Escape'); assert.equal(await isOpen(land), false); assert.equal(await land.inputValue(), 'JP'); await land.focus(); await p.keyboard.press('ArrowDown'); assert.ok(await isOpen(land)); await p.keyboard.press('Home'); await p.keyboard.press('Enter'); assert.equal(await land.inputValue(), 'ALL'); await land.selectOption(was)

  // Hộp thoại lưu: lần đầu tạo ngách, lần sau có ô chọn ngách. Esc đóng danh sách trước, hộp thoại vẫn còn
  const card = n => main.locator('.cards li').nth(n).getByRole('button', { name: 'Lưu', exact: true }), box = p.getByRole('dialog')
  await card(0).click(); await box.getByLabel('Tên ngách mới').fill('Lịch sử kể bằng bản đồ'); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await box.waitFor({ state: 'detached' })
  await card(1).click(); const first = box.getByRole('combobox', { name: 'Ngách' }); await first.click(); assert.ok(await isOpen(first)); await p.waitForTimeout(250); await tidy('hộp thoại lưu'); await shot('n2-hop-thoai'); assert.ok(await first.evaluate(e => e.options[0].getBoundingClientRect().top > e.getBoundingClientRect().bottom), 'còn chỗ thì danh sách phải mở xuống dưới')
  await p.keyboard.press('Escape'); assert.equal(await isOpen(first), false); assert.equal(await box.count(), 1, 'Esc chỉ được đóng danh sách'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })
  await main.locator('.dots:visible').first().click(); await p.getByRole('menuitem', { name: 'Đọc bình luận' }).click(); await box.getByText('Hiện 20 trong 20').waitFor(); await box.getByRole('checkbox', { name: 'Chỉ câu hỏi' }).check(); await tidy('bình luận'); await shot('n5-binh-luan'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })

  // Ngách đã lưu có công tắc Tự quét; ý tưởng đã đăng có ô ngày
  await nav('Ngách đã lưu'); await main.getByRole('button', { name: /Lịch sử kể bằng bản đồ/ }).first().click(); await main.getByLabel('Mẫu trọng số').waitFor(); await tidy('một ngách'); await shot('n6-ngach')
  await nav('Ý tưởng video'); await main.getByPlaceholder(/Vì sao La Mã/).fill('Vì sao thành Troy biến mất'); await main.getByRole('button', { name: 'Thêm', exact: true }).click(); await main.getByRole('button', { name: /thành Troy/ }).first().click(); const step = p.getByRole('combobox', { name: 'Bước' }); await step.selectOption('dang'); await p.getByLabel('Ngày đăng').waitFor(); await p.waitForTimeout(300); await tidy('một ý tưởng'); await shot('n7-y-tuong')
  if (await box.count()) { await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }) }

  // Ba bậc nút: chính xanh đậm, thường nền trắng có viền, ít dùng chỉ có chữ
  await nav('Tìm trong kho'); await main.getByLabel('Chữ trong tiêu đề hoặc tên kênh').locator('visible=true').fill('a'); const off = main.getByRole('button', { name: 'Bỏ lọc' }).locator('visible=true').first(), out = main.getByRole('button', { name: 'Xuất Excel' }).locator('visible=true').first(); await off.waitFor(); await p.mouse.move(5, 300); await p.waitForTimeout(200)
  assert.equal(await css(off, 'backgroundColor'), clear); assert.equal(await css(off, 'borderTopColor'), clear); assert.notEqual(await css(out, 'backgroundColor'), clear); assert.notEqual(await css(out, 'borderTopColor'), clear); assert.equal(await css(out, 'color'), await css(p.locator('body'), 'color')); await shot('n3-ba-bac-nut'); await off.click()

  // Cài đặt: mục bật tắt là công tắc, thẳng hàng bên phải, bấm vào chữ cũng gạt được; danh sách mục trong menu vẫn là ô đánh dấu
  await cfg('Thông báo'); const sw = main.getByRole('switch'); assert.ok(await sw.count() >= 4); const right = await sw.evaluateAll(l => [...new Set(l.map(e => Math.round(e.getBoundingClientRect().right)))]); assert.equal(right.length, 1, 'công tắc phải thẳng hàng'); assert.equal(await main.getByRole('checkbox').count(), 0)
  const follow = main.getByRole('switch', { name: 'Kênh theo dõi có video chạm mốc' }), on = await follow.isChecked(); await main.getByText('Kênh theo dõi có video chạm mốc').click(); assert.equal(await follow.isChecked(), !on); await shot('n4-cong-tac'); await follow.press(' '); assert.equal(await follow.isChecked(), on)
  await cfg('Chung'); assert.ok(await main.locator('.picker').getByRole('checkbox').count() > 5); await tidy('Cài đặt')

  // Đi hết các trang ở nền sáng, nền tối và cửa sổ nhỏ nhất
  const pages = await p.locator('nav button .t:not(.badge)').allInnerTexts(); assert.ok(pages.length > 10)
  for (const [name, w, h, scheme] of [['sang', 1320, 880, 'light'], ['toi', 1320, 880, 'dark'], ['hep', 900, 600, 'light']]) {
    await size(w, h); await p.emulateMedia({ colorScheme: scheme })
    for (const [i, t] of pages.entries()) { await nav(t); await p.waitForTimeout(250); await tidy(`${t} (${name})`); await shot(`n-${name}-${String(i + 1).padStart(2, '0')}`) }
  }
  // Cửa sổ thấp: danh sách dài co lại cho vừa, cuộn tới mục cuối vẫn thấy trọn
  await size(900, 600); await nav('Từ khóa'); await main.getByRole('button', { name: 'Của bạn', exact: true }).click(); const long = main.getByRole('combobox', { name: 'Nước của từ khóa' }); await long.click(); await p.waitForTimeout(250); await shot('n8-cua-so-thap')
  const ends = async key => { await p.keyboard.press(key); await p.waitForTimeout(200); return long.evaluate((e, k) => { const b = e.options[k === 'End' ? e.options.length - 1 : 0].getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight }, key) }; assert.ok(await ends('End'), 'mục cuối bị khuất'); assert.ok(await ends('Home'), 'mục đầu bị khuất'); await p.keyboard.press('Escape')
  await p.emulateMedia({ colorScheme: null }); await size(1320, 880)
}
