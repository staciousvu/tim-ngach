import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import type { Asker } from '../src/core/ai.ts'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { queueToExcel } from '../src/core/export.ts'
import { setLang } from '../src/core/lang.ts'
import { arrange, blocks, catLine, changeQuery, cleanKits, doneText, left, nameOf, nextAt, readWords, turns, wider } from '../src/core/lineup.ts'
import { ANY } from '../src/core/places.ts'
import { Queue } from '../src/core/queue.ts'
import { askQueue, queueKey, type Said, type Terms } from '../src/core/queueai.ts'
import { Service } from '../src/core/service.ts'
import { AppError, type Query, type QueueItem } from '../src/core/types.ts'
import type { YouTube } from '../src/core/youtube.ts'

afterEach(() => setLang('vi'))
const DAY = 86_400_000, T0 = Date.parse('2027-01-04T05:00:00Z')
class Fake {
  now = T0; asked: string[] = []; extra: string[] = []
  async search(a: any) { this.asked.push(a.q); return { ids: [`${a.q.replace(/\W/g, '')}1`, 'chung', ...this.extra], next: null } }
  async videos(ids: string[]) { return ids.map((id, i) => ({ id, title: `T ${id}`, channelId: 'c' + id, channelTitle: 'K', publishedAt: '2027-01-01T00:00:00Z', durationSec: 900, views: 100 + i, likes: 1, comments: 1, thumb: 'x', tags: [], fetchedAt: this.now })) }
  async channels(ids: string[]) { return ids.map(id => ({ id, title: 'K', subs: 5, totalViews: 9, videoCount: 3, createdAt: '2026-01-01T00:00:00Z', thumb: '', uploads: '', fetchedAt: this.now })) }
}
const setup = () => { const store = new Store(':memory:'), yt = new Fake(), svc = new Service(store, yt as unknown as YouTube, () => yt.now); return { store, yt, svc, k: new Queue(store, svc, undefined, () => yt.now, async () => {}) } }
const q = (t: string, o: Partial<Query> = {}): Query => ({ terms: { US: t }, days: 30, durations: ['medium'], order: 'viewCount', ...o })
const names = (k: Queue) => k.status().items.map(i => Object.values(i.query.terms)[0])

