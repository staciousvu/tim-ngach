import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Asker } from '../src/core/ai.ts'
import { another, cleanTalks, type Have, mine, NOBODY, prepare, reply, seek, type Talk, type Turn, turnTo, versions } from '../src/core/assistant.ts'
import { codeName, looksCode, paint } from '../src/core/code.ts'
import { Store } from '../src/core/db.ts'
import { setLang } from '../src/core/lang.ts'
import { phrases, pieces } from '../src/core/pieces.ts'
import { cleanPrefs } from '../src/core/prefs.ts'
import { blocks } from '../src/core/rich.ts'
import { Room, type Seat } from '../src/core/room.ts'
import { fill, mentions, named, typing } from '../src/core/typing.ts'

const T0 = Date.parse('2027-01-01T03:00:00Z'), inks = (s: string, l: string) => paint(s, l).filter(([k]) => k).map(([k, t]) => `${k}:${t}`), whole = (s: string, l: string) => paint(s, l).map(([, t]) => t).join('')

test('khối mã: tô từ khóa, chuỗi, số, ghi chú theo đúng ngôn ngữ, không mất chữ nào', () => {
  const cpp = '#include <vector>\nint main() {\n  // xếp "tăng"\n  auto s = "a // b"; return 12; /* hai\ndòng */\n}'
  assert.deepEqual(inks(cpp, 'cpp'), ['tu:#include <vector>', 'tu:int', 'ghi:// xếp "tăng"', 'tu:auto', 'chu:"a // b"', 'tu:return', 'so:12', 'ghi:/* hai\ndòng */'])
  assert.deepEqual(inks('def f(x): # ghi\n  """hai\ndòng"""\n  return \'a#b\' + 0.5', 'python'), ['tu:def', 'ghi:# ghi', 'chu:"""hai\ndòng"""', 'tu:return', "chu:'a#b'", 'so:0.5'])
  assert.deepEqual(inks("select * from a -- b\nWHERE x = 'y'", 'sql'), ['tu:select', 'tu:from', 'ghi:-- b', 'tu:WHERE', "chu:'y'"]); assert.deepEqual(inks('<a href="x">y</a><!-- z -->', 'html'), ['tu:<a', 'chu:"x"', 'tu:>', 'tu:</a', 'tu:>', 'ghi:<!-- z -->'])
  assert.deepEqual(inks('{"a": true, "b": -2}', 'json'), ['chu:"a"', 'tu:true', 'chu:"b"', 'so:2']); assert.deepEqual(inks('int x = 1;', 'tiengla'), [], 'ngôn ngữ lạ thì để nguyên chữ')
  for (const [s, l] of [[cpp, 'cpp'], ["let a = 'chưa đóng\nlet b = `x", 'js'], ['"""chưa xong', 'py'], ['/* dở', 'css'], ['', 'js']] as const) assert.equal(whole(s, l), s)
})
test('khối mã: tên ngôn ngữ dễ đọc, chữ thường để chép thì không coi là mã', () => {
  assert.deepEqual(['cpp', 'C++', 'js', 'py', 'bash', 'sql', 'Zig'].map(codeName), ['C++', 'C++', 'JavaScript', 'Python', 'Shell', 'SQL', 'Zig']); assert.deepEqual(['', 'text', 'plaintext', 'txt'].map(codeName), ['', '', '', ''])
  assert.ok(looksCode('#include <x>\nint main() {\n  return 0;\n}')); assert.ok(looksCode('const a = 1;\nconsole.log(a);')); assert.ok(looksCode('def f():\n    return 1')); assert.ok(!looksCode('Năm 1906, cả thành phố thức dậy; ai cũng sợ.')); assert.ok(!looksCode('Tiêu đề: Vì sao?\nMô tả: kể chuyện (phần 1)'))
  assert.deepEqual(blocks('```cpp\nint a;\n```'), [{ kind: 'code', text: 'int a;', lang: 'cpp' }]); assert.deepEqual(blocks('```\nabc\n```'), [{ kind: 'code', text: 'abc' }]); assert.deepEqual(blocks('```c++ title="x"\na\n```'), [{ kind: 'code', text: 'a', lang: 'c++' }])
})

