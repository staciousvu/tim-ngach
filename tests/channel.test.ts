import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bands, calendar, cardOf, cleanNotes, early, finds, linksIn, MARKS, markFor, putNote, recent, series, tally, titles, topics } from '../src/core/channel.ts'
import { Store } from '../src/core/db.ts'
import { Service } from '../src/core/service.ts'
import type { Channel, Row, Video } from '../src/core/types.ts'
import type { YouTube } from '../src/core/youtube.ts'

const DAY = 86_400_000, NOW = new Date(2027, 0, 2, 12).getTime(), UC = (n: number) => `UC${String(n).padStart(22, '0')}`
const ch = (x: Partial<Channel> = {}): Channel => ({ id: UC(1), title: 'Kênh', handle: '@k', createdAt: new Date(2026, 5, 10).toISOString(), subs: 162_000, totalViews: 1, videoCount: 4, uploads: 'UU', thumb: '', fetchedAt: NOW, ...x })
let n = 0
const vid = (title: string, views: number | null, ago = 1, min = 10, x: Partial<Video> = {}): Video => ({ id: `v${++n}`, channelId: UC(1), channelTitle: 'Kênh', title, publishedAt: new Date(NOW - ago * DAY).toISOString(), durationSec: min * 60, views, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: NOW, ...x })