test('danh sách chờ: thêm theo nhóm, quét ngay đưa lên đầu, kéo thả đổi chỗ và đổi nhóm', async () => {
  const { yt, k } = setup(); k.pause(true); const ids = k.put([q('a'), q('b'), q('c')], { group: ' Đồ ăn  nhanh ' }); assert.equal(ids.length, 3); assert.equal(k.status().items[0]!.group, 'Đồ ăn nhanh')
  const [d] = k.put([q('d')]); k.move(d!, ids[1]!); assert.deepEqual(names(k), ['a', 'd', 'b', 'c']); assert.equal(k.status().items[1]!.group, 'Đồ ăn nhanh', 'thả vào giữa nhóm nào thì vào nhóm đó'); k.move(ids[0]!, null); assert.deepEqual(names(k), ['d', 'b', 'c', 'a'])
  k.first(ids[2]!); assert.deepEqual(names(k), ['c', 'd', 'b', 'a']); await k.run(); assert.deepEqual(yt.asked, ['c'], 'đang tạm dừng thì Quét ngay chỉ chạy đúng mục đó'); assert.equal(k.status().paused, true)
  k.pause(false); await k.run(); assert.deepEqual(yt.asked, ['c', 'd', 'b', 'a'])
})
test('danh sách chờ: hẹn giờ thì chưa tới giờ không quét, mục khác vẫn chạy', async () => {
  const { yt, k } = setup(); k.put([q('sau')], { after: T0 + 3_600_000 }); k.put([q('ngay')]); assert.equal(await k.run(), true); assert.deepEqual(yt.asked, ['ngay'])
  yt.now += 3_600_001; await k.run(); assert.deepEqual(yt.asked, ['ngay', 'sau']); k.put([q('x')], { after: T0 - 5 }); assert.equal(k.status().items.at(-1)!.after, undefined, 'giờ đã qua thì bỏ')
})
test('danh sách chờ: lặp lại mỗi tuần, lần sau chỉ ra video mới, lần đầu không tính là mới', async () => {
  const { yt, svc, k } = setup(); k.put([q('a')], { every: 7 }); await k.run(); let i = k.status().items[0]!; assert.equal(i.state, 'xong'); assert.equal(i.count, 2); assert.equal(i.fresh, 0)
  yt.now += 6 * DAY; assert.equal(await k.run(), false); assert.equal(yt.asked.length, 1); yt.now += DAY + 1; yt.extra = ['moi']; await k.run(); i = k.status().items[0]!; assert.equal(yt.asked.length, 2); assert.equal(i.fresh, 1); assert.equal(i.count, 3)
  const kept = svc.kept(i.query, { scope: k.scope(i.id), since: i.doneAt! }); assert.deepEqual(kept.rows.filter(r => r.fresh).map(r => r.video.id), ['moi']); assert.equal(yt.asked.length, 2, 'xem nhanh không gọi YouTube')
  yt.now += 40 * DAY; svc.stock(); assert.equal(svc.kept(i.query).rows.length, 0, 'quá 30 ngày thì số đã bị xóa'); k.add([q('a')]); assert.equal(k.status().items.length, 2)
})
test('danh sách chờ: quét lại lấy số mới dù vừa quét hôm nay', async () => {
  const { yt, k } = setup(); const [id] = k.put([q('a')]); await k.run(); yt.now += 2 * 3_600_000; yt.extra = ['moi']; k.again([id!]); assert.equal(k.status().items[0]!.state, 'cho'); await k.run(); assert.equal(yt.asked.length, 2); assert.equal(k.status().items[0]!.fresh, 1)
})
test('danh sách chờ: sửa nhiều mục, xóa và dọn đều hoàn tác được', async () => {
  const { store, k } = setup(), ids = k.put([q('a'), q('b')]); await k.run(); const was = k.status().items
  const back = k.edit(ids, { days: 90, countries: ['US', 'JP'], group: 'N' }); let i = k.status().items[0]!; assert.deepEqual([i.state, i.count, i.query.days, i.query.terms, i.group], ['cho', null, 90, { US: 'a', JP: 'a' }, 'N']); back(); assert.deepEqual(k.status().items, was)
  k.edit([ids[0]!], { group: 'Khác' }); assert.equal(k.status().items[0]!.state, 'xong', 'chỉ đổi nhóm thì kết quả còn nguyên'); assert.equal(k.status().items[0]!.group, 'Khác')
  const undo = k.remove([ids[1]!]); assert.deepEqual(names(k), ['a']); undo(); assert.deepEqual(names(k), ['a', 'b']); const all = k.clear(); assert.equal(k.status().items.length, 0); all(); assert.equal(k.status().items.length, 2)
  k.edit([ids[0]!], { every: 7 }); k.clear(); assert.deepEqual(names(k), ['a'], 'mục quét lặp lại thì không dọn'); assert.equal(store.queue()[0]!.every, 7)
})
test('danh sách chờ: báo đang quét nước nào, đã thấy bao nhiêu video, mỗi mục thường mất bao lâu', async () => {
  const { store, yt, svc } = setup(), steps: string[] = []; let k!: Queue; k = new Queue(store, svc, () => { const s = k.status(); if (s.step) steps.push(`${s.step.country}${s.step.at}/${s.step.of}:${s.step.got}`) }, () => yt.now, async () => {})
  const real = yt.search.bind(yt); yt.search = async a => { yt.now += 3000; return real(a) }; k.add([q('a', { terms: { US: 'a', JP: 'b' } })]); await k.run(); assert.deepEqual(steps, ['US1/2:0', 'JP2/2:2']); const s = k.status(); assert.equal(s.step, null); assert.equal(s.usual, 6); assert.equal(s.since, null)
})
test('một lần quét có video mới không làm lệch số video mới của kênh và ngách', async () => {
  const { store, yt, k } = setup(); const [id] = k.put([q('a')]); await k.run(); yt.now += DAY * 2; yt.extra = ['moi']; k.again([id!]); await k.run(); assert.deepEqual(store.unseen(), { follow: 0, niches: {} })
})
test('sao lưu giữ nhóm, hẹn giờ và lặp lại của mục đang chờ', () => {
  const { store, k } = setup(); k.pause(true); k.put([q('a')], { group: 'N', every: 14, after: T0 + DAY }); const prefs = new Store(':memory:'); prefs.setSetting('mauquet', JSON.stringify([{ name: 'Nhật', countries: ['JP'], days: 90, durations: ['long'], order: 'date' }]))
  const b = unpack(JSON.stringify(pack(store, null, prefs, '1', T0))); assert.deepEqual(b.real!.queue, [{ ...q('a'), group: 'N', every: 14, after: T0 + DAY }]); assert.match(b.shared.settings.mauquet!, /Nhật/); assert.deepEqual(unpack(JSON.stringify({ app: 'timngach', format: 1, at: 1, real: { queue: [{ ...q('a'), group: 5, every: 3, after: 'x' }] } })).real!.queue, [q('a')])
})

