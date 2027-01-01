import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askAi, askClaude, translate } from '../src/core/ai.ts'
import { askGemini, checkGemini } from '../src/core/gemini.ts'
import { DEFAULT_MODEL, MODELS, modelOf } from '../src/core/models.ts'
import { askChatgpt, checkChatgpt } from '../src/core/openai.ts'
import { type Ai, AIS, cleanPrefs, DEFAULTS, instead, linkModel } from '../src/core/prefs.ts'
import type { AppError } from '../src/core/types.ts'
import { claudeSays, geminiSays, gptSays } from './fakes.ts'

const nap = async () => {}, SCHEMA = { type: 'object', properties: {}, required: [], additionalProperties: false }
const via = (say: () => Response) => { const sent: any[] = [], urls: string[] = []; return { sent, urls, http: (async (u: any, o: any) => { urls.push(String(u?.url ?? u)); if (o?.body) sent.push(JSON.parse(o.body)); return say() }) as typeof fetch } }

test('chọn model: mỗi AI có vài model, đúng một model nên dùng, không trùng tên', () => {
  for (const ai of AIS) {
    const l = MODELS[ai]; assert.ok(l.length >= 3, ai); assert.ok(l.some(m => m.id === DEFAULT_MODEL[ai]), ai)
    assert.equal(new Set(l.map(m => m.id)).size, l.length); assert.equal(new Set(l.map(m => m.name)).size, l.length)
    assert.deepEqual(l.map(m => m.back), l.map(m => m.back).sort((a, b) => a - b), 'xếp từ rẻ tới đắt')
  }
})
test('chọn model: chưa chọn hoặc model đã bị bỏ thì về model nên dùng, chọn của AI này không đụng AI kia', () => {
  assert.deepEqual(cleanPrefs({}).models, DEFAULT_MODEL); assert.deepEqual(DEFAULTS.models, DEFAULT_MODEL)
  assert.deepEqual(cleanPrefs({ models: { gemini: 'model-da-bo', chatgpt: 'gpt-6-luna', claude: 5 } }).models, { ...DEFAULT_MODEL, chatgpt: 'gpt-6-luna' })
  assert.deepEqual(cleanPrefs({ models: { gemini: 'gpt-6-luna' } }).models, DEFAULT_MODEL, 'model của hãng khác thì không nhận')
  assert.equal(modelOf('claude', 'claude-haiku-5-5').name, 'Claude Haiku 5.5'); assert.equal(modelOf('claude', 'lạ').id, DEFAULT_MODEL.claude)
})
test('chọn model: câu hỏi gửi đi đúng model đã chọn', async () => {
  const g = via(() => geminiSays('{}')); await askGemini('k', g.http, nap, 'dịch', 'gemini-3.5-flash-lite')('s', 'p', SCHEMA, () => {}); assert.equal(g.sent[0].model, 'gemini-3.5-flash-lite')
  const c = via(() => gptSays('{}')); await askChatgpt('k', c.http, nap, 'dịch', 'gpt-6-luna')('s', 'p', SCHEMA, () => {}); assert.equal(c.sent[0].model, 'gpt-6-luna')
  const a = via(() => claudeSays('{}')); await askClaude('k', a.http, 'claude-sonnet-5-6')('s', 'p', SCHEMA, () => {}); assert.equal(a.sent[0].model, 'claude-sonnet-5-6')
})
test('chọn model: Claude dịch từ khóa và góp ý cũng theo model đã chọn', async () => {
  const by = { key: 'k', model: 'claude-haiku-5-5' }, t = via(() => claudeSays('{"ja":"チェス"}')); await translate(by, 'cờ vua', ['JP'], t.http); assert.equal(t.sent[0].model, 'claude-haiku-5-5')
  const a = via(() => claudeSays('Góp ý')); assert.equal(await askAi(by, 'x', a.http), 'Góp ý'); assert.equal(a.sent[0].model, 'claude-haiku-5-5'); assert.equal(a.sent[0].output_config.format, undefined, 'góp ý vẫn là chữ thường')
})
test('chọn model: tiền tính theo giá của model đã chọn', async () => {
  const cost = async (model?: string) => { let usd = 0; await askChatgpt('k', via(() => gptSays('{}')).http, nap, 'dịch', model)('s', 'p', SCHEMA, n => { usd += n }); return usd }
  const usual = await cost(), cheap = await cost('gpt-6-luna'), best = await cost('gpt-6.3-astra'); assert.ok(usual > 0); assert.equal(Math.round(usual / cheap), 20); assert.equal(Math.round(best / usual), 4)
})
test('chọn model: key chưa dùng được model đó thì nói rõ tên model và cách đổi', async () => {
  const none = (status: number, body: object) => via(() => new Response(JSON.stringify(body), { status })).http, says = (name: string) => (e: AppError) => e.message.includes(name) && /Cài đặt/.test(e.message)
  await assert.rejects(askChatgpt('k', none(404, { error: { code: 'model_not_found' } }), nap, 'dịch', 'gpt-6.3-astra')('s', 'p', SCHEMA, () => {}), says('GPT-6.3 Astra'))
  await assert.rejects(checkChatgpt('k', none(404, { error: { code: 'model_not_found' } }), 'gpt-6.3-astra'), says('GPT-6.3 Astra'))
  await assert.rejects(askGemini('k', none(404, { error: { code: 404, status: 'NOT_FOUND', message: 'x' } }), nap, 'dịch', 'gemini-4-carbon')('s', 'p', SCHEMA, () => {}), says('Gemini Carbon'))
  await assert.rejects(askClaude('k', none(404, { type: 'error', error: { type: 'not_found_error', message: 'x' } }), 'claude-fable-5-2')('s', 'p', SCHEMA, () => {}), says('Claude Fable 5.2'))
})
test('chọn model: model Gemini không có mức miễn phí thì báo cần bật thanh toán, không bảo đợi ngày mai', async () => {
  const full = () => new Response(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded', details: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] } }), { status: 429 })
  await assert.rejects(askGemini('k', via(full).http, nap, 'dịch', 'gemini-4-carbon')('s', 'p', SCHEMA, () => {}), (e: AppError) => /thanh toán/.test(e.message) && /Gemini Carbon/.test(e.message))
  await assert.rejects(askGemini('k', via(full).http, nap, 'dịch')('s', 'p', SCHEMA, () => {}), /Google mở lại lúc/); await checkGemini('k', via(() => new Response('{"models":[]}')).http)
})

test('lấy kịch bản từ link: theo model Gemini đã chọn; chọn AI khác thì chỉ dùng Gemini khi bạn tự bấm', () => {
  const p = (ai: Ai, gemini = 'gemini-helium') => cleanPrefs({ ai, models: { gemini } })
  assert.equal(linkModel(p('gemini')), 'gemini-helium'); assert.equal(linkModel(p('gemini', 'gemini-3.5-flash-lite')), 'gemini-3.5-flash-lite')
  assert.equal(linkModel(p('chatgpt')), null); assert.equal(linkModel(p('claude')), null); assert.equal(linkModel(p('chatgpt', 'gemini-3.5-flash-lite'), true), 'gemini-3.5-flash-lite')
})
test('đề xuất đổi model: chỉ nêu thứ dùng được, không nêu cái đang chọn', () => {
  const has = (...l: Ai[]) => ({ gemini: l.includes('gemini'), chatgpt: l.includes('chatgpt'), claude: l.includes('claude') }), list = (x: any, h: any, why: any, link?: boolean) => instead(cleanPrefs(x), h, why, link).map(o => o.model.id)
  assert.deepEqual(list({ ai: 'gemini' }, has('gemini'), 'ngay'), ['gemini-3.5-flash-lite'], 'Google tính lượt theo từng model')
  assert.deepEqual(list({ ai: 'gemini' }, has('gemini', 'chatgpt'), 'ngay'), ['gemini-3.5-flash-lite', 'gpt-6.2-sol'])
  assert.deepEqual(list({ ai: 'chatgpt', models: { gemini: 'gemini-3.5-flash-lite' } }, has('gemini', 'chatgpt'), 'tien'), ['gemini-3.5-flash-lite'])
  assert.deepEqual(list({ ai: 'gemini' }, has('gemini', 'claude'), 'sai'), ['claude-opus-5-6'], 'key bị từ chối thì đổi model cùng hãng vô ích')
  assert.deepEqual(list({ ai: 'chatgpt', models: { chatgpt: 'gpt-6.3-astra' } }, has('chatgpt'), 'model'), ['gpt-6.2-sol']); assert.deepEqual(list({ ai: 'chatgpt' }, has('chatgpt'), 'tien'), [])
  assert.deepEqual(list({ ai: 'gemini', models: { gemini: 'gemini-4-carbon' } }, has('gemini'), 'tien'), ['gemini-helium', 'gemini-3.5-flash-lite'])
  assert.deepEqual(list({ ai: 'chatgpt' }, has('gemini', 'chatgpt'), 'ngay', true), ['gemini-3.5-flash-lite'], 'đọc link thì chỉ nêu model Gemini')
})
