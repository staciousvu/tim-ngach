import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Store } from '../src/core/db.ts'
import { askChatgpt, checkChatgpt, GPT_MODEL } from '../src/core/openai.ts'
import { cleanPrefs, writer } from '../src/core/prefs.ts'
import { guessUsd, type Line } from '../src/core/script.ts'
import { type Spark, sparkNext } from '../src/core/spark.ts'
import { splitNext } from '../src/core/split.ts'
import { askAi, translate, translateNext } from '../src/core/ai.ts'
import type { AppError } from '../src/core/types.ts'
import { cut, geminiSays, gptSays } from './fakes.ts'
import { askGemini } from '../src/core/gemini.ts'

const KEY = 'sk-khoa-gia-de-kiem-tra', nap = async () => {}, SCHEMA = { type: 'object' }
const no = (status: number, code: string, type = '') => new Response(JSON.stringify({ error: { message: `lỗi thật có ${KEY}`, type, param: null, code } }), { status })
const via = (...l: (() => Response)[]) => { const seen: { url: string; o: any }[] = []; return { seen, http: (async (url: any, o: any) => { seen.push({ url: String(url), o }); return l[Math.min(seen.length, l.length) - 1]!() }) as typeof fetch } }
const ask = (http: typeof fetch, show?: (t: string) => void, spent = (_: number) => {}, wait = nap as (ms: number) => Promise<void>) => askChatgpt(KEY, http, wait, 'chia nhỏ')('dặn dò', 'câu hỏi', SCHEMA, spent, show)

