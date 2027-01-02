import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanHeard, forReading, MOST, putHeard, refs, sayChannel, type Tale, tellChannel } from '../src/core/chantalk.ts'
import type { Video } from '../src/core/types.ts'

const UC = (n: number) => `UC${String(n).padStart(22, '0')}`, LINES = [{ at: 0, text: 'Once upon a time in Rome' }, { at: 130, text: 'the walls fell <b>' }]
const fake = (answer: unknown) => { const asked: { system: string; prompt: string }[] = [], raw = JSON.stringify(answer); return { asked, by: (async (system: string, prompt: string, _s: unknown, _d: unknown, show?: (t: string) => void) => { asked.push({ system, prompt }); if (show) for (const at of [.3, .6, 1]) show(raw.slice(0, Math.ceil(raw.length * at))); return raw }) as any } }
const TALE = { line: 'Kênh kể ngược từ kết cục.', open: 'Nêu cái kết trước [1, 0:00].', tell: 'Mỗi phần khó hơn.', hold: 'Để ngỏ câu hỏi [2, 2:10].', voice: 'Chậm, ít tính từ.', end: 'Quay lại câu hỏi đầu.', learn: 'Mở bằng cái kết.' }

test('AI kể kênh làm thế nào: gửi lời của từng video có đánh số, hiện dần từng dòng, nhớ đã nghe video nào', async () => {
  const g = fake(TALE), seen: Tale[] = [], t = await tellChannel(g.by, ['a', 'b'], [LINES, LINES], x => seen.push(x)); assert.equal(t.line, TALE.line); assert.deepEqual(t.videos, ['a', 'b']); assert.ok(seen.length >= 2 && !seen[0]!.learn && seen[0]!.line)
  const { prompt, system } = g.asked[0]!; assert.match(prompt, /<video_1>\n\[0:00\] Once[\s\S]*<\/video_1>[\s\S]*<video_2>/); assert.doesNotMatch(prompt, /<b>/); assert.match(system, /\[1, 2:10\]/); assert.match(system, /Không nêu số view/)
  await assert.rejects(tellChannel(null, ['a'], [LINES]), /Chưa có key/); await assert.rejects(tellChannel(g.by, [], []), /ít nhất một video/); await assert.rejects(tellChannel(g.by, ['a'], [[]]), /chưa có kịch bản/i); await assert.rejects(tellChannel(fake({}).by, ['a'], [LINES]), /Thử lại/)
})
test('hỏi về kênh: câu trả lời hiện dần, kèm mục số liệu app tự có và câu hỏi tiếp, bỏ mục lạ', async () => {
  const g = fake({ answer: 'Họ mở bằng **cái kết** [1, 0:00].', see: ['lich', 'la', 'lich'], next: ['Kết ra sao?', '', 'Họ nói gì?', 'x', 'y'] }), seen: string[] = []
  const a = await sayChannel(g.by, { videos: ['a', 'b'], scripts: [LINES, LINES], about: 'không lộ mặt', past: [{ ask: 'Câu cũ', say: 'Trả lời cũ [2, 0:05]', videos: ['c'], see: [], next: [] }, { ask: 'Câu mới', say: 'Ý này [1, 0:05]', videos: ['a', 'b'], see: [], next: [] }] }, ' Mở đầu thế nào? ', x => seen.push(x.say))
  assert.deepEqual(a, { ask: 'Mở đầu thế nào?', say: 'Họ mở bằng cái kết [1, 0:00].', videos: ['a', 'b'], see: ['lich'], next: ['Kết ra sao?', 'Họ nói gì?'] }); assert.ok(seen.length >= 2)
  const { prompt, system } = g.asked[0]!; assert.match(prompt, /<cau_hoi>Mở đầu thế nào\?<\/cau_hoi>$/); assert.match(prompt, /<ve_toi>[\s\S]*không lộ mặt/); assert.match(prompt, /Trả lời cũ\n/, 'lần trước nghe video khác thì số thứ tự không còn đúng, phải bỏ'); assert.match(prompt, /Ý này \[1, 0:05\]/); assert.match(system, /lich[\s\S]*dodai/)
  await assert.rejects(sayChannel(g.by, { videos: ['a'], scripts: [LINES], about: '', past: [] }, '  '), /Nhập câu hỏi/)
})
test('chỗ dẫn video và phút thành nút bấm; sai số video hay quá độ dài thì để nguyên chữ', () => {
  assert.deepEqual(refs('Mở [1, 2:10] rồi [2, 1:00:05].', [600, 4000]), ['Mở ', { video: 0, at: 130, text: '2:10' }, ' rồi ', { video: 1, at: 3605, text: '1:00:05' }, '.'])
  assert.deepEqual(refs('Ở [1, 0:10; 2, 0:20]', [600, 600]), ['Ở ', { video: 0, at: 10, text: '0:10' }, { video: 1, at: 20, text: '0:20' }]); assert.deepEqual(refs('Ở [video 2, 0:20] và [0:30]', [600, 600]), ['Ở ', { video: 1, at: 20, text: '0:20' }, ' và [0:30]'])
  assert.deepEqual(refs('Ở [0:30]', [600]), ['Ở ', { video: 0, at: 30, text: '0:30' }], 'chỉ nghe một video thì không cần số'); assert.deepEqual(refs('Ở [3, 0:10] hay [1, 59:00]', [600, 600]), ['Ở [3, 0:10] hay [1, 59:00]']); assert.deepEqual(refs('', [1]), [])
})
test('chọn video để AI nghe: nhiều view nhất, ưu tiên video đã có kịch bản và không quá dài', () => {
  const v = (id: string, views: number | null, min: number) => ({ id, views, durationSec: min * 60 }) as Video, l = [v('a', 10, 10), v('b', 900, 90), v('c', 800, 12), v('d', 700, 20), v('e', 600, 15), v('f', null, 9)]
  assert.deepEqual(forReading(l, new Set()), ['c', 'd']); assert.deepEqual(forReading(l, new Set(['e'])), ['e', 'c']); assert.deepEqual(forReading([v('b', 9, 90)], new Set()), ['b'], 'chỉ có video dài thì đành nghe video dài'); assert.deepEqual(forReading([], new Set()), [])
})
test('cất cuộc hỏi đáp theo kênh: giữ 30 câu, 60 kênh, dọn thứ lạ', () => {
  const talk = { ask: 'a', say: 'b', videos: ['x'], see: ['lich' as const], next: [] }; let m = putHeard({}, UC(1), { tale: { ...TALE, videos: ['x'] } }, 5); m = putHeard(m, UC(1), { talks: Array.from({ length: 40 }, () => talk) }, 6)
  assert.equal(m[UC(1)]!.talks.length, 30); assert.equal(m[UC(1)]!.tale!.line, TALE.line); for (let i = 2; i < 70; i++) m = putHeard(m, UC(i), { talks: [talk] }, i + 10); assert.equal(Object.keys(m).length, 60); assert.ok(!m[UC(1)])
  assert.deepEqual(cleanHeard({ xau: { talks: [talk] }, [UC(1)]: { at: 3, talks: [{ ask: '', say: 'x' }, { ...talk, see: ['la'], videos: [1, 'x'] }], tale: { line: 5 } }, [UC(2)]: { talks: [] } }), { [UC(1)]: { at: 3, talks: [{ ...talk, see: [] }] } }); assert.deepEqual(cleanHeard(null), {}); assert.ok(MOST >= 3)
})
