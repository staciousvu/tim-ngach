import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askAi, askClaude, translate, translateNext } from '../src/core/ai.ts'
import { Store } from '../src/core/db.ts'
import { askGemini } from '../src/core/gemini.ts'
import { loose, paced } from '../src/core/live.ts'
import { splitNext, type Branch } from '../src/core/split.ts'
import { claudeSays, cut, geminiSays } from './fakes.ts'

test('đọc JSON đang viết dở: cắt ở bất kỳ chỗ nào cũng ra phần đã có, đủ bài thì đúng y bài gốc', () => {
  const full = { branches: [{ name: 'Trả "nợ" \\ hết\nxuống dòng', who: 'Người\u00a0nợ 😀', phrases: [{ text: 'how to', vi: '' }] }, { name: 'b', n: -12.5e2, ok: true, no: null, phrases: [] }] }
  for (const raw of [JSON.stringify(full), JSON.stringify(full, null, 2), JSON.stringify(full).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))]) {
    assert.deepEqual(loose(raw), full)
    let names = ''; for (let i = 0; i <= raw.length; i++) { const x = loose(raw.slice(0, i)), name = x?.branches?.[0]?.name ?? ''; assert.ok(full.branches[0]!.name.startsWith(name.replace(/[\ud800-\udbff]$/, '')), JSON.stringify(name)); assert.ok(name.length >= names.length, 'chữ chỉ dài thêm'); names = name; if (x?.branches?.[1]?.n !== undefined) assert.equal(x.branches[1].n, -1250, 'số viết dở thì chưa lấy') }
  }
  for (const bad of ['', '  ', 'xin lỗi', '{"a":xyz}', ']']) assert.doesNotThrow(() => loose(bad)); assert.deepEqual(loose('{"a":"b","c'), { a: 'b' }, 'tên mục viết dở thì bỏ')
})
test('gửi dần có nhịp: cái đầu đi ngay, dồn dập thì bỏ bớt, không gửi trễ sau khi xong', async () => {
  let now = 0; const got: number[] = [], p = paced((x: number) => got.push(x), 100, () => now)
  for (const [t, x] of [[0, 1], [10, 2], [99, 3], [100, 4], [150, 5], [260, 6]] as const) { now = t; p(x) }
  await new Promise(r => setTimeout(r, 5)); assert.deepEqual(got, [1, 4, 6])
})
const A: Branch = { name: 'Trả nợ', who: 'Người nợ thẻ', phrases: [{ text: 'how to pay off debt', vi: 'cách trả hết nợ' }, { text: 'debt snowball explained', vi: 'trả món nhỏ trước' }] }, B: Branch = { name: 'Nghỉ hưu muộn', who: 'Người trên 50', phrases: [{ text: 'retiring at 60', vi: 'nghỉ hưu tuổi 60' }] }
/** Mỗi lần báo phải là phần đầu của lần sau: chữ chỉ thêm vào, không nhảy lung tung. */
const grows = (seen: string[]) => { assert.ok(seen.length > 3, 'phải báo nhiều lần: ' + seen.length); for (let i = 1; i < seen.length; i++) assert.ok(seen[i]!.length >= seen[i - 1]!.length, `${seen[i - 1]} rồi ${seen[i]}`) }

for (const [who, says, by] of [['Gemini', geminiSays, (h: typeof fetch) => askGemini('k', h, async () => {}, 'chia nhỏ')], ['Claude', claudeSays, (h: typeof fetch) => askClaude('k', h)]] as const)
  test(`chia nhỏ ngách bằng ${who}: viết tới đâu hiện tới đó, chỉ nhớ khi đã đủ`, async () => {
    const s = new Store(':memory:'), seen: Branch[][] = []; let sent: any
    const http = (async (_u: any, o: any) => { sent = JSON.parse(o.body); return says(cut(JSON.stringify({ branches: [A, B] }), 30)) }) as typeof fetch
    const got = await splitNext(s, by(http), ['finance'], 'US', '2026-11', false, l => { assert.equal(s.wiki('chia:US:finance', '2026-11'), null); seen.push(l) })
    assert.deepEqual(got, [A, B]); assert.equal(sent.stream, true); grows(seen.map(l => JSON.stringify(l))); assert.ok(seen.some(l => l.length === 1 && l[0]!.phrases.length === 1), 'ngách đầu phải hiện trước ngách sau'); assert.deepEqual(seen.at(-1), [A, B])
    // Xin thêm: ngách cũ luôn đứng trước
    const more: Branch[][] = [], C = { ...B, name: 'Tiền cặp đôi', phrases: [{ text: 'joint bank account', vi: 'tài khoản chung' }] }; await splitNext(s, by((async () => says(cut(JSON.stringify({ branches: [C] }), 8))) as typeof fetch), ['finance'], 'US', '2026-11', true, l => more.push(l)); assert.ok(more.every(l => l[0]!.name === A.name && l[1]!.name === B.name)); s.close()
  })
