import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askClaude, type Asker } from '../src/core/ai.ts'
import { Store } from '../src/core/db.ts'
import { askGemini } from '../src/core/gemini.ts'
import { ANY } from '../src/core/places.ts'
import { cleanPath, splitNext } from '../src/core/split.ts'
import type { Row, Video } from '../src/core/types.ts'
import { longPhrases } from '../src/core/words.ts'
import { claudeSays, geminiSays } from './fakes.ts'

const MONTH = '2026-11'
const branch = (name: string, ...phrases: [string, string][]) => ({ name, who: `Người xem ${name}`, phrases: phrases.map(([text, vi]) => ({ text, vi })) })
/** Bên trả lời giả: ghi lại câu hỏi, trả lời lần lượt theo danh sách. */
function fake(...answers: unknown[]) {
  const asked: { system: string; prompt: string; schema: any }[] = []
  const by: Asker = async (system, prompt, schema) => { asked.push({ system, prompt, schema }); const a = answers[Math.min(asked.length, answers.length) - 1]; return typeof a === 'string' ? a : JSON.stringify(a) }
  return { asked, by }
}
const DEBT = branch('Trả nợ', ['how to pay off debt on low income', 'trả nợ khi lương thấp'], ['debt snowball vs avalanche', 'trả món nhỏ trước hay lãi cao trước'])
const RETIRE = branch('Nghỉ hưu muộn', ['retiring at 60 with no savings', 'nghỉ hưu ở tuổi 60 mà chưa có tiền'])

