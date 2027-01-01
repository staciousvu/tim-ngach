import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack } from '../src/core/backup.ts'
import { type Chat, answerOf, cleanChats, cleanPoints, type Point, pointsOf, times } from '../src/core/digest.ts'
import { Store } from '../src/core/db.ts'
import { hunt, spots } from '../src/core/find.ts'
import { setLang } from '../src/core/lang.ts'
import { cleanPrefs } from '../src/core/prefs.ts'
import type { Line } from '../src/core/script.ts'
import { asText, sizeOf, srt } from '../src/core/subtitle.ts'
import type { Asker } from '../src/core/ai.ts'

const cut = (s: string, q: string) => spots(s, q).map(([a, b]) => s.slice(a, b))
test('tìm chữ: gõ không dấu khớp cả chữ có dấu, gõ có dấu thì đúng dấu', () => {
  const s = 'Lịch sử La Mã. Cuốn lịch cũ, chiếc lích kích. Đế chế'
  assert.deepEqual(cut(s, 'lich'), ['Lịch', 'lịch', 'lích']); assert.deepEqual(cut(s, 'lịch'), ['Lịch', 'lịch']); assert.deepEqual(cut(s, 'de che'), ['Đế chế']); assert.deepEqual(cut(s, 'LA MÃ'), ['La Mã'])
  assert.deepEqual(cut(s, '  '), []); assert.deepEqual(cut(s, 'không có'), []); assert.deepEqual(cut('aaa', 'a'), ['a', 'a', 'a'])
})
test('tìm chữ: vị trí vẫn đúng khi chữ ghép dấu rời, khi cụm từ nằm ở hai dòng, và với ký tự đặc biệt', () => {
  const s = 'x Lịch sử'.normalize('NFD') + ' y'; assert.deepEqual(cut(s, 'lich su').map(x => x.normalize('NFC')), ['Lịch sử'])
  assert.deepEqual(cut('the long\n war (1914)', 'long war'), ['long\n war']); assert.deepEqual(cut('the long war (1914)', '(1914)'), ['(1914)']); assert.deepEqual(cut('ローマ帝国の歴史', '帝国'), ['帝国'])
})
test('tìm trong cả bài: cụm từ vắt qua hai câu vẫn thấy, bản gốc và bản dịch đếm chung theo thứ tự đọc', () => {
  const r = hunt([['the long', 'war began', 'a long war'], ['cuộc chiến', 'bắt đầu', 'long war dài']], 'long war'); assert.deepEqual(r.hits, [0, 2, 2])
  assert.deepEqual(r.marks.get('0:0'), [{ from: 4, to: 8, hit: 0 }]); assert.deepEqual(r.marks.get('0:1'), [{ from: 0, to: 3, hit: 0 }]); assert.deepEqual(r.marks.get('0:2'), [{ from: 2, to: 10, hit: 1 }]); assert.deepEqual(r.marks.get('1:2'), [{ from: 0, to: 8, hit: 2 }]); assert.equal(r.marks.size, 4)
  assert.deepEqual(hunt([['a', '', 'b']], 'a b').hits, [0], 'câu trống thì bỏ qua'); assert.deepEqual(hunt([['ローマ', '帝国']], 'マ帝').hits, [0], 'chữ viết liền thì nối không có dấu cách'); assert.equal(hunt([['a']], ' ').marks.size, 0)
})

