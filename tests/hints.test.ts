import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Store } from '../src/core/db.ts'
import { type Found, hintLang, hints, lead, MAX, pool } from '../src/core/hints.ts'
import { ANY } from '../src/core/places.ts'
import type { Video } from '../src/core/types.ts'
import { Wiki } from '../src/core/wiki.ts'

const none = { recent: [], saved: [], tags: [] }, texts = (l: { text: string }[]) => l.map(h => h.text)
const found = (by: string, ...list: [title: string, about?: string, was?: string][]): Found => ({ for: by, list: list.map(([title, about = '', was]) => ({ title, about, ...(was && { was }) })) })

test('gợi ý khi gõ: từ đã tìm đứng trước, rồi từ đã lưu, thẻ video, Wikipedia; không lặp', () => {
  const p = pool({ recent: ['michael corleone', 'the traitors'], saved: ['Michael Corleone', 'michael caine'], tags: ['michael corleone speech', 'al pacino'] })
  const l = hints(p, found('mich', ['Michael Jordan', 'Cầu thủ bóng rổ'], ['Michael Caine', 'Diễn viên']), 'mich')
  assert.deepEqual(l, [{ text: 'michael corleone', from: 'tim' }, { text: 'michael caine', from: 'luu' }, { text: 'michael corleone speech', from: 'the' }, { text: 'Michael Jordan', from: 'wiki', about: 'Cầu thủ bóng rổ' }])
})
test('gợi ý khi gõ: mỗi chữ phải mở đầu một chữ, gõ không dấu cũng ra, bỏ đúng cụm đang gõ', () => {
  const p = pool({ ...none, tags: ['education', 'big cat rescue', 'cat', 'Cats 101', 'Lịch sử Việt Nam', 'đế chế La Mã', 'al-pacino interview', '古代ローマの歴史'] })
  assert.deepEqual(texts(hints(p, null, 'cat')), ['Cats 101', 'big cat rescue'], 'trùng chữ đang gõ thì bỏ, chữ nằm giữa education không tính')
  assert.deepEqual(texts(hints(p, null, 'lich su')), ['Lịch sử Việt Nam']); assert.deepEqual(texts(hints(p, null, 'de che')), ['đế chế La Mã']); assert.deepEqual(texts(hints(p, null, 'pacino al')), ['al-pacino interview']); assert.deepEqual(texts(hints(p, null, 'ローマ')), ['古代ローマの歴史'])
  for (const t of ['', ' ', 'c', '?!']) assert.deepEqual(hints(p, null, t), [], `"${t}" quá ngắn`); assert.equal(hints(p, null, '歴').length, 1, 'chữ Nhật, chữ Hán một ký tự đã có nghĩa')
})
test('gợi ý khi gõ: thẻ bắt đầu đúng chữ đứng trước, rồi tới thẻ ngắn; có giới hạn và luôn chừa chỗ cho Wikipedia', () => {
  const p = pool({ recent: ['rome a', 'rome b', 'rome c', 'rome d'], saved: ['rome e', 'rome f', 'rome g', 'rome h'], tags: ['ancient rome', 'rome documentary full', 'rome map', ...Array.from({ length: 40 }, (_, i) => `rome number ${i}`)] })
  const wiki = found('rome', ...Array.from({ length: 8 }, (_, i): [string] => [`Rome ${'ABCDEFGH'[i]} thành`]))
  const l = hints(p, wiki, 'rome'); assert.equal(l.length, MAX); assert.deepEqual(texts(l).slice(0, 7), ['rome a', 'rome b', 'rome c', 'rome e', 'rome f', 'rome g', 'rome map']); assert.ok(l.slice(7).every(h => h.from === 'wiki'))
  assert.deepEqual(texts(hints(p, null, 'rome')), texts(l).slice(0, 7), 'Wikipedia tới sau chỉ nối thêm vào cuối, dòng đang chọn không nhảy')
  assert.deepEqual(texts(hints(pool({ ...none, tags: ['ancient rome', 'rome documentary full', 'rome map'] }), null, 'rome')), ['rome map', 'rome documentary full', 'ancient rome'])
  assert.deepEqual(hints(pool({ ...none, tags: ['rome ' + 'x'.repeat(80)] }), null, 'rome'), [], 'thẻ dài quá không phải cụm người ta gõ')
})
test('tên bài Wikipedia: bỏ phần trong ngoặc, dùng tên khác nếu tên đó mới khớp, bỏ lời tả của trang định hướng', () => {
  const l = hints([], found('the trai', ['The Traitors (American TV series)', 'Reality competition show'], ['The Traitors (British TV series)', 'Reality show'], ['The Traitors (British TV series) series 4']), 'the trai')
  assert.deepEqual(l, [{ text: 'The Traitors', from: 'wiki', about: 'Reality competition show' }, { text: 'The Traitors series 4', from: 'wiki' }])
  assert.deepEqual(hints([], found('godfather ex', ['Shyne', 'Rapper', 'Godfather Exhumed']), 'godfather ex'), [{ text: 'Godfather Exhumed', from: 'wiki', about: 'Rapper' }])
  assert.deepEqual(hints([], found('trai', ['Trait', 'Topics referred to by the same term'], ['Traiskirchen', 'Trang định hướng Wikimedia']), 'trai'), [{ text: 'Trait', from: 'wiki' }, { text: 'Traiskirchen', from: 'wiki' }])
})
test('gõ sai chính tả: không có gì khớp thì hiện vài tên gần giống Wikipedia đoán, chỉ cho đúng chữ vừa hỏi', () => {
  const near = found('micheal corlone', ['Michael Corleone', 'Nhân vật'], ['Michael Collins'], ['Michael Cohen'], ['Michael Jordan'])
  assert.deepEqual(texts(hints([], near, ' micheal  corlone ')), ['Michael Corleone', 'Michael Collins', 'Michael Cohen']); assert.deepEqual(hints([], near, 'micheal corlones'), [], 'gõ thêm rồi thì đợi câu trả lời mới')
  assert.deepEqual(texts(hints(pool({ ...none, tags: ['micheal corlone edit'] }), near, 'micheal corlone')), ['micheal corlone edit'], 'đã có cụm khớp thì không đoán')
})
test('phần đã gõ và phần được thêm vào', () => {
  assert.equal(lead('Michael Corleone', 'michael c'), 9); assert.equal(lead('Lịch sử Việt Nam', 'lich su'), 7); assert.equal(lead('ancient rome', 'rome'), 0); assert.equal(lead('rome', ''), 0)
})
test('tiếng của Wikipedia theo nước đầu tiên, gõ tiếng Việt thì hỏi Wikipedia tiếng Việt', () => {
  assert.equal(hintLang('michael', ANY), 'en'); assert.equal(hintLang('michael', 'DE'), 'de'); assert.equal(hintLang('lịch sử', 'US'), 'vi'); assert.equal(hintLang('rome', 'XX'), 'en')
})
test('Wikipedia: gợi ý tên bài không xếp hàng, không đợi; hỏng hay bị chặn thì im lặng', async () => {
  const urls: string[] = []; let status = 200, down = false
  const http = (async (u: any, o: any) => { urls.push(String(u)); assert.ok(!/@/.test(o.headers['User-Agent'])); if (down) throw new Error('mất mạng'); return status === 200 ? new Response(JSON.stringify({ pages: [{ title: 'Michael Corleone', matched_title: null, description: 'Nhân vật' }, { title: 'Shyne', matched_title: 'Godfather Exhumed', description: null }] })) : new Response('chậm lại', { status, headers: { 'retry-after': '40' } }) }) as typeof fetch
  const w = new Wiki(http, async () => { throw new Error('không được đợi') }), now = 1_000_000
  assert.deepEqual(await w.titles('  michael   c&d ', 'en', now), [{ title: 'Michael Corleone', about: 'Nhân vật' }, { title: 'Shyne', about: '', was: 'Godfather Exhumed' }]); assert.equal(urls[0], 'https://en.wikipedia.org/w/rest.php/v1/search/title?q=michael+c%26d&limit=8')
  assert.equal(await w.titles('x', '../evil', now), null); assert.equal(await w.titles(' ', 'en', now), null); assert.equal(urls.length, 1)
  down = true; assert.equal(await w.titles('a', 'en', now), null); down = false; status = 500; assert.equal(await w.titles('a', 'en', now), null)
  status = 429; assert.equal(await w.titles('a', 'en', now), null); const n = urls.length; status = 200; assert.equal(await w.titles('a', 'en', now + 39_000), null); assert.equal(urls.length, n, 'bị chặn thì thôi hỏi tới khi hết hạn'); assert.equal((await w.titles('a', 'en', now + 41_000))!.length, 2)
})
test('thẻ của mọi video trong kho, video lấy gần nhất đứng trước', () => {
  const s = new Store(':memory:'), v = (id: string, tags: string[], fetchedAt: number) => ({ id, tags, fetchedAt }) as Video
  s.putVideo(v('a', ['cũ', 'chung'], 1)); s.putVideo(v('b', ['mới', 'chung'], 2)); s.putVideo({ id: 'c', fetchedAt: 3 } as Video)
  assert.deepEqual([...s.tags()].sort(), ['chung', 'cũ', 'mới']); assert.ok(s.tags().indexOf('mới') < s.tags().indexOf('cũ')); s.close()
})