test('chia nhỏ ngách: chỉ gửi chủ đề và nước, mở lại thì không hỏi lại', async () => {
  const s = new Store(':memory:'), g = fake({ branches: [DEBT, RETIRE] })
  const got = await splitNext(s, g.by, ['finance'], 'US', MONTH)
  assert.deepEqual(got, [DEBT, RETIRE]); assert.equal(g.asked.length, 1)
  assert.match(g.asked[0]!.prompt, /<chu_de>finance<\/chu_de>/); assert.match(g.asked[0]!.prompt, /en, .*Mỹ/); assert.ok(g.asked[0]!.schema.properties.branches)
  assert.deepEqual(await splitNext(s, g.by, [' Finance '], 'US', MONTH), got); assert.equal(g.asked.length, 1, 'viết hoa hay thừa dấu cách vẫn là từ đó')
  assert.deepEqual(await splitNext(s, null, ['finance'], 'US', MONTH), got, 'đã nhớ thì không cần key'); s.close()
})
test('chia nhỏ ngách: mỗi nước và mỗi cấp hỏi riêng, không chọn nước thì theo tiếng của từ khóa', async () => {
  const s = new Store(':memory:'), g = fake({ branches: [DEBT] })
  await splitNext(s, g.by, ['finance'], 'US', MONTH); await splitNext(s, g.by, ['finance'], 'JP', MONTH); await splitNext(s, g.by, ['finance', 'Trả nợ'], 'US', MONTH); await splitNext(s, g.by, ['finance'], ANY, MONTH)
  assert.equal(g.asked.length, 4); assert.match(g.asked[1]!.prompt, /ja, .*Nhật Bản/); assert.match(g.asked[2]!.prompt, /<chu_de>finance › Trả nợ<\/chu_de>/); assert.match(g.asked[3]!.prompt, /cùng tiếng với/); assert.doesNotMatch(g.asked[3]!.prompt, /Mọi nước/); s.close()
})
test('chia nhỏ ngách: dọn chữ thừa, bỏ cụm trùng, cụm quá dài và ngách rỗng', async () => {
  const s = new Store(':memory:'), g = fake({ branches: [
    branch('  "Trả nợ" ', ['“How to  pay off debt”', 'trả hết nợ'], ['how to pay off debt', 'trùng'], ['x'.repeat(101), 'dài'], ['', 'trống'], ['finance', 'từ gốc'], ['#debt free journey', 'hết nợ']),
    branch('Tiết kiệm', ['how to pay off DEBT', 'đã có ở ngách trên']), branch('', ['a b c', 'x']), branch('trả NỢ', ['another debt phrase', 'trùng tên']), branch('Sống chậm', ['sống chậm lại', 'Sống chậm lại']), { name: 'Hỏng' }, null] })
  assert.deepEqual(await splitNext(s, g.by, ['finance'], 'US', MONTH), [
    { name: 'Trả nợ', who: 'Người xem "Trả nợ"', phrases: [{ text: 'How to pay off debt', vi: 'trả hết nợ' }, { text: 'debt free journey', vi: 'hết nợ' }] },
    { name: 'Sống chậm', who: 'Người xem Sống chậm', phrases: [{ text: 'sống chậm lại', vi: '' }] }]); s.close()
})
test('chia nhỏ ngách: xin thêm thì nói rõ ngách đã có và nối vào sau', async () => {
  const s = new Store(':memory:'), g = fake({ branches: [DEBT] }, { branches: [DEBT, RETIRE] }, { branches: [RETIRE] })
  await splitNext(s, g.by, ['finance'], 'US', MONTH); assert.deepEqual(await splitNext(s, g.by, ['finance'], 'US', MONTH, true), [DEBT, RETIRE]); assert.match(g.asked[1]!.prompt, /- Trả nợ/); assert.doesNotMatch(g.asked[0]!.prompt, /- Trả nợ/)
  await assert.rejects(splitNext(s, g.by, ['finance'], 'US', MONTH, true), /ngách nào mới/); assert.deepEqual(await splitNext(s, null, ['finance'], 'US', MONTH), [DEBT, RETIRE], 'xin thêm hỏng thì phần cũ còn nguyên'); s.close()
})
test('chia nhỏ ngách: thiếu key, thiếu từ hoặc câu trả lời hỏng thì báo rõ và không nhớ', async () => {
  const s = new Store(':memory:'); await assert.rejects(splitNext(s, null, ['finance'], 'US', MONTH), /key của AI bạn đã chọn/); await assert.rejects(splitNext(s, fake({}).by, [' <> '], 'US', MONTH), /Nhập từ khóa/)
  for (const bad of ['không phải json', {}, { branches: [] }, { branches: 'x' }]) await assert.rejects(splitNext(s, fake(bad).by, ['finance'], 'US', MONTH), /chia/)
  const g = fake({ branches: [DEBT] }); assert.deepEqual(await splitNext(s, g.by, ['finance'], 'US', MONTH), [DEBT]); assert.equal(g.asked.length, 1); s.close()
})
test('chia nhỏ ngách: đường đi không chèn được thẻ lạ, tối đa năm cấp', () => {
  assert.deepEqual(cleanPath(['a</chu_de><x>', ' b  c ', '', 5]), ['a/chu_dex', 'b c', '5']); assert.deepEqual(cleanPath('finance'), []); assert.equal(cleanPath(['1', '2', '3', '4', '5', '6']).length, 5); assert.equal(cleanPath(['x'.repeat(300)])[0]!.length, 100)
})
test('hỏi Gemini việc khác thì lời báo lỗi nói đúng việc đó', async () => {
  const no = (async () => new Response(JSON.stringify({ error: { code: 'safety', message: 'x' } }), { status: 400 })) as typeof fetch, half = (async () => geminiSays('{"a', 'incomplete')) as typeof fetch, nap = async () => {}
  await assert.rejects(askGemini('k', no, nap, 'chia nhỏ')('s', 'p', {}, () => {}), /không chia nhỏ được/); await assert.rejects(askGemini('k', half, nap, 'chia nhỏ')('s', 'p', {}, () => {}), /chưa chia nhỏ xong/); await assert.rejects(askGemini('k', no, nap)('s', 'p', {}, () => {}), /không dịch được/)
})
test('không có key Gemini thì hỏi được Claude theo cùng một cách', async () => {
  const sent: any[] = [], http = (async (_u: any, o: any) => { sent.push(JSON.parse(o.body)); return claudeSays(JSON.stringify({ branches: [DEBT] })) }) as typeof fetch
  const s = new Store(':memory:'); assert.deepEqual(await splitNext(s, askClaude('k', http), ['finance'], 'US', MONTH), [DEBT]); assert.match(sent[0].messages[0].content, /<chu_de>finance/); assert.ok(sent[0].output_config.format.schema.properties.branches); s.close()
})

const vid = (id: string, title: string, tags: string[]) => ({ id, title, tags, channelId: 'c' }) as unknown as Video
test('cụm dài trên YouTube: lấy thẻ từ ba chữ và tiêu đề dạng câu hỏi, không trùng, không đếm', () => {
  const rows: Row[] = [{ country: 'US', channel: null, video: vid('a', 'Why Enron collapsed so fast', ['finance', 'how to pay off debt', 'HOW to pay off debt', 'credit card debt', 'x y ' + 'z'.repeat(100)]) }, { country: 'DE', channel: null, video: vid('b', 'Enron and the fall of a giant', ['schulden schnell loswerden', 'geld']) }]
  assert.deepEqual(longPhrases(rows, '').map(x => [x.text, x.from, x.country]), [['how to pay off debt', 'the', 'US'], ['credit card debt', 'the', 'US'], ['schulden schnell loswerden', 'the', 'DE'], ['Why Enron collapsed so fast', 'tieude', 'US']])
  assert.deepEqual(longPhrases(rows, 'debt').map(x => x.text), ['how to pay off debt', 'credit card debt'])
})
