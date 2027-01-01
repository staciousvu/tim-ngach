import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import type { Asker } from '../src/core/ai.ts'
import { Store } from '../src/core/db.ts'
import { speakGemini } from '../src/core/gemini.ts'
import { setLang } from '../src/core/lang.ts'
import { hushedUntil, PAUSED, PLAYING } from '../src/core/player.ts'
import { cleanPrefs, DEFAULTS } from '../src/core/prefs.ts'
import { type Line, SKIPPED } from '../src/core/script.ts'
import { TONGUES } from '../src/core/tongue.ts'
import { type Cast, castOf, cleanCast, cleanReading, hoarse, lead, SPEEDS, stretches, speakerName, VOICE_MODELS, voiceModel, VOICES, voicesOf } from '../src/core/voice.ts'

const say = (at: number, vi?: string, x: Partial<Line> = {}): Line => ({ at, text: `Line at ${at}.`, ...(vi && { vi }), ...x })
const fake = (answer: unknown) => { const asked: { system: string; prompt: string; schema: any }[] = [], by: Asker = async (system, prompt, schema, _spent, show) => { asked.push({ system, prompt, schema }); const t = typeof answer === 'string' ? answer : JSON.stringify(answer); show?.(t.slice(0, Math.floor(t.length * .7))); show?.(t); return t }; return { by, asked } }
const people: Cast['people'] = [{ name: 'Người dẫn', kind: 'nam' }, { name: 'Mẹ', kind: 'nu' }, { name: 'Niki', kind: 'be' }]

test('bảo video dừng: lời báo phát tới muộn không bị tưởng là người xem bấm phát', () => {
  assert.equal(hushedUntil(PLAYING, 1000), 2500); assert.equal(hushedUntil(PAUSED, 1000), 0, 'đang dừng thì báo phát là người xem vừa bấm'); assert.equal(hushedUntil(0, 1000), 0, 'đã hết phim cũng vậy')
  for (const s of [-1, 3, 5]) assert.equal(hushedUntil(s, 1000), 9000, 'mạng chậm: video chưa kịp chạy thì lát nữa nó mới tự chạy')
})
test('tên model khi báo hết lượt: model giọng đọc phải ra đúng tên của nó', () => {
  assert.equal(speakerName('gemini-3.8-flash-tts'), 'Gemini 3.8 Flash TTS'); assert.equal(speakerName('gemini-3.8-flash-lite-tts'), 'Gemini 3.8 Flash-Lite TTS'); assert.equal(speakerName('gemini-helium'), undefined)
})
test('danh sách giọng: đủ 30 giọng, không trùng, có cả nam lẫn nữ', () => {
  assert.equal(VOICES.length, 30); assert.equal(new Set(VOICES.map(v => v.id)).size, 30); assert.equal(VOICES.filter(v => v.kind === 'nu').length, 14); assert.ok(VOICES.every(v => v.note))
  assert.equal(VOICES.find(v => v.id === 'Kore')!.kind, 'nu'); assert.equal(VOICES.find(v => v.id === 'Charon')!.kind, 'nam'); assert.ok(VOICE_MODELS.every(m => m.free))
})

test('lựa chọn giọng đọc: giữ cái hợp lệ, cái sai về mặc định', () => {
  const d = DEFAULTS.voice; assert.deepEqual(cleanReading(undefined), d); assert.deepEqual(cleanPrefs({}).voice, d); assert.deepEqual([d.speed, d.many, d.by], [1, true, {}])
  const mine = { model: VOICE_MODELS[1]!.id, speed: 1.25, many: false, along: false, turn: false, by: { vi: 'Puck', ja: 'Kore' } }; assert.ok(SPEEDS.includes(1.25)); assert.deepEqual(cleanPrefs(JSON.parse(JSON.stringify({ voice: mine }))).voice, mine)
  assert.deepEqual(cleanReading({ model: 'x', speed: 9, many: 'có', by: { vi: 'Ai đó', xx: 'Kore', en: 'Kore' } }), { ...d, by: { en: 'Kore' } })
})

test('model giọng đọc không có tiếng nào thì nói rõ là tiếng đó', () => {
  const [full, lite] = VOICE_MODELS; for (const t of TONGUES) assert.equal(hoarse(full!, t), false, t)
  assert.deepEqual(TONGUES.filter(t => hoarse(lite!, t)), ['sv', 'th']); assert.equal(voiceModel('x').id, full!.id)
})

