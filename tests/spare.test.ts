import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askAi, translateNext } from '../src/core/ai.ts'
import { Store } from '../src/core/db.ts'
import { askGemini, pullNext } from '../src/core/gemini.ts'
import { nextReset } from '../src/core/queue.ts'
import { askChatgpt } from '../src/core/openai.ts'
import { type Moved, Spares } from '../src/core/spare.ts'
import { AppError, type Rest } from '../src/core/types.ts'
import { geminiSays, gptSays } from './fakes.ts'

const NOW = Date.UTC(2027, 0, 1, 12), MIN = 60_000, nap = async () => {}
const fail = (why?: Rest, code: AppError['code'] = 'quota') => new AppError(code, 'Lý do gốc.', why)
/** Bộ key giả: bad nói key nào đang hỏng vì sao. used ghi lại key đã gọi. */
function ring(bad: Record<string, Rest | undefined>) {
  const used: string[] = [], told: Moved[] = [], clock = { now: NOW }, naps: number[] = [], s = new Spares(() => clock.now, m => { if (m) told.push(m) }, async ms => { naps.push(ms) })
  const go = (keys = ['a', 'b', 'c'], model = 'm') => s.use('gemini', model, keys, async k => { used.push(k); if (bad[k]) throw fail(bad[k]); return `xong ${k}` })
  return { s, used, told, clock, naps, bad, go }
}

