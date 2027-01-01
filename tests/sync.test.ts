import assert from 'node:assert/strict'
import test from 'node:test'
import { ENDED, hear, PAUSED, PLAYING } from '../src/core/player.ts'
import type { Line } from '../src/core/script.ts'
import { FASTEST, fit, lineAt, Pacer, partAt, type Slot, slotAt, slots, SLOWEST, wavSeconds } from '../src/core/sync.ts'
import { cleanReading, READING, stretches } from '../src/core/voice.ts'

const say = (at: number, vi: string, x: Partial<Line> = {}): Line => ({ at, text: 'x', vi, ...x })
/** Trình phát và loa giả, chạy bằng đồng hồ giả. sizes: độ dài từng tệp tiếng, undefined là chưa tạo xong. lag: trình phát làm theo lệnh chậm bao lâu. */
function rig(list: Slot[], sizes: (number | undefined)[], lag = 200) {
  let now = 1000, t = 0, on = false, pos = 0, clip = -1, rate = 1, loud = false, over = Infinity, todo: { at: number; run(): void }[] = [], stuck = false
  const log: { k: number; t: number; from: number; rate: number }[] = [], rates: number[] = [], lags: number[] = [], holds: number[] = [], r = { done: false, speed: 1, silent: 0 }
  const order = (run: () => void) => todo.push({ at: now + lag, run })
  const p = new Pacer(list, { size: k => sizes[k], left: () => (sizes[clip] ?? 0) - pos, part: (k, t) => (t - list[k]!.start) / (list[k]!.end - list[k]!.start), at: () => {}, done: () => { r.done = true },
    sing: (k, from, x) => { clip = k; pos = from; rate = x; loud = true; rates.push(x); log.push({ k, t, from, rate: x }) }, rate: x => { rate = x; rates.push(x) }, rest: () => { loud = false }, resume: () => { loud = true },
    hold: () => { holds.push(t); order(() => { on = false }) }, go: () => order(() => { on = true }), seek: s => order(() => { t = s; on = true }) })
  /** Chạy thêm sec giây. */
  const run = (sec: number) => { for (let i = 0; i < sec * 20; i++) { now += 50; for (const x of todo.filter(x => x.at <= now)) x.run(); todo = todo.filter(x => x.at > now)
    if (on && !stuck) t += .05 * r.speed; if (t >= over) { t = over; on = false } if (loud) { pos += .05 * rate; lags.push(t - (list[clip]?.end ?? 0)); if (pos >= sizes[clip]!) { loud = false; p.ended(now) } }
    if (i % 5 === 0) { p.film(t, on ? PLAYING : t >= over ? ENDED : PAUSED, r.speed, now); p.beat(now) } } }
  return { p, run, log, rates, lags, holds, sizes, r, get t() { return t }, get on() { return on }, get loud() { return loud }, get clip() { return clip }, get pos() { return pos }, start: (s = 0) => p.to(s, now), user: (f: 'play' | 'pause' | number) => { if (typeof f === 'number') t = f; else on = f === 'play' }, stall: (v: boolean) => { stuck = v }, ends: (s: number) => { over = s }, ready: () => p.beat(now), rest: () => p.calm(now) }
}
const even = (n: number, len: number): Slot[] => Array.from({ length: n }, (_, i) => ({ start: i * len, end: (i + 1) * len }))

