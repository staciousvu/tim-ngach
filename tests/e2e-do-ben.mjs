// Trang Độ bền chủ đề: Wikipedia và Gemini đều là giả, số do bài thử tự đặt. Chạy riêng: node tests/e2e.mjs --do-ben
import assert from 'node:assert/strict'
import { readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { hold, putKey, talk } from './e2e-ai.mjs'

const NEAR = [['Byzantine Empire', 'Đế quốc Đông La Mã', 'tang'], ['Pompeii', 'Thành phố bị núi lửa chôn vùi', 'ben'], ['Julius Caesar', 'Nhà quân sự La Mã', 'ben'], ['Gladiator', 'Đấu sĩ thời La Mã', 'tang'], ['Roman Republic', 'Nhà nước trước đế quốc', 'giam'], ['Saturnalia', 'Lễ hội tháng 12', 'mua'], ['Roman aqueduct', 'Cầu dẫn nước', 'giam'], ['Fidget spinner', 'Đồ chơi quay trên tay', 'bung']]

export async function fakeWiki(app) {
  await app.evaluate(({ net }, near) => {
    const real = net.fetch, json = x => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } }), nap = n => new Promise(r => setTimeout(r, n)); globalThis.wiki = []; globalThis.wikiOff = false
    const shape = { ...Object.fromEntries(near.map(([t, , s]) => [t.replaceAll(' ', '_'), s])), 'Tết_Nguyên_Đán': 'mua1', 'ローマ帝国': 'tang' }, at = s => +s.slice(0, 4) * 12 + +s.slice(4, 6) - 1
    const size = { Byzantine_Empire: 120000, Pompeii: 160000, Julius_Caesar: 240000, Gladiator: 70000, Roman_Republic: 90000, Saturnalia: 30000, Roman_aqueduct: 15000, 'ローマ帝国': 30000, 'Empire_romain': 48000, 'Tết_Nguyên_Đán': 9000 }
    net.fetch = async (u, o) => {
      const url = decodeURIComponent(String(u?.url ?? u)).replaceAll('+', ' '); if (!/^https:\/\/([a-z]+\.wikipedia|wikimedia)\.org\//.test(url)) return real(u, o)
      globalThis.wiki.push(url); if (globalThis.wikiOff) throw new Error('mất mạng'); await nap(globalThis.wikiSlow ?? 40)
      if (url.includes('/daily/')) { const [a, b] = url.split('/').slice(-2).map(x => Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8))), items = []; for (let d = a, i = 0; d <= b; d += 864e5, i++) { const x = new Date(d); items.push({ timestamp: x.toISOString().slice(0, 10).replaceAll('-', '') + '00', views: Math.round(6200 * (1 + Math.sin(i * .9) * .12) * (x.getUTCDate() >= 12 && x.getUTCDate() <= 16 ? 9 - Math.abs(14 - x.getUTCDate()) * 3 : 1)) }) } return json({ items }) }
      if (url.includes('/pageviews/top/')) { const m = /all-access\/(\d{4})\/(\d\d)/.exec(url).slice(1).join(''), old = m !== (globalThis.newest ??= m), list = Array.from({ length: 20 }, (_, i) => [`Chủ_đề_nóng_${i + 1}`, 90000 - i * 3000]); return json({ items: [{ articles: [['Main_Page', 9e6], ['Special:Search', 8e6], ['Roman_Empire', old ? 180000 : 520000], ...(old ? [['Chủ_đề_nóng_1', 20000]] : list), ['Bài_cuối', 9000]].map(([article, views]) => ({ article, views })) }] }) }
      if (url.includes('/metrics/')) {
        const title = url.split('/user/')[1].split('/')[0], s = url.includes('/aggregate/') ? 'all' : shape[title] ?? 'chinh', n = size[title] ?? 185000, items = [], end = at(url.slice(-10))
        for (let t = 2015 * 12 + 6, i = 0; t <= end; t++, i++) {
          const m = t % 12 + 1, wave = 1 + Math.sin(i / 1.7) * .08 + (i * 37 % 11) / 90, far = (t - 2015 * 12) / 140
          const v = { all: 7e9, tang: n * wave * (.4 + far ** 4 * 1.6), giam: n * wave * (1.9 - far * 1.35), ben: n * wave, mua: n * wave * (m === 12 ? 6 : 1), mua1: n * wave * (m === 1 || m === 2 ? 8 : 1), bung: i > 20 && i < 26 ? 900000 / (i - 19) : 900 * wave, chinh: n * wave * (m === 9 ? 1.25 : 1) * (t === 2023 * 12 + 8 ? 3.1 : t === end - 1 ? 2.7 : 1) }[s]
          items.push({ timestamp: `${Math.floor(t / 12)}${String(m).padStart(2, '0')}0100`, views: Math.round(v) })
        } return json({ items })
      }
      if (url.includes('siteinfo')) return json({ query: { general: { mainpage: 'Main Page' }, namespaces: { '-1': { name: 'Special', canonical: 'Special' } } } })
      if (url.includes('morelike:')) return json({ query: { pages: near.map(([title, description], i) => ({ index: i + 1, title, description })) } })
      if (url.includes('langlinks')) return json({ query: { pages: [{ title: 'x', langlinks: [{ lang: 'ja', title: 'ローマ帝国' }, { lang: 'vi', title: 'Tết Nguyên Đán' }, { lang: 'fr', title: 'Empire romain' }] }] } })
      if (url.includes('generator')) return json(url.includes('khongco') ? { batchcomplete: true } : { query: { pages: ['Roman Empire', 'Fidget spinner', 'Fall of the Western Roman Empire'].map((title, i) => ({ index: i + 1, title, description: i ? 'Bài thử' : 'Ancient Roman state (27 BC – 1453 AD)' })) } })
      if (url.includes('prop=description')) return json({ query: { pages: [{ title: 'Roman Empire', description: 'Nhà nước La Mã cổ đại' }, ...Array.from({ length: 20 }, (_, i) => ({ title: `Chủ đề nóng ${i + 1}`, description: `Một dòng giải thích cho chủ đề số ${i + 1}, có khi khá dài` }))] } })
      return json({ query: { pages: [{}] } })
    }
  }, NEAR)
}
/** Gemini giả: nhận ra việc được nhờ qua khuôn trả lời và số gửi kèm. */
async function fakeAi(app) {
  await talk(app); await app.evaluate(({ net }) => {
    const real = net.fetch, tips = (say, l) => ({ say, points: l.map(([name, text]) => ({ name, text })) }); globalThis.hoi = []
    net.fetch = async (u, o) => {
      const url = String(u?.url ?? u); if (!url.startsWith('https://generativelanguage.googleapis.com/')) return real(u, o); if (url.includes('/models?')) return new Response('{"models":[]}')
      const ask = JSON.parse(o.body).input[0].text, d = JSON.parse(/<so_lieu>(.*)<\/so_lieu>/.exec(ask)[1]), months = /<thang_dang>(.*)<\/thang_dang>/.exec(ask)?.[1].split(', '); globalThis.hoi.push({ ask, d }); await new Promise(r => setTimeout(r, 300)); if (globalThis.aiOff) return new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'x' } }), { status: 429 })
      return globalThis.say('gemini', JSON.stringify(months ? { videos: Array.from({ length: 8 }, (_, i) => ({ title: `Một ngày của người La Mã, tập ${i + 1}`, angle: 'Theo chân một thợ làm bánh từ lúc trời chưa sáng tới khi chợ đóng cửa.', level: ['de', 'vua', 'kho'][i % 3], why: 'Tháng 9 năm nào cũng đông người đọc hơn.', month: months[5 - i % 6] })) }
        : d.jump ? { what: 'Một trào lưu trên mạng hỏi nhau bao lâu thì nghĩ tới Đế quốc La Mã một lần.', sure: 'cao', why: 'Nhiều người thấy câu hỏi lạ nên đi tìm đọc.', use: 'Mở đầu bằng câu hỏi đó rồi kể vì sao La Mã vẫn được nhắc tới.' }
        : d.broad_topic ? tips('Nên bắt đầu từ nhánh đang lên và dễ tìm hình.', [['Gladiator', 'Nhiều chuyện có thật, hình tư liệu dễ tìm.'], ['Pompeii', 'Mỗi ngôi nhà là một video.'], ['Byzantine Empire', 'Ít kênh kể kỹ.']])
        : d.topics && d.month ? tips('Tháng này người ta quan tâm lịch sử.', [['Roman Empire', 'Kể lại từ đầu cho người mới.'], ['Chủ đề nóng 2', 'Hợp làm phim tài liệu ngắn.']])
        : d.topics ? tips('Nên làm La Mã trước.', d.topics.slice(0, 3).map(t => [t.title, 'Nhiều người quan tâm đều qua các năm.']))
        : tips('Nên làm, vì người ta quan tâm đều nhiều năm. Hợp với phim tài liệu kể chuyện đời thường.', [['Sống lâu', 'Trường học và phim ảnh nhắc lại chủ đề này liên tục.'], ['Người xem', 'Người thích lịch sử, thường xem hết video dài.'], ['Rủi ro', 'Nhiều kênh lớn đã làm, cần góc kể riêng.']])))
    }
  })
}