const LINES: Line[] = [{ at: 0, text: 'Rome was rich.', vi: 'La Mã từng giàu.' }, { at: 3, text: 'Then it fell.', vi: 'Rồi nó sụp.' }, { at: 60, text: 'The end', head: true }, { at: 60, text: 'Nobody noticed.' }]
const marks = (s: string) => s.split('\r\n').filter(l => l.includes('-->'))
test('phụ đề: đúng khuôn .srt, không lấy tên phân cảnh, câu chưa dịch thì giữ bản gốc', () => {
  const s = srt(LINES, true, 90); assert.match(s, /^1\r\n00:00:00,000 --> 00:00:0\d,\d{3}\r\nLa Mã từng giàu\.\r\n\r\n2\r\n00:00:03,000 --> /); assert.ok(s.includes('Nobody noticed.') && !s.includes('The end')); assert.match(srt(LINES, false, 90), /Rome was rich\./)
})
test('phụ đề: câu dài được chia nhỏ, giờ luôn tăng, không chồng nhau và không vượt quá video', () => {
  const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' '), lines: Line[] = [{ at: 10, text: long }, { at: 10, text: 'Same second.' }, { at: 30, text: 'Last words of this video are here.' }], s = srt(lines, false, 31)
  const ms = (t: string) => { const [h, m, x] = t.split(':'); return (+h! * 60 + +m!) * 60_000 + Number(x!.replace(',', '')) }, all = marks(s).map(l => l.split(' --> ').map(ms) as [number, number])
  assert.ok(all.length > 5); for (const [i, [a, b]] of all.entries()) { assert.ok(b > a, `dòng ${i}`); if (i) assert.ok(a >= all[i - 1]![1], `dòng ${i} chồng lên dòng trước`) } assert.ok(all.at(-1)![1] <= 31_000); assert.equal(all[0]![0], 10_000)
  const rows = s.split('\r\n').filter(l => /[a-z]/.test(l)); assert.ok(rows.every(r => r.length <= 42), 'mỗi dòng tối đa 42 chữ cái'); assert.equal(rows.join(' '), `${long} Same second. Last words of this video are here.`, 'không mất chữ nào')
  assert.ok(srt([{ at: 0, text: 'あ'.repeat(100) }], false, 60).split('\r\n').filter(l => l.startsWith('あ')).every(r => r.length <= 21), 'chữ rộng thì một nửa')
})
test('lưu thành chữ: giống kiểu đang xem', () => {
  assert.equal(asText(LINES, 'doan', true), 'La Mã từng giàu. Rồi nó sụp.\n\nThe end\n\nNobody noticed.'); assert.equal(asText(LINES, 'phut', false), '0:00 Rome was rich.\n0:03 Then it fell.\n\nThe end\n1:00 Nobody noticed.')
  assert.equal(asText(LINES, 'phut', true), '0:00 Rome was rich.\nLa Mã từng giàu.\n0:03 Then it fell.\nRồi nó sụp.\n\nThe end\n1:00 Nobody noticed.'); assert.equal(asText(LINES, 'song', true), 'Rome was rich. Then it fell.\nLa Mã từng giàu. Rồi nó sụp.\n\nThe end\n\nNobody noticed.')
})
test('dòng thông tin: số chữ và thời gian đọc theo bản đang xem', () => {
  const l = (text: string, n: number): Line[] => Array.from({ length: n }, (_, i) => ({ at: i, text, vi: 'một hai ba bốn' }))
  assert.deepEqual(sizeOf(l('the war and you', 300), false), { words: 1200, minutes: 8 }); assert.deepEqual(sizeOf(l('the war and you', 300), true), { words: 1200, minutes: 6 })
  assert.equal(sizeOf([{ at: 0, text: 'ローマ帝国の歴史は長い' }], false).minutes, null, 'tiếng app không biết tốc độ đọc thì không đoán'); assert.ok(sizeOf([{ at: 0, text: 'ローマ帝国の歴史は長い' }], false).words > 3)
})

