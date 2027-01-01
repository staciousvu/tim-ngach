import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { speakGemini } from '../src/core/gemini.ts'
import { lot, needed } from '../src/core/lots.ts'
import { Tapes } from '../src/core/tapes.ts'
import { type Moved, type Source, Spares } from '../src/core/spare.ts'
import { wavSeconds } from '../src/core/sync.ts'
import { AppError, type Rest } from '../src/core/types.ts'
import { cleanReading, mouths, type Stretch, VOICE_MODELS } from '../src/core/voice.ts'
import { cutWav, toWav } from '../src/core/wav.ts'

const no = () => false, piece = (who: number, size = 100, from = 0): Stretch => ({ from, len: 1, text: 'a'.repeat(size), who })
const voices = ['Charon', 'Kore', 'Leda', 'Puck']
test('gộp lượt: nhiều đoạn đi chung một lượt, tối đa hai giọng, không quá dài', () => {
  const one = Array.from({ length: 30 }, () => piece(0)); assert.deepEqual(lot(one, voices, 2, 500, no, no), { parts: [2, 3, 4, 5, 6], saved: false })
  // người thứ ba để lượt sau, nhưng hai người đầu vẫn được gộp tiếp qua chỗ đó
  const many = [0, 1, 2, 0, 1, 3, 0].map(w => piece(w)); assert.deepEqual(lot(many, voices, 0, 9999, no, no)!.parts, [0, 1, 3, 4, 6]); assert.deepEqual(lot(many, voices, 0, 9999, k => [0, 1, 3, 4, 6].includes(k), no)!.parts, [2, 5])
  assert.deepEqual(lot([piece(0), piece(1)], ['Kore', 'Kore'], 0, 999, no, no)!.parts, [0, 1], 'hai người chung một giọng chỉ tính là một giọng')
  assert.deepEqual(lot([piece(0, 900), piece(0)], voices, 0, 500, no, no)!.parts, [0], 'đoạn đầu dài quá mức vẫn phải đọc'); assert.deepEqual(lot(one, voices, 4, 0, no, no)!.parts, [4], 'mức 0 là đọc đúng một đoạn'); assert.equal(lot(one, voices, 0, 500, () => true, no), null); assert.equal(lot(one, voices, 30, 500, no, no), null)
})
test('gộp lượt: không nhảy quá xa chỉ để tìm hai giọng cũ', () => { const l = [piece(0), piece(1), ...Array.from({ length: 20 }, () => piece(2)), piece(0)]; assert.deepEqual(lot(l, voices, 0, 500, no, no)!.parts, [0, 1]) })
test('gộp lượt: đoạn đã lưu trên máy được lấy riêng, không gửi lại cho Google', () => {
  const l = Array.from({ length: 6 }, () => piece(0)), saved = (k: number) => k < 2 || k === 4
  assert.deepEqual(lot(l, voices, 0, 900, no, saved), { parts: [0, 1], saved: true }); assert.deepEqual(lot(l, voices, 2, 900, no, saved), { parts: [2, 3, 5], saved: false })
})
test('cần tiếng ngay thì xin ít cho nhanh, còn nhiều thì xin dài cho đỡ lượt', () => { assert.ok(needed(0) < needed(40)); assert.ok(needed(40) < needed(80)); assert.ok(needed(80) >= 2000) })

/** Tiếng giả: mỗi đoạn là tiếng ồn dài sec giây, giữa câu nghỉ ngắn, giữa hai đoạn nghỉ dài gap giây. */
const RATE = 24000
function speech(secs: number[], gap = .9, inner = .25) {
  const out: number[] = []; let seed = 7; const hush = (s: number) => { for (let i = 0; i < s * RATE; i++) out.push(Math.round(Math.sin(i) * 12)) }, talk = (s: number) => { for (let i = 0; i < s * RATE; i++) { seed = (seed * 16807) % 2147483647; out.push(Math.round((seed / 2147483647 - .5) * 12000)) } }
  hush(.2); secs.forEach((s, k) => { if (k) hush(gap); for (let left = s; left > 0; left -= 2.5) { if (left < s) hush(inner); talk(Math.min(2.5, left)) } }); hush(.3); return toWav(Int16Array.from(out), RATE)
}
const words = (n: number) => 'ba '.repeat(Math.round(n / 3)).trim(), near = (a: number, b: number, by: number, why = '') => assert.ok(Math.abs(a - b) <= by, `${why} ${a} phải gần ${b}`), pauses = (s: number) => (Math.ceil(s / 2.5) - 1) * .25
test('cắt tiếng: mỗi đoạn ra đúng phần của nó, bỏ quãng nghỉ dài ở giữa', () => {
  const secs = [3, 8, 1, 12, 5], got = cutWav(speech(secs), secs.map(s => words(s * 14))); assert.equal(got.length, 5); got.forEach((b, i) => near(wavSeconds(b), secs[i]! + pauses(secs[i]!), .35, `đoạn ${i}`))
})
test('cắt tiếng: người đọc nhanh, người đọc chậm khác hẳn số chữ thì vẫn cắt ở chỗ nghỉ dài', () => {
  const secs = [4, 6, 4, 9, 2.4], size = [80, 62, 78, 95, 44], got = cutWav(speech(secs), size.map(words)); got.forEach((b, i) => near(wavSeconds(b), secs[i]! + pauses(secs[i]!), .35, `đoạn ${i}`))
})
test('cắt tiếng: không có quãng nghỉ nào rõ thì cắt theo độ dài chữ, không mất tiếng', () => {
  const b = speech([10], 0, 0), got = cutWav(b, [10, 30, 60].map(words)); assert.equal(got.length, 3); near(got.reduce((a, x) => a + wavSeconds(x), 0), 10, .6); near(wavSeconds(got[2]!), 6, .6); assert.deepEqual(cutWav(b, ['a']), [b], 'một đoạn thì giữ nguyên')
})
test('cắt tiếng: tệp lạ thì báo lỗi chứ không trả về tiếng sai', () => { assert.throws(() => cutWav(new Uint8Array(100), ['a', 'b'])) })

