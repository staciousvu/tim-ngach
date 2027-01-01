import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { category } from '../src/core/categories.ts'
import { setLang } from '../src/core/lang.ts'
import { cleanPrefs } from '../src/core/prefs.ts'
import { chain, cleanJournal, dayOf, did, doneJob, greet, type Journal, KINDS, note, plan, reached, visit, weekOf, widen } from '../src/core/today.ts'
import { askToday, type DayAnswer, todayKey } from '../src/core/todayai.ts'
import { Store } from '../src/core/db.ts'
import { Service } from '../src/core/service.ts'
import { SampleYouTube } from '../src/core/sample.ts'
import type { Trend } from '../src/core/trends.ts'

afterEach(() => setLang('vi'))
// Thứ sáu, 1 tháng 1 năm 2027, giờ trên máy.
const at = (d: number, h = 9) => new Date(2027, 0, d, h).getTime(), FRI = at(1)
const worked = (...days: number[]) => days.reduce((j, d) => note(j, 'quet', `t${d}`, at(d)), {} as Journal)

test('nhật ký: ghi việc theo ngày trên máy, làm lại việc cũ trong ngày không tính hai lần', () => {
  let j = note({}, 'ytuong', '7', at(1, 23)); assert.deepEqual(j, { '2027-01-01': { ytuong: ['7'] } })
  assert.equal(note(j, 'ytuong', '7', at(1, 23)), j); j = note(j, 'ytuong', '8', at(2, 1)); assert.deepEqual([did(j, 'ytuong', at(1)), did(j, 'ytuong', at(2))], [['7'], ['8']]); assert.equal(dayOf(at(2, 0)), '2027-01-02')
})
test('nhật ký: một kịch bản chỉ xong một lần, sửa lại hôm sau không được tính thêm', () => {
  const j = note({}, 'bai', '3', at(1)); assert.equal(note(j, 'bai', '3', at(2)), j); assert.notEqual(note(j, 'viet', '3', at(2)), j)
})
test('nhật ký: đọc lại từ bản sao lưu thì bỏ phần hỏng và phần quá cũ', () => {
  assert.deepEqual(cleanJournal({ '2027-01-01': { viet: ['1', 2, '1'], bay: ['x'] }, 'hom-nay': { viet: ['1'] }, '2027-01-02': 5, '2027-01-03': {} }), { '2027-01-01': { viet: ['1'] } })
  assert.deepEqual(cleanJournal(null), {}); const old = note({ '2025-01-01': { quet: ['a'] } }, 'quet', 'b', FRI); assert.deepEqual(Object.keys(old), ['2027-01-01'])
})
test('chuỗi ngày: hôm nay chưa làm gì thì chuỗi vẫn còn, nghỉ tối đa hai ngày liền không mất', () => {
  assert.deepEqual(chain(worked(10, 11, 12), at(12)), { days: 3, today: true, rest: 2 }); assert.deepEqual(chain(worked(10, 11), at(12)), { days: 2, today: false, rest: 2 })
  assert.deepEqual(chain(worked(8, 11), at(13)), { days: 2, today: false, rest: 1 }) // nghỉ 9, 10 rồi nghỉ 12
  assert.deepEqual(chain(worked(8, 9), at(12)), { days: 2, today: false, rest: 0 }); assert.deepEqual(chain(worked(8, 9), at(13)), { days: 0, today: false, rest: 2 }); assert.deepEqual(chain(worked(5, 9), at(9)), { days: 1, today: true, rest: 2 })
})
test('tuần này: bắt đầu từ thứ hai, đánh dấu ngày có làm và hôm nay', () => {
  const w = weekOf(worked(5, 7), at(7)); assert.deepEqual([w.length, w[0]!.day, w[6]!.day], [7, '2027-01-04', '2027-01-10']); assert.deepEqual(w.map(d => +d.on), [0, 1, 0, 1, 0, 0, 0]); assert.equal(w.findIndex(d => d.today), 3)
  assert.equal(weekOf({}, at(10))[0]!.day, '2027-01-04') // chủ nhật vẫn thuộc tuần cũ
})
test('mục tiêu tuần: đếm mỗi kịch bản một lần, tuần trước không tính', () => {
  let j = note({}, 'bai', '1', at(3)); j = note(j, 'bai', '2', at(4)); j = note(j, 'bai', '3', at(6)); assert.equal(reached(j, 'bai', at(7)), 2); assert.equal(reached(j, 'bai', at(12)), 0)
  assert.deepEqual(cleanPrefs({}).aim, { what: 'bai', n: 0, chain: true }); assert.deepEqual(cleanPrefs({ aim: { what: 'ytuong', n: 99, chain: false } }).aim, { what: 'ytuong', n: 20, chain: false }); assert.deepEqual(cleanPrefs({ aim: { what: 'x', n: -2 } }).aim, { what: 'bai', n: 0, chain: true })
})
test('việc hôm nay: ba việc, việc dở dang đứng trước, người mới thì được dắt từ đầu', () => {
  const none = { fresh: 0, where: 0, draft: null, idea: null, follows: 0, niches: 0 }
  assert.deepEqual(plan(none).map(t => t.kind), ['quet', 'ytuong', 'theo'])
  assert.deepEqual(plan({ ...none, fresh: 5, where: 3, draft: { id: 4, title: 'Cúp bị trộm' }, idea: { id: 6, title: 'Sân hoang' }, follows: 2, niches: 1 }), [{ kind: 'moi', n: 5, where: 3 }, { kind: 'viet', id: 4, title: 'Cúp bị trộm' }, { kind: 'batdau', id: 6, title: 'Sân hoang' }])
  assert.deepEqual(plan({ ...none, follows: 2 }).map(t => t.kind), ['quet', 'ytuong', 'luu']); assert.deepEqual(plan({ ...none, hunt: true }).map(t => t.kind), ['duyet', 'quet', 'ytuong'], 'có AI thì có thêm việc duyệt ngách')
})
test('việc hôm nay: tự đánh dấu xong theo nhật ký, đúng bài đúng ngày', () => {
  const j = note(note({}, 'viet', '4', FRI), 'xem', '3', FRI)
  assert.equal(doneJob({ kind: 'viet', id: 4, title: '' }, j, FRI), true); assert.equal(doneJob({ kind: 'viet', id: 5, title: '' }, j, FRI), false); assert.equal(doneJob({ kind: 'moi', n: 2, where: 3 }, j, FRI), true); assert.equal(doneJob({ kind: 'moi', n: 2, where: 3 }, j, at(2)), false); assert.equal(doneJob({ kind: 'ytuong' }, j, FRI), false)
})
test('có gì mới: lần đầu chưa có gì để so, vào lại sau một lúc mới tính là lần khác', () => {
  const MIN = 60_000, one = visit(undefined, ['a', 'b'], FRI); assert.deepEqual([one.fresh, one.since], [[], 0])
  const soon = visit(one.known, ['a', 'c'], FRI + 5 * MIN); assert.deepEqual([soon.fresh, soon.since], [['c'], 0]) // vừa bấm Làm mới
  assert.deepEqual(visit(widen(one.known, ['x', 'y'], FRI + MIN), ['a', 'x', 'c'], FRI + 5 * MIN).fresh, ['c']) // trang lấy thêm không phải là mới
  const next = visit(soon.known, ['c', 'd', 'b'], FRI + 300 * MIN); assert.deepEqual([next.fresh, next.since], [['d'], FRI + 5 * MIN])
  assert.deepEqual(visit(next.known, ['d', 'c'], FRI + 310 * MIN).fresh, ['d']); assert.deepEqual(visit(next.known, [], FRI + 900 * MIN).known, next.known)
})
test('lời chào theo giờ, góc kiểu kênh chỉ dùng thể loại có thật', () => {
  assert.deepEqual([6, 12, 16, 21, 2].map(greet), ['Chào buổi sáng', 'Chào buổi trưa', 'Chào buổi chiều', 'Chào buổi tối', 'Chào buổi tối'])
  assert.ok(KINDS.length >= 8); for (const k of KINDS) { assert.ok(k.cats.length >= 1 && k.cats.length <= 4, k.name); for (const c of k.cats) assert.ok(category(c), c) }
})
test('video mới ở ngách và kênh theo dõi: gom theo nơi, chỉ lấy video chưa xem, xem rồi thì hết', async () => {
  const store = new Store(':memory:'), yt = new SampleYouTube(), service = new Service(store, yt), now = Date.now()
  const { rows } = await service.trending({ country: 'US', topics: [], days: 30 }), ids = rows.slice(0, 6).map(r => r.video.id), n = store.createNiche('Bóng đá xưa', now)
  const spot = (l: string[], first: number) => store.spot(l.map(id => ({ scope: `ngach:${n.id}`, id, first })), first)
  spot(ids.slice(0, 2), now - 9e7); store.look(`ngach:${n.id}`, now - 8e7); spot(ids, now - 1000)
  const got = service.waiting(); assert.deepEqual(got.map(g => [g.niche, g.name, g.count, g.rows.length]), [[n.id, 'Bóng đá xưa', 4, 4]]); assert.ok(got[0]!.rows.every(r => r.fresh && !ids.slice(0, 2).includes(r.video.id)))
  store.look(`ngach:${n.id}`, now); assert.deepEqual(service.waiting(), []); store.close()
})