const said = (x: unknown): { by: Asker; asked: { system: string; prompt: string }[] } => { const asked: { system: string; prompt: string }[] = []; return { asked, by: async (system, prompt, _s, _u, show) => { asked.push({ system, prompt }); const t = JSON.stringify(x); show?.(t.slice(0, t.length >> 1)); return t } } }
test('ý chính: lấy mốc phút thành giây, bỏ mốc ngoài video, hiện dần', async () => {
  const g = said({ points: [{ at: '0:03', say: 'Giàu rồi sụp.' }, { at: '1:00', say: 'Không ai hay.' }, { at: '59:00', say: 'Ý bịa mốc.' }, { at: 'x', say: 'Không mốc.' }, { at: '0:00', say: ' ' }] }), seen: Point[][] = []
  assert.deepEqual(await pointsOf(g.by, LINES, l => seen.push(l)), [{ at: 3, say: 'Giàu rồi sụp.' }, { at: 60, say: 'Không ai hay.' }, { at: null, say: 'Ý bịa mốc.' }, { at: null, say: 'Không mốc.' }]); assert.ok(seen.length)
  assert.match(g.asked[0]!.prompt, /\[0:00\] Rome was rich\. Then it fell\./); await assert.rejects(pointsOf(null, LINES), /Chưa có key/); await assert.rejects(pointsOf(g.by, []), /chưa có kịch bản/i); await assert.rejects(pointsOf(said({ points: [] }).by, LINES), /Chưa tóm tắt được/)
  assert.deepEqual(cleanPoints([{ at: 3, say: 'a' }, { at: -1, say: 'b' }, 5, { say: '' }]), [{ at: 3, say: 'a' }, { at: null, say: 'b' }]); assert.deepEqual(cleanPoints('x'), [])
})
test('hỏi AI: gửi kịch bản, vài câu hỏi trước và câu hỏi mới; câu trả lời giữ xuống dòng, bỏ dấu đậm', async () => {
  const past: Chat[] = Array.from({ length: 6 }, (_, i) => ({ ask: `hỏi ${i}?`, say: `đáp ${i}` })), g = said({ answer: 'Vì **hết tiền**.\n\n- Xem 0:03 <b>' }); let live = ''
  assert.equal(await answerOf(g.by, LINES, past, ' Vì sao <sụp>? ', t => { live = t }), 'Vì hết tiền.\n\n- Xem 0:03 b'); assert.ok(live.startsWith('Vì')); const { prompt, system } = g.asked[0]!
  assert.match(prompt, /Nobody noticed/); assert.match(prompt, /Vì sao sụp\?/); assert.ok(prompt.includes('hỏi 5?') && !prompt.includes('hỏi 0?'), 'chỉ kèm vài câu gần nhất'); assert.match(system, /kịch bản/)
  await assert.rejects(answerOf(g.by, LINES, [], '  '), /Nhập câu hỏi/); await assert.rejects(answerOf(null, LINES, [], 'a'), /Chưa có key/); await assert.rejects(answerOf(said({ answer: '' }).by, LINES, [], 'a'), /Chưa trả lời được/)
  assert.deepEqual(cleanChats([{ ask: 'a', say: 'b' }, { ask: '', say: 'b' }, 4]), [{ ask: 'a', say: 'b' }]); setLang('en'); await answerOf(g.by, LINES, past, 'why'); await pointsOf(said({ points: [{ at: '0:03', say: 'x' }] }).by, LINES); assert.doesNotMatch(g.asked.at(-1)!.system, /[ăđơư]/); setLang('vi')
})
test('mốc phút trong câu trả lời thành nút bấm, trừ mốc ngoài video', () => {
  assert.deepEqual(times('Xem [0:03] và 1:00, không phải 9:99 hay 50:00.', 90), ['Xem ', { at: 3, text: '0:03' }, ' và ', { at: 60, text: '1:00' }, ', không phải 9:99 hay 50:00.']); assert.deepEqual(times('1:02:03', 9000), [{ at: 3723, text: '1:02:03' }]); assert.deepEqual(times('không có', 9), ['không có'])
})
test('kho: nhớ model đã lấy, ý chính và hỏi đáp; đi theo bản sao lưu; xóa kịch bản thì xóa cả', () => {
  const s = new Store(':memory:'), points: Point[] = [{ at: 3, say: 'a' }], chats: Chat[] = [{ ask: 'a?', say: 'b' }]
  s.putScript('v1', { lines: LINES, at: 5, by: 'gemini-helium' }); assert.equal(s.script('v1')!.by, 'gemini-helium'); s.putScript('v2', { lines: LINES, at: 6 }); assert.equal('by' in s.script('v2')!, false); assert.equal(s.points('v1'), null); assert.deepEqual(s.chats('v1'), [])
  s.putPoints('v1', points); s.putChats('v1', chats); const b = unpack(JSON.stringify(pack(s, null, s, '1', Date.now()))), t = new Store(':memory:'); t.putPoints('cu', points); t.replaceOwn(b.real!, 1)
  assert.equal(t.script('v1')!.by, 'gemini-helium'); assert.deepEqual(t.points('v1'), points); assert.deepEqual(t.chats('v1'), chats); assert.equal(t.points('cu'), null)
  const { points: _p, chats: _c, ...old } = b.real!; t.putPoints('cu', points); t.replaceOwn(old, 1); assert.deepEqual(t.points('cu'), points, 'bản sao lưu cũ chưa có phần này thì giữ nguyên')
  t.dropScript('v1'); assert.equal(t.points('v1'), null); assert.deepEqual(t.chats('v1'), []); assert.equal(t.script('v1'), null); s.close(); t.close()
})
test('kiểu xem song song được nhớ', () => { assert.equal(cleanPrefs({ script: 'song' }).script, 'song'); assert.equal(cleanPrefs({ script: 'x' }).script, 'doan') })
