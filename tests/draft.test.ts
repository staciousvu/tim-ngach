import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { ANGLES, change, checks, cleanDraft, type Draft, fresh, googleFor, LENGTHS, loses, minutesOf, nextId, partsFor, progress, resume, secondsOf, sections, stale, TONES, whole, wordsFor } from '../src/core/draft.ts'
import { cleanIdea } from '../src/core/ideas.ts'
import { cleanPrefs } from '../src/core/prefs.ts'

const D = () => change(fresh('vi'), { ask: { angle: ANGLES[0]!, point: 'La Mã sụp vì tiền' } }), GIST = [{ title: 'Đêm giao thừa', gist: 'Sông Rhine đóng băng.' }, { title: 'Đồng tiền rỗng', gist: 'Bạc biến mất.' }]
const written = () => change(change(change(D(), { outline: GIST }), { at: 1, wrote: { text: 'Đêm cuối năm 406, sông Rhine đóng băng.', flags: [{ say: 'sông Rhine đóng băng', find: 'sông Rhine đóng băng năm 406' }] } }), { at: 0, text: 'Có một đế chế chết vì tiền.' })

test('kịch bản mới: 8 đến 10 phút, chưa có gì, và có sẵn lựa chọn cho người mới', () => {
  const d = fresh('vi'); assert.deepEqual([d.minutes, d.tone, d.parts.length, sections(d).length], [9, 'ke', 0, 1]); assert.ok(LENGTHS.some(([m]) => m === 9)); assert.equal(fresh('vi', 'tram').tone, 'tram'); assert.equal(Object.keys(TONES).length, 5); assert.ok(ANGLES.length >= 6)
  assert.deepEqual([5, 9, 13, 20].map(partsFor), [4, 6, 8, 11]); assert.ok(wordsFor({ ...d, parts: change(D(), { outline: GIST }).parts }) > 500)
})
test('dàn ý: thêm, đổi chỗ, sửa tên thì chữ đã viết vẫn theo đúng đoạn', () => {
  const d = written(), [a, b] = d.parts; assert.deepEqual([a!.id, b!.id], [1, 2])
  const e = change(d, { outline: [{ id: 2, title: 'Đồng tiền rỗng', gist: 'x' }, { title: 'Mới', gist: '' }, { id: 1, title: 'Đêm 406', gist: 'y' }] }); assert.deepEqual(e.parts.map(p => [p.id, p.title, !!p.text]), [[2, 'Đồng tiền rỗng', false], [3, 'Mới', false], [1, 'Đêm 406', true]])
  assert.deepEqual(change(d, { outline: [{ id: 2, title: 'Còn một', gist: '' }] }).parts.map(p => p.id), [2]); assert.equal(d.parts.length, 2, 'không sửa bản đang có')
})
test('viết lại thì giữ bản trước, lấy lại được, bấm lần nữa thì đổi về', () => {
  const d = written(), e = change(d, { at: 1, wrote: { text: 'Bản mới.', flags: [] } }); assert.equal(e.parts[0]!.old?.text, d.parts[0]!.text); const back = change(e, { at: 1, back: true }); assert.equal(back.parts[0]!.text, d.parts[0]!.text); assert.deepEqual(back.parts[0]!.flags, d.parts[0]!.flags); assert.equal(change(back, { at: 1, back: true }).parts[0]!.text, 'Bản mới.')
  assert.equal(change(d, { at: 1, text: 'Tự gõ' }).parts[0]!.old, undefined, 'tự sửa thì không tính là viết lại'); assert.deepEqual(change(d, { at: 99, text: 'x' }), d)
})
test('chọn cách mở đầu: chép vào phần mở đầu, đổi ý thì bản đã sửa vẫn lấy lại được', () => {
  const d = change(D(), { openings: [{ text: 'Cách một.', flags: [] }, { text: 'Cách hai năm 410.', flags: [{ say: 'năm 410', find: 'La Mã thất thủ năm 410' }] }] }); assert.equal(d.opening.text, '')
  const e = change(d, { choose: 1 }); assert.equal(e.opening.text, 'Cách hai năm 410.'); assert.equal(e.opening.flags.length, 1); assert.equal(e.opening.old, undefined)
  const f = change(change(e, { at: 0, text: 'Tôi sửa.' }), { choose: 0 }); assert.equal(f.opening.text, 'Cách một.'); assert.equal(f.opening.old?.text, 'Tôi sửa.'); assert.deepEqual(change(d, { choose: 7 }), d)
})
test('chỗ cần kiểm tra: phần AI đánh dấu cộng năm và số lớn, bỏ số lặt vặt và điều có trong tài liệu của bạn', () => {
  const p = { ...written().parts[0]!, text: 'Năm 406, hơn 80.000 người vượt sông. Có 3 lý do, 45% là lính. Alaric nói: "Tôi đến". Thế kỷ 5 bắt đầu. Đến năm 406 lần nữa.', flags: [{ say: 'alaric nói', find: 'lời Alaric' }, { say: 'không có trong bài', find: 'x' }, { say: 'hơn 80.000 người', find: 'người Vandal vượt sông Rhine bao nhiêu' }] }
  const l = checks(p, ''); assert.deepEqual(l.map(c => c.text), ['Năm 406', 'hơn 80.000 người', '45%', 'Alaric nói', 'Thế kỷ 5']); assert.ok(l.every(c => p.text.slice(c.at, c.at + c.text.length) === c.text)); assert.equal(l[1]!.find, 'người Vandal vượt sông Rhine bao nhiêu'); assert.match(l[2]!.find, /Có 3 lý do, 45% là lính/)
  assert.deepEqual(checks(p, 'Sử chép: 80000 người, năm 406. Alaric nói gì đó').map(c => c.text), ['45%', 'Thế kỷ 5']); assert.equal(l.some(c => c.ok), false)
  const d = change(written(), { at: 1, ok: 'NĂM 406' }), done = checks(d.parts[0]!, ''); assert.deepEqual(done.map(c => [c.text, c.ok]), [['năm 406', true], ['sông Rhine đóng băng', false]]); assert.equal(checks(change(d, { at: 1, unok: 'năm 406' }).parts[0]!, '').filter(c => c.ok).length, 0)
  assert.deepEqual(checks(change(d, { at: 1, wrote: { text: 'Lại nhắc năm 406.', flags: [] } }).parts[0]!, '').map(c => c.ok), [true], 'đã kiểm tra rồi thì viết lại không bắt kiểm tra nữa')
})
test('tìm Google: đúng địa chỉ, chữ không quá dài', () => {
  const u = new URL(googleFor('sông Rhine & năm 406 ' + 'x'.repeat(500))); assert.equal(u.origin + u.pathname, 'https://www.google.com/search'); assert.ok(u.searchParams.get('q')!.startsWith('sông Rhine & năm 406')); assert.ok(u.searchParams.get('q')!.length <= 200)
})
test('bản dịch: sửa bản gốc thì đúng phần đó phải dịch lại', () => {
  const d = written(), T = 'Vì sao La Mã sụp đổ'; assert.deepEqual(stale(d, T, 'en').map(x => x.n), ['t', 0, 1], 'đoạn chưa viết thì không dịch')
  const e = change(d, { to: 'en', said: { t: { text: 'Why Rome fell', of: T }, 0: { text: 'An empire died.', of: d.opening.text }, 1: { text: 'New Year 406.', of: d.parts[0]!.text } } }); assert.deepEqual(stale(e, T, 'en'), []); assert.deepEqual(stale(e, T, 'ja').length, 3)
  const f = change(e, { at: 1, text: 'Đã sửa.' }); assert.deepEqual(stale(f, T, 'en').map(x => x.n), [1]); assert.deepEqual(stale(e, 'Tên khác', 'en').map(x => x.n), ['t']); assert.match(whole(e, T, 'en'), /^Why Rome fell\n\nAn empire died\.\n\nNew Year 406\.$/)
  assert.equal(whole(d, T), 'Có một đế chế chết vì tiền.\n\nĐêm cuối năm 406, sông Rhine đóng băng.')
})
test('ước tính phút đọc và tiến độ', () => {
  assert.equal(minutesOf('một hai '.repeat(500), 'vi'), 5); assert.equal(minutesOf('one two '.repeat(300), 'en'), 4); assert.equal(minutesOf('日本', 'ja'), null); assert.equal(minutesOf('', 'vi'), 0)
  assert.deepEqual(progress(written()), { done: 1, of: 2 }); assert.deepEqual(progress(undefined), { done: 0, of: 0 })
})
test('dữ liệu lạ được dọn: giữ phần hợp lệ, bỏ phần hỏng, chép bản sao lưu ra vào không mất gì', () => {
  assert.equal(cleanDraft(null), undefined); assert.equal(cleanDraft('x'), undefined); const odd = cleanDraft({ tone: 'la', minutes: -3, angle: 5, parts: [null, { id: 'x' }, { id: 1, title: 'A' }, { id: 1, title: 'trùng' }], openings: 'x', said: { en: { 1: { text: 'a', of: 'b' }, __proto__: 1 }, 'x y': {} } })!
  assert.deepEqual([odd.tone, odd.minutes, odd.angle, odd.parts.map(p => p.title)], ['ke', 9, '', ['A']]); assert.deepEqual(Object.keys(odd.said), ['en'])
  const d: Draft = change(change(written(), { at: 1, wrote: { text: 'Hai.', flags: [] } }), { to: 'en', said: { 1: { text: 'Two.', of: 'Hai.' } } }); assert.deepEqual(cleanDraft(JSON.parse(JSON.stringify(d))), d); assert.deepEqual(cleanIdea({ draft: d }).draft, d); assert.equal('draft' in cleanIdea({ title: 'x' }), false)
  const s = new Store(':memory:'), now = Date.now(); s.addIdea({ title: 'La Mã', stage: 'kichban', notes: '', niche: null, refs: [], createdAt: now, updatedAt: now, draft: d }); const b = unpack(JSON.stringify(pack(s, null, s, '1', now))); assert.deepEqual(b.real!.ideas[0]!.draft, d); const t = new Store(':memory:'); t.replaceOwn(b.real!, now); assert.deepEqual(t.ideas()[0]!.draft, d); const undo = t.deleteIdea(t.ideas()[0]!.id); undo(); assert.deepEqual(t.ideas()[0]!.draft, d); s.close(); t.close()
})
test('phân tích cách kể được nhớ theo video, xóa kịch bản thì xóa theo, có trong bản sao lưu', () => {
  const s = new Store(':memory:'), how = { open: 'Vào cảnh.', parts: [{ name: 'A', does: 'b' }], hooks: [], learn: [] }; assert.equal(s.telling('v1'), null); s.putScript('v1', { lines: [{ at: 0, text: 'x' }], at: 5 }); s.putTelling('v1', how); assert.deepEqual(s.telling('v1'), how)
  const b = unpack(JSON.stringify(pack(s, null, s, '1', Date.now()))), t = new Store(':memory:'); t.putTelling('cu', how); t.replaceOwn(b.real!, 1); assert.deepEqual(t.telling('v1'), how); assert.equal(t.telling('cu'), null); t.dropScript('v1'); assert.equal(t.telling('v1'), null); const { tellings: _, ...old } = b.real!; t.putTelling('cu', how); t.replaceOwn(old, 1); assert.deepEqual(t.telling('cu'), how, 'bản sao lưu cũ chưa có phần này thì giữ nguyên'); s.close(); t.close()
})
test('thêm đoạn với mã cho sẵn thì giữ đúng mã đó, và biết khi nào chữ đã viết sắp mất', () => {
  const d = written(), e = change(d, { outline: [...d.parts, { id: 9, title: 'Thêm', gist: '' }] }); assert.deepEqual(e.parts.map(p => p.id), [1, 2, 9]); assert.equal(nextId(e), 10); assert.equal(nextId(fresh('vi')), 1)
  assert.equal(loses(d, e), false); assert.equal(loses(d, change(d, { outline: [d.parts[1]!] })), true); assert.equal(loses(d, change(d, { outline: [d.parts[0]!] })), false, 'đoạn trống thì mất cũng không sao')
})
test('giọng kể lần trước được nhớ', () => { assert.equal(cleanPrefs({}).tone, 'ke'); assert.equal(cleanPrefs({ tone: 'tram' }).tone, 'tram'); assert.equal(cleanPrefs({ tone: 'lạ' }).tone, 'ke') })
test('mở lại kịch bản thì về đúng chỗ đang làm dở', () => {
  const start = fresh('vi'); assert.equal(resume(start), 'goc'); assert.equal(resume(D()), 'goc', 'mới có góc kể thì vẫn ở bước đầu để điền nốt'); const o = change(D(), { openings: [{ text: 'Một.', flags: [] }] }); assert.equal(resume(o), 'mo'); assert.equal(resume(change(o, { choose: 0 })), 'dany')
  const d = change(written(), { outline: written().parts }); assert.equal(resume(d), 2, 'đoạn đầu tiên chưa viết'); assert.equal(resume(change(d, { at: 2, text: 'x' })), 'doc')
})
test('ước tính giây đọc cho từng đoạn', () => { assert.equal(secondsOf('một hai '.repeat(100), 'vi'), 60); assert.equal(secondsOf('one two '.repeat(75), 'en'), 60); assert.equal(secondsOf('x', 'ja'), null) })