export async function lasting({ app, p, shot, nav, cfg, out }) {
  const main = p.locator('main:not([inert])'), topic = main.getByRole('region', { name: 'Roman Empire', exact: true }), box = main.getByLabel('Chủ đề cần xem'), see = main.getByRole('button', { name: 'Xem', exact: true }), tab = n => topic.getByRole('group', { name: 'Xem phần' }).getByRole('button', { name: n, exact: true }).click(), calls = () => app.evaluate(() => globalThis.wiki.length), asks = () => app.evaluate(() => globalThis.hoi)
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(400) }, top = () => main.evaluate(e => e.scrollTo(0, 0)), look = async (n, at) => { if (at) await at.evaluate(e => e.scrollIntoView({ block: 'start' })); else await top(); await p.waitForTimeout(400); await shot(n) }
  const undo = async () => { await p.getByRole('button', { name: 'Hoàn tác' }).click(); await p.waitForTimeout(200) }
  await fakeWiki(app); await fakeAi(app)

  // Chưa nhập gì: có chủ đề đang lên, bỏ trang chính và trang của Wikipedia
  await nav('Độ bền chủ đề'); const rising = main.locator('.rising'); await rising.waitFor(); assert.equal(await rising.getByText('Main Page').count() + await rising.getByText('Special').count(), 0); assert.equal(await rising.locator('li').count(), 12); await main.getByRole('button', { name: /^Xem cả \d+ chủ đề/ }).click(); assert.ok(await rising.locator('li').count() > 12)
  await main.getByText('Chưa theo dõi chủ đề nào').waitFor(); await main.getByRole('button', { name: 'Thêm key Gemini để nhờ AI' }).waitFor(); await look('d0-chua-nhap')
  await cfg('API key'); await putKey(p, 'Gemini', 'AQ.khoa-gemini-gia-de-kiem-tra-0000'); await p.getByText('Đã lưu key.').waitFor(); await nav('Độ bền chủ đề')
  await main.getByRole('button', { name: 'Nhờ AI chọn chủ đề làm video được' }).click(); await main.locator('.tips').getByText('Hợp làm phim tài liệu ngắn.').waitFor()

  // Mở một chủ đề: số nhanh, kết luận, điểm, đỉnh vừa vọt
  await box.fill('roman empire'); await see.click(); await topic.waitFor(); await topic.locator('.verdict h3').waitFor(); assert.equal(await topic.locator('.tiles>div').count(), 4); assert.equal(await topic.locator('.meters li').count(), 4); await topic.getByText('Vừa vọt lên vào').waitFor(); await topic.locator('.chart svg').waitFor(); await look('d1-chu-de')
  const svg = topic.locator('.chart svg'); await svg.evaluate(e => e.scrollIntoView({ block: 'center' })); const b = await svg.boundingBox(); await p.mouse.move(b.x + b.width * .5, b.y + 120); await topic.locator('.tip').getByText('Xu hướng').waitFor(); await p.mouse.move(b.x + b.width - 30, b.y + 120); await topic.locator('.tip').getByText('Khoảng dao động').waitFor(); await look('d2-bieu-do', topic.getByRole('group', { name: 'Xem phần' }))
  await p.mouse.move(5, 5); await svg.focus(); await p.keyboard.press('Home'); await topic.locator('.tip').getByText('tháng 7/2015').waitFor(); await p.keyboard.press('ArrowRight'); await topic.locator('.tip').getByText('tháng 8/2015').waitFor(); await p.keyboard.press('Escape'); await topic.locator('.tip').waitFor({ state: 'detached' })

  // Khoảng thời gian, số từng ngày, chồng các năm, công tắc
  const span = n => topic.getByRole('group', { name: 'Khoảng thời gian' }).getByRole('button', { name: n, exact: true }).click(); await span('90 ngày'); await topic.getByText('Trung bình 7 ngày').waitFor(); await look('d3-90-ngay', topic.getByRole('group', { name: 'Xem phần' })); await span('3 năm'); await svg.waitFor(); await topic.getByText('Bỏ phần chung của Wikipedia').click(); await topic.getByText('Đã trừ phần cả Wikipedia').waitFor(); await topic.getByText('Bỏ phần chung của Wikipedia').click()
  await span('Chồng các năm'); await topic.getByText('Từng năm trước đó').waitFor(); await look('d4-chong-nam', topic.getByRole('group', { name: 'Xem phần' })); await span('Tất cả'); await topic.getByText('Xem số theo năm').click(); assert.ok(await topic.locator('details tbody tr').count() >= 11); await topic.getByText('Xem số theo năm').click()

  // Nhờ AI nhận xét: đang làm gì, chữ hiện dần, rồi xong; hỏi lại được
  await hold(app, .5); await topic.getByRole('button', { name: 'Nhờ AI nhận xét chủ đề này' }).click(); await topic.locator('.doing').first().waitFor(); await topic.locator('.tips .typing').waitFor(); await look('d5-ai-dang-viet', topic.locator('.verdict')); await hold(app, null); await topic.getByText('cần góc kể riêng').waitFor(); await topic.getByRole('button', { name: 'Hỏi lại' }).waitFor(); const first = (await asks()).at(-1); assert.ok(!/youtube/i.test(first.ask)); assert.equal(first.d.title, 'Roman Empire')

  // Bấm đỉnh: số từng ngày, ngày đông nhất, AI đoán
  await topic.getByRole('button', { name: /^tháng 9\/2023, gấp/i }).click(); const dlg = p.getByRole('dialog', { name: 'Roman Empire: tháng 9/2023' }); await dlg.locator('.chart svg').waitFor(); await dlg.getByText('Đông nhất là ngày 14/9/2023').waitFor(); await dlg.getByRole('button', { name: 'Nhờ AI đoán chuyện đã xảy ra' }).click(); await dlg.getByText('Khá chắc').waitFor(); await p.waitForTimeout(300); await shot('d6-dinh'); await dlg.getByRole('button', { name: 'Đóng', exact: true }).last().click(); await dlg.waitFor({ state: 'detached' })

  // Mùa, nhánh nhỏ, so sánh, ngôn ngữ, ý tưởng video
  await tab('Mùa trong năm'); assert.equal(await topic.locator('.year-strip li').count(), 12); await topic.getByText('Đông nhất vào tháng 9').waitFor(); await look('d7-mua', topic.getByRole('group', { name: 'Xem phần' }))
  await app.evaluate(() => { globalThis.wikiSlow = 350 }); await tab('Nhánh nhỏ'); await topic.locator('.doing').getByText(/Đang lấy lượt đọc: /).waitFor(); await topic.locator('.ranked tbody tr').nth(1).waitFor(); await look('d8-nhanh-dang-lay', topic.getByRole('group', { name: 'Xem phần' })); await app.evaluate(() => { globalThis.wikiSlow = 20 }); const rows = topic.locator('.ranked tbody tr'); await topic.getByRole('button', { name: 'Nhờ AI chọn nhánh nên làm' }).waitFor(); assert.equal(await rows.count(), NEAR.length); assert.match(await rows.first().innerText(), /tăng|lên/i)
  await topic.getByRole('button', { name: /^Đang giảm \(/ }).click(); assert.ok(await rows.count() < NEAR.length); await topic.getByRole('button', { name: /^Tất cả \(/ }).click(); await topic.getByRole('button', { name: 'Nhờ AI chọn nhánh nên làm' }).click(); await topic.locator('.tips').getByRole('button', { name: 'Gladiator' }).waitFor(); await look('d9-nhanh', topic.getByRole('group', { name: 'Xem phần' }))
  for (const t of ['Pompeii', 'Saturnalia', 'Gladiator']) await topic.getByRole('button', { name: `Thêm "${t}" vào So sánh` }).click()
  await p.mouse.move(5, 5); await tab('So sánh'); await topic.getByRole('button', { name: 'Nhờ AI so và chọn giúp' }).waitFor(); assert.equal(await rows.count(), 4); assert.equal(await topic.locator('.legend li').count(), 4); const sb = await svg.boundingBox(); await look('d10-so-sanh', topic.getByRole('group', { name: 'Xem phần' })); assert.ok(sb.width > 400); await topic.getByRole('button', { name: 'Nhịp lên xuống' }).click(); await topic.getByText('mức trung bình của chính nó làm 100').waitFor(); await topic.getByRole('button', { name: 'Bỏ "Saturnalia" khỏi So sánh' }).click(); await p.waitForTimeout(200); assert.equal(await rows.count(), 3)
  await tab('Ngôn ngữ'); await topic.getByRole('button', { name: 'Nhờ AI chọn ngôn ngữ nên làm' }).waitFor(); assert.equal(await rows.count(), 4); await topic.getByRole('button', { name: 'Đang lên nhất' }).click(); await look('d11-ngon-ngu', topic.getByRole('group', { name: 'Xem phần' }))
  await tab('Ý tưởng video'); await hold(app, .4); await topic.getByRole('button', { name: 'Gợi ý 8 video hợp mùa' }).click(); await topic.locator('.calendar li').nth(1).waitFor(); await look('d12-video-dang-viet', topic.getByRole('group', { name: 'Xem phần' })); await hold(app, null); const ideas = topic.locator('.calendar li'); await topic.getByRole('button', { name: 'Lưu cả 8 video' }).waitFor(); assert.equal(await ideas.count(), 8)
  await ideas.first().getByRole('button', { name: 'Lưu', exact: true }).click(); await ideas.first().getByText('Đã lưu').waitFor(); await undo(); await ideas.first().getByRole('button', { name: 'Lưu', exact: true }).waitFor(); await ideas.first().getByRole('button', { name: 'Lưu', exact: true }).click(); await ideas.first().getByText('Đã lưu').waitFor(); await look('d13-video', topic.getByRole('group', { name: 'Xem phần' }))

  // Theo dõi, gắn vào ngách, xuất báo cáo
  await top(); const follow = topic.locator('.topic-head').getByRole('button', { name: 'Theo dõi', exact: true }), on = topic.locator('.topic-head').getByRole('button', { name: 'Đang theo dõi' }); await follow.click(); await on.waitFor(); await on.click(); await follow.waitFor(); await undo(); await on.waitFor()
  await topic.getByRole('button', { name: 'Gắn vào ngách' }).click(); const tie = p.getByRole('dialog', { name: 'Gắn vào ngách' }); await tie.getByLabel('Tên ngách mới').waitFor(); const agree = tie.getByRole('checkbox'); assert.equal(await agree.isChecked(), false, 'điểm Độ bền không được tự điền'); await p.waitForTimeout(300); await shot('d14-gan-ngach'); await agree.check(); await tie.getByRole('button', { name: 'Ghi vào ngách' }).click(); await tie.waitFor({ state: 'detached' })
  assert.match(await p.evaluate(async () => { const n = (await window.api.call('niches')); return JSON.stringify(n) }), /"doben":[1-5]/)
  await app.evaluate(({ dialog }, dir) => { dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: `${dir}/bao-cao.${o.filters[0].extensions[0]}` }) }, out.replaceAll('\\', '/'))
  for (const [n, ext, head] of [['Ảnh PNG', 'png', '\x89PNG'], ['PDF', 'pdf', '%PDF'], ['Excel', 'xlsx', 'PK']]) { const f = join(out, `bao-cao.${ext}`); rmSync(f, { force: true }); await topic.getByRole('button', { name: 'Xuất báo cáo' }).click(); await p.getByRole('menuitem', { name: n, exact: true }).click(); await p.getByText(/^Đã lưu .*bao-cao/).first().waitFor({ timeout: 20_000 }); await p.waitForTimeout(300); assert.ok(statSync(f).size > 4000, ext); assert.equal(readFileSync(f).subarray(0, head.length).toString('latin1'), head) }

  // Mở một nhánh rồi quay lại, không hỏi Wikipedia lại; về trang đầu thấy chủ đề đang theo dõi
  await tab('Nhánh nhỏ'); await rows.first().waitFor(); const n0 = await calls(); await topic.locator('.ranked').getByRole('button', { name: 'Pompeii', exact: true }).click(); await main.getByRole('region', { name: 'Pompeii' }).waitFor(); await main.getByRole('button', { name: 'Quay lại "Roman Empire"' }).click(); await topic.waitFor(); assert.equal(await calls(), n0, 'xem lại thì không hỏi Wikipedia nữa')
  await main.getByRole('button', { name: 'Mọi chủ đề' }).click(); await main.locator('.watching li').waitFor(); await look('d15-dang-theo-doi')

  // Cửa sổ nhỏ và nền tối, không tràn ngang
  const noX = async w => assert.equal(await main.evaluate(m => m.scrollWidth > m.clientWidth), false, w)
  await p.emulateMedia({ colorScheme: 'dark' }); await size(900, 600); await noX('trang đầu'); await look('d16-trang-dau-toi'); await main.locator('.looked').getByRole('button', { name: 'Roman Empire', exact: true }).click(); await topic.waitFor(); await look('d17-chu-de-toi'); for (const [t, n] of [['Biểu đồ', 'd18-bieu-do-toi'], ['Mùa trong năm', 'd19-mua-toi'], ['Nhánh nhỏ', 'd20-nhanh-toi'], ['So sánh', 'd21-so-sanh-toi'], ['Ngôn ngữ', 'd22-ngon-ngu-toi'], ['Ý tưởng video', 'd23-video-toi']]) { await tab(t); await p.waitForTimeout(500); await noX(t); await look(n, topic.getByRole('group', { name: 'Xem phần' })) }
  await p.emulateMedia({ colorScheme: 'light' }); await size(1320, 880)

  // Hỏng mạng và không có bài thì nói rõ
  await box.fill('khongco'); await see.click(); await main.getByText('không có bài nào về').waitFor(); await app.evaluate(() => { globalThis.wikiOff = true }); await box.fill('mất mạng'); await see.click(); await main.getByText('Không kết nối được tới Wikipedia').waitFor(); await app.evaluate(() => { globalThis.wikiOff = false })
  await main.locator('.looked').getByRole('button', { name: 'Roman Empire', exact: true }).click(); await topic.waitFor(); await topic.locator('.verdict').getByRole('button', { name: 'Tìm video' }).click(); assert.equal(await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).inputValue(), 'Roman Empire')
}
