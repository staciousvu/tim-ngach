import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { setLang } from '../src/core/lang.ts'
import { cleanPrefs } from '../src/core/prefs.ts'
import { apart, clockAt, ZONES } from '../src/core/zone.ts'
import { amount, sceneOf, SCENES } from '../src/core/scene.ts'
import { Banter, LINES, moodOf, type Mood, timeMood } from '../src/core/banter.ts'

afterEach(() => setLang('vi'))
const T = Date.UTC(2027, 0, 1, 5, 4, 9), MIN = 60_000

test('đồng hồ: đúng giờ từng nơi, kiểu 24 và 12 giờ, biết ngày hay đêm', () => {
  assert.deepEqual(clockAt('America/New_York', T), { time: '00:04', sec: '09', half: '', night: true })
  assert.deepEqual(clockAt('Asia/Ho_Chi_Minh', T), { time: '12:04', sec: '09', half: '', night: false })
  assert.deepEqual([clockAt('America/New_York', T, true), clockAt('Asia/Tokyo', T, true)].map(c => [c.time, c.half]), [['12:04', 'SA'], ['2:04', 'CH']])
  setLang('en'); assert.equal(clockAt('Asia/Tokyo', T, true).half, 'PM')
})
test('đồng hồ: nói rõ chênh bao nhiêu so với máy, có giờ mùa hè và chỗ lệch nửa tiếng', () => {
  const vn = 'Asia/Ho_Chi_Minh', at = (z: string, t = T) => apart(z, t, vn)
  assert.deepEqual([at('America/New_York'), at('Asia/Tokyo'), at('Asia/Kolkata'), at(vn)], ['chậm 12 giờ', 'nhanh 2 giờ', 'chậm 1 giờ 30 phút', 'cùng giờ với máy'])
  assert.equal(at('America/Los_Angeles'), 'hôm qua, chậm 15 giờ'); assert.equal(at('Australia/Sydney', T + 9 * 3600_000), 'ngày mai, nhanh 4 giờ')
  assert.deepEqual([at('Europe/London'), at('Europe/London', Date.UTC(2027, 6, 1, 5))], ['chậm 7 giờ', 'chậm 6 giờ'])
})
test('đồng hồ: múi giờ nào trong danh sách cũng dùng được, không trùng', () => {
  assert.equal(new Set(ZONES.map(z => z.id)).size, ZONES.length); for (const z of ZONES) assert.match(clockAt(z.id, T).time, /^\d\d:\d\d$/)
})
test('lựa chọn mới: thiếu hoặc sai thì về mặc định, nền động tắt sẵn', () => {
  assert.deepEqual([cleanPrefs({}).clock, cleanPrefs({}).scene, cleanPrefs({}).banter], [{ on: true, zone: '', h12: false }, { kind: 'tat', level: 'vua' }, true])
  const p = cleanPrefs({ clock: { on: false, zone: 'America/New_York', h12: true }, scene: { kind: 'noel', level: 'nhieu' }, banter: false }); assert.deepEqual([p.clock, p.scene, p.banter], [{ on: false, zone: 'America/New_York', h12: true }, { kind: 'noel', level: 'nhieu' }, false])
  const bad = cleanPrefs({ clock: { zone: 'Sao/Hoa' }, scene: { kind: 'bao', level: 9 } }); assert.deepEqual([bad.clock.zone, bad.scene], ['', { kind: 'tat', level: 'vua' }])
})
test('nền động: theo mùa thì tự đổi cảnh trong năm, chọn cảnh nào thì giữ đúng cảnh đó', () => {
  const on = (m: number, d: number) => sceneOf('theomua', new Date(2027, m - 1, d))
  assert.deepEqual([on(1, 1), on(1, 10), on(2, 5), on(3, 20), on(5, 20), on(7, 20), on(10, 5), on(12, 20), on(12, 31)], ['phaohoa', 'tuyet', 'tet', 'hoadao', 'domdom', 'mua', 'la', 'noel', 'phaohoa'])
  assert.equal(sceneOf('mua', new Date(2027, 11, 25)), 'mua'); assert.equal(sceneOf('tat', new Date()), null)
})
test('nền động: cửa sổ to thì nhiều hạt hơn nhưng có mức trần để máy nhẹ', () => {
  for (const k of Object.keys(SCENES)) { const s = sceneOf(k as keyof typeof SCENES, new Date(2027, 0, 5)); if (!s) continue
    assert.ok(amount(s, 'it', 900, 600) >= 1, k); assert.ok(amount(s, 'it', 1320, 860) < amount(s, 'nhieu', 1320, 860), k); assert.ok(amount(s, 'nhieu', 7680, 4320) <= 260, k) }
})
test('mèo nói vui: cách nhau ít nhất 4 phút, riêng câu chào và lúc quay lại thì nói ngay', () => {
  const b = new Banter(() => 0); assert.ok(b.say('quet', T)); assert.equal(b.say('luu', T + 3 * MIN), null); assert.ok(b.say('ve', T + 3 * MIN, { must: true })); assert.ok(b.say('luu', T + 8 * MIN))
  assert.equal(new Banter(() => .99).say('quet', T), null, 'không phải lần nào cũng nói')
})
test('mèo nói vui: nói hết bộ rồi mới lặp, và không nói hai câu giống nhau liền nhau', () => {
  const b = new Banter(() => .3), all = LINES.ve.length, said = Array.from({ length: all * 3 }, (_, i) => b.say('ve', T + i, { must: true })!)
  assert.equal(new Set(said.slice(0, all)).size, all); for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1])
})
test('mèo nói vui: lâu lâu gọi tên người dùng, không có tên thì thôi', () => {
  const b = new Banter(() => 0), m = b.say('lau', T, { must: true, name: 'anh Minh' })!; assert.match(m, /^Anh Minh ơi, \p{Ll}/u); assert.doesNotMatch(b.say('lau', T, { must: true, name: '' })!, /ơi, /)
})
test('mèo nói vui: câu ngắn, nhiều câu, và việc nào ứng với lời nấy', () => {
  const all = Object.values(LINES).flat(); assert.ok(all.length >= 80, String(all.length)); assert.equal(new Set(all).size, all.length); assert.deepEqual(all.filter(l => l.length > 56), [])
  for (const [k, l] of Object.entries(LINES)) assert.ok(l.length >= 1, k)
  const of = (name: string, args: unknown[] = [], got: unknown = 1) => moodOf(name, args, got)
  assert.deepEqual([of('scan'), of('createNiche'), of('addIdea'), of('follow', ['UC1', true]), of('follow', ['UC1', false]), of('exportRows', [], null), of('queue')], ['quet', 'luu', 'ytuong', 'theodoi', null, null, null] satisfies (Mood | null)[])
  assert.deepEqual([0, 7, 12, 16, 20, 23].map(timeMood), ['khuya', 'sang', 'trua', 'chieu', 'toi', 'khuya'])
})