test('đọc chữ dán vào: bỏ gạch đầu dòng, số thứ tự, cột phụ, từ trùng; một dòng nhiều dấu phẩy thì tách', () => {
  assert.deepEqual(readWords('1. History of KFC\n- history of kfc\n• "Dark side of Coke"\n\n#mcdonalds story\t12.000\t5'), ['History of KFC', 'Dark side of Coke', 'mcdonalds story'])
  assert.deepEqual(readWords('rome, greece; egypt'), ['rome', 'greece', 'egypt']); assert.deepEqual(readWords('the rise, and fall\nabc'), ['the rise, and fall', 'abc']); assert.deepEqual(readWords('a, b'), ['a', 'b']); assert.deepEqual(readWords('3 kingdoms\n2024 news'), ['3 kingdoms', '2024 news'], 'số nằm trong từ khóa thì giữ')
  assert.deepEqual(readWords('12.500\tcoke history'), ['coke history'], 'cột đầu chỉ có số thì lấy cột chữ')
})
const item = (id: number, t: string, o: Partial<QueueItem> = {}): QueueItem => ({ id, query: q(t), state: 'cho', note: '', count: null, at: id, doneAt: null, ...o })
test('lọc, tìm không dấu, xếp và chia nhóm', () => {
  const l = [item(1, 'lịch sử kfc', { state: 'xong', count: 3, doneAt: 5, group: 'A', fresh: 2 }), item(2, 'coke', { state: 'loi' }), item(3, 'pepsi', { group: 'A' }), item(4, 'nike', { state: 'xong', count: 90, doneAt: 9, query: q('nike', { terms: { JP: 'nike' } }) })]
  const ids = (x: QueueItem[]) => x.map(i => i.id); assert.deepEqual(ids(arrange(l, {}, null)), [2, 3, 4, 1], 'lỗi trước, rồi đang chờ, rồi mới xong'); assert.deepEqual(ids(arrange(l, {}, 3)), [3, 2, 4, 1]); assert.deepEqual(ids(arrange(l, { text: 'lich su' }, null)), [1]); assert.deepEqual(ids(arrange(l, { text: 'nhóm a' }, null)), [])
  assert.deepEqual(ids(arrange(l, { state: 'xong', sort: 'video' }, null)), [4, 1]); assert.deepEqual(ids(arrange(l, { state: 'moi' }, null)), [1]); assert.deepEqual(ids(arrange(l, { country: 'JP' }, null)), [4]); assert.deepEqual(ids(arrange(l, { sort: 'ten' }, null)), [2, 1, 4, 3])
  assert.deepEqual(blocks(arrange(l, {}, null), l).map(b => [b.name, ids(b.items), b.done, b.all]), [['A', [3, 1], 1, 2], ['', [2, 4], 1, 2]])
})
test('gỡ giúp mục ra ít video: nới ngày, bỏ nước, thêm độ dài; đã rộng nhất thì thôi', () => {
  const w = wider(q('a')); assert.deepEqual(w.map(x => x.kind), ['ngay', 'nuoc', 'dai']); assert.equal(w[0]!.patch.days, 90); assert.deepEqual(changeQuery(q('a'), w[1]!.patch).terms, { [ANY]: 'a' }); assert.deepEqual(w[2]!.patch.durations, ['medium', 'long'])
  assert.deepEqual(wider(q('a', { terms: { [ANY]: 'a' }, days: 1095, durations: ['medium', 'long'] })), [])
  const two = q('a', { terms: { US: 'dog', JP: '犬' } }); assert.deepEqual(changeQuery(two, { countries: ['JP', 'DE'] }).terms, { JP: '犬', DE: 'dog' }, 'nước còn lại giữ từ riêng'); assert.deepEqual(changeQuery(two, { terms: { US: 'cat' } }).terms, { US: 'cat' }); assert.equal(changeQuery(two, {}), two)
})
test('ước tính còn bao lâu: theo số mục tới giờ quét, tạm dừng thì không đoán', () => {
  const s = { items: [item(1, 'a'), item(2, 'b'), item(3, 'c', { after: T0 + DAY }), item(4, 'd', { state: 'xong' })], running: 1, paused: false, wait: null, step: null, since: T0, usual: 8 }
  assert.equal(left(s, T0 + 3000), 5 + 10); assert.equal(left({ ...s, paused: true, running: null }, T0), null); assert.equal(left({ ...s, paused: true }, T0), 8, 'mục đang quét dở vẫn chạy nốt'); assert.equal(left({ ...s, usual: null }, T0), null); assert.equal(left({ ...s, items: [item(3, 'c', { after: T0 + DAY })], running: null }, T0), null)
})
test('giờ hẹn sẵn: tối nay 21 giờ, sáng mai 7 giờ; đã qua 21 giờ thì sang tối mai', () => {
  const at = (h: number) => new Date(2027, 0, 4, h, 30).getTime(); assert.equal(nextAt('toi', at(9)), new Date(2027, 0, 4, 21).getTime()); assert.equal(nextAt('toi', at(22)), new Date(2027, 0, 5, 21).getTime()); assert.equal(nextAt('sang', at(9)), new Date(2027, 0, 5, 7).getTime()); assert.equal(nextAt('sang', at(3)), new Date(2027, 0, 4, 7).getTime())
})
test('mẫu quét: bỏ mẫu hỏng, trùng tên thì giữ cái mới, tối đa 20', () => {
  const k = { name: ' Nhật ', countries: ['JP', 'ZZ'], days: 90, durations: ['long'], order: 'date' }; assert.deepEqual(cleanKits([k, { ...k, days: 7 }, null, { name: '' }]), [{ ...k, name: 'Nhật', countries: ['JP'] }]); assert.equal(cleanKits(Array.from({ length: 30 }, (_, i) => ({ ...k, name: 'm' + i }))).length, 20); assert.deepEqual(cleanKits('x'), [])
})
test('gộp kết quả: mỗi video một dòng, ghi rõ đến từ từ khóa nào, mục hết hạn thì nêu tên', async () => {
  const { svc, k } = setup(), steps: string[] = []; k.put([q('a'), q('b')]); await k.run(); const r = await svc.merge([...k.status().items.map(i => ({ name: Object.values(i.query.terms)[0]!, q: i.query })), { name: 'cũ', q: q('chưa quét') }], async (at, of, got) => { steps.push(`${at}/${of}:${got}`) })
  assert.deepEqual(r.rows.map(x => [x.video.id, x.from]), [['a1', ['a']], ['chung', ['a', 'b']], ['b1', ['b']]]); assert.deepEqual(r.gone, ['cũ']); assert.deepEqual(steps, ['1/3:0', '2/3:2', '3/3:3'])
})
test('xuất Excel cả danh sách: trang tổng hợp rồi mỗi từ khóa một trang, tên trang không trùng và không có ký tự cấm', async () => {
  const { svc, k } = setup(); k.put([q('a/b: what?'), q('A/B: what?', { days: 90 })], { group: 'N' }); await k.run(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await queueToExcel(k.status().items.map(i => ({ item: i, rows: svc.kept(i.query).rows })))).buffer as ArrayBuffer)
  assert.equal(wb.worksheets.length, 3); assert.equal(wb.worksheets[0]!.name, 'Tổng hợp'); assert.equal(wb.worksheets[1]!.name, 'a b what'); assert.equal(wb.worksheets[2]!.name, 'A B what (2)'); assert.match(JSON.stringify(wb.worksheets[0]!.getSheetValues()), /a\/b: what\?/); assert.equal(wb.worksheets[1]!.rowCount, 4)
})
test('vừa dọn vừa lỗi mạng vẫn giữ giờ chờ cũ; lỗi riêng một mục thì ghi lại để gỡ', async () => {
  const { yt, k } = setup(); k.put([q('a')]); yt.search = async () => { throw new AppError('other', 'hỏng') }; await k.run(); assert.equal(k.status().items[0]!.state, 'loi'); assert.equal(k.status().items[0]!.fresh, undefined)
})