test('chia câu để đọc: gộp câu ngắn cùng người nói, không gộp qua đoạn mới, bỏ dòng không phải lời', () => {
  const l = [say(0, 'Mở đầu', { head: true }), say(0, 'Xin chào.'), say(3, 'Tôi là Nam.'), say(6, '[Âm nhạc]'), say(9, 'Đi thôi!'), say(12, '♪♪'), say(14), say(20, 'Câu cuối <cười>.')]
  assert.deepEqual(stretches(l, 'vi', null), [{ from: 1, len: 2, text: 'Xin chào. Tôi là Nam.', who: 0 }, { from: 4, len: 1, text: 'Đi thôi!', who: 0 }, { from: 7, len: 1, text: 'Câu cuối cười.', who: 0 }])
  // Đổi người nói thì sang đoạn khác để đổi giọng
  const two = [say(0, 'Con đâu rồi?'), say(2, 'Con đây!'), say(4, 'Con ở đây nè.')]; assert.deepEqual(stretches(two, 'vi', { people, who: [1, 2, 2] }).map(s => [s.from, s.len, s.who]), [[0, 1, 1], [1, 2, 2]])
  // Mỗi đoạn đọc chừng hai mươi giây, để chữ đang sáng luôn là chữ đang nghe
  const long = Array.from({ length: 30 }, (_, i) => say(i * 5, `Câu số ${i} dài vừa phải để đọc thử cho biết.`)), s = stretches(long, 'vi', null); assert.ok(s.length > 4 && s.every(x => x.text.length <= 300)); assert.equal(s.reduce((a, x) => a + x.len, 0), 30)
  const para = long.map((x, i) => i === 3 ? { ...x, p: true as const } : x); assert.ok(stretches([...para, say(999, 'Hết.', { head: true })], 'vi', null).every(x => x.from + x.len <= 30))
  assert.deepEqual(stretches([say(0, 'これは。'), say(1, 'x')].map((x, i) => ({ ...x, ja: i ? 'はい。' : 'これは。' })), 'ja', null).map(x => x.text), ['これは。はい。'], 'chữ Nhật viết liền')
  assert.deepEqual(stretches([{ at: 0, text: SKIPPED }], 'vi', null), [], 'dòng app tự thêm thì không đọc'); assert.deepEqual(stretches([say(0)], 'vi', null), [])
})

test('mỗi người một giọng, hợp nam nữ, không trùng nhau; giọng tự chọn được giữ', () => {
  const cast: Cast = { people, who: [0, 0, 0, 1, 2] }, kind = (id: string) => VOICES.find(v => v.id === id)!.kind, auto = voicesOf(cast, undefined)
  assert.equal(lead(cast), 0); assert.equal(new Set(auto).size, 3); assert.deepEqual([kind(auto[0]!), kind(auto[1]!)], ['nam', 'nu'])
  assert.equal(voicesOf(cast, 'Orus')[0], 'Orus', 'giọng quen dùng dành cho người nói nhiều nhất'); assert.equal(kind(voicesOf(cast, 'Kore')[0]!), 'nam', 'giọng quen dùng là nữ thì không gán cho nhân vật nam')
  assert.equal(voicesOf({ ...cast, people: [{ name: 'A', kind: '' }] }, 'Kore')[0], 'Kore'); const own = voicesOf({ ...cast, people: [people[0]!, { ...people[1]!, voice: 'Puck' }, people[2]!] }, undefined); assert.equal(own[1], 'Puck'); assert.equal(new Set(own).size, 3)
  assert.deepEqual(voicesOf(null, 'Leda'), ['Leda']); assert.deepEqual(voicesOf(null, undefined), [VOICES[0]!.id])
  const crowd = voicesOf({ people: Array.from({ length: 8 }, () => ({ name: 'x', kind: 'nu' as const })), who: [0] }, undefined); assert.equal(new Set(crowd).size, 8)
})

test('chia nhân vật: chỉ gửi lời của video, nhận về ai nói câu nào', async () => {
  const l = [say(0, 'a', { head: true }), say(0, 'Chào'), say(3, 'Mẹ ơi'), say(6, 'Ơi')], g = fake({ people: [{ name: 'Người dẫn', kind: 'nam' }, { name: 'Bé', kind: 'be' }, { name: 'Ma', kind: 'khong' }], turns: [{ from: 0, who: 0 }, { from: 2, who: 1 }, { from: 99, who: 0 }, { from: 3, who: 7 }] }), seen: number[] = []
  const c = await castOf(g.by, l, n => seen.push(n)); assert.deepEqual(c, { people: [{ name: 'Người dẫn', kind: 'nam' }, { name: 'Bé', kind: 'be' }], who: [0, 0, 1, 1] }, 'bỏ người không nói câu nào và lượt sai'); assert.ok(seen.length && seen.at(-1)! <= l.length)
  assert.match(g.asked[0]!.prompt, /\n1\|Line at 0\.\n2\|Line at 3\.\n/); assert.doesNotMatch(g.asked[0]!.prompt, /Chào/, 'gửi bản gốc, không cần gửi bản dịch')
  await assert.rejects(castOf(null, l), /Chưa có key/); await assert.rejects(castOf(g.by, []), /chưa có kịch bản/i); await assert.rejects(castOf(fake('{').by, l), /Chưa chia được nhân vật/); await assert.rejects(castOf(fake({ people: [], turns: [] }).by, l), /Chưa chia được nhân vật/)
  setLang('en'); await castOf(g.by, l); assert.doesNotMatch(g.asked.at(-1)!.system, /[\u0103\u0111\u01a1\u01b0]/); setLang('vi')
})