const turn: Turn = { ask: 'a', say: 'một', by: 'Gemini Helium', ms: 4000, next: ['x?'] }
test('nhiều bản trả lời: thêm bản mới thì giữ bản cũ, chuyển qua lại đúng thứ tự, tối đa bốn bản', () => {
  assert.deepEqual(versions(turn).map(v => v.say), ['một']); const two = another(turn, { say: 'hai', by: 'Claude Opus 5.6', ms: 9000 }); assert.deepEqual([two.say, two.by, two.next, two.spot, versions(two).map(v => v.say)], ['hai', 'Claude Opus 5.6', undefined, 1, ['một', 'hai']])
  const back = turnTo(two, 0); assert.deepEqual([back.say, back.by, back.next, back.spot, versions(back).map(v => v.say)], ['một', 'Gemini Helium', ['x?'], 0, ['một', 'hai']]); assert.deepEqual(turnTo(back, 1), two); assert.deepEqual(turnTo(two, 9), two)
  const three = another(back, { say: 'ba' }); assert.deepEqual([three.say, versions(three).map(v => v.say)], ['ba', ['một', 'hai', 'ba']], 'đang xem bản cũ mà hỏi thêm thì bản mới vẫn nằm cuối')
  const five = another(another(three, { say: 'bốn' }), { say: 'năm' }); assert.deepEqual(versions(five).map(v => v.say), ['hai', 'ba', 'bốn', 'năm']); assert.equal(five.say, 'năm')
  assert.deepEqual(versions(another({ ...turn, say: 'dở', cut: true }, { say: 'đủ' })).map(v => v.say), ['đủ'], 'bản bị dừng giữa chừng thì thay luôn'); assert.deepEqual(versions(another({ ask: 'a', say: '' }, { say: 'đầu' })).map(v => v.say), ['đầu'])
  assert.equal(another({ ask: 'a', say: '', files: [{ name: 'x', kind: 'anh' }], refs: [{ kind: 'ngach', id: 1, title: 'N' }] }, { say: 'b' }).files!.length, 1, 'tệp và thứ được nhắc là của câu hỏi, không mất')
})

const by = (o: unknown): Asker => async (_s, _p, _f, _u, show) => { const raw = typeof o === 'string' ? o : JSON.stringify(o); show?.(raw); return raw }, ask = (o: unknown, x = {}) => { const q = { ...prepare({ ask: 'Làm sao tìm ngách?', past: [], me: NOBODY, guide: [], have: null, facts: '' }), ...x }; return reply(by(o), q) }
test('một lượt AI có cả câu trả lời, ba câu hỏi tiếp và tên cuộc trò chuyện', async () => {
  assert.deepEqual(await ask({ answer: 'Được.', next: [' Một? ', '', 'Hai?', 5, 'một?', 'Ba?', 'Bốn?'], title: ' "Tìm ngách mới." ' }), { say: 'Được.', next: ['Một?', 'Hai?', 'Ba?'], title: 'Tìm ngách mới' })
  assert.deepEqual(await ask({ answer: 'Được.', next: ['làm sao tìm ngách?', 'x'.repeat(200)] }), { say: 'Được.', next: [] }, 'lặp câu vừa hỏi hoặc quá dài thì bỏ')
  assert.deepEqual(await ask({ answer: 'Được.' }), { say: 'Được.', next: [] }); assert.equal((await ask('{"answer":"Xong rồi.","next":["Một?","Ha')).say, 'Xong rồi.', 'phần phụ viết dở thì vẫn giữ câu trả lời đã trọn'); await assert.rejects(ask('{"answer":"Đang dở'), /Chưa trả lời được/)
  const base = { past: [] as Turn[], me: NOBODY, guide: [], have: null, facts: '', ask: 'x' }; assert.match(prepare({ ...base, name: true }).system, /title/); assert.doesNotMatch(prepare(base).system, /title/); setLang('en'); assert.match(prepare({ ...base, name: true }).system, /next[^]*title/); setLang('vi')
  let form: any; await reply(async (_s, _p, f) => { form = f; return '{"answer":"a"}' }, prepare({ ...base, name: true })); assert.deepEqual(form.required, ['answer', 'next', 'title']); await reply(async (_s, _p, f) => { form = f; return '{"answer":"a"}' }, prepare(base)); assert.deepEqual(form.required, ['answer', 'next'])
  const seen: [string, boolean][] = []; await reply(async (_s, _p, _f, _u, show) => { show!('{"answer":"Một'); show!('{"answer":"Một hai","next":["x'); return '{"answer":"Một hai"}' }, prepare(base), (t, more) => seen.push([t, more])); assert.deepEqual(seen, [['Một', false], ['Một hai', true]], 'biết lúc nào câu trả lời đã trọn và AI đang nghĩ câu hỏi tiếp')
})