const trend = (text: string, ...news: string[]): Trend => ({ text, traffic: '2.000+', at: FRI, news: news.map(title => ({ title, source: 'Báo' })) })
const ME = { name: 'Minh', about: 'Kênh kể chuyện bóng đá, không lộ mặt', how: '', read: true }, TRENDS = [trend('wake forest', 'Wake Forest thắng lớn'), trend('yellowjackets')]
/** AI giả: ghi lại điều được hỏi, trả lời theo từng khúc. */
function fake(answer: object) { const asked = { system: '', prompt: '' }, raw = JSON.stringify(answer); return { asked, by: async (system: string, prompt: string, _f: unknown, _s: unknown, show?: (t: string) => void) => { asked.system = system; asked.prompt = prompt; show?.(raw.slice(0, raw.length >> 1)); show?.(raw); return raw } } }

test('chủ đề hôm nay: dựa vào Về bạn, ngách, từ đang lên; không lặp ý đã có; chữ hiện dần', async () => {
  const f = fake({ title: 'Vì sao sân tỷ đô bị bỏ hoang?', why: 'Đang được tìm nhiều.', angle: 'Kể theo đời một người gác sân.', keyword: '"abandoned stadium"' }), parts: DayAnswer[] = []
  const got = await askToday(f.by, 'chude', { country: 'US' }, { me: ME, niches: ['Bóng đá xưa'], ideas: ['Cúp bị trộm'], trends: TRENDS, rising: ['Pelé'], had: ['Ý hôm qua'] }, p => parts.push(p))
  assert.deepEqual(got, { title: 'Vì sao sân tỷ đô bị bỏ hoang?', why: 'Đang được tìm nhiều.', angle: 'Kể theo đời một người gác sân.', keyword: 'abandoned stadium' }); assert.ok(parts.length >= 2 && (parts[0] as any).title.startsWith('Vì sao'))
  for (const s of ['không lộ mặt', 'Bóng đá xưa', 'Cúp bị trộm', 'wake forest', 'Pelé', 'Ý hôm qua']) assert.ok(f.asked.prompt.includes(s), s)
  await askToday(f.by, 'chude', { country: 'US' }, { me: { ...ME, read: false }, niches: ['Bóng đá xưa'], ideas: ['Cúp bị trộm'], trends: [], rising: [], had: [] }); assert.ok(!f.asked.prompt.includes('Bóng đá xưa') && !f.asked.prompt.includes('Cúp bị trộm')) // không cho đọc thì không gửi
})
test('ô hỏi đầu trang: trả lời ngắn kèm vài ý, bỏ ý trùng và ý rỗng', async () => {
  const f = fake({ say: 'Thử ba hướng này.', ideas: [{ title: 'Trận cầu trong tuyết', why: 'Lạ', keyword: 'snow game' }, { title: 'trận cầu trong tuyết', why: '', keyword: '' }, { title: '', why: 'x', keyword: 'y' }] })
  assert.deepEqual(await askToday(f.by, 'hoi', { text: ' hôm nay làm gì về <bóng đá>? ', country: 'US' }, { me: ME, niches: [], ideas: [], trends: TRENDS, rising: [], had: [] }), { say: 'Thử ba hướng này.', ideas: [{ title: 'Trận cầu trong tuyết', why: 'Lạ', keyword: 'snow game' }] })
  assert.ok(f.asked.prompt.includes('hôm nay làm gì về bóng đá?')); await assert.rejects(askToday(f.by, 'hoi', { text: '  ', country: 'US' }, { me: ME, niches: [], ideas: [], trends: [], rising: [], had: [] }), /Gõ câu hỏi/)
})
test('điểm tin và giải nghĩa: chỉ nhận từ có trong danh sách, không có số liệu thì không hỏi', async () => {
  const none = { me: ME, niches: [], ideas: [], rising: [], had: [] }, f = fake({ say: 'Thể thao đang nóng.', words: [{ text: 'Wake Forest', vi: 'đội bóng', why: 'vừa thắng', fit: true }, { text: 'bịa ra', vi: '', why: '', fit: true }] })
  assert.deepEqual(await askToday(f.by, 'diemtin', { country: 'US' }, { ...none, trends: TRENDS }), { say: 'Thể thao đang nóng.', words: [{ text: 'wake forest', vi: 'đội bóng', why: 'vừa thắng', fit: true }] }); assert.ok(f.asked.prompt.includes('Wake Forest thắng lớn'))
  await assert.rejects(askToday(f.by, 'diemtin', { country: 'US' }, { ...none, trends: [] }), /Chưa có từ khóa đang lên/)
  const g = fake({ vi: 'đội bóng đại học', what: 'Một trường ở Mỹ.', why: 'Vừa thắng lớn.', ideas: [{ title: 'Ngôi trường nhỏ', why: 'Dễ kể', keyword: 'wake forest history' }] }); assert.equal((await askToday(g.by, 'nghia', { text: 'wake forest', country: 'US' }, { ...none, trends: TRENDS }) as any).ideas.length, 1); assert.ok(g.asked.prompt.includes('Wake Forest thắng lớn'))
})
test('bốn phần AI: thiếu key thì chỉ đường, AI trả rỗng thì báo, tiếng Anh thì hỏi bằng tiếng Anh', async () => {
  const src = { me: ME, niches: [], ideas: [], trends: TRENDS, rising: [], had: [] }; await assert.rejects(askToday(null, 'chude', { country: 'US' }, src), (e: any) => e.code === 'key'); await assert.rejects(askToday(fake({}).by, 'chude', { country: 'US' }, src), /chưa đưa ra được gì/)
  assert.notEqual(todayKey('nghia', { text: 'a', country: 'US' }), todayKey('nghia', { text: 'b', country: 'US' })); setLang('en'); const f = fake({ title: 'A', why: '', angle: '', keyword: '' }); await askToday(f.by, 'chude', { country: 'US' }, src); assert.ok(/You help/.test(f.asked.system))
})
