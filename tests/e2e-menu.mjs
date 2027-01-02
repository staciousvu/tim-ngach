// Menu trái, từ khóa đang lên hai cột, thẻ video cao bằng nhau, trang Soi kênh lúc chưa soi, phím tắt. Chạy riêng: node tests/e2e.mjs --menu
import assert from 'node:assert/strict'
import { join } from 'node:path'

export async function around({ app, p, shot, nav, cfg, out }) {
  const main = p.locator('main:not([inert])'), btn = n => main.getByRole('button', { name: n, exact: true }), part = n => main.getByRole('region', { name: n }), box = p.getByRole('dialog'), jump = p.locator('dialog.jump[open]:not(.leaving *)'), hits = jump.getByRole('option'), toast = p.locator('.toast')
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(400) }, snap = async n => { await p.waitForTimeout(500); await shot(n) }, tone = c => p.emulateMedia({ colorScheme: c })
  const title = () => main.locator('h1:visible').first().innerText(), key = k => p.keyboard.press(k), rects = l => l.evaluateAll(a => a.map(e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }).filter(b => b.h))
  const feed = `<rss>${Array.from({ length: 10 }, (_, i) => `<item><title>${i === 8 ? 'một từ khóa đang lên rất dài để xem ô có bị tràn ra ngoài hay không nhé' : 'từ thử ' + i}</title><ht:approx_traffic>${i + 1}000+</ht:approx_traffic><pubDate>Tue, 29 Dec 2026 08:50:00 -0800</pubDate></item>`).join('')}</rss>`
  await app.evaluate(({ net }, feed) => { const real = net.fetch; net.fetch = async (u, o) => String(u).startsWith('https://trends.google.com/') ? new Response(feed) : real(u, o) }, feed)

  /** Mỗi phần chạy riêng: phần này hỏng thì vẫn chạy phần sau, để một lượt chạy thấy hết chỗ hỏng. */
  const bad = [], step = async (n, f) => { try { await f() } catch (e) { bad.push(`${n}: ${e.message.split('\n').slice(0, 6).join(' | ')} ${/e2e-menu\.mjs:\d+:\d+/.exec(e.stack)?.[0] ?? ''}`); await p.screenshot({ path: join(out, `loi-${bad.length}.png`) }); for (let i = 0; i < 2; i++) await key('Escape'); await p.waitForTimeout(300) } }
  const scan = async () => { await nav('Tìm ngách'); await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).fill('history documentary'); await btn('Quét').click(); await main.getByText(/Hiện \d+ trong \d+ video/).locator('visible=true').first().waitFor() }
  await size(1440, 900)

  await step('menu', async () => {
    const names = await p.locator('nav button').evaluateAll(l => l.map(e => e.getAttribute('aria-label'))); assert.equal(names.at(-1), 'Cài đặt'); assert.ok(!names.includes('Chấm điểm tự động'), 'mục đang khóa không còn trong menu')
    // Cửa sổ nào cũng thấy Cài đặt, không phải cuộn
    for (const [w, h] of [[1440, 900], [1320, 760], [900, 600]]) {
      await size(w, h); const s = await p.evaluate(() => { const l = document.querySelector('.pages'), b = [...document.querySelectorAll('nav button')].at(-1).getBoundingClientRect(), by = document.querySelector('nav .by').getBoundingClientRect(), n = document.querySelector('nav').getBoundingClientRect(); return { roll: l.scrollHeight - l.clientHeight, end: b.bottom <= by.top + 1 && by.bottom <= n.bottom, wide: l.scrollWidth > l.clientWidth } })
      assert.deepEqual(s, { roll: 0, end: true, wide: false }, `menu ở ${w}x${h}`)
    }
    await snap('n1-menu-nho'); await p.getByRole('button', { name: 'Thu gọn menu' }).click(); await snap('n2-menu-thu-gon'); await p.getByRole('button', { name: 'Mở rộng menu' }).click(); await size(1440, 900)
    await cfg('Chấm điểm tự động'); await main.getByText('Phần này đang khóa').waitFor(); await snap('n3-cham-diem'); await cfg('Thông báo'); await snap('n4-thong-bao')
  })

  await step('từ khóa đang lên hai cột', async () => {
    await nav('Dành cho bạn'); await btn('Làm mới').click(); const hot = part('Từ khóa đang lên'), li = hot.locator('.hot>li'); await hot.getByText('từ thử 5').waitFor(); await part('Video đang nhiều view').locator('.cards li').nth(7).waitFor()
    const at = await rects(li); assert.equal(at.length, 6); assert.equal(new Set(at.map(r => r.x)).size, 2, 'hai cột'); assert.equal(new Set(at.map(r => r.h)).size, 1); await snap('n5-hai-cot')
    await size(900, 600); { const l = await rects(li); assert.equal(l.length, 6); assert.equal(new Set(l.map(r => r.x)).size, 2, 'cửa sổ nhỏ vẫn hai cột'); assert.equal(new Set(l.map(r => r.h)).size, 1) } await snap('n6-hai-cot-nho'); await size(1440, 900); await tone('dark'); await snap('n7-hai-cot-toi'); await tone('light')
    await li.first().getByRole('button', { name: 'Tìm', exact: true }).click(); await p.waitForTimeout(300); assert.equal(await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).inputValue(), 'từ thử 9')
  })

  await step('thẻ video cao bằng nhau', async () => {
    await nav('Dành cho bạn'); const cards = part('Video đang nhiều view').locator('.cards>li'); await cards.nth(7).waitFor()
    for (const w of [1440, 1320, 900]) {
      await size(w, 900); const l = await cards.evaluateAll(a => a.map(c => { const top = s => Math.round(c.querySelector(s)?.getBoundingClientRect().top ?? -1), b = c.getBoundingClientRect(); return { y: Math.round(b.top), h: Math.round(b.height), facts: Math.round(c.querySelector('.facts').getBoundingClientRect().height), at: top('.facts') } }).filter(c => c.h))
      assert.equal(new Set(l.map(c => c.facts)).size, 1, `dòng số liệu cao bằng nhau ở ${w}: ${l.map(c => c.facts)}`); for (const y of new Set(l.map(c => c.y))) { const row = l.filter(c => c.y === y); assert.equal(new Set(row.map(c => c.h)).size, 1, 'thẻ cùng hàng cao bằng nhau') }
    }
    await size(1440, 900); await cards.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await snap('n8-the-video')
  })

  await step('soi kênh lúc chưa soi', async () => {
    await nav('Soi kênh'); await main.getByText('Dán link kênh ở trên').or(main.locator('.kcards')).first().waitFor(); await snap('n9-soi-kenh-trong')
    const back = main.locator('.head').getByRole('button', { name: 'Kênh vừa soi' }), look = part('Kênh vừa soi').locator('.kcards>li'), mine = part('Kênh theo dõi').locator('.kcards>li'), open = async l => { await main.getByRole('textbox', { name: 'Link kênh', exact: true }).fill(l); await main.locator('form').getByRole('button', { name: 'Soi kênh' }).click(); await main.locator('.profile').waitFor(); return main.locator('.profile h2').innerText() }
    const one = await open('youtube.com/@mau001'); await main.getByRole('button', { name: 'Theo dõi kênh' }).click(); await toast.getByText('Đã theo dõi').waitFor(); await back.click(); const two = await open('youtube.com/@mau002'); await back.click(); await look.nth(1).waitFor()
    assert.deepEqual(await look.locator('.title').allInnerTexts(), [two, one], 'kênh vừa soi sau cùng đứng đầu'); assert.deepEqual(await mine.locator('.title').allInnerTexts(), [one]); await snap('n10-soi-kenh'); await size(900, 600); await snap('n11-soi-kenh-nho'); await size(1440, 900)
    await look.first().getByRole('button', { name: `Bỏ khỏi danh sách: ${two}` }).click(); await look.nth(1).waitFor({ state: 'detached' }); assert.deepEqual(await look.locator('.title').allInnerTexts(), [one])
    await mine.first().locator('.title').click(); await main.locator('.profile').waitFor(); assert.equal(await main.locator('.profile h2').innerText(), one); await snap('n18-dang-soi')
    await nav('Từ khóa'); await nav('Soi kênh'); assert.equal(await main.locator('.profile h2').innerText(), one, 'đi trang khác rồi quay lại vẫn còn kênh đang xem')
  })

  await step('Ctrl+K', async () => {
    await nav('Tìm ngách'); await key('Control+k'); await hits.nth(13).waitFor(); assert.equal(await hits.count(), 14, 'chưa gõ thì hiện đủ các trang'); await snap('n12-di-nhanh'); const type = async t => { await jump.getByRole('combobox').fill(t); await p.waitForTimeout(150) }
    await key('Control+k'); await jump.waitFor({ state: 'detached' }); await p.getByRole('button', { name: /Đi nhanh tới/ }).click(); await jump.waitFor()
    await type('so nuoc'); assert.match(await hits.first().innerText(), /So nước/); await key('Enter'); await jump.waitFor({ state: 'detached' }); assert.equal(await title(), 'So nước')
    await key('Control+k'); await type('du lieu'); await key('Enter'); await p.waitForTimeout(300); assert.equal(await main.locator('h2.part').innerText(), 'Dữ liệu')
    await key('Control+k'); await type('ngach'); await key('ArrowDown'); assert.equal(await jump.locator('[aria-selected=true]').getAttribute('id'), 'jump-1'); await key('ArrowUp'); await key('ArrowUp'); assert.match(await jump.locator('[aria-selected=true]').innerText(), /vào ô tìm/); await tone('dark'); await snap('n13-di-nhanh-toi'); await tone('light')
    await type('lâu đài cổ'); await key('Enter'); await p.waitForTimeout(300); assert.equal(await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).inputValue(), 'lâu đài cổ')
    // Ngách, ý tưởng và kênh của mình
    await scan(); const row = main.locator('tbody:visible tr, .cards:visible>li').first(); await row.getByRole('button', { name: /^Lưu/ }).first().click(); await box.getByLabel('Tên ngách mới').fill('Đế chế La Mã'); await box.getByRole('button', { name: 'Lưu', exact: true }).click(); await box.waitFor({ state: 'detached' })
    await nav('Ý tưởng video'); await main.getByRole('textbox').first().fill('Vì sao cầu La Mã đứng vững'); await key('Enter'); await main.getByText('Vì sao cầu La Mã đứng vững').first().waitFor(); await key('Escape'); await p.waitForTimeout(400)
    await nav('Dành cho bạn'); await key('Control+k'); await type('la ma'); await hits.nth(2).waitFor(); assert.match(await hits.allInnerTexts().then(l => l.join('|')), /Đế chế La Mã[\s\S]*Ngách[\s\S]*Vì sao cầu La Mã đứng vững[\s\S]*Ý tưởng/); await snap('n14-di-nhanh-cua-minh')
    await type('de che'); await key('Enter'); await p.waitForTimeout(400); assert.equal(await title(), 'Ngách đã lưu'); await main.getByText('Đế chế La Mã').first().waitFor()
    await key('Control+k'); await type('cau la ma'); await key('Enter'); await box.waitFor(); await snap('n15-mo-y-tuong'); await key('Control+k'); await p.waitForTimeout(300); assert.equal(await jump.count(), 0, 'đang mở hộp khác thì Ctrl+K đứng yên'); await key('Escape'); await box.waitFor({ state: 'detached' })
    await size(900, 600); await key('Control+k'); await snap('n16-di-nhanh-nho'); await key('Escape'); await jump.waitFor({ state: 'detached' }); await size(1440, 900)
  })

  await step('Ctrl+F', async () => {
    const focus = () => p.evaluate(() => { const e = document.activeElement; return e?.matches('[data-find]') && e.checkVisibility() ? e.selectionEnd - e.selectionStart : 'không' })
    await nav('Tìm ngách'); if (!await main.locator('.results:visible').count()) await scan(); await key('Control+f'); assert.equal(await focus(), 0); await p.keyboard.type('the'); await main.evaluate(e => e.focus?.()); await key('Tab'); await key('Control+f'); assert.equal(await focus(), 3, 'bấm lại thì bôi đen chữ cũ để gõ đè'); await p.keyboard.type('a'); await snap('n17-ctrl-f'); await key('Control+f'); await key('Backspace')
    await nav('Từ khóa'); await key('Control+f'); assert.equal(await focus(), 0); await nav('Thử ảnh bìa'); await key('Control+f'); assert.equal(await focus(), 0)
    await nav('Ý tưởng video'); await key('Control+f'); await toast.getByText('Trang này không có ô lọc').waitFor()
    await nav('Dành cho bạn'); await p.locator('.locate:visible').click(); await p.locator('#chon-xem button').click(); await box.waitFor(); await key('Control+f'); assert.equal(await focus(), 0, 'trong hộp chọn thể loại'); await key('Escape')
  })
  assert.deepEqual(bad, [])
}
