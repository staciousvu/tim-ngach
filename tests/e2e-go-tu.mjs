// Gợi ý khi gõ ở ô Từ khóa của Tìm ngách. Chạy riêng: node tests/e2e.mjs --go-tu
import assert from 'node:assert/strict'

export async function typing({ app, p, shot, nav }) {
  await p.removeLocatorHandler(p.locator('.hints'))
  const main = p.locator('main:not([inert])'), word = main.getByRole('combobox', { name: 'Từ khóa', exact: true }), box = main.getByRole('listbox', { name: 'Gợi ý từ khóa' }), row = box.getByRole('option'), btn = n => main.getByRole('button', { name: n, exact: true }), texts = () => row.locator('span:not(.ic)').allInnerTexts(), gone = () => box.waitFor({ state: 'detached' })
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]), urls = () => app.evaluate(() => globalThis.asked), type = async t => { await word.press('Control+a'); await word.pressSequentially(t, { delay: 30 }) }
  // Cả bảng phải nằm trong vùng nhìn thấy và không có gì đè lên
  const clear = async () => { const r = await p.locator('.hints').evaluate(e => { const b = e.getBoundingClientRect(), m = e.closest('main').getBoundingClientRect(); return { in: b.top >= m.top && b.bottom <= m.bottom && b.right <= m.right, top: [0.1, 0.5, 0.95].every(y => e.contains(document.elementFromPoint(b.left + 40, b.top + b.height * y))), wide: e.scrollWidth > e.clientWidth } }); assert.deepEqual(r, { in: true, top: true, wide: false }) }
  await app.evaluate(({ net }) => {
    const real = net.fetch; globalThis.asked = []; globalThis.wikiOff = false
    const page = (title, description = null, matched_title = null) => ({ title, description, matched_title })
    net.fetch = async (u, o) => { if (!String(u).includes('/v1/search/title')) return real(u, o); globalThis.asked.push(decodeURIComponent(String(u))); if (globalThis.wikiOff) throw new Error('mất mạng')
      const q = new URL(String(u)).searchParams.get('q').toLowerCase()
      return new Response(JSON.stringify({ pages: q.startsWith('hist') ? [page('History', 'Nghiên cứu về quá khứ'), page('History of Rome', 'Từ lúc dựng thành tới khi sụp đổ, kể qua nhiều giai đoạn dài khác nhau của thành phố và đế chế'), page('History Channel (TV)', 'Kênh truyền hình Mỹ'), page('Historia', null)] : q.startsWith('micheal') ? [page('Michael Corleone', 'Nhân vật trong Bố già'), page('Michael Caine', 'Diễn viên Anh')] : [] })) }
  })
  await nav('Tìm ngách'); await word.click(); assert.equal(await box.count(), 0, 'chưa gõ gì thì không có bảng')

  // Gõ rồi Enter vẫn quét như trước, dù bảng đang mở
  await type('history documentary'); await row.first().waitFor(); await word.press('Enter'); await main.getByText(/^Hiện \d+ trong \d+ video/).waitFor(); await btn('Sửa').click(); await gone()

  // Từ đã tìm, thẻ video vừa quét và tên bài Wikipedia nằm chung một bảng
  await type('hist'); await box.getByText('History of Rome').waitFor(); let l = await texts(); assert.equal(l[0], 'history documentary'); assert.deepEqual(l.slice(-4), ['History', 'History of Rome', 'History Channel', 'Historia']); assert.match(await row.first().innerText(), /Đã tìm/); assert.equal(await row.first().locator('b').innerText(), 'ory documentary'); await clear(); await shot('t1-go-hist')
  assert.ok((await urls()).every(u => u.startsWith('https://en.wikipedia.org/')), 'hỏi Wikipedia tiếng Anh'); const many = (await urls()).filter(u => /q=h(i(st?)?)?&/.test(u)).length; assert.ok(many <= 2, 'gõ nhanh thì đợi ngừng tay mới hỏi: ' + many)
  await type('ke ch'); await box.getByText('kể chuyện').waitFor(); assert.match(await row.first().innerText(), /Thẻ video/); await shot('t2-the-video')

  // Bàn phím: mũi tên chọn, Enter chỉ điền chữ chứ chưa quét, Esc đóng
  await type('hist'); await box.getByText('History of Rome').waitFor(); await word.press('ArrowDown'); assert.equal(await row.first().getAttribute('aria-selected'), 'true'); await p.getByText('Enter để chọn từ này').waitFor(); await word.press('ArrowUp'); assert.equal(await box.locator('[aria-selected=true]').count(), 0, 'lên nữa là về chữ đang gõ'); await word.press('ArrowUp'); await word.press('ArrowUp'); assert.equal(await box.locator('[aria-selected=true] span:not(.ic)').innerText(), 'History Channel'); await shot('t3-chon-phim')
  await word.press('Enter'); await gone(); assert.equal(await word.inputValue(), 'History Channel'); assert.equal(await word.isVisible(), true); assert.equal(await btn('Quét').isEnabled(), true)
  await type('hist'); await row.first().waitFor(); await word.press('Escape'); await gone(); assert.equal(await word.inputValue(), 'hist'); await word.press('ArrowDown'); await row.first().waitFor()
  // Chuột: bấm là điền, con trỏ vẫn ở ô gõ. Bấm ra ngoài thì đóng
  await box.getByText('History of Rome').click(); await gone(); assert.equal(await word.inputValue(), 'History of Rome'); assert.equal(await word.evaluate(e => e === document.activeElement), true)
  await type('hist'); await row.first().waitFor(); await main.getByRole('heading', { name: 'Tìm ngách' }).click(); await gone()
  // Chữ do app điền thì không bật bảng
  await main.locator('.recents button').first().click(); await main.getByText(/^Hiện \d+ trong \d+ video/).waitFor(); await btn('Sửa').click(); await p.waitForTimeout(400); assert.equal(await box.count(), 0)

  // Gõ sai chính tả; đổi nước thì hỏi Wikipedia tiếng nước đó; mất mạng thì vẫn còn gợi ý trong máy
  await type('micheal corlone'); await box.getByText('Michael Corleone').waitFor(); assert.match(await row.first().innerText(), /Wikipedia: Nhân vật trong Bố già/); await shot('t4-go-sai'); await word.press('Escape')
  await main.getByRole('button', { name: /^Bỏ / }).first().click().catch(() => {}); await main.getByRole('button', { name: /nước$/ }).first().click(); for (const c of await p.locator('.picker input:checked').all()) await c.uncheck(); await p.getByRole('checkbox', { name: 'Đức' }).check(); await btn('Xong').click(); await type('histo'); await box.getByText('History of Rome').waitFor(); assert.ok((await urls()).at(-1).startsWith('https://de.wikipedia.org/'))
  await app.evaluate(() => { globalThis.wikiOff = true }); await type('history d'); await p.waitForTimeout(500); assert.equal((await texts())[0], 'history documentary'); assert.equal(await p.locator('.toast p').count(), 0, 'không báo lỗi'); await app.evaluate(() => { globalThis.wikiOff = false })

  // Cửa sổ nhỏ nhất và nền tối
  await size(900, 600); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(400); await type('hist'); await box.getByText('History of Rome').waitFor(); await clear(); await shot('t5-nho-toi'); await word.press('Escape'); await p.emulateMedia({ colorScheme: null }); await size(1320, 880)
}