test('ChatGPT: gửi đúng khuôn, không nhờ OpenAI lưu lại, chữ hiện dần và báo tiền', async () => {
  const v = via(() => gptSays(cut('{"a":"xin chào"}', 5))), seen: string[] = []; let usd = 0; assert.equal(await ask(v.http, t => seen.push(t), n => { usd += n }), '{"a":"xin chào"}')
  assert.ok(seen.length > 2); assert.ok(seen.every((t, i) => !i || t.startsWith(seen[i - 1]!))); assert.equal(seen.at(-1), '{"a":"xin chào"}'); assert.equal(Math.round(usd * 1e6), 22_000)
  const { url, o } = v.seen[0]!, b = JSON.parse(o.body); assert.equal(url, 'https://api.openai.com/v1/responses'); assert.equal(o.headers.Authorization, `Bearer ${KEY}`)
  assert.equal(b.model, GPT_MODEL); assert.equal(b.store, false); assert.equal(b.stream, true); assert.equal(b.instructions, 'dặn dò'); assert.equal(b.input, 'câu hỏi'); assert.deepEqual(b.reasoning, { effort: 'low' }); assert.equal(b.text.format.type, 'json_schema'); assert.equal(b.text.format.strict, true); assert.deepEqual(b.text.format.schema, SCHEMA); assert.match(b.text.format.name, /^[a-z_]+$/)
})
test('ChatGPT: lỗi nào báo đúng lỗi đó, không lộ key', async () => {
  for (const [r, code, say] of [[() => no(401, 'invalid_api_key'), 'key', /không nhận key ChatGPT/], [() => no(403, 'unsupported_country_region_territory'), 'key', /nơi bạn đang kết nối/], [() => no(403, 'x'), 'key', /chưa được phép/], [() => no(404, 'model_not_found'), 'key', /nạp tiền/i],
    [() => no(429, 'credit_balance_exhausted', 'insufficient_quota'), 'quota', /hết tiền|chưa có tiền/], [() => no(429, 'insufficient_quota', 'insufficient_quota'), 'quota', /Plus/], [() => no(429, 'project_spend_limit_exceeded'), 'quota', /mức chi/], [() => no(400, 'x'), 'other', /không chia nhỏ được/], [() => new Response('<html>', { status: 418 }), 'other', /418/]] as const) {
    const v = via(r); await assert.rejects(ask(v.http), (e: AppError) => e.code === code && say.test(e.message) && !e.message.includes(KEY)); assert.equal(v.seen.length, 1, 'lỗi này thử lại cũng vô ích')
  }
})
test('ChatGPT: đang bận thì đợi rồi thử lại, đã viết dở thì không viết lại từ đầu', async () => {
  const waits: number[] = [], v = via(() => no(503, 'server_is_overloaded'), () => no(429, 'rate_limit_exceeded'), () => gptSays('{}')); assert.equal(await ask(v.http, undefined, undefined, async ms => { waits.push(ms) }), '{}'); assert.equal(waits.length, 2); assert.ok(waits[1]! > waits[0]!)
  const busy = via(() => no(500, 'server_error')); await assert.rejects(ask(busy.http), /đang bận/); assert.equal(busy.seen.length, 3)
  const early = via(() => gptSays([], 'failed', { error: { code: 'rate_limit_exceeded', message: 'x' } }), () => gptSays('{}')); assert.equal(await ask(early.http), '{}')
  const half = via(() => gptSays('{"a":', 'failed', { error: { code: 'server_error', message: 'x' } })); await assert.rejects(ask(half.http), /đang bận/); assert.equal(half.seen.length, 1)
})
test('ChatGPT: bị cắt, bị từ chối, rớt mạng hoặc trả lời lạ thì không nhận phần dở', async () => {
  await assert.rejects(ask(via(() => gptSays('{"a":', 'incomplete', { incomplete_details: { reason: 'max_output_tokens' } })).http), /chưa chia nhỏ xong/); await assert.rejects(ask(via(() => gptSays('{"a":', 'incomplete', { incomplete_details: { reason: 'content_filter' } })).http), /từ chối/)
  const events = (l: object[]) => () => new Response(l.map(e => `data: ${JSON.stringify(e)}\r\n\r\n`).join('')); await assert.rejects(ask(via(events([{ type: 'response.refusal.delta', delta: 'I cannot' }, { type: 'response.completed', response: {} }])).http), /từ chối/)
  await assert.rejects(ask(via(events([{ type: 'response.output_text.delta', delta: '{"a"' }])).http), /Mất kết nối/); await assert.rejects(ask(via(events([{ type: 'error', code: 'invalid_api_key', message: 'x' }])).http), /không nhận key/); await assert.rejects(ask(via(() => new Response('')).http), /Mất kết nối/)
  await assert.rejects(ask((async () => { throw new TypeError('fetch failed') }) as typeof fetch), (e: AppError) => e.code === 'network')
})
test('ChatGPT: thử key bằng lệnh xem model, không tốn tiền', async () => {
  const v = via(() => new Response('{"id":"x"}')); await checkChatgpt(KEY, v.http); assert.equal(v.seen[0]!.url, `https://api.openai.com/v1/models/${GPT_MODEL}`); assert.equal(v.seen[0]!.o.method ?? 'GET', 'GET')
  await assert.rejects(checkChatgpt(KEY, via(() => no(401, 'invalid_api_key')).http), /không nhận key ChatGPT/); await assert.rejects(checkChatgpt(KEY, via(() => no(503, 'x')).http), /đang bận/)
})
test('ChatGPT làm được cả ba việc: chia nhỏ, gợi ý chủ đề, dịch kịch bản', async () => {
  const s = new Store(':memory:'), by = (raw: object) => askChatgpt(KEY, (async () => gptSays(cut(JSON.stringify(raw), 12))) as typeof fetch, nap), A: Spark = { name: 'Cầu gãy', why: 'Dễ có hình.' }, V = 'abcdefghijk'
  assert.equal((await splitNext(s, by({ branches: [{ name: 'Trả nợ', who: 'x', phrases: [{ text: 'pay off debt', vi: 'trả nợ' }] }] }), ['finance'], 'US', 'm')).length, 1); assert.deepEqual(await sparkNext(s, by({ topics: [A] }), { way: 'hoi' }, 'm'), [A])
  const lines: Line[] = [{ at: 0, text: 'Hello there.' }, { at: 3, text: 'Good night.' }]; s.putScript(V, { lines, at: 1 }); const r = await translateNext(s, by({ lines: [{ n: 0, vi: 'Chào bạn.' }, { n: 1, vi: 'Ngủ ngon.' }] }), V); assert.deepEqual(r.script.lines.map(l => l.vi), ['Chào bạn.', 'Ngủ ngon.']); assert.ok(r.usd > 0, 'phải báo tiền đã tốn')
  assert.ok(guessUsd(lines, 'chatgpt') < guessUsd(lines, 'claude')); assert.equal(guessUsd(lines), guessUsd(lines, 'claude')); s.close()
})
test('chọn AI: dùng đúng AI đã chọn, thiếu key thì dùng AI có key, mặc định là Gemini', () => {
  const has = (...l: string[]) => ({ gemini: l.includes('g'), chatgpt: l.includes('c'), claude: l.includes('a') })
  assert.deepEqual([writer('gemini', has('g', 'c', 'a')), writer('chatgpt', has('g', 'c', 'a')), writer('chatgpt', has('g', 'a')), writer('gemini', has('c', 'a')), writer('chatgpt', has('a')), writer('gemini', has())], ['gemini', 'chatgpt', 'gemini', 'chatgpt', 'claude', null])
  assert.equal(cleanPrefs({}).ai, 'gemini'); assert.equal(cleanPrefs({ ai: 'chatgpt' }).ai, 'chatgpt'); assert.equal(cleanPrefs({ ai: 'claude' }).ai, 'claude'); assert.equal(cleanPrefs({ ai: 'lạ' }).ai, 'gemini'); assert.equal(writer('claude', has('g', 'c', 'a')), 'claude')
})
for (const [who, says, by] of [['ChatGPT', gptSays, (h: typeof fetch) => askChatgpt(KEY, h, nap, 'dịch')], ['Gemini', geminiSays, (h: typeof fetch) => askGemini('k', h, nap, 'dịch')]] as const)
  test(`${who}: dịch từ khóa và góp ý chạy được, chữ hiện dần, hỏng thì không nhận phần dở`, async () => {
    const http = (raw: string, end?: string) => (async () => says(cut(raw, 12), end)) as typeof fetch, words: Record<string, string>[] = [], tips: string[] = [], TIP = 'Câu hỏi nên tự trả lời\n1. Bạn có đủ tư liệu không?'
    assert.deepEqual(await translate(by(http('{"ja":"チェス","de":"schach"}')), 'cờ vua', ['JP', 'DE'], undefined, w => words.push(w)), { ja: 'チェス', de: 'schach' }); assert.ok(words.length > 1)
    assert.equal(await askAi(by(http(JSON.stringify({ gop_y: TIP }))), 'ghi chú', undefined, t => tips.push(t)), TIP); assert.ok(tips.length > 2 && tips.every((t, i) => TIP.startsWith(t) && (!i || t.length >= tips[i - 1]!.length))); assert.ok(tips.every(t => !t.includes('gop_y')), 'không để lộ khuôn trả lời')
    await assert.rejects(askAi(by(http('{"gop_y":"  "}')), 'x'), /không có nội dung/); await assert.rejects(askAi(by(http('{"gop_y":"dở', 'incomplete')), 'x'), /chưa dịch xong/); await assert.rejects(translate(by(http('{"ja":""}')), 'x', ['JP']), /không trả về bản dịch/)
  })