test('nhân vật đã lưu: sai khuôn thì bỏ, giọng lạ thì bỏ giọng, lưu theo video và xóa cùng kịch bản', () => {
  const c: Cast = { people: [{ name: 'A', kind: 'nam', voice: 'Puck' }, { name: 'B', kind: '' }], who: [0, 1, 1] }; assert.deepEqual(cleanCast(JSON.parse(JSON.stringify(c)), 3), c)
  assert.equal(cleanCast(c, 4), null, 'kịch bản đã đổi độ dài'); assert.equal(cleanCast(null, 3), null); assert.equal(cleanCast({ ...c, who: [0, 5, 1] }, 3), null); assert.deepEqual(cleanCast({ ...c, people: [{ name: 'A', kind: 'x', voice: 'Ai đó' }, c.people[1]] }, 3)!.people[0], { name: 'A', kind: '' })
  const s = new Store(':memory:'); assert.equal(s.cast('v'), null); s.putScript('v', { lines: [say(0), say(1), say(2)], at: 1 }); s.putCast('v', c); assert.deepEqual(s.cast('v'), c); s.dropScript('v'); assert.equal(s.cast('v'), null)
})

const wav = Buffer.from('RIFF....WAVEfmt '), spoke = (data: unknown = wav.toString('base64')) => new Response(JSON.stringify({ status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/wav', data }] }] }))
test('xin Gemini đọc một đoạn: đúng khuôn trong tài liệu, nhận về âm thanh', async () => {
  const sent: { url: string; body: any; head: any }[] = [], http = (async (url: string, o: any) => { sent.push({ url, body: JSON.parse(o.body), head: o.headers }); return spoke() }) as unknown as typeof fetch
  const got = await speakGemini('khoa', [{ text: 'Xin chào.', voice: 'Kore' }], VOICE_MODELS[0]!.id, http); assert.deepEqual(got.map(b => Buffer.from(b)), [wav]); const { url, body, head } = sent[0]!
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions'); assert.equal(head['x-goog-api-key'], 'khoa'); assert.equal(body.model, 'gemini-3.8-flash-tts'); assert.deepEqual(body.response_format, { type: 'audio' }); assert.deepEqual(body.generation_config, { speech_config: [{ voice: 'Kore' }] })
  assert.equal(body.input[0].type, 'user_input'); assert.equal(body.input[0].content[0].text, 'Xin chào.'); assert.equal(body.input[0].content[0].annotations[0].type, 'speech_metadata'); assert.equal(body.store, false)
})
test('Gemini không đọc được: đợi rồi thử lại khi bận, nói đúng lỗi, không lộ key', async () => {
  const wrong = (status: number, code: string, message = 'x khoa-bi-mat') => new Response(JSON.stringify({ error: { code, message } }), { status }), run = (f: (n: number) => Response, waits: number[] = []) => { let n = 0; return speakGemini('khoa-bi-mat', [{ text: 'a', voice: 'Kore' }], 'x', (async () => f(++n)) as unknown as typeof fetch, async ms => { waits.push(ms) }) }
  const waits: number[] = []; assert.ok(await run(n => n < 3 ? wrong(503, 'unavailable') : spoke(), waits)); assert.equal(waits.length, 2)
  for (const [f, want, rest] of [[() => wrong(429, 'quota_exceeded'), /hết lượt của hôm nay/, 'ngay'], [() => wrong(404, 'not_found'), /chưa dùng được Gemini 3\.8 Flash TTS/, 'model'], [() => wrong(400, 'safety'), /không đọc được đoạn này/, undefined], [() => wrong(400, 'invalid_request'), /không đọc được đoạn này/, undefined], [() => spoke(''), /không đọc được đoạn này/, undefined], [() => wrong(401, 'x'), /không nhận key Gemini/, 'sai']] as const)
    await assert.rejects(run(f), (e: any) => { assert.match(e.message, want); assert.equal(e.rest, rest); assert.ok(!e.message.includes('khoa-bi-mat') && !/video/.test(e.message)); return true })
})
test('trang chỉ được phát âm thanh do chính app tạo ra', () => { assert.match(readFileSync('src/ui/index.html', 'utf8'), /; media-src blob:;/) })