test('mốc view điền sẵn là số tròn không vượt số sub', () => {
  assert.deepEqual([162_000, 906_000, 10_000, 7_400, 300, 0, 9e9].map(markFor), [100_000, 500_000, 10_000, 5_000, 1_000, 1_000, MARKS.at(-1)]); assert.equal(markFor(null), 10_000, 'kênh ẩn số sub')
})
test('đếm video chạm mốc: view bị ẩn thì không tính là chạm', () => {
  const l = [vid('a', 100_000), vid('b', 99_999), vid('c', null)]; assert.deepEqual(tally(l, 100_000), { of: 3, hit: 1, ids: l.map(v => v.id), hits: [l[0]!.id] })
})
test('lúc đầu mất bao lâu: video chạm mốc đăng sớm nhất, chỉ nói khi đã đọc hết kênh', () => {
  const c = ch(), l = [vid('mới', 500_000, 3), vid('đầu', 10, 190), vid('nổ', 120_000, 100), vid('giữa', 20, 150)]
  const e = early(c, l, 100_000, true); assert.equal(e.video?.title, 'nổ'); assert.equal(e.nth, 3); assert.equal(e.months, 3)
  assert.deepEqual(early(c, l, 100_000, false), { why: 'dai' }); assert.deepEqual(early(c, l, 9e8, true), { why: 'chua' }); assert.deepEqual(early(c, [], 1, true), { why: 'chua' })
})
test('mới đây so với trước đó: mười video mới nhất và mười video liền trước', () => {
  const l = Array.from({ length: 23 }, (_, i) => vid(`t${i}`, i < 4 || i > 17 ? 1_000 : 1, i + 1)), r = recent(l, 1_000)
  assert.deepEqual([r.now.of, r.now.hit, r.before?.of, r.before?.hit], [10, 4, 10, 2]); assert.equal(r.from, l[9]!.publishedAt); assert.equal(recent(l.slice(0, 10), 1).before, null)
  assert.deepEqual(recent([...l].reverse(), 1_000).now.ids, r.now.ids, 'không phụ thuộc thứ tự đưa vào')
})
test('độ dài nào ăn: ba nhóm, ranh giới thuộc nhóm dài hơn, nhóm nhiều video chạm mốc nhất đứng đầu lời kết', () => {
  const l = [vid('a', 9, 1, 7.9), vid('b', 9, 1, 8), vid('c', 9, 1, 19), vid('d', 1, 1, 20), vid('e', 9, 1, 60)], b = bands(l, 5)
  assert.deepEqual(b.map(x => [x.from, x.to, x.of, x.hit]), [[3, 8, 1, 1], [8, 20, 2, 2], [20, null, 2, 1]])
})
test('lịch đăng: ô theo ngày trong tuần, trước video cũ nhất đã đọc thì để là chưa biết', () => {
  const l = [vid('a', 1, 0), vid('b', 1, 0), vid('c', 1, 1), vid('d', 1, 20)], c = calendar(l, NOW, false)
  assert.equal(c.weeks.length, 12); assert.ok(c.weeks.every(w => w.length === 7)); const all = c.weeks.flat(), today = all.find(d => d.day === '2027-01-02')!
  assert.equal(today.ids.length, 2); assert.equal(new Date(all[0]!.day + 'T12:00').getDay(), 1, 'tuần bắt đầu từ thứ Hai'); assert.equal(all.at(-1)!.day, '2027-01-03'); assert.equal(all.at(-1)!.state, 'chuatoi')
  assert.equal(all.find(d => d.day === '2026-12-01')!.state, 'chuadoc'); assert.equal(all.find(d => d.day === '2026-12-20')!.state, ''); assert.equal(calendar(l, NOW, true).weeks.flat().filter(d => d.state === 'chuadoc').length, 0)
  assert.equal(c.month, 4, 'số video trong 28 ngày qua'); assert.equal(c.rest, 0); assert.deepEqual(c.days[0], { day: 6, of: 2 }); assert.equal(c.hours[0]!.of, 4); assert.equal(c.hours[0]!.from, 12)
  assert.deepEqual([calendar([], NOW, true).rest, calendar([], NOW, true).days], [null, []])
})
test('loạt video: gom theo phần cố định của tên, bỏ phần có ở gần hết mọi video, mỗi video một loạt', () => {
  const l = [...['Rome', 'Egypt', 'Persia', 'China'].map((x, i) => vid(`Why ${x} Collapsed | CD Media`, 10 * (i + 1))), ...['War', 'Gold', 'Ships'].map((x, i) => vid(`Lost Cities #${i + 1}: ${x} | CD Media`, 5)), vid('One off | CD Media', 999)]
  const s = series(l, 30); assert.deepEqual(s.map(x => [x.name, x.of, x.hit, x.top.views]), [['Why …', 4, 2, 40], ['Lost Cities', 3, 0, 5]]); assert.ok(!s.some(x => x.name.includes('CD Media')))
  assert.deepEqual(series([vid('a b', 1), vid('c d', 1)], 1), [])
})
test('kiểu tiêu đề: cụm lặp lại của một kênh kèm số video và số chạm mốc', () => {
  const l = [vid('The Roman Empire at war', 100), vid('How the Roman Empire fell', 5), vid('Life in the Roman Empire', 200), vid('10 SHIPS?', 1)], t = titles(l, 100)
  assert.deepEqual(t.words[0] && [t.words[0].text, t.words[0].of, t.words[0].hit], ['roman empire', 3, 2]); assert.deepEqual(t.styles.find(s => s.key === 'so')!.of, 1); assert.ok(t.styles.every(s => s.hit <= s.of))
  assert.deepEqual(topics(l).slice(0, 1), ['roman empire']); assert.deepEqual(topics([vid('abc', 1, 1, 10, { tags: ['ancient egypt', 'ancient egypt'] }), vid('xyz', 1, 1, 10, { tags: ['ancient egypt'] })]), ['ancient egypt'], 'không có cụm lặp thì lấy thẻ hay dùng'); assert.deepEqual(topics([1, 2, 3].map(i => vid(`n${i}`, 1, 1, 10, { title: `Người đã đi trước thời đại ${'abc'[i - 1]}`, tags: ['người đã đi', 'người đã đi'] }))).filter(t => t === 'người đã đi'), [], 'bỏ mảnh của cụm dài hơn')
})
test('kênh đáng soi trong máy: mới, ít sub, có video nhiều view; bỏ kênh đã soi', () => {
  const row = (id: number, views: number, x: Partial<Channel> = {}): Row => ({ country: 'US', channel: ch({ id: UC(id), subs: 4_000, ...x }), video: vid('x', views, 3, 10, { channelId: UC(id) }) }), f = { subs: 10_000, views: 50_000, months: 12 }
  const rows = [row(1, 60_000), row(2, 70_000), row(2, 80_000), row(3, 90_000, { subs: 50_000 }), row(4, 90_000, { createdAt: new Date(2020, 1, 1).toISOString() }), row(5, 90_000, { subs: null }), row(6, 10), row(7, 90_000)]
  assert.deepEqual(finds(rows, f, NOW, new Set([UC(7)])).map(x => [x.channel.id, x.hits.length]), [[UC(2), 2], [UC(1), 1]]); assert.equal(finds(rows, f, NOW, new Set(), 1).length, 1)
  assert.equal(finds([rows[1]!, { ...rows[1]!, country: 'DE' }], f, NOW, new Set())[0]!.hits.length, 1, 'một video thấy ở hai nước chỉ tính một')
})
test('thẻ kênh: số chạm mốc, lần đăng gần nhất, ba video cao nhất, kèm ghi chú của người dùng', () => {
  const l = [vid('a', 5, 9), vid('b', 300_000, 2), vid('c', 200_000, 5), vid('d', null, 30)], c = cardOf(ch(), l, true, { why: 'dễ làm', at: 1 })
  assert.deepEqual([c.mark, c.of, c.hit, c.last, c.tops.map(v => v.title), c.note?.why], [100_000, 4, 2, l[1]!.publishedAt, ['b', 'c', 'a'], 'dễ làm']); assert.equal(cardOf(ch(), l, true, { mark: 250_000, at: 1 }).hit, 1); assert.equal(cardOf(ch(), l, true, undefined, 10).mark, 10); assert.equal(cardOf(ch(), [], false).last, '')
})
test('ghi chú về kênh: giữ mốc và lý do, bỏ thứ lạ, ghi chú trống tự mất, lý do ghi từ bản cũ không mất theo phần kết luận đã bỏ', () => {
  let m = putNote({}, UC(1), { why: '  hay  ' }, 5); assert.deepEqual(m, { [UC(1)]: { why: 'hay', at: 5 } }); m = putNote(m, UC(1), { mark: 50_000 }, 6); assert.equal(m[UC(1)]!.why, 'hay')
  m = putNote(m, UC(1), { why: '' }, 7); assert.deepEqual(m, { [UC(1)]: { mark: 50_000, at: 7 } }); assert.deepEqual(putNote(m, UC(1), { mark: null }, 8), {})
  assert.deepEqual(cleanNotes({ [UC(1)]: { say: 'la', mark: -4, why: 3, at: 1 }, xau: { why: 'hay', at: 1 }, [UC(3)]: { say: 'hoc', at: 1 }, [UC(2)]: { say: 'bo', at: 'x', why: 'y'.repeat(999) } }), { [UC(2)]: { why: 'y'.repeat(300), at: 0 } }); assert.deepEqual(cleanNotes(null), {})
})
test('dán nhiều link: nhận link kênh, link video, @tên, bỏ trùng, tối đa mười', () => {
  assert.deepEqual(linksIn(`https://youtube.com/@a, https://youtube.com/@a\nxin chào @b  youtu.be/dQw4w9WgXcQ ${UC(3)}`), ['https://youtube.com/@a', '@b', 'youtu.be/dQw4w9WgXcQ', UC(3)]); assert.equal(linksIn(Array.from({ length: 30 }, (_, i) => `@k${i}`).join(' ')).length, 10); assert.deepEqual(linksIn('AM Bricks Galaxy'), [])
})

