import assert from 'node:assert/strict'
import { test } from 'node:test'
import { own, pack, unpack } from '../src/core/backup.ts'
import { askChannel, cleanMolds, type Hard, isMold, type MoldAnswer, moldId, needs, putSaid, type Work, workKey } from '../src/core/chanai.ts'
import { Store } from '../src/core/db.ts'
import { setLang } from '../src/core/lang.ts'
import { cleanTelling } from '../src/core/telling.ts'
import type { Pitch } from '../src/core/pitch.ts'

const LINES = [{ at: 0, text: 'Once upon a time in Rome' }, { at: 70, text: 'the walls fell <b>' }], W = (n: number): Work => ({ scripts: Array.from({ length: n }, () => LINES), about: 'kênh không lộ mặt', had: ['Ý cũ'] })
const fake = (answer: unknown) => { const asked: { system: string; prompt: string }[] = [], raw = JSON.stringify(answer); return { asked, by: async (system: string, prompt: string, _s: unknown, _d: unknown, show?: (t: string) => void) => { asked.push({ system, prompt }); if (show) for (const at of [.3, .6, 1]) show(raw.slice(0, Math.ceil(raw.length * at))); return raw } } }
const T = { open: 'Mở bằng một cảnh', parts: [{ name: 'Cảnh mở', does: 'Đặt câu hỏi' }], hooks: [{ at: '1:10', how: 'Hé lộ' }], learn: ['Kể từ cuối'] }

