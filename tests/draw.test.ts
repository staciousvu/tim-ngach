import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanTalks, turnTo } from '../src/core/assistant.ts'
import { locked, offers } from '../src/core/choice.ts'
import { Store } from '../src/core/db.ts'
import { BRUSH, type Drawn, type Order, wantsArt } from '../src/core/draw.ts'
import { drawGemini } from '../src/core/gemini.ts'
import { drawChatgpt } from '../src/core/openai.ts'
import { DEFAULTS } from '../src/core/prefs.ts'
import { NOBODY } from '../src/core/assistant.ts'
import { Room, type Seat } from '../src/core/room.ts'
import { AppError } from '../src/core/types.ts'

const KEY = 'sk-khoa-gia-de-kiem-tra', nap = async () => {}, T0 = Date.parse('2027-01-01T03:00:00Z'), JPG = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]), PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]), b64 = (b: Uint8Array) => Buffer.from(b).toString('base64')
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status }), via = (...l: (() => Response)[]) => { const seen: { url: string; o: any; b: any }[] = []; return { seen, http: (async (url: any, o: any) => { seen.push({ url: String(url), o, b: JSON.parse(o.body) }); return l[Math.min(seen.length, l.length) - 1]!() }) as unknown as typeof fetch } }
const order = (x: Partial<Order> = {}): Order => ({ ask: 'con mèo ngồi trên vạch', shape: 'ngang', from: [], ...x }), pic = { name: 'a.png', kind: 'anh' as const, mime: 'image/png', data: b64(PNG) }
const gpt = { data: [{ b64_json: b64(JPG) }], usage: { input_tokens: 110, input_tokens_details: { text_tokens: 100, image_tokens: 10 }, output_tokens: 1000 } }, gem = (content: object[], more: object = {}) => ({ status: 'completed', steps: [{ type: 'thought', summary: [{ type: 'image', data: b64(PNG), mime_type: 'image/png' }] }, { type: 'model_output', content }], ...more })