const spoke = (b: Uint8Array) => new Response(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/wav', data: Buffer.from(b).toString('base64') }] }] }))
test('xin Gemini đọc nhiều đoạn một lượt: đúng khuôn hai người nói, nhận về từng đoạn', async () => {
  const sent: any[] = [], http = (async (_u: string, o: any) => { sent.push(JSON.parse(o.body)); return spoke(speech([3, 5, 2])) }) as unknown as typeof fetch
  const got = await speakGemini('khoa', [{ text: 'Một.', voice: 'Charon' }, { text: 'Hai ba.', voice: 'Kore' }, { text: 'B.', voice: 'Charon' }], 'gemini-3.8-flash-tts', http); assert.equal(got.length, 3); assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].generation_config.speech_config, { speakers: [{ speaker: 'Charon', voice: 'Charon' }, { speaker: 'Kore', voice: 'Kore' }] }); const c = sent[0].input[0].content; assert.deepEqual(c.map((x: any) => x.annotations[0].speaker), ['Charon', 'Kore', 'Charon']); assert.equal(c[0].text, 'Một. <long pause>'); assert.equal(c[2].text, 'B.')
  await speakGemini('khoa', [{ text: 'Một.', voice: 'Kore' }, { text: 'Hai.', voice: 'Kore' }], 'gemini-3.8-flash-tts', http).catch(() => {}); assert.deepEqual(sent[1].generation_config.speech_config, [{ voice: 'Kore' }]); assert.equal(sent[1].input[0].content[0].text, 'Một. <long pause> Hai.')
})
test('Gemini trả về tiếng cụt, thiếu hẳn phần sau: báo lỗi chứ không cắt bừa', async () => {
  const long = { text: 'chữ '.repeat(150), voice: 'Kore' }; await assert.rejects(speakGemini('khoa', [long, long], 'gemini-3.8-flash-tts', (async () => spoke(speech([2, 1]))) as unknown as typeof fetch), /không đọc được đoạn này/)
})

const NOW = Date.UTC(2027, 0, 1, 12)
/** Các nguồn giọng giả. bad: nguồn nào đang hỏng vì sao. */
function turning(bad: Record<string, Rest | undefined>) {
  const used: string[] = [], told: (Moved | null)[] = [], naps: number[] = [], clock = { now: NOW }, s = new Spares(() => clock.now, m => told.push(m), async ms => { naps.push(ms) }), all: Source[] = ['mot', 'hai', 'ba'].map((model, i) => ({ ai: i < 2 ? 'gemini' : 'cloud', model, keys: [`khoa${i < 2 ? '' : model}`] }))
  return { used, naps, clock, bad, go: (list = all) => s.round(list, async (x, _key, wait) => { used.push(x.model); const why = bad[x.model]; if (why === 'phut') await wait(5000, new AppError('slow', 'Bận.', 'phut')); if (why) throw new AppError('quota', 'Lý do gốc.', why); return 'tiếng' }) }
}
test('xoay tua nguồn giọng: nguồn đang dùng hết lượt thì sang nguồn kế, lần sau đi thẳng tới đó', async () => {
  const t = turning({ mot: 'ngay' }); assert.deepEqual(await t.go(), { got: 'tiếng', by: 'hai' }); assert.deepEqual(await t.go(), { got: 'tiếng', by: 'hai' }); assert.deepEqual(t.used, ['mot', 'hai', 'hai']); t.bad.hai = 'ngay'; assert.equal((await t.go()).by, 'ba')
  t.bad.mot = undefined; t.clock.now += 86_400_000; assert.equal((await t.go()).by, 'mot', 'có lượt lại thì quay về nguồn đã chọn')
})
test('xoay tua nguồn giọng: hỏi nhanh quá thì sang nguồn kế ngay, không ngồi đợi; nguồn cuối mới đợi', async () => { const t = turning({ mot: 'phut' }); assert.equal((await t.go()).by, 'hai'); assert.deepEqual(t.naps, []); const u = turning({ mot: 'ngay', hai: 'ngay', ba: 'phut' }); await assert.rejects(u.go()); assert.deepEqual(u.naps, [5000]) })
test('xoay tua nguồn giọng: mọi nguồn đều hết thì nói rõ và nói lúc nào có lại; một nguồn thì giữ lời báo của nó', async () => {
  const t = turning({ mot: 'ngay', hai: 'ngay', ba: 'sai' }); await assert.rejects(t.go(), (e: AppError) => /Mọi nguồn giọng/.test(e.message) && /Lý do gốc/.test(e.message) && !!e.rest); await assert.rejects(t.go([{ ai: 'gemini', model: 'mot', keys: ['khoa'] }]), /^AppError: Lý do gốc|^Error: Lý do gốc|Lý do gốc\.$/)
})
test('xoay tua nguồn giọng: lỗi không phải tại nguồn thì báo ngay', async () => { const s = new Spares(); let n = 0; await assert.rejects(s.round([{ ai: 'gemini', model: 'a', keys: ['k'] }, { ai: 'gemini', model: 'b', keys: ['k'] }], async () => { n++; throw new AppError('network', 'Mất mạng.') }), /Mất mạng/); assert.equal(n, 1) })