test('mỗi việc cần đúng số video: khuôn 2 đến 3, mổ xẻ 1, ý tưởng và độ khó 1 đến 3', () => {
  assert.deepEqual([needs('khuon', 1), needs('khuon', 2), needs('khuon', 3), needs('khuon', 4)], [false, true, true, false]); assert.deepEqual([needs('ytuong', 0), needs('ytuong', 1), needs('kho', 3), needs('kho', 4)], [false, true, true, false])
  assert.equal(workKey('kho', ['b', 'a']), workKey('kho', ['a', 'b'])); assert.notEqual(workKey('kho', ['a']), workKey('ytuong', ['a'])); setLang('en'); const en = workKey('kho', ['a']); setLang('vi'); assert.notEqual(en, workKey('kho', ['a']))
})
test('rút khuôn: gửi lời của từng video, không gửi tên hay số liệu, chữ hiện dần, có tên khuôn', async () => {
  const g = fake({ name: 'Kể ngược từ kết cục', ...T }), seen: any[] = [], a = await askChannel(g.by as any, 'khuon', W(2), x => seen.push(x)) as MoldAnswer
  assert.equal(a.name, 'Kể ngược từ kết cục'); assert.deepEqual(a.parts, T.parts); assert.ok(seen.length >= 2); const { prompt, system } = g.asked[0]!
  assert.match(prompt, /<video_1>[\s\S]*Once upon[\s\S]*<\/video_1>[\s\S]*<video_2>/); assert.doesNotMatch(prompt, /<b>/); assert.doesNotMatch(prompt, /ve_toi/, 'khuôn không cần phần Về bạn'); assert.match(system, /không chép/i)
  await assert.rejects(askChannel(g.by as any, 'khuon', W(1)), /2 đến 3 video/); await assert.rejects(askChannel(null, 'khuon', W(2)), /Chưa có key/); await assert.rejects(askChannel(g.by as any, 'khuon', { ...W(2), scripts: [LINES, []] }), /chưa có kịch bản/i); await assert.rejects(askChannel(fake({}).by as any, 'khuon', W(2)), /Thử lại/)
})
test('mười ý tưởng khác góc: có Về bạn, bỏ ý trùng với ý đã có, tối đa mười', async () => {
  const g = fake({ videos: [{ title: 'ý cũ', angle: 'x', level: 'de', why: '' }, ...Array.from({ length: 14 }, (_, i) => ({ title: `"Ý ${i}"`, angle: 'góc', level: i ? 'vua' : 'la', why: 'vì' }))] }), l = await askChannel(g.by as any, 'ytuong', W(1)) as Pitch[]
  assert.equal(l.length, 10); assert.equal(l[0]!.title, 'Ý 0'); assert.equal(l[0]!.level, 'vua'); assert.match(g.asked[0]!.prompt, /<ve_toi>[\s\S]*không lộ mặt/); assert.match(g.asked[0]!.prompt, /<da_co>\n- Ý cũ/)
})
test('khó làm theo tới đâu: cần gì, AI làm thay được phần nào, có phải lộ mặt không', async () => {
  const g = fake({ lean: 'vua', line: 'Làm được nếu chịu tìm tư liệu.', face: 'khong', faceWhy: 'Chỉ có giọng kể.', need: [{ what: 'Tranh cổ', how: 'Ảnh hết bản quyền', ai: 'duoc' }, { what: '', how: 'x', ai: 'duoc' }, { what: 'Giọng đọc', how: 'x', ai: 'sai' }], first: ['Viết 1 bài', ''] }), a = await askChannel(g.by as any, 'kho', W(1)) as Hard
  assert.deepEqual([a.lean, a.face, a.need.length, a.need[1]!.ai, a.first], ['vua', 'khong', 2, 'mot', ['Viết 1 bài']]); assert.match(g.asked[0]!.system, /chỉ đọc lời/i)
  setLang('en'); await askChannel(g.by as any, 'kho', W(1)); setLang('vi'); assert.doesNotMatch(g.asked.at(-1)!.system, /[ăđơư]/)
})
test('mổ xẻ một video: thêm chỗ dài dòng, bản phân tích cũ vẫn đọc được', () => {
  assert.deepEqual(cleanTelling({ ...T, slow: [{ at: '4:20', how: 'Lặp lại ý cũ' }, { at: 'x', how: '' }] })!.slow, [{ at: '4:20', how: 'Lặp lại ý cũ' }]); assert.equal('slow' in cleanTelling(T)!, false); assert.equal('slow' in cleanTelling({ ...T, slow: [] })!, false)
})
test('câu trả lời được nhớ: mới nhất trước, có giới hạn, khuôn có mã riêng dùng được làm mẫu', () => {
  let m: any = {}; for (let i = 0; i < 90; i++) m = putSaid(m, `k${i}`, 'UC1', [i] as any, i); assert.equal(Object.keys(m).length, 60); assert.ok(m.k89 && !m.k0)
  const id = moldId(['b', 'a']); assert.equal(id, moldId(['a', 'b'])); assert.ok(isMold(id) && /^[\w-]{1,40}$/.test(id)); assert.equal(isMold('dQw4w9WgXcQ'), false)
  assert.deepEqual(cleanMolds([{ id, name: ' Khuôn ', videos: ['a', 'b', 5], channel: 'Kênh', at: 3 }, { id: 'dQw4w9WgXcQ', name: 'x' }, { id: 'khuon-1', name: '' }, null]), [{ id, name: 'Khuôn', videos: ['a', 'b'], channel: 'Kênh', at: 3 }])
})
test('sao lưu đem theo ghi chú về kênh, các khuôn và cuộc hỏi đáp về kênh, rồi trả lại đúng chỗ', () => {
  const s = new Store(':memory:'), prefs = new Store(':memory:'), id = moldId(['a', 'b']), note = { [`UC${'1'.repeat(22)}`]: { why: 'hay', at: 1 } }; s.setSetting('kenhghi', JSON.stringify(note)); s.setSetting('khuon', JSON.stringify([{ id, name: 'Khuôn', videos: ['a', 'b'], channel: 'Kênh', at: 3 }])); s.putTelling(id, T); const heard = { [`UC${'1'.repeat(22)}`]: { at: 2, talks: [{ ask: 'Mở đầu?', say: 'Nêu cái kết [1, 0:05].', videos: ['a'], see: ['lich'], next: [] }] } }; s.setSetting('kenhnoi', JSON.stringify(heard))
  const o = own(s); assert.deepEqual(o.notes, note); assert.equal(o.molds?.length, 1); const b = unpack(JSON.stringify(pack(s, null, prefs, '1', 1))), t = new Store(':memory:'); t.replaceOwn(b.real!, 5)
  assert.deepEqual(JSON.parse(t.setting('kenhghi')!), note); assert.deepEqual(JSON.parse(t.setting('kenhnoi')!), heard); assert.equal(JSON.parse(t.setting('khuon')!)[0].id, id); assert.deepEqual(t.telling(id), T)
  const old = JSON.parse(JSON.stringify(pack(s, null, prefs, '1', 1))); delete old.real.notes; delete old.real.molds; delete old.real.heard; t.replaceOwn(unpack(JSON.stringify(old)).real!, 6); assert.deepEqual(JSON.parse(t.setting('kenhghi')!), note, 'bản sao lưu cũ không có phần này thì giữ nguyên'); assert.deepEqual(JSON.parse(t.setting('kenhnoi')!), heard)
})