const C = UC(5)
function yt(n: number, count: number) {
  const calls: string[] = [], c = ch({ id: C, videoCount: count, uploads: 'UUx' }), v = (i: number) => vid(`t${i}`, i * 1000, i + 1, 10, { id: `x${i}`, channelId: C })
  return { calls, api: { async channels(ids: string[]) { calls.push('channels'); return ids.map(id => id === C ? c : ch({ id })) }, async findChannel() { return c }, async findChannels(q: string) { calls.push('tim:' + q); return [C, UC(6)] }, async videos(ids: string[]) { return ids.map(i => v(+i.slice(1))) },
    async uploads(_p: string, cur: string | null) { calls.push('uploads'); const at = Number(cur ?? 0), ids = Array.from({ length: Math.min(50, n - at) }, (_, i) => `x${at + i}`); return { ids, next: at + 50 < n ? String(at + 50) : null } },
    async search(a: { q: string }) { calls.push('search:' + a.q); return { ids: ['x1', 'x2', 'x3'], next: null } } } as unknown as YouTube }
}
test('soi kênh: kênh tới 1.000 video thì đọc hết để biết lúc đầu, kênh lớn hơn thì dừng ở 50 video dài', async () => {
  const a = yt(120, 120), s = new Store(':memory:'), r = await new Service(s, a.api, () => NOW).profile(C); assert.deepEqual([r.videos.length, r.whole, a.calls.filter(c => c === 'uploads').length], [120, true, 3])
  const big = await new Service(new Store(':memory:'), yt(900, 900).api, () => NOW).profile(C); assert.deepEqual([big.videos.length, big.whole], [900, true]); const b = yt(1500, 1500), t = await new Service(new Store(':memory:'), b.api, () => NOW).profile(C); assert.deepEqual([t.videos.length, t.whole, b.calls.filter(c => c === 'uploads').length], [50, false, 1])
  const had = new Service(s, a.api, () => NOW).held(C)!; assert.deepEqual([had.videos.length, had.whole, had.videos[0]!.id], [120, true, 'x0'], 'số đã đọc còn trong máy để làm thẻ, không gọi lại'); assert.equal(new Service(s, a.api, () => NOW).held(UC(9)), null)
})
test('tìm kênh theo tên: trong máy trước, rồi mới hỏi YouTube; kênh giống vậy thì bỏ chính kênh đó', async () => {
  const a = yt(3, 3), s = new Store(':memory:'), x = new Service(s, a.api, () => NOW); s.putChannel(ch({ id: UC(8), title: 'Đế Chế Cổ' })); s.putChannel(ch({ id: UC(7), title: 'Khác', handle: '@dechecovn' }))
  assert.deepEqual(x.named('de che').map(c => c.id), [UC(8)]); assert.deepEqual(x.named('decheco').map(c => c.id), [UC(7)]); assert.deepEqual(x.named(' '), []); assert.deepEqual((await x.nameSearch('bricks')).map(c => c.id), [C, UC(6)]); assert.ok(a.calls.includes('tim:bricks'))
  const k = await x.kin(['roman empire'], UC(1), 'US'); assert.deepEqual(k.map(z => [z.channel.id, z.hits.length]), [[C, 3]]); assert.deepEqual(await x.kin(['roman empire'], C, 'US'), []); assert.ok(a.calls.includes('search:roman empire'))
})
test('gõ tên thì đoán luôn @tên: bỏ dấu và dấu cách, hỏi YouTube một lần cho mỗi tên, không thấy hay lỗi thì im', async () => {
  const s = new Store(':memory:'), asked: string[] = [], yt = { findChannel: async (r: { handle: string }) => { asked.push(r.handle); if (r.handle === '@loi') throw new Error('mạng'); return r.handle === '@duongluoi' ? ch({ id: UC(8), title: 'Đường Lưới' }) : null } } as unknown as YouTube, svc = new Service(s, yt, () => NOW)
  assert.equal((await svc.guess(' Đường  Lưới '))?.id, UC(8)); await svc.guess('duong luoi'); assert.deepEqual(asked, ['@duongluoi']); assert.equal(s.channel(UC(8))?.title, 'Đường Lưới')
  assert.equal(await svc.guess('khong co'), null); assert.equal(await svc.guess('loi'), null); const n = asked.length; for (const t of ['ab', '', '日本', 'a'.repeat(40), 'https://youtube.com/@x']) assert.equal(await svc.guess(t), null, t); assert.equal(asked.length, n, 'chữ không thể là @tên thì không hỏi')
})
