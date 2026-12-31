// Phần Chia nhỏ ngách của bài chạy thử. Chạy riêng: node tests/e2e.mjs --chia-nho
import assert from 'node:assert/strict'
import { hold, putKey, talk } from './e2e-ai.mjs'

/** Câu trả lời giả của Gemini cho từ finance. Các từ khác thì sinh theo tên. */
const FINANCE = [
  ['Trả nợ', 'Người nợ thẻ, lương không dư', [['how to pay off debt on low income', 'trả nợ khi lương thấp'], ['debt snowball vs avalanche explained', 'trả món nhỏ trước hay lãi cao trước'], ['credit card debt payoff plan', 'kế hoạch trả hết nợ thẻ'], ['should i consolidate my debt', 'có nên gộp nợ không'], ['paying off 50k in debt story', 'chuyện trả hết 50 nghìn đô'], ['how to deal with debt collectors', 'đối phó với bên đòi nợ']]],
  ['Sống bằng lương thấp', 'Người mới đi làm, thuê nhà', [['how to live on 2000 a month', 'sống với 2.000 đô mỗi tháng'], ['how to stop living paycheck to paycheck', 'thoát cảnh hết lương trước tháng'], ['budgeting for beginners step by step', 'lập ngân sách cho người mới']]],
  ['Nghỉ hưu muộn', 'Người trên 50 tuổi, chưa để dành nhiều', [['retiring at 60 with no savings', 'nghỉ hưu ở tuổi 60 mà chưa có tiền'], ['how much do i need to retire at 62', 'cần bao nhiêu để nghỉ ở tuổi 62']]],
  ['Các vụ sụp đổ tài chính', 'Người thích phim tài liệu', [['2008 financial crisis explained simply', 'giải thích khủng hoảng 2008'], ['how enron collapsed documentary', 'Enron sụp đổ ra sao']]],
  ['Tâm lý tiêu tiền', 'Người hay mua rồi hối hận', [['why you can not stop spending money', 'vì sao không ngừng tiêu tiền'], ['habits that keep you poor', 'thói quen giữ bạn ở mức nghèo']]],
  ['Điểm tín dụng', 'Người bị từ chối vay', [['how to fix bad credit fast', 'sửa điểm tín dụng xấu'], ['why did my credit score drop', 'vì sao điểm tín dụng giảm']]],
  ['Tiền của cặp đôi', 'Cặp đôi sắp cưới hoặc mới cưới', [['should couples share bank accounts', 'vợ chồng có nên chung tài khoản'], ['how to talk about money with partner', 'nói chuyện tiền với người yêu']]],
  ['Đầu tư với ít tiền', 'Người chỉ dư vài đô mỗi tuần', [['how to invest with 100 dollars', 'đầu tư với 100 đô'], ['index funds for beginners explained', 'quỹ chỉ số cho người mới']]],
].map(([name, who, l]) => ({ name, who, phrases: l.map(([text, vi]) => ({ text, vi })) }))

