// Hiệu ứng chuyển động và công tắc của nó. Chạy riêng: node tests/e2e.mjs --hieu-ung
import assert from 'node:assert/strict'

export async function motion({ app, p, shot, nav, cfg }) {
  const main = p.locator('main:not([inert])'), dialog = p.locator('dialog'), region = n => p.getByRole('region', { name: n }), cards = region('Video đang nhiều view').locator('.cards > li'), topics = p.locator('#chon-xem button')
  /** Ghi lại mọi chuyển động chạy trong lúc làm f. Bỏ con trỏ nhấp nháy và khung chờ vì chúng lặp mãi. */
  const during = async (f, wait = 450) => {
    await p.evaluate(() => { const seen = window.seen = new Map(), tall = new Map(), look = () => { if (window.seen !== seen) return
      for (const a of document.getAnimations()) { const t = a.effect.getTiming(), e = a.effect.target; if (t.iterations === Infinity) continue; const k = `${e.closest('.leaving') ? 'leaving ' : ''}${e.tagName.toLowerCase()}${e.className ? '.' + String(e.className).split(' ')[0] : ''}${a.effect.pseudoElement ?? ''} ${a.animationName ?? a.transitionProperty ?? 'js'}`; seen.set(k, Math.max(seen.get(k) ?? 0, t.duration)) }
      for (const s of document.querySelectorAll('select')) { const o = +getComputedStyle(s, '::picker(select)').opacity; if (o > 0 && o < 1) seen.set('danh sách của ô chọn', 0) }
      for (const d of document.querySelectorAll('details')) { const h = tall.get(d) ?? new Set(); tall.set(d, h.add(Math.round(d.offsetHeight))); if (h.size > 2) seen.set('ô mở ra', 0) } // trình duyệt không liệt kê chuyển động của hai phần này
      if (document.querySelector('.leaving')) seen.set('có hộp đang đóng', 0); requestAnimationFrame(look) }; look() })
    await f(); await p.waitForTimeout(wait); return p.evaluate(() => { const l = [...window.seen]; window.seen = null; return l })
  }
  const has = (l, re, what) => assert.ok(l.some(([k]) => re.test(k)), `${what}: thiếu ${re}, có ${JSON.stringify(l)}`), still = () => p.waitForFunction(() => document.getAnimations().every(a => a.effect.getTiming().iterations === Infinity))
  const quick = l => assert.deepEqual(l.filter(([, ms]) => ms > 300), [], 'mỗi chuyển động không quá 0,3 giây')
  const bar = () => p.evaluate(() => { const b = document.querySelector('nav [aria-current]'), s = getComputedStyle(b, '::before'); return [b.getAttribute('aria-label'), s.translate] })
  await cards.nth(7).waitFor(); await still()

  // Chuyển trang: nội dung trượt lên, vạch xanh trượt theo, rồi đứng yên hẳn
  let l = await during(() => nav('Từ khóa')); quick(l); has(l, /^(div|section|p|h1)\S* rise$/, 'trang'); has(l, /^button::before js$/, 'vạch xanh'); await still(); assert.deepEqual(await bar(), ['Từ khóa', 'none'])
  assert.deepEqual(await main.evaluate(m => [...m.children].filter(e => e.checkVisibility()).map(e => [getComputedStyle(e).opacity, getComputedStyle(e).translate]).filter(([o, t]) => o !== '1' || t !== 'none')), [])
  // Trang giữ sẵn cũng trượt lên khi quay lại; chỉ mấy thẻ đầu nối nhau, phần xa bên dưới có ngay
  l = await during(async () => { await nav('Dành cho bạn'); await p.waitForFunction(() => document.querySelector('.cards > li')?.getAnimations().length) ; const d = await cards.evaluateAll(l => l.map(e => e.getAnimations().find(a => a.animationName === 'rise')?.effect.getTiming().delay)); assert.ok(d[0] === 0 && d[1] > d[0] && d[4] > d[1], 'thẻ nối nhau: ' + d); assert.ok(Math.max(...d.filter(x => x !== undefined)) <= 200, 'thẻ cuối không phải chờ lâu: ' + d) }); quick(l); has(l, /^li\S* rise$/, 'thẻ')
  await still(); await region('Video đang nhiều view').getByRole('button', { name: /^Xem tất cả/ }).click(); await main.locator('.cards > li').nth(27).waitFor(); assert.equal(await main.locator('.cards > li').nth(27).evaluate(e => e.getAnimations().length), 0); await p.getByRole('button', { name: 'Quay lại' }).click(); await cards.nth(7).waitFor()
  // Bấm liên tiếp không phải chờ: trang cuối cùng được bấm là trang hiện ra, vạch xanh nằm đúng chỗ
  await p.evaluate(async names => { for (const n of names) { document.querySelector(`nav button[aria-label="${n}"]`).click(); await new Promise(r => setTimeout(r, 40)) } }, ['So nước', 'Ý tưởng video', 'Tìm ngách', 'Cài đặt', 'Từ khóa', 'Ngách đã lưu']); await main.getByLabel('Tên ngách mới').waitFor(); await still(); assert.deepEqual(await bar(), ['Ngách đã lưu', 'none'])
  await p.evaluate(() => { for (const n of ['Soi kênh', 'Dành cho bạn']) document.querySelector(`nav button[aria-label="${n}"]`).click() }); await still(); assert.deepEqual(await bar(), ['Dành cho bạn', 'none']); await shot('u0-sau-khi-chuyen-nhanh')

  // Nút lún khi bấm và trở lại khi thả; dòng dài thì không lún
  const press = async b => { await b.hover(); await p.mouse.down(); await p.waitForTimeout(260); const s = await b.evaluate(e => getComputedStyle(e).scale); await p.mouse.move(2, 500); await p.mouse.up(); await p.waitForTimeout(260); return [s, await b.evaluate(e => getComputedStyle(e).scale)] }
  assert.deepEqual(await press(p.getByRole('button', { name: 'Làm mới' })), ['0.97', 'none']); assert.deepEqual(await press(p.locator('nav').getByRole('button', { name: 'Từ khóa', exact: true })), ['none', 'none'])
  l = await during(() => p.getByRole('button', { name: 'Làm mới' }).hover()); has(l, /^button\S* background-color$/, 'rê chuột vào nút'); quick(l)
  // Thẻ nhích lên khi rê chuột, đứng yên kể cả khi con trỏ nằm sát mép dưới
  const first = cards.first(); await first.hover(); await p.waitForTimeout(250); assert.equal(await first.evaluate(e => getComputedStyle(e).translate), '0px -2px')
  { await p.mouse.move(2, 500); await p.waitForTimeout(250); const b = await first.boundingBox(), y = b.y + b.height - 1; await p.mouse.move(b.x + 60, y); const seen = []; for (let i = 0; i < 8; i++) { await p.waitForTimeout(60); seen.push(await first.evaluate(e => e.matches(':hover'))) } assert.ok(seen.every(Boolean), 'thẻ không được giật ở mép dưới: ' + seen) } await p.mouse.move(2, 500)

  // Hộp: mở có nền tối dần, đóng nhanh hơn mở; đang đóng thì phía sau đã bấm được, và con trỏ về nút vừa bấm
  l = await during(() => topics.click()); quick(l); has(l, /^dialog\S* pop$/, 'hộp'); has(l, /^dialog\S*::backdrop fade$/, 'nền tối'); const open = Math.max(...l.filter(([k]) => /pop$/.test(k)).map(([, ms]) => ms))
  await shot('u1-hop'); l = await during(() => p.keyboard.press('Escape')); has(l, /^leaving dialog\S* js$/, 'đóng hộp'); assert.ok(Math.max(...l.filter(([k]) => /^leaving/.test(k)).map(([, ms]) => ms)) < open); assert.equal(await dialog.count(), 0); assert.equal(await p.locator('.leaving').count(), 0); assert.ok(await topics.evaluate(e => e === document.activeElement))
  await p.locator('.locate:visible').click(); await topics.click(); await still(); const size = await dialog.evaluate(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) })
  const gone = await p.evaluate(async () => { const d = document.querySelector('dialog'), b = d.getBoundingClientRect(), mid = [b.x + b.width / 2, b.y + b.height / 2]; d.dispatchEvent(new Event('cancel', { cancelable: true })); await new Promise(r => setTimeout(r, 0)); const g = document.querySelector('.leaving dialog'), hit = document.elementFromPoint(...mid); for (const a of g.getAnimations()) a.currentTime = 0; const r = g.getBoundingClientRect(); return { size: [r.x, r.y, r.width, r.height].map(Math.round), behind: !hit.closest('.leaving'), silent: !!g.closest('[inert][aria-hidden=true]') } })
  assert.deepEqual(gone, { size, behind: true, silent: true }); await p.waitForTimeout(300); assert.equal(await dialog.count(), 0)
  // Mở lại ngay khi hộp cũ còn đang mờ đi
  await p.locator('.locate:visible').click(); await topics.click(); await p.evaluate(() => { document.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true })); setTimeout(() => [...document.querySelectorAll('main button')].find(b => b.textContent.includes('Thể loại')).click(), 20) }); await p.waitForTimeout(500); assert.equal(await dialog.count(), 1); assert.ok(await dialog.evaluate(e => e.matches(':modal'))); await p.getByLabel('Tìm thể loại').fill('nhạc'); await p.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' })

  // Khung xem ảnh và video: hiện dần, đóng thì trình phát dừng ngay chứ không chạy tiếp lúc mờ đi
  const view = p.locator('dialog.viewer'); await cards.first().locator('.shot').hover(); l = await during(() => cards.first().getByRole('button', { name: /^Xem ảnh bìa/ }).click()); quick(l); has(l, /^dialog\.viewer fade$/, 'khung xem'); await view.getByRole('button', { name: 'Đóng', exact: true }).waitFor(); await shot('u2-khung-xem'); l = await during(() => p.keyboard.press('Escape')); has(l, /^leaving dialog\.viewer js$/, 'đóng khung xem'); assert.equal(await dialog.count(), 0)

  // Menu ba chấm: trượt xuống, chọn xong thì mờ đi, đóng bằng cách bấm ra ngoài cũng vậy
  const dots = cards.first().getByRole('button', { name: /^Thao tác/ }), menu = p.locator('.menu'); l = await during(() => dots.click()); quick(l); has(l, /^div\.menu (opacity|translate)$/, 'menu'); assert.equal(await menu.evaluate(e => getComputedStyle(e).opacity), '1'); await shot('u3-menu')
  l = await during(() => p.mouse.click(400, 12)); has(l, /^div\.menu (opacity|translate)$/, 'đóng menu'); assert.equal(await menu.count(), 0); assert.equal(await dots.getAttribute('aria-expanded'), 'false')
  await dots.click(); await p.keyboard.press('Escape'); await p.waitForTimeout(220); await dots.click(); await p.waitForTimeout(400); assert.equal(await menu.count(), 1, 'mở lại ngay sau khi đóng'); assert.equal(await menu.evaluate(e => e.matches(':popover-open')), true); await p.keyboard.press('Escape'); await menu.waitFor({ state: 'detached' })
  // Bấm đúng lúc trang vừa cuộn xong thì menu vẫn mở; cuộn tiếp khi menu đang mở thì menu đóng
  await p.waitForTimeout(220); await first.evaluate(li => { const m = li.closest('main'), b = li.querySelector('.dots'); m.scrollTop += 60; b.click() }); await p.waitForTimeout(300); assert.equal(await menu.count(), 1, 'menu không được tự đóng vì lần cuộn trước'); await main.evaluate(m => { m.scrollTop -= 60 }); await menu.waitFor({ state: 'detached' })
  // Chọn xong một mục rồi bấm lại ngay thì menu mở lại, với chữ mới; bảng cũ đang mờ đi thì không đổi chữ
  await dots.click(); const said = await p.evaluate(async () => { const pause = ms => new Promise(r => setTimeout(r, ms)), rows = () => document.querySelector('.menu')?.innerText ?? '', b = document.querySelector('.dots[aria-expanded=true]'); [...document.querySelectorAll('.menu button')].find(x => x.innerText.includes('Theo dõi kênh này')).click(); await pause(60); const fading = rows(); await pause(90); b.click(); await pause(60); return { fading: fading.includes('Theo dõi kênh này') && !fading.includes('Bỏ theo dõi'), open: b.getAttribute('aria-expanded'), again: rows().includes('Bỏ theo dõi kênh này') } })
  assert.deepEqual(said, { fading: true, open: 'true', again: true }); await menu.getByRole('menuitem', { name: 'Bỏ theo dõi kênh này' }).click(); await menu.waitFor({ state: 'detached' })
  // Ô chọn: danh sách trượt xuống, chọn xong thì giá trị đổi ngay
  await cfg('Chung'); const start = main.getByLabel('Trang hiện ra đầu tiên'); l = await during(() => start.click()); quick(l); has(l, /^danh sách của ô chọn$/, 'ô chọn'); await shot('u4-o-chon'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); assert.equal(await start.evaluate(e => e.matches(':open')), false)
  // Thông báo góc màn hình: trượt lên, đóng thì mờ đi
  await cfg('Thông báo'); l = await during(() => main.getByRole('button', { name: 'Gửi thử một thông báo' }).click()); has(l, /^p\S* rise$/, 'thông báo'); quick(l); l = await during(() => p.locator('.toast').getByRole('button', { name: 'Đóng thông báo' }).click()); has(l, /^p\S* sink$/, 'thông báo mờ đi'); assert.equal(await p.locator('.toast p').count(), 0)

  // Ô mở ra được: cao dần, dòng bên dưới trượt theo, đóng lại cũng vậy
  await cfg('API key'); await still(); const card = main.locator('.opt-more').nth(1), next = main.locator('.opt-more').nth(2), top = () => next.evaluate(e => e.getBoundingClientRect().top), before = await top()
  const path = await card.evaluate(async e => { const n = e.nextElementSibling, y = []; e.querySelector('summary').click(); for (let i = 0; i < 24; i++) { await new Promise(requestAnimationFrame); y.push(Math.round(n.getBoundingClientRect().top)) } return y }), end = await top(); assert.ok(end > before + 100); assert.ok(new Set(path.filter(y => y > before + 1 && y < end - 1)).size >= 3, 'phải mở dần: ' + path); assert.deepEqual(path, [...path].sort((a, b) => a - b))
  await still(); assert.equal(await card.evaluate(e => e.scrollHeight <= e.clientHeight + 2), true); l = await during(() => card.locator('summary').click()); has(l, /^ô mở ra$/, 'đóng ô'); quick(l); assert.equal(await top(), before)

  // Tắt công tắc: mọi thứ hiện ra ngay, không còn chuyển động nào
  await cfg('Chung'); const sw = main.getByRole('switch', { name: 'Hiệu ứng chuyển động' }); assert.ok(await sw.isChecked()); await sw.scrollIntoViewIfNeeded(); await shot('u5-cong-tac'); await sw.click(); assert.equal(await sw.isChecked(), false); await p.waitForTimeout(300)
  const tour = async () => { await nav('Dành cho bạn'); await cards.nth(7).waitFor(); await cards.first().hover(); await p.locator('.locate:visible').click(); await topics.click(); await dialog.waitFor(); await p.keyboard.press('Escape'); await dots.click(); await menu.waitFor(); await p.keyboard.press('Escape'); await cards.first().locator('.shot').hover(); await cards.first().getByRole('button', { name: /^Xem ảnh bìa/ }).click(); await view.waitFor(); await p.keyboard.press('Escape')
    await cfg('API key'); await card.locator('summary').click(); await card.locator('summary').click(); await cfg('Thông báo'); await main.getByRole('button', { name: 'Gửi thử một thông báo' }).click(); await p.locator('.toast').getByRole('button', { name: 'Đóng thông báo' }).click(); await cfg('Chung'); await start.click(); await p.keyboard.press('Escape') }
  assert.deepEqual(await during(tour), [], 'đã tắt thì không được còn chuyển động')
  // Tải lại trang vẫn nhớ; bật lại thì chạy ngay
  await p.reload(); await cards.nth(7).waitFor(); assert.deepEqual(await during(tour), []); assert.equal(await sw.isChecked(), false); await sw.click(); await p.waitForTimeout(300); has(await during(() => nav('Dành cho bạn')), / rise$/, 'bật lại')
  // Windows tắt hiệu ứng thì app cũng tắt, dù công tắc đang bật; Windows bật lại thì app chạy lại
  await p.emulateMedia({ reducedMotion: 'reduce' }); assert.deepEqual(await during(tour), []); assert.ok(await sw.isChecked()); await p.emulateMedia({ reducedMotion: 'no-preference' }); has(await during(() => nav('Dành cho bạn')), / rise$/, 'Windows bật lại'); await p.emulateMedia({ reducedMotion: null })
}