test('key dự phòng: key đầu còn dùng được thì chỉ dùng key đầu', async () => {
  const r = ring({}); assert.equal(await r.go(), 'xong a'); assert.equal(await r.go(), 'xong a'); assert.deepEqual(r.used, ['a', 'a']); assert.deepEqual(r.told, [])
})
test('key dự phòng: hết lượt thì sang key kế, lần sau đi thẳng tới key đó và chỉ báo một lần', async () => {
  const r = ring({ a: 'ngay' }); assert.equal(await r.go(), 'xong b'); assert.equal(await r.go(), 'xong b'); assert.deepEqual(r.used, ['a', 'b', 'b']); assert.deepEqual(r.told, [{ ai: 'gemini', from: 0, to: 1, why: 'ngay' }])
  r.bad.b = 'tien'; assert.equal(await r.go(), 'xong c'); assert.deepEqual(r.told.at(-1), { ai: 'gemini', from: 1, to: 2, why: 'tien' })
})
test('key dự phòng: ba câu hỏi cùng lúc cùng gặp key hết lượt thì cũng chỉ báo một lần', async () => {
  const r = ring({ a: 'ngay' }); assert.deepEqual(await Promise.all([r.go(), r.go(), r.go()]), ['xong b', 'xong b', 'xong b']); assert.equal(r.told.length, 1)
})
test('key dự phòng: có lượt lại thì quay về key đầu', async () => {
  const r = ring({ a: 'ngay' }); await r.go(); r.bad.a = undefined
  r.clock.now = Date.UTC(2027, 0, 2, 7, 59); assert.equal(await r.go(), 'xong b'); r.clock.now = Date.UTC(2027, 0, 2, 8, 3); assert.equal(await r.go(), 'xong a', 'nửa đêm giờ California là Google trả lại lượt')
  r.bad.a = 'phut'; await r.go(); r.bad.a = undefined; r.clock.now += 30_000; assert.equal(await r.go(), 'xong b'); r.clock.now += MIN; assert.equal(await r.go(), 'xong a')
})
test('key dự phòng: lượt tính riêng từng model, nên model này hết thì model kia vẫn dùng key đó', async () => {
  const r = ring({ a: 'ngay' }); await r.go(undefined, 'nhanh'); r.bad.a = undefined; assert.equal(await r.go(undefined, 'nhanh'), 'xong b'); assert.equal(await r.go(undefined, 'ky'), 'xong a')
})
test('key dự phòng: lỗi không phải tại key thì báo ngay, không thử key khác', async () => {
  const r = ring({}), used: string[] = []; await assert.rejects(r.s.use('gemini', 'm', ['a', 'b'], async k => { used.push(k); throw fail(undefined, 'network') }), (e: AppError) => e.code === 'network' && e.message === 'Lý do gốc.'); assert.deepEqual(used, ['a']); assert.equal(r.s.state('a'), null)
  await assert.rejects(r.s.use('gemini', 'm', ['a', 'b'], async k => { used.push(k); throw new TypeError('hỏng') }), TypeError); assert.deepEqual(used, ['a', 'a'])
})
test('key dự phòng: mọi key đều hỏng thì nói rõ, một key thì giữ nguyên lời báo cũ', async () => {
  const r = ring({ a: 'ngay', b: 'sai' }); await assert.rejects(r.go(['a', 'b']), (e: AppError) => e.message === 'Cả 2 key Gemini đều chưa dùng được. Lý do gốc.' && e.rest === 'sai'); assert.deepEqual(r.used, ['a', 'b']); assert.deepEqual(r.told, [], 'key kế cũng hỏng thì không được báo là đang dùng key đó')
  await assert.rejects(r.go(['a', 'b']), /Cả 2 key/); assert.deepEqual(r.used, ['a', 'b', 'b', 'a'], 'vẫn thử lại, key nào sắp dùng được thì thử trước'); r.bad.a = undefined; assert.equal(await r.go(['a', 'b']), 'xong a'); assert.equal(r.s.state('a'), null)
  const one = ring({ a: 'ngay' }); await assert.rejects(one.go(['a']), (e: AppError) => e.message === 'Lý do gốc.'); await assert.rejects(one.go(['a'])); assert.equal(one.used.length, 2, 'chỉ có một key thì luôn được thử')
})
test('key dự phòng: trong Cài đặt thấy key nào đang nghỉ, tới khi nào, và thêm lại key thì quên lỗi cũ', async () => {
  const r = ring({ a: 'ngay', b: 'phut' }); await r.go(); assert.deepEqual(r.s.state('a'), { why: 'ngay', until: Date.UTC(2027, 0, 2, 8, 2), model: 'm' }); assert.equal(r.s.state('b')!.until, NOW + MIN); assert.equal(r.s.state('c'), null)
  r.clock.now += 2 * MIN; assert.equal(r.s.state('b'), null); r.s.forget('a'); assert.equal(r.s.state('a'), null); assert.equal(await r.go(['a', 'c']), 'xong c')
})
test('key dự phòng: còn key khác thì không ngồi đợi key đang bận, key cuối mới đợi', async () => {
  const r = ring({}), busy = fail('phut', 'slow'), used: string[] = []
  await assert.rejects(r.s.use('gemini', 'm', ['a', 'b'], async (k, wait) => { used.push(k); await wait(5000, busy); await wait(30_000, busy); throw busy })); assert.deepEqual(used, ['a', 'b']); assert.deepEqual(r.naps, [5000, 30_000])
  const s = ring({}); await s.s.use('gemini', 'm', ['a', 'b'], async (_k, wait) => { await wait(5000, fail(undefined, 'slow')) }); assert.deepEqual(s.naps, [5000], 'máy chủ quá tải thì đổi key cũng vô ích, nên vẫn đợi')
})