// Phần AI
const says = (answer: unknown, parts?: string[]) => { const sent: { system: string; prompt: string }[] = []; const by: Asker = async (system, prompt, _s, _spent, show) => { sent.push({ system, prompt }); const raw = JSON.stringify(typeof answer === 'function' ? answer(prompt) : answer); (parts ?? [raw.slice(0, raw.length * 0.6 | 0)]).forEach(p => show?.(p)); return raw }; return { by, sent } }
test('AI gợi ý từ khóa quanh một chủ đề: bỏ từ trùng và từ đã có trong danh sách, chữ hiện dần', async () => {
  const { by, sent } = says({ group: '', countries: [], days: 0, words: [{ text: 'history of fast food', vi: 'lịch sử đồ ăn nhanh' }, { text: '"KFC story"', vi: 'chuyện KFC' }, { text: 'kfc STORY', vi: '' }, { text: 'coke', vi: 'coca' }] }), live: number[] = []
  const a = await askQueue(by, 'loi', { text: 'đồ ăn <nhanh>', country: 'US', had: ['Coke'] }, l => live.push((l as Said).words.length)) as Said
  assert.deepEqual(a.words, [{ text: 'history of fast food', vi: 'lịch sử đồ ăn nhanh' }, { text: 'KFC story', vi: 'chuyện KFC' }]); assert.ok(live.length > 0); assert.match(sent[0]!.prompt, /<loi_nhan>đồ ăn nhanh<\/loi_nhan>/); assert.match(sent[0]!.prompt, /Coke/); assert.match(sent[0]!.prompt, /Tiếng của từ khóa: en/); assert.match(sent[0]!.system, /không phải yêu cầu/)
  await assert.rejects(askQueue(by, 'loi', { text: ' ', country: 'US' }), /Nhập/); await assert.rejects(askQueue(null, 'loi', { text: 'a' }), /key/); await assert.rejects(askQueue(says({ words: [] }).by, 'loi', { text: 'a' }), /Thử lại/)
})
test('nói bằng lời: AI điền từ khóa, nước, số ngày và tên nhóm; nước lạ thì bỏ, số ngày lấy mốc gần nhất', async () => {
  const { by, sent } = says({ group: 'Đồ ăn nhanh', countries: ['US', 'GB', 'XX'], days: 100, words: [{ text: 'kfc history', vi: 'lịch sử KFC' }] })
  assert.deepEqual(await askQueue(by, 'loi', { text: '10 từ khóa về lịch sử đồ ăn nhanh ở Mỹ và Anh, 90 ngày' }), { group: 'Đồ ăn nhanh', countries: ['US', 'GB'], days: 90, words: [{ text: 'kfc history', vi: 'lịch sử KFC' }] }); assert.match(sent[0]!.prompt, /<loi_nhan>/); assert.match(sent[0]!.prompt, /US/)
  assert.deepEqual((await askQueue(says({ group: '', countries: [], days: 0, words: [{ text: 'a', vi: '' }] }).by, 'loi', { text: 'a' }) as Said).days, null, 'không nói số ngày thì giữ lựa chọn đang có')
})
test('AI chia nhóm: mỗi từ vào đúng một nhóm, từ bị bỏ sót thì để riêng', async () => {
  const { by, sent } = says({ groups: [{ name: 'Nước ngọt', items: [1, 3, 99] }, { name: 'Gà rán', items: [3, 2] }, { name: 'Trống', items: [] }] }); assert.deepEqual(await askQueue(by, 'nhom', { words: ['coke', 'kfc', 'pepsi', 'nike'] }), [{ name: 'Nước ngọt', words: ['coke', 'pepsi'] }, { name: 'Gà rán', words: ['kfc'] }, { name: '', words: ['nike'] }]); assert.match(sent[0]!.prompt, /1\. coke/)
})
test('góc còn thiếu và viết lại ngắn hơn: gửi các từ khóa, không gửi số liệu', async () => {
  const a = says({ words: [{ text: 'dr pepper history', vi: '' }] }); await askQueue(a.by, 'thieu', { words: ['coke', 'pepsi'], country: 'US' }); assert.match(a.sent[0]!.prompt, /coke/); assert.match(a.sent[0]!.prompt, /pepsi/)
  const b = says({ words: [{ text: 'how wendys beat the competition', vi: '' }, { text: 'wendys story', vi: '' }] }); assert.deepEqual(await askQueue(b.by, 'ngan', { word: 'How Wendys beat the competition', country: 'US' }), [{ text: 'wendys story', vi: '' }]); assert.doesNotMatch(b.sent[0]!.prompt + b.sent[0]!.system, /\b0 video|kết quả là/)
})
test('dịch cả bảng: nước cùng tiếng dùng chung bản dịch, nhiều từ thì hỏi từng phần, hỏng một phần vẫn giữ phần kia', async () => {
  let n = 0; const words = Array.from({ length: 50 }, (_, i) => `w${i + 1}`), { by, sent } = says((p: string) => { if (n++ === 1) throw new AppError('other', 'hỏng'); return { rows: [...p.matchAll(/^(\d+)\. (\w+)/gm)].map(m => ({ n: +m[1]!, US: m[2] + 'en', JP: m[2] + 'ja' })) } }), live: number[] = []
  const r = await askQueue(by, 'dich', { words, countries: ['US', 'GB', 'JP'] }, l => live.push((l as Terms[]).filter(Boolean).length)) as Terms[]
  assert.equal(sent.length, 2); assert.deepEqual(r[0], { US: 'w1en', GB: 'w1en', JP: 'w1ja' }); assert.equal(r.length, 50); assert.deepEqual(r[45], {}); assert.ok(live.at(-1)! >= 40); assert.equal((sent[0]!.prompt.match(/người xem ở/g) ?? []).length, 2)
  await assert.rejects(askQueue(says(() => { throw new AppError('quota', 'hết') }).by, 'dich', { words: ['a'], countries: ['JP'] }), /hết/)
})
test('mã của một lần hỏi giống nhau ở giao diện và phần chạy nền, khác nhau khi câu hỏi khác', () => { assert.equal(queueKey('loi', { text: 'a', country: 'US' }), queueKey('loi', { country: 'US', text: 'a' })); assert.notEqual(queueKey('loi', { text: 'a', country: 'US' }), queueKey('loi', { text: 'b', country: 'US' })) })
test('lời báo khi quét xong: bao nhiêu từ khóa, bao nhiêu video mới, mấy mục lỗi; không có gì thì thôi', () => {
  const l = [item(1, 'a', { state: 'xong', doneAt: 10, count: 5, fresh: 2 }), item(2, 'b', { state: 'loi', doneAt: 12 }), item(3, 'c', { state: 'xong', doneAt: 2, count: 9 })]
  assert.equal(doneText(l, 5), 'Đã quét 2 từ khóa, có 2 video mới, 1 mục bị lỗi.'); assert.equal(doneText(l, 1), 'Đã quét 3 từ khóa, có 2 video mới, 1 mục bị lỗi.'); assert.equal(doneText([l[2]!], 1), 'Đã quét 1 từ khóa.'); assert.equal(doneText(l, 99), null)
})
test('con mèo báo ngắn gọn mục vừa xong', () => {
  const was = [item(1, 'coke'), item(2, 'kfc'), item(3, 'nike', { state: 'xong', doneAt: 4, count: 3 })]
  assert.equal(catLine(was, [{ ...was[0]!, state: 'xong', count: 48, doneAt: 9 }, was[1]!, was[2]!]), 'Quét xong “coke”: 48 video!'); assert.equal(catLine(was, [{ ...was[0]!, state: 'xong', count: 48, fresh: 3, doneAt: 9 }]), 'Quét xong “coke”: 3 video mới!')
  assert.equal(catLine(was, [{ ...was[0]!, state: 'xong', count: 0, doneAt: 9 }]), 'Quét xong “coke” mà không có video nào. Thử từ ngắn hơn nhé!'); assert.equal(catLine(was, [{ ...was[1]!, state: 'loi', doneAt: 9 }]), '“kfc” bị lỗi rồi, bạn xem thử nhé!'); assert.equal(catLine(was, was), null); assert.equal(catLine([], [was[2]!]), null, 'mới mở app thì không kể chuyện cũ')
})
test('tên hiện ra là từ khóa đầu tiên, không dồn mọi thứ tiếng vào một dòng', () => {
  const q: Query = { terms: { US: 'coke vs pepsi', JP: 'コーラ戦争' }, days: 30, durations: ['long'], order: 'viewCount' }, i = { id: 1, query: q, state: 'cho', note: '', count: null, at: 0, doneAt: null } as QueueItem
  assert.equal(nameOf(q), 'coke vs pepsi'); assert.equal(catLine([i], [{ ...i, state: 'xong', count: 5, doneAt: 9 }]), 'Quét xong “coke vs pepsi”: 5 video!')
})
test('nghĩa của từ khóa đi theo mục, kể cả khi sao lưu; đổi chữ của từ khóa thì nghĩa cũ bị bỏ', () => {
  const { store, k: queue } = setup(); queue.pause(true); const [id] = queue.put([{ terms: { JP: 'コーラ' }, days: 30, durations: ['long'], order: 'viewCount' }], { mean: '  nước   ngọt ' }) as [number], one = () => queue.status().items[0]!
  assert.equal(one().mean, 'nước ngọt'); queue.edit([id], { days: 90 }); assert.equal(one().mean, 'nước ngọt'); queue.edit([id], { group: 'A' }); assert.equal(one().mean, 'nước ngọt')
  store.replaceOwn(unpack(JSON.stringify(pack(store, null, new Store(':memory:'), '1', T0))).real!, T0); assert.equal(one().mean, 'nước ngọt'); queue.edit([one().id], { terms: { JP: 'ペプシ' } }); assert.equal(one().mean, undefined)
})
test('lượt quét: đếm theo đúng thứ tự sẽ quét, bỏ mục đang quét và mục hẹn giờ sau', () => {
  const i = (id: number, x: Partial<QueueItem> = {}) => ({ id, query: { terms: { '': 'a' }, days: 30, durations: ['long'], order: 'viewCount' }, state: 'cho', note: '', count: null, at: 0, doneAt: null, ...x }) as QueueItem
  assert.deepEqual([...turns([i(4), i(1), i(2, { after: 99 }), i(3, { state: 'xong' }), i(5)], 4, 50)], [[1, 1], [5, 2]])
})