test('tiếng đã đọc được giữ trên máy: mở lại app vẫn còn, đầy thì bỏ tệp lâu không nghe', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tieng-')); t.after(() => rmSync(dir, { recursive: true, force: true })); const at = join(dir, 'tieng'), b = (n: number) => new Uint8Array(1000).fill(n), s = new Tapes(at, 3500)
  assert.equal(s.size(), 0); assert.equal(existsSync(at), false, 'chưa có tiếng thì chưa tạo thư mục'); assert.equal(s.get('Xin chào.', 'Kore'), null); s.put('Xin chào.', 'Kore', b(1)); assert.deepEqual(new Tapes(at, 3500).get('Xin chào.', 'Kore'), b(1)); assert.equal(s.has('Xin chào.', 'Kore'), true); assert.equal(s.has('Xin chào.', 'Puck'), false, 'giọng khác là tệp khác')
  s.put('b', 'Kore', b(2)); s.put('c', 'Kore', b(3)); readdirSync(at).forEach(f => utimesSync(join(at, f), 1000, 1000)); s.get('Xin chào.', 'Kore'); s.put('d', 'Kore', b(4)); assert.equal(s.has('Xin chào.', 'Kore'), true, 'vừa nghe thì giữ'); assert.ok(s.size() <= 3500); assert.equal(s.has('d', 'Kore'), true)
  writeFileSync(join(at, 'ghi-chu.txt'), 'của người dùng'); s.clear(); assert.equal(s.size(), 0); assert.deepEqual(readdirSync(at), ['ghi-chu.txt'], 'chỉ xóa tệp tiếng do app tạo')
})
test('thứ tự nguồn giọng: nguồn đã chọn đứng đầu, bỏ nguồn chưa có key hoặc không đọc được tiếng này; tắt xoay tua thì chỉ còn nguồn đã chọn', () => {
  const all = () => true, [a, b, c] = VOICE_MODELS.map(m => m.id) as [string, string, string]; assert.deepEqual(mouths(b, 'vi', true, all), [b, a, c]); assert.deepEqual(mouths(b, 'vi', false, all), [b]); assert.deepEqual(mouths(a, 'vi', true, id => id !== a), [b, c]); assert.deepEqual(mouths(a, 'vi', false, id => id !== a), []); assert.deepEqual(mouths(a, 'th', true, all), [a, c])
  assert.equal(cleanReading({}).turn, true, 'mặc định có xoay tua'); assert.equal(cleanReading({ turn: false }).turn, false)
})
test('cắt tiếng: lời nhiều dấu câu mà người đọc đọc liền, hoặc lời không có dấu câu mà người đọc nghỉ nhiều lần', () => {
  const busy = 'một, hai, ba, bốn, năm, sáu, bảy, tám, chín, mười, mười một, mười hai. ', plain = 'ba '.repeat(90).trim(), a = cutWav(speech([6, 12, 5], .9, 0), [busy, busy + busy, busy]); [6, 12, 5].forEach((s, i) => near(wavSeconds(a[i]!), s, .35, `liền ${i}`))
  const b = cutWav(speech([24, 3, 20], .7, .3), [plain, 'Ừ thì thôi, đi về.', plain]); [24 + pauses(24) * 1.2, 3 + .3, 20 + pauses(20) * 1.2].forEach((s, i) => near(wavSeconds(b[i]!), s, .35, `nghỉ ${i}`))
})
test('cắt tiếng: một lượt dài hết mức vẫn cắt nhanh', () => { const text = 'Câu này ngắn, mà cũng có dấu. Thêm câu nữa nhé! '.repeat(5).trim(), secs = Array.from({ length: 12 }, () => 14), t = Date.now(), got = cutWav(speech(secs), secs.map(() => text)); assert.ok(Date.now() - t < 4000); got.forEach((b, i) => near(wavSeconds(b), 14 + pauses(14), .35, `đoạn ${i}`)) })
