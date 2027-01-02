import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askFollow, DECIDE, type Duel, followKey, type Gist, type Roundup, SPANS } from '../src/core/followai.ts'
import { setLang } from '../src/core/lang.ts'

const LINES = [{ at: 0, text: 'Once upon a time in Rome' }, { at: 70, text: 'the walls fell <b>' }], W = (n: number) => ({ scripts: Array.from({ length: n }, () => LINES), about: 'kênh không lộ mặt', had: ['Ý cũ'] })
const fake = (answer: unknown) => { const asked: { system: string; prompt: string }[] = [], raw = JSON.stringify(answer); return { asked, by: async (system: string, prompt: string, _s: unknown, _d: unknown, show?: (t: string) => void) => { asked.push({ system, prompt }); if (show) for (const at of [.3, .6, 1]) show(raw.slice(0, Math.ceil(raw.length * at))); return raw } } }

test('mỗi việc cần đúng số video, mã câu hỏi không phụ thuộc thứ tự nhưng theo ngôn ngữ', () => {
  assert.deepEqual(SPANS, { tom: [1, 1], tin: [2, 5], so: [2, 2] }); assert.equal(followKey('so', ['b', 'a']), followKey('so', ['a', 'b'])); assert.notEqual(followKey('tom', ['a']), followKey('tin', ['a']))
  setLang('en'); const en = followKey('tom', ['a']); setLang('vi'); assert.notEqual(en, followKey('tom', ['a']))
})
test('tóm tắt một video: nói gì, có nên làm không, làm thì góc nào; chữ hiện dần, không gửi số liệu', async () => {
  const g = fake({ say: 'Kể chuyện thành Rome.', points: ['Tường đổ', '', 'Vua chạy'], lean: 'nen', why: 'Hợp kênh kể chuyện.', title: '"Đêm Rome thất thủ"', angle: 'Kể từ người gác cổng.' }), seen: Gist[] = [], a = await askFollow(g.by as any, 'tom', W(1), x => seen.push(x as Gist)) as Gist
  assert.deepEqual(a, { say: 'Kể chuyện thành Rome.', points: ['Tường đổ', 'Vua chạy'], lean: 'nen', why: 'Hợp kênh kể chuyện.', title: 'Đêm Rome thất thủ', angle: 'Kể từ người gác cổng.' }); assert.ok(seen.length >= 2); assert.equal(DECIDE[a.lean as 'nen'], 'Nên làm')
  const { prompt, system } = g.asked[0]!; assert.match(prompt, /<video_1>[\s\S]*Once upon/); assert.match(prompt, /<ve_toi>[\s\S]*không lộ mặt/); assert.match(prompt, /<da_co>\n- Ý cũ/); assert.doesNotMatch(prompt, /<b>/); assert.match(system, /Không nêu số view/)
  assert.equal((await askFollow(fake({ say: 'x', lean: 'lạ' }).by as any, 'tom', W(1)) as Gist).lean, '')
})
test('bản tin: mỗi video một dòng đúng thứ tự, số lạ thì bỏ, kèm ý nên làm', async () => {
  const g = fake({ say: 'Tuần này các kênh nói về Rome.', videos: [{ n: 2, say: 'Hai', use: 'Mở bằng câu hỏi' }, { n: 9, say: 'x', use: '' }, { n: 2, say: 'trùng', use: '' }, { n: 1, say: 'Một', use: '' }], ideas: [{ title: 'Ý cũ', why: 'x' }, { title: 'Ý mới', why: 'vì hay' }] }), a = await askFollow(g.by as any, 'tin', W(3)) as Roundup
  assert.deepEqual(a.videos.map(v => [v.n, v.say]), [[2, 'Hai'], [1, 'Một']]); assert.deepEqual(a.ideas, [{ title: 'Ý mới', why: 'vì hay' }])
})
test('so hai kênh cùng đề tài: từng điểm khác nhau, chỗ cả hai bỏ trống, video nên làm', async () => {
  const a = await askFollow(fake({ say: 'A mở nhanh hơn.', rows: [{ what: 'Mở đầu', a: 'Câu hỏi', b: 'Cảnh' }, { what: '', a: 'x', b: 'y' }], gap: ['Không ai nói về dân thường', ''], title: 'Người dân Rome', angle: 'Kể từ chợ' }).by as any, 'so', W(2)) as Duel
  assert.deepEqual([a.rows.length, a.gap, a.title], [1, ['Không ai nói về dân thường'], 'Người dân Rome'])
})
test('thiếu kịch bản, thiếu key hoặc AI trả lời rỗng thì nói rõ; tiếng Anh thì hỏi bằng tiếng Anh', async () => {
  const g = fake({ say: 'x' }); await assert.rejects(askFollow(g.by as any, 'so', W(1)), /Chọn 2 video/); await assert.rejects(askFollow(g.by as any, 'tin', W(6)), /2 đến 5 video/); await assert.rejects(askFollow(null, 'tom', W(1)), /Chưa có key/); await assert.rejects(askFollow(g.by as any, 'tom', { ...W(1), scripts: [[]] }), /chưa có kịch bản/i); await assert.rejects(askFollow(fake({}).by as any, 'tom', W(1)), /Thử lại/)
  setLang('en'); await askFollow(g.by as any, 'so', W(2)); setLang('vi'); assert.doesNotMatch(g.asked.at(-1)!.system, /[ăđơư]/)
})
