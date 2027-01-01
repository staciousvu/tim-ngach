import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { ask, adviceKey, asked, type Advice, type Guessed, type Seasonal } from '../src/core/advice.ts'
import type { Asker } from '../src/core/ai.ts'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { setLang } from '../src/core/lang.ts'
import { rising, type Top } from '../src/core/rising.ts'
import { chart, noteOf, topicToExcel, topicToHtml } from '../src/core/topicsheet.ts'
import { cleanWatched, look, turned, watch } from '../src/core/topics.ts'
import { langIn, type Month, Wiki } from '../src/core/wiki.ts'

afterEach(() => setLang('vi'))
const list: Month[] = Array.from({ length: 132 }, (_, i) => [`${2016 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`, i === 60 ? 40000 : 5000 + i % 7 * 50]), total: Month[] = list.map(([m]) => [m, 1e8])
const t = { lang: 'en', title: 'Roman <Empire>', about: 'state' }, data = { topic: t, url: 'https://en.wikipedia.org/wiki/Roman', months: list, total, old: [] }
const web = (f: (url: string) => unknown) => { const urls: string[] = []; return { urls, http: (async (u: unknown) => { const url = decodeURIComponent(String(u)).replace(/\+/g, ' '); urls.push(url); const r = f(url); return r === null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(r)) }) as typeof fetch } }