/** Kho có hai ngách và một ý tưởng. */
function shop() { const s = new Store(':memory:'), a = s.createNiche('Đế chế La Mã', T0), b = s.createNiche('AI', T0 + 1); s.saveNiche({ ...a, notes: 'GHICHULAMA' }); s.saveNiche({ ...b, notes: 'GHICHUAI' }); const i = s.addIdea({ title: 'Cầu cổ', stage: 'ytuong', notes: 'GHICHUCAU', niche: a.id, refs: [], createdAt: T0, updatedAt: T0 }); return { s, a, b, i, have: mine(s.niches(), s.ideas()) as Have } }
const seat = (f: Asker, x: Partial<Seat> = {}): Seat => ({ by: () => f, ai: 'gemini', model: 'gemini-helium', me: NOBODY, guide: [], have: null, facts: '', ...x })
const says = (say: string, more = {}): Asker => async () => JSON.stringify({ answer: say, ...more })

test('nhắc @: gửi đúng mục được nhắc, kể cả tên quá ngắn; tắt cho đọc thì chỉ gửi mục đó', async () => {
  const { s, b, i, have } = shop(), r = new Room(s, () => T0); let sent = ''; const spy: Asker = async (_s, p) => { sent = p; return '{"answer":"ok"}' }, refs = [{ kind: 'ngach' as const, id: b.id, title: 'AI' }]
  const t = r.put(null, 'So @AI giúp tôi', [], null, refs); assert.deepEqual(t.list[0]!.refs, refs); await r.run(t.id, seat(spy, { have }), () => {}); assert.match(sent, /GHICHUAI/); assert.match(sent, /Đế chế La Mã/); assert.doesNotMatch(sent, /GHICHULAMA/)
  const off = { ...NOBODY, read: false }; const d = (await r.run(t.id, seat(spy, { have, me: off }), () => {}))!; assert.match(sent, /GHICHUAI/); assert.doesNotMatch(sent, /La Mã|GHICHUCAU/, 'tắt cho đọc thì không gửi gì ngoài mục được nhắc'); assert.deepEqual(d.list[0]!.read, [{ kind: 'ngach', title: 'AI' }])
  r.put(t.id, 'câu thường', [], null); await r.run(t.id, seat(spy, { have, me: off }), () => {}); assert.doesNotMatch(sent, /GHICHU/); r.put(t.id, '@Cầu cổ thì sao', [], null, [{ kind: 'ytuong', id: i.id, title: 'Cầu cổ' }]); await r.run(t.id, seat(spy, { have, me: off }), () => {}); assert.match(sent, /GHICHUCAU/)
  r.put(t.id, 'xóa rồi', [], null, [{ kind: 'ngach', id: 999, title: 'mất' }]); await r.run(t.id, seat(spy, { have, me: off }), () => {}); assert.doesNotMatch(sent, /<cua_toi>/); s.close()
})
test('phòng chat: trả lời lại thì giữ bản cũ để so, chọn bản nào thì câu sau theo bản đó', async () => {
  let now = T0; const s = new Store(':memory:'), r = new Room(s, () => now), t = r.put(null, 'a', [], null); await r.run(t.id, seat(async () => { now += 4200; return JSON.stringify({ answer: 'một', next: ['Rồi sao?'] }) }), () => {})
  assert.deepEqual([s.talk(t.id)!.list[0]!.ms, s.talk(t.id)!.list[0]!.next], [4200, ['Rồi sao?']]); const two = (await r.run(t.id, seat(says('hai'), { ai: 'claude', model: 'claude-opus-5-6' }), () => {}))!; assert.deepEqual(versions(two.list[0]!).map(v => [v.say, v.by]), [['một', 'Gemini Helium'], ['hai', 'Claude Opus 5.6']])
  r.pick(t.id, 0, 0); assert.equal(s.talk(t.id)!.list[0]!.say, 'một'); let sent = ''; r.put(t.id, 'tiếp', [], null); await r.run(t.id, seat(async (_s, p) => { sent = p; return '{"answer":"x"}' }), () => {}); assert.match(sent, /một/); assert.doesNotMatch(sent, /\nhai/); s.close()
})
test('phòng chat: sửa câu hỏi cũ thì bỏ các câu sau nó, hoàn tác lấy lại đủ kể cả khi AI đang trả lời', async () => {
  const s = new Store(':memory:'), r = new Room(s, () => T0), t = r.put(null, 'a', [], null); await r.run(t.id, seat(says('A')), () => {}); for (const q of ['b', 'c']) { r.put(t.id, q, [], null); await r.run(t.id, seat(says(q.toUpperCase())), () => {}) }
  const old = s.talk(t.id)!, e = r.put(t.id, 'b sửa', [], 1); assert.deepEqual(e.list.map(c => [c.ask, c.say]), [['a', 'A'], ['b sửa', '']]); let go!: () => void; const wait = new Promise<void>(k => { go = k })
  const p = r.run(t.id, seat(async (_s, _p, _f, _n, show) => { show?.('{"answer":"đang viết'); await wait; return '{"answer":"muộn"}' }), () => {}); await new Promise(k => setTimeout(k, 5)); r.restore(old); go(); await p; assert.deepEqual(s.talk(t.id)!.list, old.list); assert.equal(r.busy(t.id), false)
  assert.throws(() => r.put(t.id, 'x', [], 9), /Nhập câu hỏi|không còn/); s.close()
})
test('phòng chat: AI đặt tên ngắn sau câu đầu, tên người dùng tự đặt thì giữ nguyên, ghim và bỏ ghim', async () => {
  const s = new Store(':memory:'), r = new Room(s, () => T0), t = r.put(null, 'làm sao để tìm được một ngách mới', [], null); let form: any
  const one = (await r.run(t.id, seat(async (_s, _p, f) => { form = f; return '{"answer":"a","title":"Tìm ngách mới"}' }), () => {}))!; assert.equal(one.title, 'Tìm ngách mới'); assert.ok(form.required.includes('title')); r.put(t.id, 'nữa', [], null); assert.equal((await r.run(t.id, seat(async (_s, _p, f) => { form = f; return '{"answer":"a","title":"Khác"}' }), () => {}))!.title, 'Tìm ngách mới'); assert.ok(!form.required.includes('title'))
  const u = r.put(null, 'câu hỏi', [], null); r.rename(u.id, 'Tên của tôi'); assert.equal((await r.run(u.id, seat(says('a', { title: 'AI đặt' })), () => {}))!.title, 'Tên của tôi'); assert.equal(r.put(u.id, 'sửa câu đầu', [], 0).title, 'Tên của tôi')
  assert.equal(r.put(t.id, 'đổi hẳn chủ đề', [], 0).title, 'đổi hẳn chủ đề', 'AI đặt tên theo câu cũ thì tên đó hết đúng'); assert.equal(r.pin(t.id, true).pin, true); assert.equal(s.talk(t.id)!.pin, true); assert.equal('pin' in r.pin(t.id, false), false); s.close()
})
test('tìm cuộc trò chuyện theo cả nội dung, không cần gõ dấu, kèm đoạn chữ quanh chỗ khớp', () => {
  const l: Talk[] = [{ id: 1, title: 'Cầu cổ', at: 1, list: [] }, { id: 2, title: 'Khác', at: 2, list: [{ ask: 'x', say: 'y' }, { ask: 'hỏi', say: `${'đầu '.repeat(30)}**Đế chế** La Mã sụp đổ vì hết tiền ${'cuối '.repeat(30)}` }] }, { id: 3, title: 'Không có', at: 3, list: [{ ask: 'a', say: 'b' }] }]
  assert.deepEqual(seek(l, 'cau co').map(h => [h.id, h.at]), [[1, null]]); const [h] = seek(l, 'de che la ma'); assert.deepEqual([h!.id, h!.at, h!.bit![1]], [2, 1, 'Đế chế La Mã']); assert.ok(h!.bit!.join('').length < 120 && h!.bit![0].startsWith('…') && h!.bit![2].endsWith('…')); assert.deepEqual(seek(l, '  '), []); assert.deepEqual(seek(l, 'khongco'), [])
})
test('lưu câu trả lời vào app: tách từng mục thành ý tưởng, nhặt cụm từ để quét', () => {
  assert.deepEqual(pieces('Năm ý:\n\n1. **Vì sao cầu đứng vững**: kể qua người thợ.\n   - cần ảnh cũ\n2. "Ngôi làng bỏ hoang" - đi từ một lá thư\n3. Một ý không có phần giải thích'), [{ title: 'Vì sao cầu đứng vững', notes: 'kể qua người thợ.\n- cần ảnh cũ' }, { title: 'Ngôi làng bỏ hoang', notes: 'đi từ một lá thư' }, { title: 'Một ý không có phần giải thích', notes: '' }])
  assert.deepEqual(pieces('## 1. Cầu cổ\nKể về cầu.\n\n- ảnh\n- nhạc\n\n## 2. Làng cũ\nKể về làng.'), [{ title: 'Cầu cổ', notes: 'Kể về cầu.\n\n- ảnh\n- nhạc' }, { title: 'Làng cũ', notes: 'Kể về làng.' }]); assert.deepEqual(pieces('Chỉ là một đoạn văn.'), []); assert.deepEqual(pieces('- một mục thôi'), [])
  assert.deepEqual(phrases('Thử **roman empire facts**, "abandoned towns" và `old bridges`.\n\n- **Roman Empire Facts**\n- lost cities documentary: dễ làm\n- một câu dài quá mức cần thiết để làm từ khóa tìm kiếm trên đó'), ['roman empire facts', 'abandoned towns', 'old bridges', 'lost cities documentary']); assert.deepEqual(phrases('không có gì'), [])
})
test('sao lưu giữ ghim, số giây, câu hỏi tiếp, các bản trả lời, mục được nhắc; rác thì bỏ', () => {
  const t: Talk = { id: 1, title: 'a', at: 5, pin: true, auto: true, list: [another({ ...turn, refs: [{ kind: 'ngach', id: 2, title: 'N' }] }, { say: 'hai', by: 'x', ms: 3, next: ['y?'], read: [{ kind: 'chung', title: '' }] })] }; assert.deepEqual(cleanTalks(JSON.parse(JSON.stringify([t]))), [t])
  assert.deepEqual(cleanTalks([{ id: 1, title: 'a', at: 5, pin: 'có', list: [{ ask: 'x', say: 'y', ms: 'z', next: [1, 'ok?'], alts: [{ say: '' }, { say: 'k' }, 3], spot: 7, refs: [{ kind: 'la', id: 1, title: 'x' }] }] }]), [{ id: 1, title: 'a', at: 5, list: [{ ask: 'x', say: 'y', next: ['ok?'], alts: [{ say: 'k' }], spot: 1 }] }])
  const a = cleanPrefs({ asks: [{ name: ' Gọn ', text: ' Viết gọn lại. ' }, { name: '', text: 'x' }, { name: 'y', text: '' }, 5, ...Array.from({ length: 80 }, (_, i) => ({ name: `m${i}`, text: 'z' }))] }).asks; assert.deepEqual(a[0], { name: 'Gọn', text: 'Viết gọn lại.' }); assert.equal(a.length, 50); assert.deepEqual(cleanPrefs({}).asks, [])
})
test('gõ / và @: nhận ra lệnh đang gõ dở, chọn xong thì điền đúng chỗ, xóa tên thì thôi nhắc', () => {
  assert.deepEqual(typing('/go', 3), { sign: '/', from: 0, q: 'go' }); assert.deepEqual(typing('so @La M với', 8), { sign: '@', from: 3, q: 'La M' }); for (const [t, n] of [['xem 1/2', 7], ['https://a.b/c', 13], ['a@b.com', 7], ['/a\nb', 4], ['chữ thường', 5]] as const) assert.equal(typing(t, n), null, t)
  const la = [{ kind: 'ngach' as const, id: 1, title: 'La Mã' }]; assert.equal(typing('so @La Mã ', 10, la), null, 'chọn xong thì danh sách phải đóng, Enter để gửi'); assert.equal(typing('so @La Mã với gì', 16, la), null); assert.equal(typing('so @La Mã với @A', 16, la)!.q, 'A'); assert.equal(typing('so @La', 6, la)!.q, 'La')
  assert.deepEqual(fill('so @La M với', typing('so @La M với', 8)!, '@La Mã'), { text: 'so @La Mã với', caret: 10 }); assert.deepEqual(fill('@', typing('@', 1)!, '@AI'), { text: '@AI ', caret: 4 }); assert.deepEqual(fill('/gọn', typing('/gọn', 4)!, 'Viết gọn lại.'), { text: 'Viết gọn lại.', caret: 13 })
  const a = { kind: 'ngach' as const, id: 1, title: 'AI' }, b = { kind: 'ngach' as const, id: 2, title: 'AI và phim' }; assert.deepEqual(named('hỏi @AI nhé', [a, a, b]), [a]); assert.deepEqual(mentions('@AI và phim với @AI đi', [a, b]), [b, ' với ', a, ' đi']); assert.deepEqual(mentions('x'), ['x'])
})
test('sửa câu cũ: tệp của câu đó gắn lại được dù đã bỏ ra, tệp của cuộc khác thì không', () => {
  const s = new Store(':memory:'), r = new Room(s, () => T0), file = { name: 'a.txt', bytes: new TextEncoder().encode('chữ') }, t = r.put(null, 'a', [file], null), u = r.put(null, 'khác', [file], null), id = t.keep![0]!.id
  assert.equal(r.hold(t.id, []).keep, undefined); assert.deepEqual(r.hold(t.id, [id, u.keep![0]!.id, 99]).keep!.map(f => f.id), [id]); s.close()
})
