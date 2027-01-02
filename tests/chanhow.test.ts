import assert from 'node:assert/strict'
import { test } from 'node:test'
import { facts, mapFrame, snap } from '../src/core/chanhow.ts'
import type { Channel, Video } from '../src/core/types.ts'

const DAY = 86_400_000, NOW = new Date(2027, 0, 2, 12).getTime(), C: Channel = { id: `UC${'1'.repeat(22)}`, title: 'Kênh', handle: '@k', createdAt: new Date(2026, 5, 10).toISOString(), subs: 100_000, totalViews: 1, videoCount: 9, uploads: 'UU', thumb: '', fetchedAt: NOW }
let n = 0
const vid = (title: string, views: number | null, ago: number, min = 10): Video => ({ id: `v${++n}`, channelId: C.id, channelTitle: 'Kênh', title, publishedAt: new Date(NOW - ago * DAY).toISOString(), durationSec: min * 60, views, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: NOW })
const at = (l: Video[], key: string, mark = 100, whole = true) => facts(C, l, mark, whole, NOW).find(f => f.key === key)

test('lịch đăng: đếm tuần có video kể từ video đầu tiên, nói luôn khi kênh đang nghỉ', () => {
  const l = [1, 8, 15, 22, 29].map(d => vid('a', 200, d)), f = at(l, 'lich')!; assert.equal(f.say, 'Đăng đều, 5 tuần gần nhất tuần nào cũng có video'); assert.match(f.more, /^4 video trong 28 ngày qua, hay lên Thứ Sáu/); assert.deepEqual(f.ids, l.map(v => v.id))
  assert.equal(at([vid('a', 200, 1), vid('b', 1, 29)], 'lich')!.say, 'Có video trong 2 trên 5 tuần gần nhất'); const off = at([vid('a', 200, 40), vid('b', 1, 50)], 'lich')!; assert.equal(off.say, 'Đã 40 ngày chưa đăng video dài nào'); assert.equal(off.ids.length, 1)
  assert.equal(at([vid('a', 1, 1), vid('b', 1, 400)], 'lich', 100, true)!.say, 'Có video trong 1 trên 12 tuần gần nhất', 'chỉ nhìn 12 tuần')
})
test('độ dài: nhóm có nhiều video chạm mốc nhất, chưa video nào chạm thì nói nhóm đông nhất', () => {
  const l = [vid('a', 200, 1, 5), vid('b', 200, 2, 12), vid('c', 300, 3, 14), vid('d', 1, 4, 15), vid('e', 1, 5, 30)], f = at(l, 'dodai')!; assert.equal(f.say, 'Video 8 đến 20 phút chạm mốc nhiều nhất'); assert.equal(f.more, '2 trong 3 video của nhóm này chạm mốc'); assert.equal(f.ids.length, 3)
  const g = at(l, 'dodai', 9_999)!; assert.equal(g.say, 'Hay làm video 8 đến 20 phút'); assert.equal(g.more, '3 trong 5 video, chưa video nào chạm mốc'); assert.equal(at([vid('a', 900, 1, 40)], 'dodai')!.say, 'Video trên 20 phút chạm mốc nhiều nhất')
})
test('tiêu đề: chỉ gọi là hay dùng khi có ở ít nhất nửa số video chạm mốc', () => {
  const f = at([vid('7 thành phố chìm', 200, 1), vid('10 vị vua', 200, 2), vid('Kinh đô bị quên', 200, 3), vid('Một ngày thường', 1, 4)], 'tieude')!; assert.equal(f.say, 'Tiêu đề hay có con số'); assert.equal(f.more, '2 trong 3 video chạm mốc đặt tên như vậy'); assert.equal(f.ids.length, 2)
  const g = at([vid('7 thành phố chìm', 200, 1), vid('Vua đầu tiên', 200, 2), vid('Kinh đô bị quên', 200, 3)], 'tieude')!; assert.equal(g.say, 'Tiêu đề không theo một kiểu nào'); assert.deepEqual(g.ids, [])
})
test('loạt: loạt có nhiều video chạm mốc nhất, không có loạt nào cũng là một điều đáng biết', () => {
  const l = [...[1, 2, 3].map(i => vid(`Rome | tập ${i}`, i === 1 ? 200 : 1, i)), ...[1, 2, 3].map(i => vid(`Egypt | chuyện ${'abc'[i]}`, 200, i + 5))], f = at(l, 'loat')!; assert.equal(f.say, 'Loạt chạm mốc nhiều nhất: Egypt'); assert.equal(f.more, '3 trong 3 video của loạt chạm mốc')
  assert.equal(at(Array.from({ length: 10 }, (_, i) => vid(['Trăng', 'Sông', 'Núi', 'Biển', 'Gió', 'Mưa', 'Đá', 'Cát', 'Lửa', 'Băng'][i]!, 200, i)), 'loat')!.say, 'Không làm theo loạt'); assert.equal(at([vid('Trăng', 1, 1)], 'loat'), undefined, 'quá ít video thì chưa nói được')
})
test('lúc đầu: kể ra số tháng và thứ tự video; chưa đọc hết kênh thì không nói gì thay vì báo chưa rõ', () => {
  const l = [vid('mới', 500, 1), vid('đầu tiên nổi', 200, 30), vid('mở hàng', 1, 120)], f = at(l, 'dau')!; assert.equal(f.say, 'Mất 5 tháng, tới video thứ 2 mới chạm mốc'); assert.match(f.more, /^đầu tiên nổi, đăng /); assert.deepEqual(f.ids, [l[1]!.id])
  assert.equal(at(l, 'dau', 100, false), undefined); assert.equal(at(l, 'dau', 9_999)!.say, 'Chưa video nào chạm mốc này'); assert.equal(at([vid('một', 200, 200)], 'dau')!.say, 'Chạm mốc ngay từ video đầu tiên')
})
test('mười video mới: đặt cạnh mười video trước, nhắc video mới còn ít thời gian gom view', () => {
  const f = at(Array.from({ length: 20 }, (_, i) => vid('x', i < 3 || i > 13 ? 200 : 1, i + 1)), 'gan')!; assert.equal(f.say, '3 trong 10 video mới nhất chạm mốc'); assert.equal(f.more, '10 video trước đó có 6. Video mới còn ít thời gian gom view.'); assert.equal(f.ids.length, 10)
  assert.equal(at([vid('x', 1, 1)], 'gan'), undefined, 'kênh ít video thì câu này không thêm được gì')
})
test('khung bản đồ: trục view theo nấc mười, luôn chứa mốc, video ẩn view không làm hỏng', () => {
  const l = [vid('a', 1_500, 1), vid('b', 320_000, 90), vid('c', null, 30), vid('d', 0, 10)], f = mapFrame(l, 100_000); assert.deepEqual([f.low, f.high, f.ticks], [1_000, 1_000_000, [1_000, 10_000, 100_000, 1_000_000]]); assert.ok(f.from <= Date.parse(l[1]!.publishedAt) && f.until >= Date.parse(l[0]!.publishedAt))
  assert.equal(mapFrame(l, 5_000_000).high, 10_000_000); const one = mapFrame([vid('a', 500, 1)], 500); assert.ok(one.until > one.from && one.high > one.low)
})
test('kéo mốc: số tròn hai chữ số, không ra ngoài khoảng cho phép', () => {
  assert.deepEqual([12_345, 98_765, 1_049, 149_999, 3, 9e12].map(snap), [12_000, 99_000, 1_000, 150_000, 100, 100_000_000])
})