test('nhánh nhỏ: tìm qua bài tiếng Anh rồi đổi về tiếng đang xem, ít bài quá thì giữ các bài tiếng Anh', async () => {
  let n = 6; const { http, urls } = web(u => u.includes('generator=search') ? { query: { pages: Array.from({ length: 8 }, (_, i) => ({ index: 8 - i, title: `Branch ${8 - i}`, description: 'd', ...(i < n && { langlinks: [{ lang: 'vi', title: `Nhánh ${8 - i}` }] }), ...(i === 0 && { pageprops: { disambiguation: '' } }) })) } } : { query: { pages: [{ title: 'x', langlinks: [{ lang: 'en', title: 'Old age' }] }] } })
  const w = new Wiki(http), vi = { lang: 'vi', title: 'Người cao tuổi', about: '' }
  const a = await w.related(vi); assert.equal(a.lang, 'vi'); assert.deepEqual(a.list.map(x => x.title), ['Nhánh 3', 'Nhánh 4', 'Nhánh 5', 'Nhánh 6', 'Nhánh 7']); assert.ok(urls[1]!.startsWith('https://en.') && urls[1]!.includes('morelike:Old age'))
  n = 3; const b = await w.related(vi); assert.equal(b.lang, 'en'); assert.equal(b.list[0]!.title, 'Branch 1'); assert.equal(b.list[0]!.lang, 'en'); assert.equal(b.list.length, 7)
  const before = urls.length; await w.related({ lang: 'en', title: 'Old age', about: '' }); assert.equal(urls.length, before + 1, 'bài tiếng Anh thì không phải hỏi tên')
})
test('bài không có bản tiếng Anh thì tìm trong chính tiếng đó', async () => {
  const { http, urls } = web(u => u.includes('generator=search') ? { query: { pages: [{ index: 1, title: 'Tên' }] } } : { query: { pages: [{ title: 'x' }] } })
  const r = await new Wiki(http).related({ lang: 'vi', title: 'Chỉ có ở Việt Nam', about: '' }); assert.equal(r.lang, 'vi'); assert.equal(r.list.length, 1); assert.ok(urls[1]!.startsWith('https://vi.'))
})
test('lượt đọc từng ngày: ngày không có số là 0, không hỏi ngày chưa tới', async () => {
  const { http, urls } = web(() => ({ items: [{ timestamp: '2026120100', views: 5 }, { timestamp: '2026120300', views: 9 }] })), w = new Wiki(http)
  assert.deepEqual(await w.days(t, '2026-12-01', '2026-12-04', Date.parse('2026-12-05T10:00:00Z')), [['2026-12-01', 5], ['2026-12-02', 0], ['2026-12-03', 9]]); assert.ok(urls[0]!.endsWith('/daily/20261201/20261203'), urls[0])
  await assert.rejects(w.days(t, '2026-12-01x', '2026-12-04', Date.now()), /ngày/i)
})
test('chủ đề đang lên: so với tháng trước và cùng tháng năm trước, bỏ trang chủ, trang hệ thống và nội dung người lớn', () => {
  const now: Top[] = [['Trang_Chính', 9e6], ['Đặc_biệt:Tìm_kiếm', 8e6], ['XNXX', 7e6], ['Star_Wars:_Episode_I', 90000], ['Faker', 60000], ['Việt_Nam', 120000], ['Ngày_Quốc_tế_Nam_giới', 47000], ['Mới_toanh', 30000]], prev: Top[] = [['Faker', 20000], ['Việt_Nam', 115000], ['Star_Wars:_Episode_I', 30000], ['x', 3000]], year: Top[] = [['Ngày_Quốc_tế_Nam_giới', 50000], ['Faker', 15000], ['y', 4000]]
  const r = rising(now, prev, year, { main: 'Trang Chính', spaces: ['Đặc biệt', 'Tập tin'] }); assert.deepEqual(r.map(x => x.title), ['Star Wars: Episode I', 'Faker', 'Mới toanh']); assert.deepEqual(r[1], { title: 'Faker', views: 60000, times: 3, least: false }); assert.deepEqual([r[2]!.times, r[2]!.least], [7.5, true], 'trước chưa có trong bảng thì chỉ biết là ít nhất')
})
test('theo dõi chủ đề: có số tháng mới thì so lại, đổi chiều mới báo', () => {
  const w = watch(t, list, total, 1000); assert.equal(w.kind, 'ben'); assert.equal(w.month, '2026-12'); assert.equal(w.spark.length, 24)
  const same = look(w, [...list, ['2027-01', 5100]], [...total, ['2027-01', 1e8]]); assert.equal(same.was, undefined); assert.equal(same.month, '2027-01')
  const up = [...list.slice(0, -4), ...list.slice(-4).map(([m]): Month => [m, 60000])], hot = look({ ...w, month: '2026-11' }, up, total); assert.equal(hot.kind, 'dangbung'); assert.deepEqual(hot.was, { kind: 'ben', month: '2026-11' }); assert.match(turned(hot)!, /Roman <Empire>.*Bền.*Đang bùng lên/); assert.equal(turned(same), null)
  assert.equal(look(hot, up, total).was?.kind, 'ben', 'xem lại cùng tháng thì không mất dấu đổi chiều')
  assert.deepEqual(cleanWatched([w, w, { lang: 'xx', title: 'a' }, { lang: 'en' }, null]).length, 1); assert.deepEqual(cleanWatched('sai'), [])
})
test('chủ đề theo dõi đi cùng bản sao lưu', () => {
  const prefs = new Store(':memory:'); prefs.setSetting('chudetheo', JSON.stringify([watch(t, list, total, 1000)])); const b = unpack(JSON.stringify(pack(null, null, prefs, '1', 1)))
  const other = new Store(':memory:'); other.replaceShared(b.shared); assert.equal(cleanWatched(JSON.parse(other.setting('chudetheo')!))[0]!.title, t.title)
})

