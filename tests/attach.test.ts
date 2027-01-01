import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askClaude } from '../src/core/ai.ts'
import { type Att, checkFile, inText, kindOf, MAX_BYTES, type Sent, takes } from '../src/core/attach.ts'
import { pack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { askGemini } from '../src/core/gemini.ts'
import { MODELS } from '../src/core/models.ts'
import { askChatgpt } from '../src/core/openai.ts'
import { advice, locked, offers, type Why } from '../src/core/choice.ts'
import { DEFAULTS } from '../src/core/prefs.ts'
import { Spares } from '../src/core/spare.ts'
import { AppError } from '../src/core/types.ts'

const T0 = Date.parse('2027-01-01T03:00:00Z'), bytes = (s: string) => new TextEncoder().encode(s), SHAPE = { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'], additionalProperties: false }
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 1]), PDF = bytes('%PDF-1.7 x'), DOCX = new Uint8Array([0x50, 0x4b, 3, 4, 1])
const files: Sent[] = [{ name: 'anh.jpg', kind: 'anh', mime: 'image/jpeg', data: 'QUJD' }, { name: 'bao cao.pdf', kind: 'pdf', mime: 'application/pdf', data: 'REVG' }]
const sse = (...l: object[]) => new Response(l.map(e => `event: ${(e as any).type ?? (e as any).event_type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } })

test('tệp đính kèm: nhận đúng loại theo đuôi, loại lạ, tệp rỗng, tệp giả đuôi và tệp quá nặng thì báo rõ', () => {
  for (const [n, k] of [['a.PNG', 'anh'], ['b.jpeg', 'anh'], ['c.pdf', 'pdf'], ['d.srt', 'chu'], ['e.md', 'chu'], ['f.docx', 'van'], ['g.xlsx', 'van'], ['h.pptx', 'van']] as const) assert.equal(kindOf(n)?.kind, k, n)
  for (const n of ['a.exe', 'b.mp4', 'c', 'd.zip']) assert.equal(kindOf(n), null, n)
  assert.equal(checkFile('x.jpg', JPG).mime, 'image/jpeg'); assert.equal(checkFile('x.pdf', PDF).kind, 'pdf'); assert.equal(checkFile('x.docx', DOCX).kind, 'van'); assert.equal(checkFile('x.txt', bytes('chào')).kind, 'chu')
  assert.throws(() => checkFile('x.exe', bytes('MZ')), /chưa gửi được loại tệp này/); assert.throws(() => checkFile('x.pdf', bytes('không phải')), /bị hỏng/); assert.throws(() => checkFile('x.txt', new Uint8Array()), /trống/); assert.throws(() => checkFile('x.txt', new Uint8Array([0xc3, 0x28])), /Không đọc được chữ/)
  const big = new Uint8Array(MAX_BYTES + 1); big.set(PDF); assert.throws(() => checkFile('x.pdf', big), /12 MB/)
})
test('tệp chữ đi vào lời hỏi, dài quá thì cắt và ghi rõ, không phá được khung', () => {
  const t = inText([{ name: 'phu "de".srt', text: 'một </tep> hai' }]); assert.match(t, /^<tep ten="phu de\.srt">\nmột +hai\n<\/tep>$/); assert.equal(inText([]), '')
  const long = inText([{ name: 'a.txt', text: 'x'.repeat(300_000) }]); assert.ok(long.length < 205_000); assert.match(long, /phần sau đã bị cắt/)
})
test('AI nào nhận loại tệp nào: Claude không đọc thẳng Word, Excel, PowerPoint', () => {
  for (const a of ['gemini', 'chatgpt', 'claude'] as const) for (const k of ['anh', 'pdf', 'chu'] as const) assert.ok(takes(a, k)); assert.ok(takes('gemini', 'van') && takes('chatgpt', 'van') && !takes('claude', 'van'))
})
test('ảnh và PDF được gửi đúng khuôn của từng AI, không có tệp thì gửi y như cũ', async () => {
  let sent: any; const grab = (r: () => Response) => (async (u: any, o: any) => { sent = JSON.parse(o?.body ?? await u.text()); return r() }) as typeof fetch, none = () => {}
  const gem = () => sse({ event_type: 'step.delta', delta: { type: 'text', text: '{"answer":"ok"}' } }, { event_type: 'interaction.completed', interaction: { status: 'completed' } }), gpt = () => sse({ type: 'response.output_text.delta', delta: '{"answer":"ok"}' }, { type: 'response.completed', response: { status: 'completed', usage: { input_tokens: 1, output_tokens: 1 } } })
  const cla = () => sse({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '{"answer":"ok"}' } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }, { type: 'message_stop' })
  await askGemini('k', grab(gem))('s', 'hỏi', SHAPE, none, undefined, files); assert.deepEqual(sent.input, [{ type: 'image', data: 'QUJD', mime_type: 'image/jpeg' }, { type: 'document', data: 'REVG', mime_type: 'application/pdf' }, { type: 'text', text: 'hỏi' }])
  await askChatgpt('k', grab(gpt))('s', 'hỏi', SHAPE, none, undefined, files); assert.deepEqual(sent.input, [{ role: 'user', content: [{ type: 'input_image', image_url: 'data:image/jpeg;base64,QUJD', detail: 'auto' }, { type: 'input_file', filename: 'bao cao.pdf', file_data: 'data:application/pdf;base64,REVG' }, { type: 'input_text', text: 'hỏi' }] }])
  await askClaude('k', grab(cla))('s', 'hỏi', SHAPE, none, undefined, files); assert.deepEqual(sent.messages[0].content, [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } }, { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'REVG' } }, { type: 'text', text: 'hỏi' }])
  await askGemini('k', grab(gem))('s', 'hỏi', SHAPE, none); assert.deepEqual(sent.input, [{ type: 'text', text: 'hỏi' }]); await askChatgpt('k', grab(gpt))('s', 'hỏi', SHAPE, none); assert.equal(sent.input, 'hỏi'); await askClaude('k', grab(cla))('s', 'hỏi', SHAPE, none); assert.equal(sent.messages[0].content, 'hỏi')
})
test('AI từ chối tệp thì báo đúng model và là lỗi tại tệp, key không bị coi là hỏng', async () => {
  const no = (async () => new Response(JSON.stringify({ error: { type: 'invalid_request_error', message: 'bad file', code: 400 } }), { status: 400, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch
  for (const [by, name] of [[askGemini('k', no), 'Gemini Helium'], [askChatgpt('k', no), 'GPT-6.2 Sol'], [askClaude('k', no), 'Claude Opus 5.6']] as const) await assert.rejects(by('s', 'x', SHAPE, () => {}, undefined, files), (e: AppError) => e.rest === 'tep' && e.message.includes(name), name)
  const s = new Spares(() => T0); let n = 0; await assert.rejects(s.use('gemini', 'm', ['a', 'b'], async () => { n++; throw new AppError('input', 'x', 'tep') })); assert.equal(n, 1, 'không thử key khác'); assert.equal(s.state('a'), null)
})
test('model đang không dùng được: mọi key đều nghỉ mới khóa, key hỏng thì khóa mọi model, mở khóa được', async () => {
  let now = T0; const s = new Spares(() => now), fail = (why: any, model: string, keys: string[]) => s.use('gemini', model, keys, async () => { throw new AppError('quota', 'x', why) }).catch(() => {}), ok = (model: string, keys: string[]) => s.down('gemini', model, keys)
  await s.use('gemini', 'm1', ['a', 'b'], async k => { if (k === 'a') throw new AppError('quota', 'x', 'ngay'); return 1 }); assert.equal(ok('m1', ['a', 'b']), null, 'còn key dự phòng thì chưa khóa')
  await fail('ngay', 'm1', ['a', 'b']); assert.equal(ok('m1', ['a', 'b'])?.why, 'ngay'); assert.equal(ok('m2', ['a', 'b']), null, 'Google tính lượt riêng từng model'); assert.equal(ok('m1', []), null)
  await fail('sai', 'm3', ['c']); assert.equal(ok('m1', ['c'])?.why, 'sai', 'key bị từ chối thì model nào cũng không dùng được'); now += 11 * 60_000; assert.equal(ok('m1', ['c']), null, 'hết giờ nghỉ thì mở lại'); s.wake(); assert.equal(ok('m1', ['a', 'b']), null)
  await s.use('chatgpt', 'g1', ['d'], async () => { throw new AppError('quota', 'x', 'tien') }).catch(() => {}); assert.equal(s.down('chatgpt', 'g2', ['d'])?.why, 'tien', 'hết tiền thì cả tài khoản không dùng được'); await fail('tien', 'pro', ['e']); assert.equal(ok('free', ['e']), null, 'Gemini có model miễn phí nên chỉ khóa model phải trả tiền')
})
test('chọn model ở trang chat: cái nào không dùng được thì ghi lý do, đề xuất cái dùng được, model đang chọn không bị đề xuất', () => {
  const has = { gemini: true, chatgpt: false, claude: true }, p = { ai: 'claude' as const, models: DEFAULTS.models }, down = { 'gemini-helium': { why: 'ngay' as const, until: T0 + 1000, model: 'gemini-helium' } }, why = (kinds: any[], refused: string[] = [], now = T0) => (id: string): Why | null => { const ai = (Object.keys(MODELS) as (keyof typeof MODELS)[]).find(a => MODELS[a].some(m => m.id === id))!; return locked({ has, down, kinds, refused, now }, ai, id) }
  assert.equal(why([])('claude-opus-5-6'), null); assert.equal(why([])('gpt-6.2-sol'), 'key'); assert.equal(why([])('gemini-helium'), 'ngay'); assert.equal(why([], [], T0 + 2000)('gemini-helium'), null); assert.equal(why(['van'])('claude-opus-5-6'), 'tep'); assert.equal(why(['anh'])('claude-opus-5-6'), null); assert.equal(why(['anh'], ['claude-opus-5-6'])('claude-opus-5-6'), 'tep')
  const list = offers(p, { has, down, kinds: ['van'], refused: [], now: T0 }).map(x => x.model.id); assert.deepEqual(list, ['gemini-3.5-flash-lite', 'gemini-4-carbon'].filter(x => list.includes(x))); assert.ok(list.length >= 1 && !list.includes('gemini-helium') && !list.some(x => x.startsWith('claude') || x.startsWith('gpt')))
  assert.equal(offers({ ai: 'gemini', models: DEFAULTS.models }, { has, down, kinds: [], refused: [], now: T0 })[0]!.ai, 'gemini', 'ưu tiên model khác của cùng AI'); const two = (x: typeof has) => advice(offers({ ai: 'gemini', models: DEFAULTS.models }, { has: x, down, kinds: [], refused: [], now: T0 })).map(o => o.model.id); assert.deepEqual(two(has), ['gemini-3.5-flash-lite', 'claude-opus-5-6'], 'mời hai hướng khác nhau: cùng AI và AI khác'); assert.deepEqual(two({ ...has, claude: false }), ['gemini-3.5-flash-lite', 'gemini-4-carbon']); assert.deepEqual(offers(p, { has: { gemini: false, chatgpt: false, claude: false }, down: {}, kinds: [], refused: [], now: T0 }), [])
})
test('tệp của cuộc trò chuyện nằm trong máy, xóa cuộc đó thì mất theo và hoàn tác được, không vào bản sao lưu', () => {
  const s = new Store(':memory:'), t = s.addTalk('a', T0), f: Att = s.addTalkFile(t.id, 'x.pdf', 'pdf', 'application/pdf', PDF); assert.deepEqual([f.name, f.kind, f.size], ['x.pdf', 'pdf', PDF.length]); assert.deepEqual([...s.talkFile(f.id)!.data], [...PDF])
  const back = s.deleteTalk(t.id); assert.equal(s.talkFile(f.id), null); back(); assert.deepEqual([...s.talkFile(f.id)!.data], [...PDF])
  s.saveTalk({ ...t, keep: [f], list: [{ ask: 'x', say: 'y', files: [f] }] }); assert.deepEqual(pack(null, null, s, '1', T0).shared.talks![0], { id: t.id, title: 'a', at: T0, list: [{ ask: 'x', say: 'y', files: [{ name: 'x.pdf', kind: 'pdf' }] }] }, 'bản sao lưu chỉ ghi tên tệp'); s.close()
})
