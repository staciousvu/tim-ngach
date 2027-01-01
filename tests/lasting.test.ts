import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { brief, cap, compareYears, detrend, explainable, forecast, needNiche, quick, scale, scores, seasons, shade, smooth, spikes, verdict } from '../src/core/lasting.ts'
import { setLang } from '../src/core/lang.ts'
import { type Month, read } from '../src/core/wiki.ts'

const at = (i: number) => `${2016 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`
/** n tháng từ 1/2016. Gợn nhẹ để giống số thật. */
const make = (n: number, f: (i: number) => number): Month[] => Array.from({ length: n }, (_, i) => [at(i), Math.round(f(i) * (1 + Math.sin(i * 2.3) * 0.04))])
const flat = make(132, () => 5000), total = make(132, () => 1e8), winter = make(132, i => i % 12 === 11 ? 15000 : i % 12 === 10 ? 9000 : 5000), fall = make(132, i => 20000 * 0.98 ** i), rise = make(132, i => 2000 * 1.02 ** i), burst = make(132, i => i > 30 && i < 37 ? 300000 : 900)
const score = (l: Month[]) => scores(l, total), say = (l: Month[]) => verdict(read(l, total), score(l)).kind
afterEach(() => setLang('vi'))

test('bỏ phần cả Wikipedia cùng tăng giảm: chủ đề đứng yên trong lúc cả Wikipedia giảm thì đường đi ngang lại', () => {
  const t = make(132, i => i < 66 ? 2e8 : 1e8), l: Month[] = t.map(([m, v]) => [m, v / 20000]), d = detrend(l, t).map(m => m[1])
  assert.ok(Math.max(...d) / Math.min(...d) < 1.01); assert.ok(Math.abs(d.at(-1)! - l.at(-1)![1]) / d.at(-1)! < 0.1, 'giữ mức hiện tại'); assert.deepEqual(detrend(l, []), l, 'không có tổng thì để nguyên')
})
test('mốc trục đứng tròn số và luôn từ 0; ô tháng thường nhạt hẳn so với tháng đông', () => {
  assert.deepEqual(scale(823701, 4), [0, 250000, 500000, 750000, 1000000]); assert.deepEqual(scale(0, 4), [0]); assert.equal(shade(0.5, 6), 8); assert.ok(shade(1, 1.26) < 50 && shade(1.26, 1.26) > 80); assert.equal(shade(6, 6), 100); assert.equal(cap('tháng 9'), 'Tháng 9')
})
test('đường xu hướng: cùng số điểm, san hết mùa, không bị một tháng vọt kéo lệch', () => {
  const s = smooth(winter.map(m => m[1])); assert.equal(s.length, winter.length); const mid = s.slice(12, 120); assert.ok(Math.max(...mid) / Math.min(...mid) < 1.1)
  const one = flat.map(m => m[1]); one[60] = 90000; assert.ok(smooth(one)[60]! < 9000)
  for (const back of [1, 2]) { const late = flat.map(m => m[1]), usual = smooth(late).at(-1)!; late[late.length - back] = 90000; assert.ok(smooth(late).at(-1)! < usual * 1.1, `vọt ở tháng thứ ${back} từ cuối không kéo đường xu hướng lên`) }
})
test('đường xu hướng ở mép cuối: mùa và tháng vọt vừa qua không làm đường ngóc lên, tăng thật thì vẫn theo kịp', () => {
  const autumn = Array.from({ length: 137 }, (_, i) => 1000 * ((i + 6) % 12 === 8 ? 1.25 : 1) * (i === 135 ? 2.7 : 1)), s = smooth(autumn); assert.ok(s.at(-1)! < 1100, `cuối đường là ${s.at(-1)}`); assert.ok(s[0]! > 900 && s[0]! < 1100)
  const up = Array.from({ length: 120 }, (_, i) => 1000 * 1.02 ** i), u = smooth(up); assert.ok(Math.abs(u.at(-1)! / up.at(-1)! - 1) < 0.05); assert.ok(Math.abs(u[0]! / up[0]! - 1) < 0.05)
  assert.equal(smooth([1, 2, 3]).length, 3); assert.deepEqual(smooth([]), [])
})
test('lịch mùa: tháng nào đông hơn thường lệ, và lúc nên đăng', () => {
  const s = seasons(winter, total, '2026-12')!; assert.equal(s.list.length, 12); assert.deepEqual(s.peak, [11, 12]); assert.ok(s.list[11]!.index > s.list[10]!.index && s.list[10]!.index > 1.2); assert.ok(s.list[5]!.index < 1)
  assert.equal(s.from, '2027-09-20', 'đăng trước mùa chừng sáu tuần, lấy mùa sắp tới'); assert.equal(s.until, '2027-10-18')
  assert.deepEqual(seasons(flat, total, '2026-12')!.peak, []); assert.equal(seasons(flat, total, '2026-12')!.from, null); assert.equal(seasons(flat.slice(0, 30), total, '2026-12'), null, 'dưới 3 năm thì chưa nói được mùa')
  assert.deepEqual(seasons(make(132, i => i % 12 === 0 ? 15000 : i % 12 === 11 ? 12000 : 5000), total, '2026-12')!.peak, [12, 1], 'mùa vắt qua năm mới thì vẫn là một mùa, tháng đầu mùa đứng trước')
})
test('chỗ tăng vọt: chỉ tháng khác thường, không tính tháng vốn là mùa, hai tháng liền nhau là một đỉnh', () => {
  const l = flat.map((m): Month => [...m]); l[60]![1] = 30000; l[61]![1] = 14000; l[130]![1] = 20000
  const s = spikes(l); assert.deepEqual(s.map(x => x.month), [at(60), at(130)]); assert.ok(s[0]!.times > 5); assert.deepEqual(spikes(winter), []); assert.deepEqual(spikes(flat), [])
  assert.equal(spikes(make(132, i => i % 9 === 4 ? 40000 + i : 5000)).length, 6, 'nhiều quá thì giữ sáu đỉnh lớn nhất')
})
test('ước đoán: lặp lại mùa, đi tiếp chậm dần theo xu hướng, có khoảng dao động đo từ các lần đoán thử', () => {
  const f = forecast(winter)!; assert.equal(f.list.length, 12); assert.equal(f.list[0]!.month, '2027-01'); assert.ok(f.list[11]!.mid > f.list[5]!.mid * 2); for (const x of f.list) assert.ok(x.low < x.mid && x.mid < x.high); assert.ok(f.miss < 0.15, String(f.miss))
  const up = forecast(rise)!; assert.ok(up.list[11]!.mid > rise.at(-1)![1] * 0.95 && up.list[11]!.mid < rise.at(-1)![1] * 1.6)
  const odd = flat.map((m): Month => [...m]); odd[131]![1] = 50000; assert.ok(forecast(odd)!.list[3]!.mid < 8000, 'một tháng vọt cuối cùng không kéo cả năm tới lên'); assert.equal(forecast(flat.slice(0, 40)), null, 'ít số quá thì không đoán')
})
test('điểm: từ 0 tới 100, so đúng hơn kém, chỉ lấy từ số Wikipedia', () => {
  for (const l of [flat, winter, fall, rise, burst]) for (const v of Object.values(score(l))) assert.ok(v >= 0 && v <= 100 && Number.isInteger(v), JSON.stringify(score(l)))
  assert.ok(score(flat).steady > 80); assert.ok(score(burst).steady < 40); assert.ok(score(rise).trend > 60); assert.ok(score(fall).trend < 40); assert.ok(Math.abs(score(flat).trend - 50) < 8)
  assert.ok(score(make(132, () => 50000)).demand > score(flat).demand); const small = make(132, () => 1e7); assert.ok(scores(flat, small).demand > score(flat).demand, 'cùng số lượt, Wikipedia nhỏ hơn thì chủ đề được quan tâm hơn'); assert.ok(scores(flat, []).demand > 0)
})
test('kết luận: lâu dài, theo mùa, làm nhanh, cân nhắc, nên tránh, mở rộng', () => {
  assert.equal(say(flat), 'lau'); assert.equal(say(rise), 'lau'); assert.equal(say(winter), 'mua'); assert.equal(say(burst), 'tranh'); assert.equal(say(make(132, () => 90)), 'rong'); assert.equal(say(flat.slice(0, 12)), 'chua')
  assert.equal(say(make(132, i => i > 128 ? 30000 : 5000)), 'nhanh'); assert.equal(say(fall), 'can'); assert.equal(say(make(132, i => i < 80 ? 40000 : 5000 * 0.95 ** (i - 80))), 'tranh')
  for (const l of [flat, rise, winter, burst, fall]) { const v = verdict(read(l, total), score(l)); assert.ok(v.title && v.why); assert.ok(v.next.length >= 1 && v.next.length <= 3) }
})
test('số nhanh: 12 tháng qua, so với 12 tháng trước đó, tháng mạnh nhất, đỉnh cao nhất', () => {
  const q = quick(winter); assert.equal(q.month[0], '2026-12'); assert.ok(Math.abs(q.change!) < 0.05); assert.equal(q.best, 12); assert.equal(q.top[1], Math.max(...winter.map(m => m[1]))); assert.equal(quick(flat.slice(0, 20)).change, null); assert.ok(quick(fall).change! < -0.15)
})
test('chồng các năm: mỗi năm 12 ô, tháng chưa có số thì trống, năm mới nhất đứng đầu', () => {
  const y = compareYears(flat.slice(3, 125)); assert.equal(y[0]!.year, '2026'); assert.equal(y[0]!.list.length, 12); assert.equal(y[0]!.list[11], null); assert.equal(y.at(-1)!.year, '2016'); assert.equal(y.at(-1)!.list[0], null)
})
test('một dòng trong bảng nhánh và bảng ngôn ngữ', () => {
  const b = brief({ lang: 'en', title: 'X', about: '' }, rise, total); assert.equal(b.kind, 'tang'); assert.ok(b.change! > 0.3); assert.equal(b.spark.length, 60); assert.ok(b.share! > 0); assert.ok(b.score > 0); assert.equal(brief({ lang: 'en', title: 'X', about: '' }, flat, []).share, null)
})
test('gợi ý điểm Độ bền cho ngách: 1 tới 5, thiếu số thì không gợi ý', () => {
  const n = (l: Month[]) => needNiche(read(l, total), score(l)); assert.ok(n(flat)! >= 4); assert.equal(n(burst), 1); assert.equal(n(flat.slice(0, 12)), null); assert.ok(n(fall)! <= 3)
})
test('chỉ nhờ AI giải thích tháng có trong danh sách đỉnh', () => { const l = flat.map((m): Month => [...m]); l[60]![1] = 30000; assert.equal(explainable(l, at(60))?.month, at(60)); assert.equal(explainable(l, at(61)), null) })
test('kết luận có tiếng Anh', () => {
  setLang('en'); for (const l of [flat, rise, winter, burst, fall, flat.slice(0, 12), make(132, () => 90)]) { const v = verdict(read(l, total), score(l)); assert.doesNotMatch(v.title + v.why + v.next.map(n => n.text).join(' '), /[ạảãáâậầấẩăắằặđêếềệểịỉĩíọỏõóôộồốổơớờợởụủũúưứừửữýỵỷỹ]/i) }
})