test('tạo ảnh: ChatGPT và Gemini vẽ được, Claude thì không; giá ghi sẵn để báo trước', () => {
  assert.equal(BRUSH.claude, null); for (const ai of ['chatgpt', 'gemini'] as const) { assert.ok(BRUSH[ai]!.usd > 0 && BRUSH[ai]!.usd < 0.05, ai); assert.ok(BRUSH[ai]!.name) }
})
test('tạo ảnh: câu nào là nhờ vẽ, câu nào chỉ hỏi chuyện', () => {
  for (const s of ['Vẽ cho tôi con mèo', 'vẽ một ngôi nhà', 'hãy vẽ giúp tôi logo', 'Tạo ảnh bìa cho video về La Mã', 'tạo cho tôi một bức tranh biển', 'làm giúp tôi tấm ảnh bìa', 'thiết kế logo con mèo', 'Draw a cat', 'generate an image of Rome', 'please create a picture of a boat']) assert.equal(wantsArt(s), true, s)
  for (const s of ['về nhà lúc mấy giờ', 'Làm sao để vẽ đẹp hơn?', 'vẽ sơ đồ bằng mermaid', 'vẽ bảng so sánh', 'vẽ biểu đồ', 'ảnh bìa nên có mấy chữ', 'tạo hình học lớp 9', 'cách tạo ảnh bìa đẹp', 'how do I draw a cat', 'create a plan', 'làm hình thức nào hợp', '']) assert.equal(wantsArt(s), false, s)
})
test('ChatGPT vẽ ảnh mới: gửi đúng lời tả và khổ, trả về ảnh kèm số tiền thật', async () => {
  const v = via(() => json(gpt)), r = await drawChatgpt(KEY, order(), v.http, nap), { url, o, b } = v.seen[0]!; assert.equal(url, 'https://api.openai.com/v1/images/generations'); assert.equal(o.headers.Authorization, `Bearer ${KEY}`)
  assert.deepEqual(b, { model: BRUSH.chatgpt!.id, prompt: 'con mèo ngồi trên vạch', n: 1, size: '1536x864', quality: 'medium', output_format: 'jpeg', output_compression: 95 })
  assert.deepEqual([...r.bytes], [...JPG]); assert.equal(Math.round(r.usd * 1e6), 500 + 80 + 30_000)
  await drawChatgpt(KEY, order({ shape: 'vuong' }), v.http, nap); await drawChatgpt(KEY, order({ shape: 'doc' }), v.http, nap); assert.deepEqual(v.seen.slice(1).map(x => x.b.size), ['1024x1024', '1024x1536'])
  const plain = await drawChatgpt(KEY, order(), via(() => json({ data: gpt.data })).http, nap); assert.equal(plain.usd, BRUSH.chatgpt!.usd, 'không báo số token thì lấy giá ước tính')
})
test('ChatGPT sửa ảnh: gửi kèm ảnh gốc', async () => {
  const v = via(() => json(gpt)); await drawChatgpt(KEY, order({ ask: 'đổi nền', from: [pic] }), v.http, nap); assert.equal(v.seen[0]!.url, 'https://api.openai.com/v1/images/edits'); assert.deepEqual(v.seen[0]!.b.images, [{ image_url: `data:image/png;base64,${b64(PNG)}` }])
})
test('ChatGPT vẽ hỏng: nói đúng lý do, không lộ key, chỉ đợi thử lại khi máy chủ bận', async () => {
  const no = (status: number, code: string, message = `có ${KEY}`, type = '') => () => json({ error: { code, type, message } }, status)
  for (const [r, say, rest] of [[no(400, 'moderation_blocked', 'x', 'image_generation_user_error'), /từ chối vẽ/, undefined], [no(403, '', 'Your organization must be verified to use the model'), /xác minh/, 'model'], [no(403, ''), /chưa được phép tạo ảnh/, 'model'], [no(404, 'model_not_found'), /GPT Image/, 'model'],
    [no(401, 'invalid_api_key'), /không nhận key/, 'sai'], [no(429, 'insufficient_quota'), /hết tiền/, 'tien'], [no(400, 'x'), /không vẽ được/, undefined], [() => json({ data: [] }), /không vẽ được/, undefined]] as const) {
    const v = via(r); await assert.rejects(drawChatgpt(KEY, order(), v.http, nap), (e: AppError) => say.test(e.message) && e.rest === rest && !e.message.includes(KEY), String(say)); assert.equal(v.seen.length, 1)
  }
  const v = via(no(429, 'rate_limit_exceeded'), () => json(gpt)); await drawChatgpt(KEY, order(), v.http, nap); assert.equal(v.seen.length, 2)
  let n = 0; await assert.rejects(drawChatgpt(KEY, order(), (async () => { n++; throw new Error('đứt') }) as unknown as typeof fetch, nap), /Mất kết nối/); assert.equal(n, 1, 'rớt mạng thì không tự gửi lại, kẻo mất tiền hai lần')
})
test('Gemini vẽ ảnh: lấy tấm cuối, bỏ bản nháp trong phần suy nghĩ, giữ lời đi kèm', async () => {
  const v = via(() => json(gem([{ type: 'text', text: 'Đây là ảnh.' }, { type: 'image', data: b64(PNG), mime_type: 'image/png' }, { type: 'image', data: b64(JPG), mime_type: 'image/jpeg' }]))), r = await drawGemini(KEY, order(), v.http, nap), { url, o, b } = v.seen[0]!
  assert.match(url, /\/v1beta\/interactions$/); assert.equal(o.headers['x-goog-api-key'], KEY); assert.deepEqual(b, { model: BRUSH.gemini!.id, store: false, input: [{ type: 'text', text: 'con mèo ngồi trên vạch' }], response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '16:9', image_size: '1K' } })
  assert.deepEqual([...r.bytes], [...JPG]); assert.equal(r.say, 'Đây là ảnh.'); assert.equal(r.usd, BRUSH.gemini!.usd)
  await drawGemini(KEY, order({ shape: 'doc', from: [pic] }), v.http, nap); assert.deepEqual(v.seen[1]!.b.input[0], { type: 'image', data: b64(PNG), mime_type: 'image/png' }); assert.equal(v.seen[1]!.b.response_format.aspect_ratio, '2:3')
})
test('Gemini vẽ hỏng: key chưa bật thanh toán, bị từ chối, chỉ trả lời bằng chữ', async () => {
  const no = (status: number, error: object) => () => json({ error }, status), fails = async (r: () => Response, say: RegExp, rest?: string) => { const v = via(r); await assert.rejects(drawGemini(KEY, order(), v.http, nap), (e: AppError) => { assert.match(e.message, say); assert.equal(e.rest, rest); assert.ok(!e.message.includes(KEY)); return true }); return v.seen.length }
  assert.equal(await fails(no(429, { code: 'resource_exhausted', message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0' }), /không có mức miễn phí.*thanh toán/, 'tien'), 1)
  await fails(no(429, { code: 'quota_exceeded', message: 'Quota exceeded: requests per day' }), /hết lượt của hôm nay/, 'ngay')
  await fails(no(404, { code: 'not_found', message: 'x' }), /Nano Banana/, 'model'); await fails(no(401, { code: 'unauthenticated', message: 'API key not valid' }), /không nhận key/, 'sai'); await fails(no(400, { code: 'invalid_request', message: 'x' }), /không vẽ được/)
  await fails(() => json({ status: 'failed', errors: [{ code: 'prohibited_content', message: 'x' }] }), /từ chối vẽ/); await fails(() => json(gem([{ type: 'text', text: 'Tôi không vẽ người thật.' }])), /Tôi không vẽ người thật/); await fails(() => json(gem([])), /không vẽ được/)
})
test('chọn model lúc tạo ảnh: AI không vẽ được thì khóa và mời đổi, ChatGPT đứng trước', () => {
  const has = { gemini: true, chatgpt: true, claude: true }, now = { has, down: {}, kinds: [], refused: [], now: T0, draw: true }, p = { ai: 'claude' as const, models: DEFAULTS.models }
  assert.equal(locked(now, 'claude', 'claude-opus-5-6'), 've'); assert.equal(locked({ ...now, has: { ...has, claude: false } }, 'claude', 'claude-opus-5-6'), 've'); assert.equal(locked(now, 'chatgpt', 'gpt-6.2-sol'), null); assert.equal(locked({ ...now, draw: false }, 'claude', 'claude-opus-5-6'), null)
  assert.equal(locked({ ...now, has: { ...has, gemini: false } }, 'gemini', 'gemini-helium'), 'key'); assert.equal(locked({ ...now, kinds: ['anh', 'pdf'] }, 'chatgpt', 'gpt-6.2-sol'), 'chianh', 'chỉ nhận ảnh làm mẫu')
  const broke = { ...now, down: { [BRUSH.gemini!.id]: { why: 'tien' as const, until: T0 + 1000, model: BRUSH.gemini!.id } } }; assert.equal(locked(broke, 'gemini', 'gemini-helium'), 'tien'); assert.equal(locked({ ...broke, draw: false }, 'gemini', 'gemini-helium'), null, 'chat thường vẫn dùng được')
  // Mỗi AI chỉ có một model vẽ, nên đổi model khác của cùng AI không giúp gì và hai lời mời sẽ ghi giống hệt nhau
  assert.deepEqual(offers(p, now).map(x => x.ai), ['chatgpt', 'gemini']); assert.deepEqual(offers(p, broke).map(x => x.ai), ['chatgpt']); assert.deepEqual(offers({ ...p, ai: 'gemini' }, now).map(x => x.ai), ['chatgpt'])
})
test('các nút nằm trong ô nhắn tin không được gửi luôn câu đang gõ', () => {
  for (const f of ['Menu', 'Brain', 'Swap', 'AskBox', 'Papers']) assert.deepEqual([...readFileSync(`src/ui/${f}.tsx`, 'utf8').matchAll(/<button\b(?![^>]*type="(?:button|submit)")[^>]*/g)].map(m => m[0]), [], f)
})

const seat = (draw: Seat['draw'], more: Partial<Seat> = {}): Seat => ({ by: () => null, draw, ai: 'chatgpt', model: 'gpt-6.2-sol', me: NOBODY, guide: [], have: null, facts: '', ...more })
const drawn = (x: Partial<Drawn> = {}): Drawn => ({ bytes: JPG, mime: 'image/jpeg', usd: 0.01, say: '', ...x })
test('phòng chat: vẽ xong thì ảnh nằm trong máy, và thành ảnh gốc cho lời sửa tiếp theo', async () => {
  let now = T0; const s = new Store(':memory:'), r = new Room(s, () => now), got: Order[] = [], by: Seat['draw'] = () => async q => { got.push(q); now += 9000; return drawn() }, shown: any[] = []
  const t = r.put(null, 'vẽ con mèo', [], null, [], 'ngang'); assert.deepEqual(t.list[0]!.draw, { shape: 'ngang' }); const a = (await r.run(t.id, seat(by), x => shown.push(x)))!, c = a.list[0]!
  assert.deepEqual(got[0], { ask: 'vẽ con mèo', shape: 'ngang', from: [] }); assert.equal(shown.length, 1); assert.ok(c.say); assert.deepEqual([c.by, c.ms, c.art!.usd], [BRUSH.chatgpt!.name, 9000, 0.01]); assert.deepEqual([...s.talkFile(c.art!.id!)!.data], [...JPG]); assert.deepEqual(a.keep!.map(f => f.id), [c.art!.id])
  const u = r.put(t.id, 'đổi nền', a.keep!.map(f => f.id), null, [], 'ngang'); assert.deepEqual(u.list[1]!.draw, { shape: 'ngang', base: [c.art!.id] }); const d = (await r.run(t.id, seat(by), () => {}))!; assert.equal(got[1]!.from[0]!.data, b64(JPG)); assert.deepEqual(d.keep!.map(f => f.id), [d.list[1]!.art!.id], 'chỉ còn tấm mới nhất')
  await r.run(t.id, seat(by), () => {}); assert.equal(got[2]!.from[0]!.data, b64(JPG)); const e = s.talk(t.id)!; assert.deepEqual(e.list[1]!.draw!.base, [c.art!.id], 'vẽ lại vẫn từ ảnh gốc, không phải từ tấm vừa vẽ'); assert.equal(e.list[1]!.alts!.length, 1); assert.equal(turnTo(e.list[1]!, 0).art!.id, d.list[1]!.art!.id, 'lật lại bản trước thì thấy ảnh của bản trước'); s.close()
})
test('phòng chat: vẽ hỏng, bấm Dừng hay xóa cuộc trò chuyện thì không để lại ảnh thừa', async () => {
  const s = new Store(':memory:'), r = new Room(s, () => T0), t = r.put(null, 'vẽ', [{ name: 'a.png', bytes: PNG }], null, [], 'vuong'); assert.deepEqual(t.list[0]!.draw!.base, [t.keep![0]!.id])
  await assert.rejects(r.run(t.id, seat(() => async () => { throw new AppError('quota', 'hết tiền', 'tien') }), () => {}), /hết tiền/); assert.equal(s.talk(t.id)!.list[0]!.say, ''); await assert.rejects(r.run(t.id, seat(() => null), () => {}), /key/); await assert.rejects(r.run(t.id, seat(() => null, { ai: 'claude', model: 'claude-opus-5-6' }), () => {}), /Claude.*không tạo được ảnh/)
  let cut = false; const slow: Seat['draw'] = signal => () => new Promise((_, no) => signal.addEventListener('abort', () => { cut = true; no(new Error('đứt')) })); let p = r.run(t.id, seat(slow), () => {}); await new Promise(r => setTimeout(r, 5)); r.stop(t.id); const back = (await p)!; assert.ok(cut); assert.equal(back.list[0]!.say, ''); assert.deepEqual(back.keep!.map(f => f.name), ['a.png'])
  let done!: (d: Drawn) => void; p = r.run(t.id, seat(() => () => new Promise(ok => { done = ok })), () => {}); await new Promise(r => setTimeout(r, 5)); s.deleteTalk(t.id); done(drawn()); assert.equal(await p, null); s.close()
  const q = new Store(':memory:'), z = new Room(q, () => T0); assert.throws(() => z.put(null, 'x', [{ name: 'a.txt', bytes: new TextEncoder().encode('a') }], null, [], 'vuong'), /chỉ nhận tệp ảnh/); assert.equal(q.talks().length, 0); q.close()
})
test('bản sao lưu: ảnh AI vẽ không đi theo, chỉ còn dấu là từng có ảnh', () => {
  const l = cleanTalks([{ id: 1, title: 'a', at: 1, list: [{ ask: 'vẽ', say: 'xong', draw: { shape: 'ngang', base: [3] }, art: { id: 4, usd: 0.01 } }, { ask: 'b', say: 'c', draw: { shape: 'lạ' }, art: 5 }] }])
  assert.deepEqual(l[0]!.list, [{ ask: 'vẽ', say: 'xong', draw: { shape: 'ngang' }, art: { usd: 0.01 } }, { ask: 'b', say: 'c' }])
})