const says = (o: unknown) => { const seen: string[] = [], by: Asker = async (sys, p, _s, _f, show) => { seen.push(sys, p); const s = JSON.stringify(o); show?.(s.slice(0, Math.ceil(s.length * 0.7))); return s }; return { by, seen } }
test('AI nhận xét: gửi số Wikipedia, chữ hiện dần, hỏi rồi thì nhớ trong tháng, bấm hỏi lại mới hỏi tiếp', async () => {
  const store = new Store(':memory:'), { by, seen } = says({ say: 'Nên làm.', points: [{ name: 'Mùa', text: 'Không có mùa rõ, đăng lúc nào cũng được.' }, { name: '', text: '' }] }), parts: unknown[] = [], from = { topics: [data] }
  const a = await ask(store, by, 'ketluan', from, '2026-12', { show: x => parts.push(x) }) as Advice; assert.equal(a.say, 'Nên làm.'); assert.equal(a.points.length, 1); assert.ok(parts.length); assert.match(seen[1]!, /<so_lieu>[\s\S]*"monthly_average":5\d\d\d/); assert.ok(!/<Empire>/.test(seen[1]!), 'tên bài không chen được thẻ'); assert.match(seen[0]!, /Wikipedia/)
  await ask(store, by, 'ketluan', from, '2026-12'); assert.equal(seen.length, 2); assert.deepEqual(asked(store, 'ketluan', from, '2026-12'), a); await ask(store, by, 'ketluan', from, '2026-12', { again: true }); assert.equal(seen.length, 4)
  await assert.rejects(ask(store, null, 'nhanh', from, '2026-12'), /key/); await assert.rejects(ask(store, says({ say: '', points: [] }).by, 'nhanh', from, '2026-12'), /Thử lại/); assert.notEqual(adviceKey('ketluan', from), adviceKey('nhanh', from))
  setLang('en'); assert.equal(asked(store, 'ketluan', from, '2026-12'), null, 'đổi ngôn ngữ thì hỏi lại bằng tiếng đó'); await ask(store, by, 'ketluan', from, '2026-12'); assert.match(seen[4]!, /You help/)
})
test('AI đoán chuyện đã xảy ra ở chỗ tăng vọt: biết thì nói, không chắc thì ghi rõ', async () => {
  const { by, seen } = says({ what: 'Có phim mới', sure: 'bậy', why: 'Ra mắt tháng đó', use: 'Làm video kể lại' }), g = await ask(new Store(':memory:'), by, 'dinh', { topics: [data], month: list[60]![0], days: [['2021-01-09', 9000], ['2021-01-10', 30000]] }, '2026-12') as Guessed
  assert.equal(g.what, 'Có phim mới'); assert.equal(g.sure, 'thap', 'mức lạ thì coi là chưa chắc'); assert.match(seen[1]!, /2021-01-10/); assert.match(seen[0]!, /không biết/)
  await assert.rejects(ask(new Store(':memory:'), by, 'dinh', { topics: [data], month: '2018-03' }, '2026-12'), /tháng/)
})
test('AI gợi ý video theo mùa: có tháng đăng trong 6 tháng tới, không trùng ý tưởng đã có, xếp theo tháng', async () => {
  const v = (title: string, month: string) => ({ title, angle: 'g', level: 'de', why: 'w', month }), { by, seen } = says({ videos: [v('Sau', '2027-05'), v('Trước', '2027-02'), v('Đã có', '2027-03'), v('Lạc', '2031-01'), v('', '2027-02')] })
  const l = await ask(new Store(':memory:'), by, 'video', { topics: [data], own: ['đã có'] }, '2026-12', { today: '2027-01-15' }) as Seasonal[]; assert.deepEqual(l.map(x => [x.title, x.month]), [['Trước', '2027-02'], ['Sau', '2027-05'], ['Lạc', '']]); assert.match(seen[1]!, /2027-01.*2027-06/s)
})
test('báo cáo: có kết luận, biểu đồ, bảng số, ghi rõ nguồn và phần ước đoán; chữ của người khác không thành mã', async () => {
  const h = topicToHtml(data, Date.parse('2027-01-05')); for (const s of ['Nên làm lâu dài', '<svg', 'Wikipedia', 'ước đoán', 'Roman &#60;Empire&#62;', '2016', '2026']) assert.ok(h.includes(s), s); assert.ok(!h.includes('<Empire>')); assert.ok(h.includes('<span>Tháng 1/2021</span>'), 'tháng đứng một mình thì viết hoa'); assert.ok(!/text-anchor="end">\d+,\d/.test(chart(list.map(([m, v]) => [m, v * 1.237]))), 'trục đứng dùng mốc tròn'); assert.match(chart(list), /stroke-dasharray/)
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await topicToExcel(data)).buffer as ArrayBuffer); assert.equal(wb.worksheets.length, 3); assert.equal(wb.worksheets[1]!.rowCount, 132 + 12 + 2); assert.match(String(wb.worksheets[0]!.getCell('A1').value), /Wikipedia/)
  const note = noteOf(data); assert.match(note, /Roman <Empire>/); assert.match(note, /Nên làm lâu dài/); assert.match(note, /https:/)
})
test('tên ngôn ngữ giữa câu: chỉ viết thường chữ đầu, tên riêng vẫn viết hoa', () => { assert.equal(langIn('en'), 'tiếng Anh'); setLang('en'); assert.equal(langIn('en'), 'English') })