export async function splitting({ app, p, shot, nav }) {
  const main = p.locator('main:not([inert])'), word = main.getByRole('textbox', { name: 'Từ khóa', exact: true }), open = main.getByRole('button', { name: 'Chia nhỏ', exact: true }), box = p.getByRole('dialog', { name: 'Chia nhỏ ngách' })
  const list = box.getByRole('group', { name: 'Ngách nhỏ' }), items = list.locator('.cat'), phrases = box.locator('.phrase'), trail = box.getByRole('navigation', { name: 'Cấp đang mở' }), asked = () => app.evaluate(() => globalThis.chia), mode = m => app.evaluate((_e, m) => { globalThis.chiaMode = m }, m)
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(350) }
  // Hộp nằm gọn trong cửa sổ, không tràn ngang, hàng nút dưới cùng luôn thấy
  const fits = async where => { assert.deepEqual(await box.evaluate(d => { const b = d.getBoundingClientRect(), f = d.querySelector('.acts').getBoundingClientRect(); return [b.top < 0 && 'cao quá', b.bottom > innerHeight && 'tràn dưới', f.bottom > b.bottom && 'mất hàng nút', d.scrollHeight > d.clientHeight + 1 && 'phải cuộn cả hộp', ...[...d.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && !e.matches('.sr,select,input')).map(e => 'tràn ngang ' + e.className)].filter(Boolean) }), [], where) }
  await talk(app); await app.evaluate(({ net }, finance) => { const real = net.fetch; globalThis.chia = []; globalThis.chiaMode = 'ok'; net.fetch = async (u, o) => { const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o)
    if (url.includes('/models?')) return new Response('{"models":[]}'); const ask = JSON.parse(o.body).input[0].text; globalThis.chia.push(ask); await new Promise(r => setTimeout(r, ask.includes('>history<') ? 2500 : 600)); if (globalThis.chiaMode === 'het') return new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'x' } }), { status: 429 })
    const path = /<chu_de>(.*)<\/chu_de>/.exec(ask)[1], leaf = path.split(' › ').at(-1), again = ask.includes('Đã có các ngách này'), tag = again ? 'thêm ' : ''
    const branches = path === 'finance' && !again ? finance : Array.from({ length: again ? 3 : 8 }, (_, i) => ({ name: `${leaf}: nhánh ${tag}${i + 1}`, who: `Người xem nhánh ${tag}${i + 1}`, phrases: Array.from({ length: 6 }, (_, k) => ({ text: `${leaf} ${tag}detailed phrase ${i + 1}${k + 1}`.toLowerCase(), vi: `nghĩa của cụm ${i + 1}${k + 1}` })) }))
    return globalThis.say('gemini', JSON.stringify({ branches })) } }, FINANCE)

  // Chưa có key: hộp chỉ đường tới chỗ thêm key, không hỏi ai
  await nav('Tìm ngách'); await word.fill('finance'); await shot('c0-nut-chia-nho'); await open.click(); await box.getByText('Cần một key AI để chia nhỏ').waitFor(); assert.equal((await asked()).length, 0); await fits('chưa có key'); await shot('c1-chua-co-key')
  await box.getByRole('button', { name: 'Thêm key Gemini' }).click(); await box.waitFor({ state: 'detached' }); await putKey(p, 'Gemini', 'AQ.khoa-gemini-gia-de-kiem-tra-0000'); await p.getByText('Đã lưu key.').waitFor()

  // Bấm Chia nhỏ là hỏi ngay, chỉ gửi từ khóa và nước
  await nav('Tìm ngách'); assert.equal(await word.inputValue(), 'finance'); await open.click(); await box.getByText('Gemini đang chia nhỏ "finance"').waitFor(); assert.ok(await box.locator('.blank').count() === 2, 'khung chờ ở cả hai cột'); await fits('đang hỏi'); await shot('c2-dang-hoi')
  // Gemini viết tới đâu hiện tới đó: ngách và cụm đã xong thì chọn được ngay, thứ đang viết dở thì chưa
  await hold(app, .22); await phrases.nth(1).waitFor(); await p.waitForTimeout(300); const some = await items.count(); assert.ok(some >= 1 && some < 4, 'ngách phải hiện dần: ' + some); assert.equal(await list.locator('.cat').last().locator('.typing').count(), 1); const last = phrases.last(); if (some === 1) assert.ok(await last.getByRole('checkbox').isDisabled(), 'cụm viết dở chưa chọn được'); assert.equal(await box.locator('.blank').count(), 0); await phrases.nth(0).click(); await fits('đang viết'); await shot('c2-dang-viet')
  await hold(app, .6); await items.nth(3).waitFor(); await p.waitForTimeout(300); assert.ok(await items.count() < 8); assert.equal(await list.locator('.cat[aria-pressed=true]').innerText().then(t => t.trim()), 'Trả nợ', 'đang đọc ngách nào thì ở yên ngách đó'); assert.equal(await phrases.count(), 6); await list.getByRole('button', { name: /Sống bằng lương thấp/ }).click(); assert.equal(await phrases.count(), 3); await fits('viết được nửa'); await shot('c2-nua-chung')
  await hold(app, null); await items.nth(7).waitFor(); await list.locator('.typing').waitFor({ state: 'detached' }); assert.equal(await list.locator('.cat[aria-pressed=true]').innerText().then(t => t.trim()), 'Sống bằng lương thấp', 'viết xong không tự nhảy chỗ'); await list.getByRole('button', { name: /^Trả nợ/ }).click(); assert.ok(await phrases.nth(0).getByRole('checkbox').isChecked(), 'cụm chọn lúc đang viết vẫn còn'); await phrases.nth(0).click()
  assert.equal((await asked()).length, 1); assert.match((await asked())[0], /^<chu_de>finance<\/chu_de>\n\nTiếng của phrases: en, như người xem ở Mỹ\.$/); assert.equal(await phrases.count(), 6); await box.getByText('trả nợ khi lương thấp').waitFor(); await fits('có kết quả'); assert.equal(await box.locator('.join').evaluate(f => new Set([...f.children].map(e => Math.round(e.getBoundingClientRect().top))).size), 1, 'ô nhập, ô nước và nút nằm một hàng'); assert.ok(await list.locator('.more-cat').evaluate(e => e.lastElementChild.getBoundingClientRect().left - e.firstElementChild.getBoundingClientRect().right < 12), 'dấu cộng sát chữ')

  // Chọn cụm ở nhiều ngách, chuyển ngách không mất phần đã chọn
  const go = box.getByRole('button', { name: /^Quét/ }); assert.ok(await go.isDisabled()); await phrases.nth(0).click(); await phrases.nth(1).click(); await list.getByRole('button', { name: /Nghỉ hưu muộn/ }).click(); assert.equal(await phrases.count(), 2); await phrases.nth(0).click(); await box.getByRole('button', { name: 'Quét 3 từ đã chọn' }).waitFor()
  await list.getByRole('button', { name: /^Trả nợ/ }).click(); assert.ok(await phrases.nth(0).getByRole('checkbox').isChecked()); await shot('c3-da-chon'); await box.getByRole('button', { name: 'Bỏ debt snowball vs avalanche explained' }).click(); assert.equal(await phrases.nth(1).getByRole('checkbox').isChecked(), false); await box.getByRole('button', { name: 'Quét 2 từ đã chọn' }).waitFor()

  // Đi sâu một cấp rồi quay lại, cấp đã mở không hỏi lại
  await box.getByRole('button', { name: 'Chia nhỏ tiếp' }).click(); await list.getByText('Trả nợ: nhánh 8').waitFor(); assert.match((await asked())[1], /<chu_de>finance › Trả nợ<\/chu_de>/); assert.equal(await trail.innerText().then(t => t.replace(/[^\p{L}\s]/gu, '').replace(/\s+/g, ' ').trim()), 'finance Trả nợ'); await box.getByRole('button', { name: 'Chọn hết' }).click(); await box.getByRole('button', { name: 'Quét 8 từ đã chọn' }).waitFor(); await fits('chọn nhiều'); await shot('c4-cap-hai'); await box.getByRole('button', { name: 'Bỏ chọn hết' }).click(); await box.getByRole('button', { name: 'Quét 2 từ đã chọn' }).waitFor()
  await trail.getByRole('button', { name: 'finance' }).click(); await list.getByText('Tâm lý tiêu tiền').waitFor(); assert.equal((await asked()).length, 2)

  // Xin thêm ngách: nối vào cuối và mở ngách mới đầu tiên. Hết lượt thì báo ngay trong hộp, phần cũ còn nguyên
  await box.getByRole('button', { name: 'Thêm ngách khác' }).click(); await list.getByText('finance: nhánh thêm 3').waitFor(); assert.match((await asked())[2], /- Trả nợ\n/); assert.equal(await list.locator('.cat[aria-pressed=true]').innerText().then(t => t.trim()), 'finance: nhánh thêm 1')
  await mode('het'); await box.getByRole('button', { name: 'Thêm ngách khác' }).click(); await box.getByRole('alert').getByText('hết lượt của hôm nay').waitFor(); await list.getByText('Tâm lý tiêu tiền').waitFor(); await fits('báo lỗi'); await shot('c5-het-luot'); await mode('ok')

  // Lưu từ khóa rồi quét: nhiều từ thì vào Danh sách chờ
  await box.getByRole('button', { name: 'Lưu từ khóa' }).click(); await box.getByText('Đã lưu 2 từ khóa').waitFor(); await box.getByRole('button', { name: 'Lưu từ khóa' }).click(); await box.getByText('Các từ này đã lưu từ trước').waitFor()
  await box.getByRole('button', { name: 'Quét 2 từ đã chọn' }).click(); await box.waitFor({ state: 'detached' }); await main.getByRole('heading', { name: 'Danh sách chờ quét' }).waitFor(); await main.locator('.keys:visible tbody').getByText('retiring at 60 with no savings').waitFor(); assert.equal(await main.locator('.keys:visible tbody tr').count(), 2)
  await nav('Từ khóa'); await main.getByRole('button', { name: /^Đã lưu/ }).click(); await main.locator('.keys:visible tbody').getByText('how to pay off debt on low income').waitFor()

  // Một từ thì quét luôn tại chỗ. Mở lại hộp vẫn ở cây finance, và có thêm chữ thật từ lần quét
  await nav('Tìm ngách'); await open.click(); await items.nth(7).waitFor(); await list.getByRole('button', { name: /Điểm tín dụng/ }).click(); await phrases.nth(0).click(); await box.getByRole('button', { name: 'Quét 1 từ đã chọn' }).click(); await box.waitFor({ state: 'detached' }); await main.getByText('Kết quả của: how to fix bad credit fast').waitFor(); assert.equal(await word.inputValue(), 'how to fix bad credit fast')
  const before = (await asked()).length; await open.click(); await list.getByText('Điểm tín dụng').waitFor(); assert.equal((await asked()).length, before, 'mở lại không hỏi lại'); assert.equal(await box.getByLabel('Chủ đề lớn').inputValue(), 'finance')
  await list.getByRole('button', { name: /Chữ trên YouTube/ }).click(); assert.ok(await phrases.count() > 3); await box.getByText('Chữ mẫu, không phải từ YouTube').waitFor(); assert.equal(await box.getByText('Gemini chỉ gợi ý').count(), 0); await box.getByText('App không biết từ nào được tìm nhiều').waitFor(); assert.equal(await list.evaluate(l => new Set([...l.querySelectorAll('.cat')].map(b => Math.round(b.firstElementChild.getBoundingClientRect().left))).size), 1, 'các mục bên trái thẳng một lề'); assert.equal(await box.getByRole('button', { name: 'Chia nhỏ tiếp' }).count(), 0); await fits('chữ thật'); await shot('c6-chu-that')

  // Đổi nước thì hỏi bằng tiếng của nước đó
  await box.getByRole('combobox', { name: 'Nước' }).selectOption('JP'); await box.getByText('Gemini đang chia nhỏ').waitFor(); await items.nth(7).waitFor(); assert.match((await asked()).at(-1), /ja, như người xem ở Nhật Bản/); await box.getByRole('combobox', { name: 'Nước' }).selectOption('US'); await list.getByText('Điểm tín dụng').waitFor()

  // Đóng giữa lúc đang hỏi rồi mở lại: đợi chung một câu hỏi. Ô trống thì con trỏ nằm sẵn ở ô nhập
  await box.getByLabel('Chủ đề lớn').fill('history'); await p.keyboard.press('Enter'); await box.getByText('Gemini đang chia nhỏ "history"').waitFor(); const n = (await asked()).length; await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); await word.fill('history'); await open.click(); await list.getByText('history: nhánh 8').waitFor(); assert.equal((await asked()).length, n); await p.keyboard.press('Escape')
  await word.fill(''); await open.click(); await box.getByText('Gõ một chủ đề lớn').waitFor(); assert.ok(await box.getByLabel('Chủ đề lớn').evaluate(e => e === document.activeElement)); assert.equal(await box.getByRole('button', { name: 'Chia nhỏ', exact: true }).isDisabled(), true); await shot('c7-o-trong'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })

  // Cửa sổ nhỏ nhất và nền tối
  await word.fill('finance'); await open.click(); await items.nth(7).waitFor(); await phrases.nth(0).click(); await phrases.nth(2).click(); await size(900, 600); await fits('cửa sổ nhỏ'); await shot('c8-nho'); await size(1320, 880); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(250); await shot('c9-toi'); await p.emulateMedia({ colorScheme: null }); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })

  // Từ khóa › Gợi ý: lọc được cụm từ ba chữ trở lên
  await nav('Từ khóa'); await main.getByRole('button', { name: 'Gợi ý', exact: true }).click(); const nums = () => main.locator('.keys:visible tbody td:nth-child(4)').allInnerTexts().then(l => l.map(Number)); assert.ok((await nums()).some(x => x < 3)); await main.getByLabel('Số chữ').selectOption({ label: 'Từ 3 trở lên' }); assert.ok((await nums()).length > 0 && (await nums()).every(x => x >= 3)); await main.getByLabel('Số chữ').selectOption({ label: 'Tối đa 2' }); assert.ok((await nums()).every(x => x <= 2))
}
