import assert from 'node:assert/strict'
import { test } from 'node:test'
import { own, pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { brief, cleanWatch, groupsOf, hints, markOf, NONE, notices, putCare, putDone, renamed, sharedTopics, tale, type Told, topicWords } from '../src/core/follow.ts'
import type { Channel, Row, Video } from '../src/core/types.ts'

const DAY = 86_400_000, NOW = new Date(2027, 0, 2, 12).getTime(), UC = (n: number) => `UC${String(n).padStart(22, '0')}`
const ch = (i: number, x: Partial<Channel> = {}): Channel => ({ id: UC(i), title: `Kênh ${i}`, handle: '@k', createdAt: new Date(2026, 5, 10).toISOString(), subs: 30_000, totalViews: 1, videoCount: 4, uploads: 'UU', thumb: '', fetchedAt: NOW, ...x })
let n = 0
const row = (c: Channel, title: string, views: number | null, ago = 1, x: Partial<Row> = {}): Row => ({ country: '', channel: c, video: { id: `v${++n}`, channelId: c.id, channelTitle: c.title, title, publishedAt: new Date(NOW - ago * DAY).toISOString(), durationSec: 900, views, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: NOW } as Video, ...x })
const A = ch(1), B = ch(2), C = ch(3), look = (x: Partial<Told>): ReturnType<typeof brief> => brief({ rows: [], channels: [A, B, C], notes: {}, watch: NONE, titles: [], since: 0, now: NOW, ...x })

test('mốc của từng kênh: mốc bạn đặt, chưa đặt thì nấc tròn không vượt số sub', () => {
  assert.equal(markOf(A, {}), 20_000); assert.equal(markOf(A, { [A.id]: { mark: 75_000, at: 1 } }), 75_000)
})
test('đáng xem: chạm mốc của chính kênh đó, đăng trong 30 ngày hoặc vừa chạm mốc; đã xử lý thì thôi', () => {
  const hot = row(A, 'Một', 25_000, 3), low = row(A, 'Hai', 19_999, 1), own = row(B, 'Ba', 25_000, 1), old = row(A, 'Bốn', 90_000, 200), late = row(A, 'Năm', 21_000, 90, { hitAt: NOW - DAY }), hid = row(A, 'Sáu', null, 1), rows = [hot, low, own, old, late, hid]
  const ids = (x: Partial<Told> = {}) => look({ rows, ...x }).hits.map(h => h.row.video.title)
  assert.deepEqual(ids(), ['Năm', 'Ba', 'Một']); assert.deepEqual(ids({ notes: { [B.id]: { mark: 50_000, at: 1 } } }), ['Năm', 'Một']); assert.deepEqual(ids({ watch: putDone(NONE, [hot.video.id], true, NOW) }), ['Năm', 'Ba'])
  assert.equal(look({ rows, since: NOW - 2 * DAY }).hits[0]!.fresh, true); assert.equal(look({ rows, since: NOW }).hits[0]!.fresh, false); assert.equal(look({ rows }).hits[1]!.mark, 20_000)
})
test('kênh ghim đứng trước, kênh tạm ngưng không lên điểm tin', () => {
  const rows = [row(A, 'Một', 30_000, 1), row(B, 'Hai', 30_000, 5), row(C, 'Ba', 30_000, 2)], w = putCare(putCare(NONE, B.id, { pin: true }), C.id, { off: true }); assert.deepEqual(look({ rows, watch: w }).hits.map(h => h.row.video.title), ['Hai', 'Một'])
  const hot = row(A, 'Vừa chạm', 30_000, 1, { hitAt: NOW - 1000 }); assert.equal(look({ rows: [...rows, hot], watch: w, since: NOW - DAY }).hits[0]!.row, hot, 'video vừa chạm mốc đứng trước cả kênh ghim, vì mèo bảo xem nó trước')
})
test('nhiều kênh cùng đề tài: ít nhất hai kênh trong 30 ngày, bỏ cụm quen miệng và tên loạt của một kênh', () => {
  const rows = [row(A, 'How Pompeii Vanished in One Night', 1, 3), row(B, 'The Last Hours of Pompeii', 1, 5), row(B, 'The True Story of Salt', 1, 6), row(A, 'The True Story of Glass', 1, 7), row(C, 'Pompeii Before the Ash', 1, 50), row(A, 'The Fall of Constantinople Explained', 1, 9), row(C, 'Who Won the Fall of Constantinople', 1, 2), row(A, 'Night Walk', 1, 2), row(A, 'Night Watch', 1, 2)]
  const l = sharedTopics(rows, NOW); assert.deepEqual(l.map(s => s.text).sort(), ['fall of constantinople', 'pompeii']); const p = l.find(s => s.text === 'pompeii')!; assert.deepEqual([p.rows.length, p.channels], [2, 2])
  const many = sharedTopics([row(A, 'Pompeii one', 1), row(A, 'Pompeii two', 1), row(A, 'Pompeii three', 1), row(B, 'Pompeii four', 1), ...Array.from({ length: 60 }, (_, i) => row(A, `Chuyện số ${i}`, 1, 90))], NOW)[0]!; assert.deepEqual([...new Set(many.rows.slice(0, 2).map(r => r.video.channelId))], [A.id, B.id], 'mỗi kênh một video đứng trước để nhìn là so được')
  assert.deepEqual(sharedTopics([row(A, 'Sự thật về Ai Cập cổ đại', 1), row(B, 'Một ngày ở Ai Cập cổ đại', 1), row(A, 'Bí ẩn đáy biển', 1), row(B, 'Bí ẩn trên núi', 1)], NOW).map(s => s.text), ['ai cập cổ đại'])
  const same = [1, 2, 3, 4, 5, 6].map(i => row(A, `Dark Rome part ${i}`, 1)); assert.deepEqual(sharedTopics([...same, row(B, 'Cooking in Rome', 1)], NOW), [], 'từ một kênh dùng ở hầu hết video thì không nói lên đề tài')
})
test('kênh im lâu: 30 ngày chưa đăng video dài, im lâu nhất đứng trước; chưa đọc được video nào thì không đoán', () => {
  const q = look({ rows: [row(A, 'Một', 1, 31), row(A, 'Cũ', 1, 60), row(B, 'Hai', 1, 29)] }).quiet; assert.deepEqual(q.map(x => [x.channel.id, x.days]), [[A.id, 31]])
  assert.deepEqual(look({ rows: [row(A, 'Một', 1, 31), row(B, 'Hai', 1, 90)] }).quiet.map(x => x.channel.id), [B.id, A.id]); assert.equal(look({ rows: [row(A, 'Một', 1, 31)], watch: putCare(NONE, A.id, { off: true }) }).quiet.length, 0)
})
test('đổi tiêu đề: cũ và mới cạnh nhau, đổi rồi trả lại như cũ thì thôi, hết 30 ngày thì thôi', () => {
  const a = row(A, 'Tên mới', 1), b = row(A, 'Như cũ', 1), c = row(B, 'Khác', 1), at = NOW - DAY
  const l = look({ rows: [a, b, c], titles: [{ id: a.video.id, old: 'Tên giữa', now: 'Tên mới', at }, { id: a.video.id, old: 'Tên đầu', now: 'Tên giữa', at: at - DAY }, { id: b.video.id, old: 'Tạm', now: 'Như cũ', at }, { id: b.video.id, old: 'Như cũ', now: 'Tạm', at: at - 1 }, { id: c.video.id, old: 'x', now: 'Khác', at: NOW - 31 * DAY }, { id: 'mất', old: 'x', now: 'y', at }] }).titles
  assert.deepEqual(l.map(t => [t.row.video.id, t.old, t.now, t.times]), [[a.video.id, 'Tên đầu', 'Tên mới', 2]])
  assert.equal(renamed('Một  hai', 'một hai'), false); assert.equal(renamed('Một', 'Hai'), true); assert.equal(renamed('[Mẫu] Vì sao', '[Sample] Why'), false, 'dữ liệu mẫu đổi tên theo ngôn ngữ của app')
})
test('câu kể tin: chỉ nói điều đáng nói nhất, không có gì thì im', () => {
  const hot = row(A, 'Một', 25_000, 3); assert.match(tale(look({ rows: [hot], since: 1 }))!, /1 video chạm mốc/); assert.equal(tale(look({})), null); assert.match(tale(look({ rows: [row(A, 'x', 1, 45)] }))!, /Kênh 1.*45 ngày/)
})
test('ghim, tạm ngưng, đã xử lý: đọc dữ liệu hỏng vẫn chạy, bỏ hết thì không giữ mục rỗng', () => {
  assert.deepEqual(cleanWatch({ care: { x: { pin: true }, [UC(1)]: { pin: 1, off: true }, [UC(2)]: {} }, done: { 'a/b': 1, abc: 'x', ok: 5 } }), { care: { [UC(1)]: { off: true } }, done: { ok: 5 } }); for (const x of [null, 5, [], 'x']) assert.deepEqual(cleanWatch(x), NONE)
  const w = putCare(putCare(NONE, UC(1), { pin: true }), UC(1), { pin: false }); assert.deepEqual(w, NONE); assert.deepEqual(putDone(putDone(NONE, ['a', 'b'], true, 5), ['a'], false, 6), { care: {}, done: { b: 5 } })
  let m = NONE; for (let i = 0; i < 2100; i++) m = putDone(m, [`v${i}`], true, i); assert.equal(Object.keys(m.done).length, 2000); assert.ok(!m.done.v0)
})
test('xếp nhóm theo ngách: kênh hoặc video của kênh đã lưu ở ngách nào thì nằm ở ngách đó, còn lại để cuối', () => {
  const g = groupsOf([A, B, C, ch(4)], { [`channel:${A.id}`]: ['La Mã'], 'video:x': ['Biển'], 'video:y': ['Núi'] }, new Map([['x', B.id], ['y', A.id]]), putCare(NONE, UC(4), { off: true }))
  assert.deepEqual(g.map(x => [x.kind, x.name, x.ids]), [['ngach', 'Biển', [B.id]], ['ngach', 'La Mã', [A.id]], ['ngach', 'Núi', [A.id]], ['chua', '', [C.id]], ['ngung', '', [UC(4)]]])
})
test('sao lưu đem theo ghim, tạm ngưng và video đã xử lý; không đem tiêu đề cũ vì là dữ liệu YouTube', () => {
  const s = new Store(':memory:'), prefs = new Store(':memory:'), w = putDone(putCare(NONE, UC(1), { pin: true }), ['abc'], true, 5); s.setSetting('theodoi', JSON.stringify(w)); assert.deepEqual(s.watch(), w)
  const raw = JSON.stringify(pack(s, null, prefs, '1', 1)), t = new Store(':memory:'); assert.deepEqual(own(s).watch, w); t.replaceOwn(unpack(raw).real!, 5); assert.deepEqual(t.watch(), w)
  const old = JSON.parse(raw); delete old.real.watch; t.replaceOwn(unpack(JSON.stringify(old)).real!, 6); assert.deepEqual(t.watch(), w, 'bản sao lưu cũ không có phần này thì giữ nguyên')
})
test('nhớ tiêu đề cũ của kênh theo dõi, tối đa 30 ngày', () => {
  const s = new Store(':memory:'), v = (c: Channel, title: string, at: number) => ({ ...row(c, title, 1).video, id: c.id.slice(-3), fetchedAt: at }); s.follow(A.id, 1)
  s.putVideo(v(A, 'Cũ', NOW - DAY)); s.putVideo(v(B, 'Cũ', NOW - DAY)); s.putVideo(v(A, 'Mới', NOW)); s.putVideo(v(B, 'Mới', NOW)); s.putVideo(v(A, 'mới', NOW)); assert.deepEqual(s.retitles(), [{ id: '001', old: 'Cũ', now: 'Mới', at: NOW }])
  s.purge(NOW + 31 * DAY); assert.deepEqual(s.retitles(), [])
})
test('tin Windows khi chạm mốc: vài video thì báo từng cái, nhiều thì gộp một tin', () => {
  const l = [row(A, 'Một', 25_000), row(B, 'Hai', 60_000)]; assert.deepEqual(notices(l, { [B.id]: { mark: 50_000, at: 1 } }), [{ title: 'Kênh 1 có video chạm mốc', body: 'Một: 25.000 view (mốc 20.000)' }, { title: 'Kênh 2 có video chạm mốc', body: 'Hai: 60.000 view (mốc 50.000)' }])
  const many = notices([...l, row(C, 'Ba', 30_000), row(A, 'Bốn', 30_000)], {}); assert.equal(many.length, 1); assert.equal(many[0]!.title, '4 video của kênh theo dõi vừa chạm mốc'); assert.equal(many[0]!.body, 'Một, Hai, Ba và 1 video nữa'); assert.deepEqual(notices([], {}), [])
})
test('kênh nên theo dõi: kênh đã kết luận Học theo, và kênh có mặt trong ngách đã lưu', () => {
  const h = hints({ [UC(1)]: { say: 'hoc', at: 1 }, [UC(2)]: { say: 'bo', at: 1 }, [UC(5)]: { say: 'hoc', at: 1 } }, { [`channel:${UC(2)}`]: ['La Mã'], [`channel:${UC(3)}`]: ['La Mã', 'Biển'], 'video:x': ['Biển'], 'video:y': ['Biển'], 'video:z': ['La Mã'] }, new Map([['x', UC(4)], ['y', UC(4)], ['z', UC(1)]]), new Set([UC(5)]))
  assert.deepEqual(h, { learn: [UC(1)], near: [{ id: UC(3), names: ['La Mã', 'Biển'] }, { id: UC(4), names: ['Biển'] }] })
})
test('chủ đề rút từ một video để đem đi kiểm tra: tên riêng và cụm dài trước, thẻ sau, không lặp mảnh', () => {
  const v = { ...row(A, 'The Fall of Constantinople Explained', 1).video, tags: ['byzantine empire', 'history', 'Constantinople', 'a very long tag that nobody would ever type into a search box'] }
  assert.deepEqual(topicWords(v), ['Fall of Constantinople', 'byzantine empire']); assert.deepEqual(topicWords({ ...v, title: '???', tags: [] }), [])
  assert.deepEqual(topicWords({ ...v, title: 'Sự thật về Ai Cập cổ đại', tags: ['lịch sử'] }), ['Ai Cập cổ đại'])
  assert.deepEqual(topicWords({ ...v, title: 'Điều gì xảy ra nếu mặt trăng biến mất?', tags: [] }), ['mặt trăng biến mất'], 'không gợi ý cụm cụt như "nếu mặt trăng biến"')
})