test('lấy kịch bản: hỏi đúng model Gemini đã chọn, hết lượt thì báo chứ không tự sang model khác', async () => {
  const sent: string[] = []; let out = false; const http = (async (_u: any, o: any) => { sent.push(JSON.parse(o.body).model); return out ? bad(429, 'quota_exceeded')() : geminiSays('[0:00] Câu chuyện bắt đầu ở một ngôi làng nhỏ.') }) as typeof fetch
  const pull = async (model: string) => { const store = new Store(':memory:'); try { return await new Spares(() => NOW, () => {}, nap).use('gemini', model, ['a', 'b'], (k, wait) => pullNext(store, k, 'abcdefghijk', 60, http, { model, wait })) } finally { store.close() } }
  await pull('gemini-3.5-flash-lite'); await pull('gemini-helium'); assert.deepEqual(sent, ['gemini-3.5-flash-lite', 'gemini-helium']); sent.length = 0; out = true
  await assert.rejects(pull('gemini-helium'), (e: AppError) => e.rest === 'ngay'); assert.deepEqual(sent, ['gemini-helium', 'gemini-helium'], 'chỉ đổi key, không đổi model')
  await assert.rejects(pull('gemini-4-carbon'), (e: AppError) => e.rest === 'tien' && /Carbon không có mức miễn phí/.test(e.message))
})
test('lấy kịch bản: key chưa dùng được model đã chọn, hoặc model đó không đọc được link, thì nói tên model', async () => {
  const pull = (model: string, status: number, code: string) => { const store = new Store(':memory:'); return pullNext(store, 'a', 'abcdefghijk', 60, (async () => bad(status, code)()) as typeof fetch, { model, wait: nap }).finally(() => store.close()) }
  await assert.rejects(pull('gemini-4-carbon', 404, 'model_not_found'), (e: AppError) => e.rest === 'model' && /chưa dùng được Gemini/.test(e.message))
  await assert.rejects(pull('gemini-3.5-flash-lite', 400, 'invalid_argument'), /thử chọn Gemini Helium/); await assert.rejects(pull('gemini-helium', 400, 'invalid_argument'), (e: AppError) => !/thử chọn/.test(e.message))
})
test('Gemini hết lượt thì nói mấy giờ dùng lại được, không bảo đợi ngày mai', async () => {
  const day = new Date(nextReset(Date.now())), time = day.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  await assert.rejects(askGemini('k', (async () => bad(429, 'quota_exceeded')()) as typeof fetch, nap)('', '', {}, () => {}), (e: AppError) => e.message.includes(`Google mở lại lúc ${time}`) && e.message.includes(`${day.getDate()}/${day.getMonth() + 1}`) && !e.message.includes('ngày mai'))
})

const bad = (status: number, code: string, message = 'x', more: object = {}) => () => new Response(JSON.stringify({ error: { code, message, ...more } }), { status })
/** Trả lời theo key, để biết key nào được gọi. */
const byKey = (answers: Record<string, () => Response>) => { const seen: string[] = []; return { seen, http: (async (_u: any, o: any) => { const h = new Headers(o.headers), k = h.get('x-goog-api-key') ?? h.get('x-api-key') ?? h.get('authorization')!.replace('Bearer ', ''); seen.push(k); return answers[k]!() }) as typeof fetch } }
const why = async (p: Promise<unknown>) => { try { await p } catch (e) { return (e as AppError).rest } return 'không lỗi' }