test('mỗi đoạn đọc có chỗ của nó trong video: từ câu đầu tới dòng kế tiếp, kể cả dòng nhạc', () => {
  const lines = [say(0, 'Mở đầu', { head: true }), say(2, 'Một.'), say(5, 'Hai.'), say(9, '[Âm nhạc]'), say(30, 'Ba.'), say(30, 'Bốn.', { p: true })], parts = [{ from: 1, len: 2, text: 'Một. Hai.', who: 0 }, { from: 4, len: 1, text: 'Ba.', who: 0 }, { from: 5, len: 1, text: 'Bốn.', who: 1 }]
  const s = slots(lines, parts, 60); assert.deepEqual(s, [{ start: 2, end: 9 }, { start: 30, end: 30 }, { start: 30, end: 60 }]); assert.equal(slots(lines, parts, 0).at(-1)!.end, Infinity, 'không biết video dài bao nhiêu')
  assert.deepEqual([0, 2, 8.9, 12, 30, 59].map(t => slotAt(s, t)), [0, 0, 0, 1, 2, 2]); assert.equal(slotAt(s, 99), 3, 'qua hết lời rồi')
})
test('tốc độ đọc: vừa khít chỗ trống, nhưng không nhanh hay chậm tới mức khó nghe', () => {
  assert.equal(fit(12, 10), 1.2); assert.equal(fit(10, 10), 1); assert.equal(fit(40, 10), FASTEST); assert.equal(fit(2, 10), SLOWEST); assert.equal(fit(5, 0), FASTEST); assert.equal(fit(5, Infinity), 1); assert.ok(SLOWEST >= .85 && FASTEST <= 1.75)
})
test('giọng chạy theo video: mỗi đoạn bắt đầu đúng lúc, video không phải dừng', () => {
  const g = rig(even(6, 10), [12, 9, 14, 10, 15, 11]); g.start(); g.run(62); assert.deepEqual(g.log.map(x => x.k), [0, 1, 2, 3, 4, 5]); for (const x of g.log) assert.ok(Math.abs(x.t - x.k * 10) < 1, `đoạn ${x.k} bắt đầu ở giây ${x.t}`)
  assert.equal(g.holds.length, 0); assert.ok(g.rates.every(x => x >= SLOWEST && x <= FASTEST)); assert.ok(g.log[4]!.rate > 1.4 && g.log[1]!.rate < 1, 'đoạn dài đọc nhanh, đoạn ngắn đọc chậm'); assert.equal(g.r.done, true)
})
test('câu dịch dài quá: video chờ một chút, không bao giờ lệch quá vài giây, rồi tự chạy tiếp', () => {
  const g = rig(even(4, 5), [14, 6, 6, 4]); g.start(); g.run(40); assert.deepEqual(g.log.map(x => x.k), [0, 1, 2, 3]); assert.ok(g.holds.length > 0); assert.ok(Math.max(...g.lags) < 2.6, `lệch nhiều nhất ${Math.max(...g.lags)}`); assert.ok(g.on, 'phải tự chạy tiếp'); assert.equal(g.r.done, true)
})
test('chưa tạo xong tiếng thì video chờ, có tiếng là chạy lại ngay', () => {
  const g = rig(even(3, 10), [10, undefined, 10]); g.start(); g.run(16); assert.ok(!g.on && g.t < 11.5, 'video phải đứng chờ'); assert.equal(g.p.mood(1e9), 'tao'); g.sizes[1] = 9; g.ready(); g.run(2); assert.ok(g.on && g.loud && g.clip === 1)
  const h = rig(even(2, 10), [undefined, 10]); h.start(); h.run(3); assert.ok(!h.on && h.t < 1); h.sizes[0] = 10; h.ready(); h.run(1); assert.ok(h.on && h.loud)
})
test('chỗ không ai nói: giọng im, chờ tới đúng câu sau', () => {
  const g = rig([{ start: 0, end: 5 }, { start: 30, end: 40 }], [5, 10]); g.start(); g.run(20); assert.equal(g.loud, false); assert.ok(g.on); assert.equal(g.log.length, 1); assert.equal(g.p.mood(21050), 'im'); g.run(11); assert.equal(g.log.length, 2); assert.ok(Math.abs(g.log[1]!.t - 30) < .6)
})
test('người xem dừng thì giọng dừng, phát thì đọc tiếp từ chỗ cũ', () => {
  const g = rig(even(2, 10), [10, 10]); g.start(); g.run(4); g.user('pause'); g.run(1); const at = g.pos; assert.equal(g.loud, false); g.run(5); assert.equal(g.pos, at); g.user('play'); g.run(1); assert.ok(g.loud); assert.equal(g.log.length, 1, 'không đọc lại từ đầu đoạn')
})
test('người xem tua: giọng nhảy tới đúng chỗ, kể cả tua lúc đang dừng', () => {
  const g = rig(even(6, 10), [10, 10, 10, 10, 10, 10]); g.start(); g.run(3); g.user(45); g.run(1); assert.equal(g.clip, 4); assert.ok(Math.abs(g.log.at(-1)!.from - 5) < 1, 'vào giữa đoạn thì đọc từ giữa đoạn'); g.user(12); g.run(1); assert.equal(g.clip, 1)
  g.user('pause'); g.run(3); g.user(38); g.run(1); assert.equal(g.loud, false); g.user('play'); g.run(1); assert.equal(g.clip, 3); assert.ok(g.loud)
})
test('app tua theo câu vừa bấm: lời báo cũ của trình phát không kéo giọng về chỗ cũ', () => {
  const g = rig(even(6, 10), [10, 10, 10, 10, 10, 10], 600); g.start(); g.run(3); g.start(40); g.run(3); assert.deepEqual(g.log.map(x => x.k), [0, 4]); assert.ok(g.on && g.loud && g.t > 41)
})
test('quảng cáo hoặc mạng nghẽn: giờ video đứng yên thì giọng cũng đợi', () => {
  const g = rig(even(2, 10), [10, 10]); g.start(); g.run(3); g.stall(true); g.run(2); assert.equal(g.loud, false); const at = g.pos; g.run(5); assert.equal(g.pos, at); g.stall(false); g.run(1); assert.ok(g.loud); assert.equal(g.log.length, 1)
})
test('xem nhanh 1,5x thì giọng cũng nhanh theo', () => {
  const g = rig(even(3, 12), [10, 10, 10]); g.start(); g.run(1); g.r.speed = 1.5; g.run(20); assert.ok(g.log[1]!.rate > 1.15 && g.log[1]!.rate < 1.35, `${g.log[1]!.rate}`)
})
test('video đang chờ mà người xem bấm phát: để video chạy, có tiếng thì vào đúng chỗ', () => {
  const g = rig(even(4, 10), [10, undefined, 10, 10]); g.start(); g.run(14); assert.equal(g.on, false); g.user('play'); g.run(4); assert.ok(g.on, 'không giằng co với người xem'); g.sizes[1] = 10; g.ready(); g.run(.5); assert.equal(g.clip, 1); assert.ok(g.log.at(-1)!.from > 2)
})
test('tạm nghỉ để mở hộp chọn giọng: giọng dừng, video không tự chạy lại', () => {
  const g = rig(even(3, 10), [10, undefined, 10]); g.start(); g.run(14); g.rest(); g.sizes[1] = 10; g.ready(); g.run(3); assert.equal(g.on, false); assert.equal(g.loud, false); assert.equal(g.p.mood(1e9), 'nghi'); g.user('play'); g.run(1); assert.ok(g.loud)
})
test('bấm dừng: giọng im ngay, không kêu thêm vì trình phát báo chậm', () => {
  const g = rig(even(2, 10), [10, 10], 400); g.start(); g.run(4); const at = g.pos; g.rest(); g.run(.3); assert.equal(g.pos, at)
})
test('video hết trước khi giọng đọc xong câu cuối: vẫn đọc nốt rồi mới xong', () => {
  const g = rig(even(2, 5), [5, 9]); g.ends(10); g.start(); g.run(10.5); assert.ok(!g.on && g.loud, 'video hết mà giọng còn đọc'); g.run(3); assert.equal(g.r.done, true); assert.ok(g.pos >= 9)
  const h = rig(even(3, 5), [5, undefined, 5]); h.ends(15); h.start(); h.run(8); h.user('play'); h.run(12); assert.equal(h.r.done, true, 'video hết mà chưa có tiếng thì cũng thôi, không đợi mãi')
  h.sizes[1] = 5; h.start(); h.run(3); assert.ok(h.on && h.loud, 'nghe lại từ đầu sau khi video đã hết')
})
test('tới chỗ chưa có tiếng: video đứng chờ ngay, không nhích rồi khựng lại', () => {
  const g = rig(even(3, 10), [10, undefined, 10]); g.start(12); g.run(3); assert.equal(g.t, 12); assert.equal(g.on, false); assert.equal(g.p.mood(1e9), 'tao'); g.sizes[1] = 10; g.ready(); g.run(1); assert.ok(g.on && g.loud && g.clip === 1)
})
test('độ dài tệp tiếng đọc từ đầu tệp, kể cả khi có thêm phần khác đứng trước', () => {
  const wav = (sec: number, extra = 0) => { const n = sec * 48000, b = Buffer.alloc(44 + extra + n); b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); if (extra) { b.write('LIST', 36); b.writeUInt32LE(extra - 8, 40) } b.write('data', 36 + extra); b.writeUInt32LE(n, 40 + extra); return new Uint8Array(b) }
  assert.equal(wavSeconds(wav(3)), 3); assert.equal(wavSeconds(wav(2, 34)), 2); assert.equal(wavSeconds(new Uint8Array(10)), 0); const cut = wav(4); new DataView(cut.buffer).setUint32(40, 0xffffffff, true); assert.equal(wavSeconds(cut), 4, 'tệp ghi độ dài sai thì tính theo phần có thật')
})
test('câu đang sáng là câu đang được đọc, tính theo phần đã đọc của đoạn', () => {
  const lines = [say(0, 'Câu một dài vừa phải.'), say(3, '[Nhạc]'), say(6, 'Hai.'), say(8, 'Câu ba cũng dài vừa phải.')], s = { from: 0, len: 4, text: '', who: 0 }
  assert.deepEqual([0, .3, .45, .6, 1].map(x => lineAt(lines, s, 'vi', x)), [0, 0, 2, 3, 3])
})
test('vào giữa đoạn: giây của video đổi ra đúng chỗ trong tiếng, theo câu chứ không chia đều', () => {
  const lines = [say(0, 'Ngắn.'), say(10, '[Nhạc]'), say(12, 'Câu này dài hơn câu kia.'), say(14, 'Hết.')], s = { from: 0, len: 4, text: '', who: 0 }, at = (t: number) => partAt(lines, s, 'vi', t, 20), all = 5 + 24 + 4
  assert.equal(at(0), 0); assert.ok(Math.abs(at(5) - 2.5 / all) < 1e-9); assert.ok(Math.abs(at(11) - 5 / all) < 1e-9, 'đang nhạc thì đợi ở đầu câu sau'); assert.ok(Math.abs(at(12) - 5 / all) < 1e-9); assert.ok(Math.abs(at(14) - 29 / all) < 1e-9); assert.equal(at(99), 1); assert.equal(partAt(lines, s, 'vi', 15, Infinity), 29 / all, 'không biết video dài bao nhiêu thì vào đầu câu cuối')
})
test('đọc theo video thì cắt đoạn ở chỗ người nói nghỉ lâu, để giọng không đọc trước', () => {
  const l = [say(0, 'Một hai ba.'), say(2, 'Bốn năm sáu.'), say(20, 'Bảy tám chín.')]; assert.equal(stretches(l, 'vi', null).length, 1); assert.deepEqual(stretches(l, 'vi', null, true).map(s => [s.from, s.len]), [[0, 2], [2, 1]])
})
test('cách nghe: mặc định đọc theo video, lựa chọn cũ chưa có mục này cũng vậy', () => {
  assert.equal(READING.along, true); assert.equal(cleanReading({ speed: 1.5 }).along, true); assert.equal(cleanReading({ along: false }).along, false)
})
test('lời báo của trình phát: biết tốc độ xem và đang tắt tiếng hay không', () => {
  assert.deepEqual(hear(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 3, playbackRate: 1.5, muted: true } })), { time: 3, rate: 1.5, muted: true })
})