test('chia nhỏ ngách: đứt giữa chừng thì báo lỗi và không nhớ phần dở', async () => {
  const s = new Store(':memory:'), half = cut(JSON.stringify({ branches: [A, B] }), 10).slice(0, 6); let shown = 0
  const lost = (async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ event_type: 'step.delta', delta: { type: 'text', text: half.join('') } })}\n\n`)); setTimeout(() => c.error(new Error('rớt')), 5) } }), { headers: { 'content-type': 'text/event-stream' } })) as typeof fetch
  await assert.rejects(splitNext(s, askGemini('k', lost, async () => {}, 'chia nhỏ'), ['finance'], 'US', 'm', false, () => { shown++ }), /Mất kết nối/); assert.ok(shown > 0); assert.equal(s.wiki('chia:US:finance', 'm'), null)
  await assert.rejects(splitNext(s, askGemini('k', (async () => geminiSays(half, 'incomplete')) as typeof fetch, async () => {}, 'chia nhỏ'), ['finance'], 'US', 'm'), /chưa chia nhỏ xong/); await assert.rejects(splitNext(s, askClaude('k', (async () => claudeSays(half, 'max_tokens')) as typeof fetch), ['finance'], 'US', 'm'), /trọn vẹn/); s.close()
})
for (const [who, says] of [['Gemini', geminiSays], ['Claude', claudeSays]] as const)
  test(`dịch kịch bản bằng ${who}: câu nào xong hiện câu đó, các phần không lẫn nhau`, async () => {
    const s = new Store(':memory:'), V = 'aaaaaaaaaaa', seen: Record<number, string>[] = [], lines = Array.from({ length: 200 }, (_, i) => ({ at: i, text: `c${i} ` + 'x'.repeat(130) })); s.putScript(V, { lines, at: 5 })
    const http = (async (_u: any, o: any) => { const b = JSON.parse(o.body), ask = JSON.parse(/<kich_ban>\n(.*)\n<\/kich_ban>/s.exec(b.messages?.[0].content ?? b.input[0].text)![1]!) as { n: number }[]; return says(cut(JSON.stringify({ lines: ask.map(l => ({ n: l.n, vi: `dịch câu ${l.n} xong` })) }), 25)) }) as typeof fetch
    const r = await translateNext(s, who === 'Gemini' ? askGemini('k', http, async () => {}) : 'k', V, http, vi => { assert.ok(s.script(V)!.lines.every(l => !l.vi), 'chưa xong thì chưa lưu'); seen.push(vi) })
    grows(seen.map(v => JSON.stringify(v))); for (const v of seen) for (const [n, vi] of Object.entries(v)) assert.equal(vi, `dịch câu ${n} xong`, 'chỉ hiện câu đã dịch trọn'); assert.ok(Object.keys(seen.at(-1)!).length >= r.script.lines.filter(l => l.vi).length - 3); s.close()
  })
test('góp ý từ Claude và dịch từ khóa: chữ hiện dần, kết quả cuối vẫn đúng', async () => {
  const seen: string[] = [], tip = 'Câu hỏi nên tự trả lời\n1. Bạn có đủ tư liệu không?'; assert.equal(await askAi('k', 'ghi chú', (async () => claudeSays(cut(tip, 9))) as typeof fetch, t => seen.push(t)), tip); grows(seen); assert.ok(seen.every(t => tip.startsWith(t)))
  const part: Record<string, string>[] = []; assert.deepEqual(await translate('k', 'cờ vua', ['JP', 'DE'], (async () => claudeSays(cut('{"ja":"チェス","de":"schach spielen"}', 12))) as typeof fetch, r => part.push(r)), { ja: 'チェス', de: 'schach spielen' }); assert.ok(part.some(r => r.ja === 'チェス' && !r.de)); assert.ok(part.some(r => r.de && r.de !== 'schach spielen'))
})
test('Claude hỏng khi đang trả lời dần: lời báo vẫn dễ hiểu', async () => {
  const bad = (status: number, type: string, message = 'x') => (async () => new Response(JSON.stringify({ type: 'error', error: { type, message } }), { status, headers: { 'content-type': 'application/json' } })) as typeof fetch
  await assert.rejects(askAi('k', 'x', bad(401, 'authentication_error')), /không nhận API key/); await assert.rejects(askAi('k', 'x', bad(400, 'invalid_request_error', 'credit balance is too low')), /hết tiền/)
  const mid = (async () => new Response(`event: message_start\ndata: {"type":"message_start","message":{"id":"m","type":"message","role":"assistant","model":"x","content":[],"stop_reason":null,"usage":{"input_tokens":1,"output_tokens":0}}}\n\nevent: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n`, { headers: { 'content-type': 'text/event-stream' } })) as typeof fetch
  await assert.rejects(askAi('k', 'x', mid), e => /^Claude /.test((e as Error).message) && !/undefined|lỗi \./.test((e as Error).message))
})