test('Gemini, ChatGPT, Claude: lỗi tại key thì ghi rõ kiểu, lỗi khác thì không', async () => {
  const g = (r: () => Response, model?: string) => why(askGemini('k', (async () => r()) as typeof fetch, nap, 'dịch', model)('', '', {}, () => {})), perDay = { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] }
  assert.equal(await g(bad(429, 'quota_exceeded')), 'ngay'); assert.equal(await g(bad(429, 'RESOURCE_EXHAUSTED', 'x', perDay)), 'ngay'); assert.equal(await g(bad(429, 'rate_limit')), 'phut'); assert.equal(await g(bad(402, 'x')), 'tien'); assert.equal(await g(bad(401, 'x')), 'sai'); assert.equal(await g(bad(403, 'x')), 'sai'); assert.equal(await g(bad(404, 'x')), 'model')
  assert.equal(await g(bad(429, 'RESOURCE_EXHAUSTED', 'x', perDay), 'gemini-4-carbon'), 'tien'); for (const s of [503, 500, 400]) assert.equal(await g(bad(s, 'x')), undefined)
  const o = (r: () => Response) => why(askChatgpt('k', (async () => r()) as typeof fetch, nap)('', '', {}, () => {}))
  assert.equal(await o(bad(429, 'insufficient_quota')), 'tien'); assert.equal(await o(bad(429, 'project_spend_limit_exceeded')), 'tien'); assert.equal(await o(bad(429, 'rate_limit_exceeded')), 'phut'); assert.equal(await o(bad(401, 'x')), 'sai'); assert.equal(await o(bad(404, 'model_not_found')), 'model'); assert.equal(await o(bad(403, 'unsupported_country_region_territory')), undefined); assert.equal(await o(bad(503, 'x')), undefined)
  const c = (status: number, type: string, message = 'x') => why(askAi('k', 'hỏi', (async () => new Response(JSON.stringify({ type: 'error', error: { type, message } }), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } })) as typeof fetch))
  assert.equal(await c(401, 'authentication_error'), 'sai'); assert.equal(await c(404, 'not_found_error'), 'model'); assert.equal(await c(429, 'rate_limit_error'), 'phut'); assert.equal(await c(400, 'invalid_request_error', 'Your credit balance is too low'), 'tien'); assert.equal(await c(529, 'overloaded_error'), undefined)
})
test('key dự phòng: câu hỏi chạy lại bằng key kế, người dùng nhận đủ câu trả lời', async () => {
  const g = byKey({ a: bad(429, 'quota_exceeded'), b: () => geminiSays('{"x":1}') }), s = new Spares(() => NOW); assert.equal(await s.asker('gemini', 'm', ['a', 'b'], (k, wait) => askGemini(k, g.http, wait))('', '', {}, () => {}), '{"x":1}'); assert.deepEqual(g.seen, ['a', 'b'])
  const o = byKey({ a: bad(429, 'rate_limit_exceeded'), b: () => gptSays('{"x":2}') }); assert.equal(await new Spares(() => NOW).asker('chatgpt', 'm', ['a', 'b'], (k, wait) => askChatgpt(k, o.http, wait))('', '', {}, () => {}), '{"x":2}'); assert.deepEqual(o.seen, ['a', 'b'])
})
test('key dự phòng: dịch bằng Claude cũng đi qua cách hỏi có key dự phòng', async () => {
  const s = new Store(':memory:'); s.putScript('abcdefghijk', { lines: [{ at: 0, text: 'Hello.' }], at: 1 }); let asked = 0
  const r = await translateNext(s, { key: 'khong-duoc-goi', model: 'claude-opus-5-6', ask: async () => { asked++; return '{"lines":[{"n":0,"vi":"Xin chào."}]}' } }, 'abcdefghijk', (async () => { throw new Error('không được gọi thẳng') }) as typeof fetch); assert.equal(asked, 1); assert.equal(r.script.lines[0]!.vi, 'Xin chào.'); s.close()
})
test('key dự phòng: lấy kịch bản dở mà hết lượt thì key kế lấy tiếp từ chỗ đó', async () => {
  const store = new Store(':memory:'), film = 'abcdefghijk', talk = (from: number, n: number) => Array.from({ length: n }, (_, i) => `[${from + i}:00] Câu chuyện phút ${from + i} kể về con đường cũ.`).join('\n\n'); let first = true
  const g = byKey({ a: () => first ? (first = false, geminiSays(talk(0, 5), 'incomplete')) : bad(429, 'quota_exceeded')(), b: () => geminiSays(talk(4, 7)) }), s = new Spares(() => NOW), pull = () => s.use('gemini', 'm', ['a', 'b'], (k, wait) => pullNext(store, k, film, 660, g.http, { wait }))
  const half = await pull(); assert.ok(half.until); const all = await pull(); assert.equal(all.until, undefined); assert.deepEqual(g.seen, ['a', 'a', 'b']); assert.deepEqual(all.lines.map(l => /phút (\d+)/.exec(l.text)![1]), Array.from({ length: 11 }, (_, i) => String(i))); store.close()
})
