import { cleanPrefs, DEFAULTS, FONT_SIZES, freshText, hasNews, isQuiet, least, monthsAgo, newsText, offerFont, PAGES, place } from '../src/core/prefs.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { DAY, Store } from '../src/core/db.ts'
import { YouTubeApi, seconds, toChannel, toVideo, type YouTube } from '../src/core/youtube.ts'
import { Service, parseChannelLink } from '../src/core/service.ts'
import { byName, applyChannelFilter, applyFilter, channelsOf, matcher, openFilter, packFilter, sortChannels, sortRows, span } from '../src/core/filters.ts'
import { ownIncome, ownScore, PRESETS } from '../src/core/review.ts'
import { refresh, runDaily } from '../src/core/monitor.ts'
import { channelsToExcel, rowsToExcel, nichesToExcel, nicheToHtml } from '../src/core/export.ts'
import { cellNumber, decode, guessSource, parseCsv, sortTable } from '../src/core/csv.ts'
import { find, isQuestion, phrases, STYLES, suggestions, wordCount } from '../src/core/words.ts'
import { hits, similarWords } from '../src/core/similar.ts'
import { fetchTrends, parseTrends } from '../src/core/trends.ts'
import { category, categoryId, CATS, catTerm, isGap, DEFAULT_CATS, findCats, TREE } from '../src/core/categories.ts'
import { aiPrompt, translate, translateNext } from '../src/core/ai.ts'
import { cleanQuery, nextReset, Queue } from '../src/core/queue.ts'
import { empty, fileName, own, pack, summary, tooOld, unpack, worthSaving } from '../src/core/backup.ts'
import { cleanIdea, stamp } from '../src/core/ideas.ts'
import { hear, isVideoId, playerFault, playerUrl } from '../src/core/player.ts'
import { guessUsd, isVietnamese, type Line, paragraphs, parts, prose, readScript } from '../src/core/script.ts'
import { askGemini, checkGemini, pullNext } from '../src/core/gemini.ts'
import { lastMonth, type Month, read, Wiki, wikiLang, yearly } from '../src/core/wiki.ts'
import { SampleYouTube } from '../src/core/sample.ts'
import { colorName, fetchCover, look, lookLines, safeName, saveFolder } from '../src/core/cover.ts'
import { changes, newer, type Source, Updates } from '../src/core/update.ts'
import { AppError, type Channel, type Query, type Row, type Video } from '../src/core/types.ts'
import { claudeSays } from './fakes.ts'

const T0 = Date.parse('2026-12-29T20:00:00Z')
const vid = (id: string, o: Partial<Video> = {}): Video => ({ id, channelId: 'c1', channelTitle: 'Kênh', title: 'T ' + id, publishedAt: '2026-12-01T00:00:00Z', durationSec: 600, views: 100, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: T0, ...o })
const ch = (id: string, o: Partial<Channel> = {}): Channel => ({ id, title: 'Kênh ' + id, handle: '', createdAt: '2026-01-01T00:00:00Z', subs: 50, totalViews: 1, videoCount: 1, uploads: 'UU', thumb: '', fetchedAt: T0, ...o })
class Fake implements YouTube {
  now = T0; searches: string[] = []; failAt = ''; gone = new Set<string>(); views = 100; subs: number | null = 50
  async search(a: any) { if (a.region === this.failAt) throw new AppError('quota', 'hết lượt'); this.searches.push(a.region + a.duration); const p = Number(a.cursor ?? 0); return { ids: p ? ['p' + p + a.region + a.duration, 'shared'] : ['v' + a.region, 'shared'], next: p < 2 ? String(p + 1) : null } }
  async videos(ids: string[]) { return ids.filter(i => !this.gone.has(i)).map(i => vid(i, { views: this.views, fetchedAt: this.now, ...(this.short.has(i) && { durationSec: 40 }) })) }
  async channels(ids: string[]) { return ids.filter(i => !this.gone.has(i)).map(i => ch(i, { subs: this.subs, fetchedAt: this.now })) }
  async findChannel() { return ch('c1') }
  async findChannels() { return ['c1'] }
  pages: string[][] = [['a', 'b']]; short = new Set<string>()
  async uploads(_: string, cursor: string | null = null) { const p = Number(cursor ?? 0); return { ids: this.pages[p] ?? [], next: p + 1 < this.pages.length ? String(p + 1) : null } }
  async popular() { return [vid('p')] }
  async categories() { return [] }
  async comments() { return { list: [], next: null } }
}
const setup = () => { const store = new Store(':memory:'), yt = new Fake(); return { store, yt, svc: new Service(store, yt, () => yt.now) } }
const q = (terms: Record<string, string>, o: Partial<Query> = {}): Query => ({ terms, days: 30, durations: ['medium'], order: 'viewCount', ...o })
const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch

test('key đi trong header, không nằm trong URL hay thông báo lỗi', async () => {
  let url = '', head = ''
  const api = new YouTubeApi('BIMAT', (async (u: any, o: any) => { url = String(u); head = o.headers['X-goog-api-key']; return new Response(JSON.stringify({ error: { message: 'BIMAT', details: [{ reason: 'API_KEY_INVALID' }] } }), { status: 400 }) }) as typeof fetch)
  await assert.rejects(api.videos(['a']), (e: AppError) => e.code === 'key' && !e.message.includes('BIMAT'))
  assert.ok(!url.includes('BIMAT')); assert.equal(head, 'BIMAT')
})
test('phân biệt hết lượt, chưa bật API và mất mạng', async () => {
  const mk = (f: typeof fetch) => new YouTubeApi('K', f)
  await assert.rejects(mk(reply(403, { error: { errors: [{ reason: 'quotaExceeded' }] } })).videos(['a']), (e: AppError) => e.code === 'quota')
  await assert.rejects(mk(reply(403, { error: { errors: [{ reason: 'accessNotConfigured' }] } })).videos(['a']), /chưa bật/)
  await assert.rejects(mk((async () => { throw new TypeError('x') }) as typeof fetch).videos(['a']), (e: AppError) => e.code === 'network')
})
test('sub ẩn là null; đọc đúng độ dài video', () => {
  assert.equal(toChannel({ id: 'x', statistics: { hiddenSubscriberCount: true, subscriberCount: '0' } }, T0).subs, null)
  assert.equal(seconds('PT1H2M3S'), 3723); assert.equal(seconds('P1DT1S'), 86401); assert.equal(seconds('P0D'), 0)
})
test('bỏ nước sai hoặc thiếu từ khóa, dùng lại kết quả trong 24 giờ', async () => {
  const { yt, svc } = setup(), x = q({ US: 'history', JP: '歴史', ZZ: 'sai', DE: ' ' }, { durations: ['medium', 'long'] })
  const r = await svc.scan(x); assert.equal(yt.searches.length, 4); assert.equal(r.rows.length, 4); assert.equal(r.more, true)
  await svc.scan(x); assert.equal(yt.searches.length, 4)
  yt.now += DAY + 1; await svc.scan(x); assert.equal(yt.searches.length, 8)
})
test('lấy thêm: nối trang, không trùng, biết khi nào hết và quét lại vẫn đủ', async () => {
  const { yt, svc } = setup(), x = q({ US: 'a', JP: 'b' }); await svc.scan(x)
  const a = await svc.more(x); assert.equal(a.rows.length, 6); assert.equal(a.more, true)
  assert.equal((await svc.scan(x)).rows.length, 6); assert.equal(yt.searches.length, 4)
  yt.now += DAY + 1; const b = await svc.more(x); assert.equal(b.rows.length, 8); assert.equal(b.more, false) // để app mở qua ngày vẫn nối được
  const n = yt.searches.length; await svc.more(x); assert.equal(yt.searches.length, n)
  await assert.rejects(svc.more(q({ US: 'chưa quét' })), /quá cũ/)
})
test('lấy thêm bị lỗi: giữ kết quả cũ của nước lỗi; lỗi hết thì báo lỗi', async () => {
  const { yt, svc } = setup(), x = q({ US: 'a', JP: 'b' }); await svc.scan(x)
  yt.failAt = 'JP'; const r = await svc.more(x); assert.equal(r.rows.filter(v => v.country === 'JP').length, 2); assert.equal(r.rows.filter(v => v.country === 'US').length, 3); assert.deepEqual(r.failed.map(f => f.country), ['JP']); assert.equal(r.more, true)
  yt.failAt = 'US'; await assert.rejects(svc.more(q({ US: 'a' })), /hết lượt/)
  yt.failAt = ''; assert.equal((await svc.more(x)).rows.length, 7)
})
test('trang sau giữ đúng mốc ngày của trang đầu; trang rỗng là hết', async () => {
  const urls: URL[] = []; let now = T0, body: any = { items: [{ id: { videoId: 'a' } }], nextPageToken: 'TOK' }
  const api = new YouTubeApi('K', (async (u: any) => { urls.push(new URL(String(u))); return new Response(JSON.stringify(body)) }) as typeof fetch, () => now)
  const a = { q: 'x', region: 'US', lang: 'en', days: 7, duration: 'medium' as const, order: 'date' as const }
  const p = await api.search(a); now += DAY; body = { items: [], nextPageToken: 'X' }; const p2 = await api.search({ ...a, cursor: p.next })
  assert.equal(urls[0]!.searchParams.get('pageToken'), null); assert.equal(urls[1]!.searchParams.get('pageToken'), 'TOK')
  assert.equal(urls[0]!.searchParams.get('publishedAfter'), urls[1]!.searchParams.get('publishedAfter')); assert.equal(p2.next, null)
})
test('app không tự chặn lượt tìm; hết hạn mức là do YouTube báo', async () => {
  let calls = 0; const api = new YouTubeApi('K', (async () => { calls++; return new Response('{"items":[]}') }) as typeof fetch)
  for (let i = 0; i < 101; i++) await api.search({ q: 'x', region: 'US', lang: 'en', days: 7, duration: 'medium', order: 'date' })
  assert.equal(calls, 101)
})
test('hết lượt ở nước thứ hai vẫn giữ kết quả nước thứ nhất, và vẫn dùng bộ nhớ cho nước thứ ba', async () => {
  const { yt, svc } = setup(); await svc.scan(q({ DE: 'c' }))
  yt.failAt = 'JP'
  const r = await svc.scan(q({ US: 'a', JP: 'b', DE: 'c' }))
  assert.deepEqual(r.done, ['US', 'DE']); assert.deepEqual(r.failed.map(f => f.country), ['JP'])
  assert.ok(r.rows.some(x => x.country === 'US'))
  yt.failAt = 'US'; await assert.rejects(svc.scan(q({ US: 'mới' })), /hết lượt/)
})
test('dữ liệu YouTube quá 30 ngày bị xóa, ghi chú được giữ', () => {
  const { store } = setup(); const n = store.createNiche('N', T0); store.saveNiche({ ...n, notes: 'giữ' })
  store.putVideo(vid('v')); store.putChannel(ch('c')); store.addItem(n.id, 'video', 'v'); store.setPrev('video', 'v', 1, T0); store.putSearch('k', ['v'], null, T0)
  store.purge(T0 + 30 * DAY - 1); assert.ok(store.video('v'))
  store.purge(T0 + 30 * DAY)
  assert.equal(store.video('v'), null); assert.equal(store.channel('c'), null); assert.equal(store.search('k', 0), null)
  assert.equal(store.niche(n.id)!.notes, 'giữ'); assert.deepEqual(store.items(n.id)[0]!.previous, null)
})
test('bộ lọc: số ẩn không bị coi là 0 và luôn xếp cuối', () => {
  const rows: Row[] = [{ country: 'US', video: vid('a'), channel: ch('1', { subs: null }) }, { country: 'US', video: vid('b', { title: 'Đất nước' }), channel: ch('2', { subs: 10 }) }, { country: 'JP', video: vid('c'), channel: ch('3', { subs: 900 }) }]
  assert.deepEqual(applyFilter(rows, { maxSubs: 100 }).map(r => r.video.id), ['b'])
  assert.equal(applyFilter(rows, {}).length, 3)
  assert.deepEqual(sortRows(rows, 'subs', false).map(r => r.video.id), ['b', 'c', 'a'])
  assert.deepEqual(sortRows(rows, 'subs').map(r => r.video.id), ['c', 'b', 'a'])
  assert.deepEqual(applyFilter(rows, { text: 'dat nuoc' }).map(r => r.video.id), ['b'])
})
test('điểm tự chấm và thu nhập tính thử', () => {
  const w = PRESETS.antoan!.weights
  assert.equal(ownScore({}, w).score, null)
  assert.equal(ownScore({ antoan: 5, doben: 1 }, w).score, 3)
  assert.deepEqual(ownIncome(100_000, 5, 2), [200, 500]); assert.equal(ownIncome(null, 1, 2), null)
})
test('link kênh: nhận các dạng đúng, giải thích dạng không hỗ trợ', () => {
  assert.deepEqual(parseChannelLink('youtube.com/@abc/videos'), { handle: '@abc' })
  assert.deepEqual(parseChannelLink('https://www.youtube.com/@t%C3%AAn'), { handle: '@tên' })
  assert.deepEqual(parseChannelLink('https://youtu.be/dQw4w9WgXcQ?si=1'), { video: 'dQw4w9WgXcQ' })
  assert.deepEqual(parseChannelLink('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=1'), { video: 'dQw4w9WgXcQ' })
  assert.throws(() => parseChannelLink('https://youtube.com/c/abc'), /\/c\//)
  for (const bad of ['', 'xin chào', 'https://evil.com/@abc', 'youtube.com/%E0%A4%A']) assert.throws(() => parseChannelLink(bad), (e: AppError) => e.code === 'input')
})
test('theo dõi: chạy một lần mỗi ngày, giữ số cũ, báo mốc đúng một lần, xóa video đã mất', async () => {
  const { store, yt, svc } = setup(), n = store.createNiche('N', T0), bo = store.createNiche('Bỏ', T0)
  store.saveNiche({ ...bo, status: 'bo' }); store.addItem(bo.id, 'video', 'khong')
  store.putVideo(vid('v')); store.addItem(n.id, 'video', 'v'); store.addAlert('video', 'v', 'views', 150)
  store.putVideo(vid('mat')); store.addItem(n.id, 'video', 'mat'); yt.gone.add('mat')
  yt.now = T0 + DAY; yt.views = 200
  const r = await runDaily(store, yt, svc, yt.now)
  assert.equal(r.refreshed, 1); assert.equal(r.fired.length, 1); assert.equal(store.video('khong'), null)
  const [a, b] = store.items(n.id); assert.equal(a!.video!.views, 200); assert.equal(a!.previous!.value, 100); assert.equal(b!.video, null)
  assert.equal((await runDaily(store, yt, svc, yt.now)).ran, false)
  assert.equal((await runDaily(store, yt, svc, yt.now + DAY)).fired.length, 0)
  assert.equal(yt.searches.length, 0)
})
test('theo dõi lỗi mạng thì lần sau thử lại; chỉ tự tìm khi người dùng bật', async () => {
  const { store, yt, svc } = setup(), n = store.createNiche('N', T0); store.addItem(n.id, 'video', 'v')
  store.saveNiche({ ...n, query: q({ US: 'a' }), autoScan: true })
  const real = yt.videos.bind(yt); yt.videos = async () => { throw new AppError('network', 'x') }
  await assert.rejects(runDaily(store, yt, svc, T0)); yt.videos = real
  const r = await runDaily(store, yt, svc, T0); assert.equal(r.ran, true); assert.equal(yt.searches.length, 1); assert.equal(store.niche(n.id)!.lastAutoScan, T0)
})
test('xóa ngách dọn luôn mốc báo', () => {
  const { store } = setup(), n = store.createNiche('N', T0); store.addItem(n.id, 'video', 'v'); store.addAlert('video', 'v', 'views', 1)
  store.deleteNiche(n.id); assert.equal(store.alerts('video', 'v').length, 0)
})
test('Excel giữ tiêu đề bắt đầu bằng = ở dạng chữ', async () => {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await rowsToExcel([{ country: 'US', video: vid('v', { title: '=1+1', views: null }), channel: null }])).buffer as ArrayBuffer)
  const c = wb.worksheets[0]!.getCell('B3'); assert.equal(c.type, ExcelJS.ValueType.String); assert.equal(c.value, '=1+1'); assert.equal(wb.worksheets[0]!.getCell('F3').value, 'Ẩn')
  const { store } = setup(), n = store.createNiche('=x', T0); assert.ok((await nichesToExcel([{ niche: n, items: [] }])).length > 1000)
})
test('PDF không chạy được mã chèn trong tiêu đề', () => {
  const { store } = setup(), n = store.createNiche('<script>x</script>', T0); store.putVideo(vid('v', { title: '<img onerror=1>' })); store.addItem(n.id, 'video', 'v')
  const h = nicheToHtml(n, store.items(n.id), T0); assert.ok(!h.includes('<script>x')); assert.ok(!h.includes('<img')); assert.ok(h.includes('không phải từ YouTube'))
})
test('nội dung gửi AI không chứa từ khóa hay dữ liệu YouTube', () => {
  const { store } = setup(), n = store.createNiche('Lịch sử', T0)
  const p = aiPrompt({ ...n, notes: 'ghi chú tôi', query: q({ US: 'TUKHOA' }), ratings: { antoan: 4 } })
  assert.ok(p.includes('ghi chú tôi') && p.includes('An toàn: 4/5')); assert.ok(!p.includes('TUKHOA'))
})
test('soi kênh và dữ liệu mẫu chạy trọn luồng', async () => {
  const s = new Store(':memory:'), svc = new Service(s, new SampleYouTube(() => T0), () => T0)
  const r = await svc.scan(q({ US: 'x', VN: 'y' }, { durations: ['medium', 'long'] })); assert.equal(r.rows.length, 56); assert.ok(r.rows.every(x => x.channel))
  const p = await svc.profile(r.rows[0]!.channel!.id); assert.equal(p.videos.length, 24); assert.ok(p.videos.every(v => v.channelId === p.channel.id))
})
test('tìm chữ: thường thì đủ chữ là khớp, đúng cụm từ thì phải liền nhau và đúng dấu', () => {
  assert.ok(matcher('sử lịch')('Lịch Sử Việt Nam')); assert.ok(matcher('lich su')('Lịch Sử Việt Nam'))
  assert.ok(matcher('lịch sử', true)('Kể LỊCH  SỬ, tập 1')); assert.ok(!matcher('lich su', true)('Lịch sử')); assert.ok(!matcher('art', true)('Smart home'))
  assert.ok(matcher('C++ (cơ bản)', true)('Học C++ (cơ bản) nhanh')); assert.ok(matcher('歴史', true)('日本歴史解説')); assert.ok(matcher('', true)('x'))
})
test('lọc view tối đa và độ dài theo phút, tính cả hai đầu', () => {
  const rows: Row[] = [vid('a', { durationSec: 600, views: 10 }), vid('b', { durationSec: 601, views: 20 }), vid('c', { durationSec: 300, views: null })].map(video => ({ country: 'US', video, channel: null }))
  assert.deepEqual(applyFilter(rows, { maxMinutes: 10 }).map(r => r.video.id), ['a', 'c']); assert.deepEqual(applyFilter(rows, { minMinutes: 10 }).map(r => r.video.id), ['a', 'b'])
  assert.deepEqual(applyFilter(rows, { maxViews: 10 }).map(r => r.video.id), ['a'])
})
test('gom kênh: mỗi kênh một dòng, chỉ số gốc, số ẩn xếp cuối', async () => {
  const a = ch('a', { subs: 0, totalViews: 500 }), b = ch('b', { subs: null, createdAt: '2026-11-01T00:00:00Z' }), c = ch('c', { subs: 9 })
  const rows: Row[] = [['US', a], ['JP', a], ['US', a], ['JP', b], ['US', c], ['US', null]].map(([country, channel], i) => ({ country: country as string, video: vid('v' + i), channel: channel as Channel | null }))
  const l = channelsOf(rows); assert.deepEqual(l.map(x => [x.channel.id, x.countries]), [['a', ['US', 'JP']], ['b', ['JP']], ['c', ['US']]])
  assert.deepEqual(sortChannels(l, 'subs').map(x => x.channel.id), ['c', 'a', 'b']); assert.deepEqual(sortChannels(l, 'subs', false).map(x => x.channel.id), ['a', 'c', 'b'])
  assert.deepEqual(applyChannelFilter(l, { maxSubs: 5 }).map(x => x.channel.id), ['a']); assert.deepEqual(applyChannelFilter(l, { after: '2026-10-01' }).map(x => x.channel.id), ['b'])
  assert.deepEqual(applyChannelFilter(l, { country: 'JP' }).map(x => x.channel.id), ['a', 'b'])
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await channelsToExcel(l)).buffer as ArrayBuffer); const s = wb.worksheets[0]!
  assert.match(String(s.getCell('A1').value), /30 ngày/); assert.equal(s.getCell('D4').value, 'Ẩn'); assert.equal(s.getCell('D3').value, 0)
})
test('gợi ý từ khóa: không trùng, nhận ra câu hỏi, đếm chữ cả tiếng Nhật', () => {
  const rows: Row[] = [{ country: 'US', video: vid('a', { title: 'Why Rome fell', tags: ['Rome', 'rome ', ''] }), channel: null }, { country: 'JP', video: vid('b', { title: 'ROME', tags: ['歴史'] }), channel: null }]
  assert.deepEqual(suggestions(rows).map(s => [s.text, s.from, s.country]), [['Rome', 'the', 'US'], ['歴史', 'the', 'JP'], ['Why Rome fell', 'tieude', 'US']])
  for (const t of ['How to sleep', 'Vì sao trời xanh', 'AI là gì', 'ローマとは', '[Mẫu] Ai đúng?', '¿Cómo dormir']) assert.ok(isQuestion(t), t)
  for (const t of ['history documentary', 'Whatever works', 'AI tools', 'ai tools', 'Island life', 'どうぶつの森']) assert.ok(!isQuestion(t), t)
  assert.equal(wordCount('history documentary'), 2); assert.ok(wordCount('日本の歴史') >= 2)
})
test('CSV: giữ nguyên ô, đọc dấu nháy, dấu chấm phẩy và file Google Trends', () => {
  const v = parseCsv('\uFEFFKeyword,Search volume,Competition\r\n"rome, history","993,400",44\r\n\r\n"say ""hi""",1.2K\r\n')
  assert.deepEqual(v, { columns: ['Keyword', 'Search volume', 'Competition'], rows: [['rome, history', '993,400', '44'], ['say "hi"', '1.2K', '']], keyword: 0 })
  assert.deepEqual(parseCsv('Từ khóa;Điểm\nlịch sử;1,5').rows, [['lịch sử', '1,5']])
  const g = parseCsv('Category: All categories\n\nTOP\nrome,100\n\nRISING\nrome fall,+250%\nceasar,Breakout\n')
  assert.deepEqual(g.columns, ['Nhóm', 'Từ khóa', 'Giá trị']); assert.deepEqual(g.rows[1], ['RISING', 'rome fall', '+250%']); assert.equal(g.keyword, 1)
  const t = parseCsv('Category: All categories\n\nWeek,rome: (United States)\n2026-12-01,45\n'); assert.equal(t.keyword, null); assert.equal(t.rows.length, 1)
  assert.deepEqual(parseCsv('keyword\na\nb').rows, [['a'], ['b']])
  assert.throws(() => parseCsv('Keyword,Volume\n'), /không có dòng/); assert.throws(() => parseCsv('PK\u0003'), /không phải file CSV/); assert.throws(() => decode(new Uint8Array([0x6c, 0xf4, 0x20])), /CSV UTF-8/)
  assert.equal(decode(new Uint8Array([0xff, 0xfe, 0x61, 0])), 'a')
  assert.equal(guessSource('vidIQ export.csv', ''), 'vidiq'); assert.equal(guessSource('a.csv', 'Category: All'), 'trends'); assert.equal(guessSource('a.csv', 'x'), 'khac')
})
test('xếp bảng nhập: hiểu các kiểu viết số, ô chữ nằm cuối', () => {
  assert.deepEqual(['993,400', '53,000%', '1.2K', '+250%', '1.234.567', '0', '-3.5', 'Breakout', ''].map(cellNumber), [993400, 53000, 1200, 250, 1234567, 0, -3.5, null, null])
  assert.deepEqual(sortTable([['9'], ['Breakout'], ['1,000']], 0, true).map(r => r[0]), ['1,000', '9', 'Breakout'])
})
test('từ khóa đã lưu không trùng; file nhập không bị xóa sau 30 ngày', () => {
  const { store } = setup(); assert.ok(store.addKeyword('Rome', 'US', T0)); assert.ok(!store.addKeyword('rome', 'US', T0)); assert.ok(store.addKeyword('rome', '', T0))
  const id = store.addImport('a.csv', 'khac', parseCsv('Keyword,V\na,1'), T0); store.setImportSource(id, 'vidiq'); store.purge(T0 + 90 * DAY)
  assert.equal(store.keywords().length, 2); assert.equal(store.imports()[0]!.source, 'vidiq'); assert.deepEqual(store.imports()[0]!.rows, [['a', '1']])
  store.deleteImport(id); store.deleteKeywords([store.keywords()[0]!.id]); assert.equal(store.imports().length + store.keywords().length, 1)
})
const item = (t: string, n: string, more = '') => `<item><title>${t}</title><ht:approx_traffic>${n}</ht:approx_traffic><pubDate>Tue, 29 Dec 2026 08:50:00 -0800</pubDate>${more}</item>`
test('Google Trends: đọc từ, số tìm và tin liên quan, xếp nhiều trước', async () => {
  const xml = `<rss version="2.0"><channel><title>Daily Search Trends</title>${item('rock &amp; roll &#39;26', '200+')}${item('<![CDATA[bóng đá]]>', '20000+', '<ht:news_item><ht:news_item_title>Tin &quot;A&quot;</ht:news_item_title><ht:news_item_source>Báo</ht:news_item_source></ht:news_item>')}${item('', '9+')}</channel></rss>`
  const l = parseTrends(xml); assert.deepEqual(l.map(t => [t.text, t.traffic]), [['bóng đá', '20.000+'], ["rock & roll '26", '200+']])
  assert.deepEqual(l[0]!.news, [{ title: 'Tin "A"', source: 'Báo' }]); assert.equal(l[0]!.at, Date.parse('2026-12-29T16:50:00Z'))
  assert.throws(() => parseTrends('<html>'), AppError); assert.deepEqual(parseTrends('<rss></rss>'), [])
  let url = ''; await fetchTrends('VN', (async (u: any) => { url = String(u); return new Response(xml) }) as typeof fetch); assert.equal(url, 'https://trends.google.com/trending/rss?geo=VN')
  await assert.rejects(fetchTrends('VN', reply(429, {})), /lỗi 429/)
  await assert.rejects(fetchTrends('VN', (async () => { throw new Error('x') }) as typeof fetch), (e: AppError) => e.code === 'network')
})
test('Dành cho bạn: gộp chủ đề không trùng video, dùng lại trong 24 giờ, lỗi giữa chừng vẫn giữ phần đã có', async () => {
  const { yt, svc } = setup(), p = { country: 'JP', topics: ['History', 'Psychology', 'không có'], days: 7 }
  const r = await svc.trending(p); assert.equal(yt.searches.length, 4); assert.deepEqual(r.rows.map(x => x.video.id).sort(), ['shared', 'vJP']); assert.equal(r.failed.length, 0)
  await svc.trending(p); assert.equal(yt.searches.length, 4); await svc.trending(p, true); assert.equal(yt.searches.length, 4); yt.now += 3_600_001; await svc.trending(p, true); assert.equal(yt.searches.length, 8)
  yt.failAt = 'JP'; const half = await svc.trending({ ...p, topics: ['History', 'Business'] }); assert.equal(half.rows.length, 2); assert.match(half.failed[0]!.message, /hết lượt/)
  await assert.rejects(svc.trending({ ...p, topics: ['Business'] }), /hết lượt/)
})
test('Dành cho bạn: không chọn thể loại hay nước vẫn có kết quả; các trang khác vẫn cần từ khóa', async () => {
  const { yt, svc } = setup(), sent: any[] = [], real = yt.search.bind(yt); yt.failAt = 'không nước nào'; yt.search = async a => { sent.push([a.q, a.region, a.lang]); return real(a) }
  const r = await svc.trending({ country: 'BR', topics: [], days: 30 }); assert.deepEqual(sent, [['', 'BR', 'pt'], ['', 'BR', 'pt']]); assert.equal(r.rows.length, 2)
  await svc.trending({ country: 'BR', topics: [], days: 30 }); assert.equal(sent.length, 2) // dùng lại trong 24 giờ
  const any = await svc.trending({ country: 'ALL', topics: [], days: 30 }); assert.deepEqual(sent.slice(2), [['', '', ''], ['', '', '']]); assert.ok(any.rows.every(x => x.country === ''))
  await svc.trending({ country: 'ALL', topics: ['History'], days: 30 }); const [word, ...rest] = sent.at(-1)!; assert.ok(word); assert.deepEqual(rest, ['', ''])
  await assert.rejects(svc.scan(q({ US: ' ' })), /Nhập từ khóa/)
  let url = ''; const api = new YouTubeApi('K', (async (u: any) => { url = String(u); return new Response('{"items":[]}') }) as typeof fetch)
  const a = { q: '', region: 'BR', lang: 'pt', days: 7, duration: 'long' as const, order: 'viewCount' as const, cursor: null }
  await api.search(a); assert.ok(!new URL(url).searchParams.has('q')); await api.search({ ...a, q: 'rome' }); assert.equal(new URL(url).searchParams.get('q'), 'rome')
})
test('Dành cho bạn, lấy thêm: nối trang cho từng thể loại, không trùng, mở lại trong ngày vẫn đủ, biết khi nào hết', async () => {
  const { yt, svc } = setup(), p = { country: 'JP', topics: ['History', 'Psychology'], days: 7 }; yt.failAt = '-'
  assert.equal((await svc.trending(p)).more, true); assert.equal(yt.searches.length, 4)
  const a = await svc.trendingMore(p); assert.equal(yt.searches.length, 8); assert.deepEqual(a.rows.map(r => r.video.id).sort(), ['p1JPlong', 'p1JPmedium', 'shared', 'vJP']); assert.equal(a.more, true)
  yt.now += 2 * 3_600_000; const again = await svc.trending(p); assert.equal(again.rows.length, 4); assert.equal(again.more, true); assert.equal(yt.searches.length, 8)
  const b = await svc.trendingMore(p); assert.equal(b.rows.length, 6); assert.equal(b.more, false)
  await svc.trendingMore(p); assert.equal(yt.searches.length, 12)
  const none = { country: 'ALL', topics: [], days: 30 }; await svc.trending(none); assert.equal((await svc.trendingMore(none)).rows.length, 4) // không chọn nước hay thể loại
})
test('Dành cho bạn, lấy thêm bị lỗi: giữ mọi video đang có, ngừng gọi khi YouTube chặn, lần sau lấy tiếp được', async () => {
  const { yt, svc } = setup(), p = { country: 'JP', topics: ['History', 'Psychology'], days: 7 }, real = yt.search.bind(yt); yt.failAt = '-'
  await svc.trending({ ...p, topics: ['History'] }); const mixed = await svc.trendingMore(p); assert.equal(mixed.failed.length, 0); assert.equal(yt.searches.length, 6) // thể loại chưa lấy lần nào thì lấy trang đầu
  let calls = 0; yt.search = async a => { if (++calls > 2) throw new AppError('quota', 'hết lượt'); return real(a) }
  const half = await svc.trendingMore(p); assert.equal(half.rows.length, 6); assert.equal(half.more, true); assert.match(half.failed[0]!.message, /hết lượt/); assert.equal(calls, 3)
  await assert.rejects(svc.trendingMore(p), /hết lượt/); assert.equal((await svc.trending(p)).rows.length, 6)
  yt.search = real; const done = await svc.trendingMore(p); assert.equal(done.more, true); assert.equal((await svc.trendingMore(p)).more, false)
})
test('video tương tự: tự chọn cụm chữ từ thẻ và tiêu đề, tối đa hai cụm', () => {
  const pick = (title: string, tags: string[] = [], channelTitle = 'Kênh') => similarWords({ title, tags, channelTitle }).picked
  assert.deepEqual(pick('The Fall of Rome Explained', ['rome', 'Fall of Rome', 'history', 'Roman Empire']), ['Fall of Rome', 'Roman Empire']) // thẻ có trong tiêu đề trước, bỏ thẻ nằm gọn trong cụm đã chọn
  assert.deepEqual(pick('Inside the World\'s Largest Cruise Ship'), ['world\'s largest cruise ship'])
  assert.deepEqual(pick('Vì sao thành phố này bị bỏ hoang?'), ['thành phố này bị bỏ hoang'])
  assert.deepEqual(pick('Fall of Rome | Dòng Chảy Xưa', ['dòng chảy xưa', 'Dòng Chảy Xưa official'], 'Dòng Chảy Xưa'), ['fall of rome']) // không tìm theo tên kênh
  assert.ok(pick('Relaxing Rain Sounds for Sleeping', ['rain sounds for sleeping'], 'Rain').includes('rain sounds for sleeping')) // tên kênh một chữ thì không cắt mất chữ của chủ đề
  assert.deepEqual(pick('Fall of Rome - Histoire', [], 'Histoire'), ['fall of rome'])
  assert.deepEqual(pick('Bí ẩn vụ mất tích của chuyến bay', ['bí ẩn', 'máy bay mất tích']), ['bí ẩn vụ mất tích', 'máy bay mất tích']) // tiếng Việt: hai tiếng thường chỉ là một từ, quá rộng
  assert.deepEqual(pick('La increíble historia de los mayas en 20 minutos'), ['increíble historia de los mayas']) // con số không tính là chữ có nghĩa
  assert.match(pick('【解説】ローマ帝国はなぜ滅びたのか')[0]!, /^ローマ帝国/)
  assert.deepEqual(pick('🔥🔥', []), []); assert.deepEqual(pick('🔥', ['Ancient Rome']), ['Ancient Rome'])
  for (const t of [pick('A B C', ['a'.repeat(200)]), pick('Top 10 Facts, Ten Strange Places, Lost Cities', ['x y', 'z t', 'u v'])]) assert.ok(t.length <= 2 && t.every(x => x.length <= 60))
  const w = similarWords({ title: 'The Fall of Rome Explained', tags: ['Fall of Rome', 'FALL OF ROME', 'Roman Empire', 'legion'], channelTitle: 'K' }); assert.deepEqual(w.others.filter(x => /fall of rome$/i.test(x)), []); assert.ok(w.others.includes('legion'))
})
test('video tương tự: tô chữ trùng trong tiêu đề', () => {
  const show = (title: string, words: string[]) => hits(title, words).map(([a, b]) => title.slice(a, b))
  assert.deepEqual(show('Why the Fall of Rome shocked Rome', ['Fall of Rome']), ['Fall of Rome', 'Rome'])
  assert.deepEqual(show('Fall. Of the year', ['fall of rome']), ['Fall']) // dấu câu cắt cụm, từ nối đứng riêng không tô
  assert.deepEqual(show('Thành công ở thành phố bỏ hoang', ['thành phố bỏ hoang']), ['thành phố bỏ hoang']) // tiếng Việt: một tiếng lẻ thì không tô
  assert.deepEqual(show('ローマ帝国の歴史', ['ローマ帝国']), ['ローマ帝国']); assert.deepEqual(show('Nothing here', ['rome']), []); assert.deepEqual(show('Rome', []), [])
})
test('video tương tự: giữ thứ tự sát chủ đề của YouTube, bỏ video gốc và video trùng, lấy thêm được', async () => {
  const { yt, svc } = setup(), asked: any[] = []
  yt.search = async a => { asked.push(a); const p = Number(a.cursor ?? 0), k = a.q[0] + a.duration[0]; return { ids: p ? [`${k}9`] : ['goc', `${k}1`, `${k}2`, 'chung'], next: p ? null : '1' } }
  const r = await svc.similar('goc', ['alpha', 'beta'], '', 365)
  assert.deepEqual(r.rows.map(x => x.video.id), ['am1', 'al1', 'bm1', 'bl1', 'am2', 'al2', 'bm2', 'bl2', 'chung']); assert.equal(r.more, true)
  assert.ok(asked.length === 4 && asked.every(a => a.order === 'relevance' && a.days === 365 && a.region === '' && a.duration !== 'short')); assert.ok(r.rows.every(x => x.country === ''))
  const m = await svc.similar('goc', ['alpha', 'beta'], '', 365, true); assert.equal(m.rows.length, 13); assert.equal(m.more, false); assert.ok(!m.rows.some(x => x.video.id === 'goc')); assert.equal(asked.length, 8)
  await svc.similar('goc', ['alpha', 'beta'], '', 365); assert.equal(asked.length, 8) // trong ngày thì dùng lại
  await svc.similar('khac', ['alpha'], 'JP', 30); assert.equal(asked.at(-1).region, 'JP'); assert.equal(asked.length, 10)
  await assert.rejects(svc.similar('goc', [' '], '', 365), /Chọn ít nhất một cụm chữ/)
  yt.search = async () => { throw new AppError('quota', 'hết lượt') }; await assert.rejects(svc.similar('goc', ['mới'], '', 365), /hết lượt/); assert.equal((await svc.similar('goc', ['alpha', 'mới'], '', 365)).failed.length, 1)
})
const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8')
test('giao diện: khoảng cách là bội số của 4, chỉ dùng vài cỡ chữ và độ bo góc', () => {
  const bad: string[] = []
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const [, prop, val] of body!.matchAll(/(?:^|;)((?:row-|column-)?gap|(?:margin|padding)[a-z-]*):([^;]+)/g))
    for (const [, n] of val!.matchAll(/(-?\d+)px/g)) if (+n! % 4 && !/border:1px/.test(body!)) bad.push(`${sel!.trim()} ${prop}:${val}`) // nút và ô nhập trừ 1px viền
  assert.deepEqual(bad, [])
  const sizes = new Set([...css.matchAll(/font(?:-size)?:[^;}]*?(\d+)px/g)].map(m => +m[1]!)); sizes.delete(8) // 8px là mũi tên xếp cột
  assert.deepEqual([...sizes].sort((a, b) => a - b), [12, 14, 16, 20, 28]) // 28 là cỡ Title của Windows, chỉ dùng cho tên trang Cài đặt
})
test('giao diện: chữ rõ trên mọi nền, cả sáng lẫn tối', () => {
  const lum = (h: string) => { const v = [1, 3, 5].map(i => parseInt((h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h).slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0]! + .7152 * v[1]! + .0722 * v[2]! }
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + .05) / (y! + .05) }
  const themes = [...css.matchAll(/:root\{([^}]*)\}/g)].map(m => m[1]!); assert.equal(themes.length, 2)
  for (const r of themes) {
    const c = Object.fromEntries([...r.matchAll(/--(\w+):(#[0-9a-f]{3,6})(?=;)/g)].map(m => [m[1]!, m[2]!])), frame = [.../--frame:([^;]+)/.exec(r)![1]!.matchAll(/#[0-9a-f]{6}/g)].map(m => m[0])
    const pairs: [string, string][] = ['ink', 'soft', 'act', 'bad'].flatMap(f => [c.content!, c.panel!, c.raised!, ...frame].map((b): [string, string] => [c[f]!, b]))
    pairs.push([c.actink!, c.act!], [c.actink!, c.acthover!], [c.markink!, c.mark!], [c.tipink!, c.tip!], [c.raised!, c.bad!], [c.bad!, c.badbg!], [c.soft!, c.line!], [c.act!, c.tint!], [c.ink!, c.tint!], [c.inkkey!, c.panel!], [c.inktext!, c.panel!], [c.inknum!, c.panel!])
    for (const [a, b] of pairs) assert.ok(ratio(a, b) >= 4.5, `${a} trên ${b}: ${ratio(a, b).toFixed(2)}`)
    for (const b of [c.raised!, c.content!, c.panel!]) assert.ok(ratio(c.under!, b) >= 3, `viền ô nhập trên ${b}`)
  }
})
test('giao diện: kịch bản nằm ngoài khung xem video thì màu phải theo nền sáng tối', () => {
  const fixed = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => /background:#/.test(body!) && sel!.split(',').some(s => /\.(essay|script)\b/.test(s) && !/\.(viewer|stage|broad)\b/.test(s))).map(m => m[1]!.trim())
  assert.deepEqual(fixed, [], 'khung xem video luôn tối, hộp Kịch bản riêng thì không')
})
test('cây thể loại: đủ mục, không trùng, có từ khóa cho mọi nước, tìm được không cần dấu', () => {
  assert.equal(CATS.length, 304); assert.equal(new Set(CATS.map(x => x.cat.id)).size, 304); assert.equal(TREE.length, 17)
  for (const x of CATS) { assert.ok(x.path.length >= 1 && x.path.length <= 3); for (const c of ['US', 'VN', 'JP', 'IT']) assert.ok(catTerm(x.cat.id, c).trim() && !/[()“”&|]/.test(catTerm(x.cat.id, c)), x.cat.id) }
  assert.deepEqual(category('WNBA basketball')!.path, ['Thể thao', 'Môn bóng', 'Bóng rổ'])
  assert.deepEqual(['VN', 'US', 'JP', 'IT'].map(c => catTerm('History', c)), ['lịch sử', 'history documentary', '歴史 解説', 'history documentary']); assert.equal(catTerm('Chess', 'VN'), 'cờ vua'); assert.equal(catTerm('Chess', 'JP'), 'chess')
  assert.equal(findCats('bong da')[0]!.cat.id, 'Soccer'); assert.equal(findCats('stoic')[0]!.cat.id, 'Stoicism'); assert.ok(findCats('the thao').length > 50); assert.deepEqual(findCats('  '), []); assert.deepEqual(findCats('zzzz'), [])
  assert.equal(categoryId('Bí ẩn, vụ án'), 'Unsolved mysteries'); assert.equal(categoryId('Chess'), 'Chess'); assert.equal(categoryId('lạ'), null); assert.ok(DEFAULT_CATS.every(category))
})
test('429: phân biệt hết lượt ngày, gọi quá nhanh và không rõ', async () => {
  const err = (status: number, error: unknown) => new YouTubeApi('K', reply(status, { error })).search({ q: 'x', region: 'US', lang: 'en', days: 7, duration: 'medium', order: 'date' }).then(() => assert.fail(), (e: AppError) => e)
  const msg = (unit: string) => `Quota exceeded for quota metric 'Search Queries' and limit 'Search Queries per ${unit}' of service 'youtube.googleapis.com' for consumer 'project_number:123456'.`
  const day = await err(429, { status: 'RESOURCE_EXHAUSTED', message: msg('day'), errors: [{ reason: 'rateLimitExceeded' }] }); assert.equal(day.code, 'quota'); assert.match(day.message, /hết hạn mức tìm kiếm hôm nay/); assert.ok(!day.message.includes('123456'))
  assert.equal((await err(429, { message: 'x', details: [{ reason: 'RATE_LIMIT_EXCEEDED', metadata: { quota_limit: 'SearchPerDayPerProject' } }] })).code, 'quota')
  const min = await err(429, { message: msg('minute'), errors: [{ reason: 'rateLimitExceeded' }] }); assert.equal(min.code, 'slow'); assert.match(min.message, /quá nhanh/)
  const dim = await err(403, { errors: [{ reason: 'rateLimitExceeded' }] }); assert.equal(dim.code, 'slow'); assert.match(dim.message, /không nói rõ/)
})
test('bị chặn thì dừng gọi cho mọi nước và thể loại còn lại, vẫn giữ kết quả cũ', async () => {
  const { yt, svc } = setup(); let calls = 0; const real = yt.search.bind(yt); let off = false
  yt.search = async a => { calls++; if (off) throw new AppError('slow', 'chặn'); return real(a) }
  const p = { country: 'JP', topics: ['History', 'Psychology', 'Business'], days: 7 }; await svc.trending(p); assert.equal(calls, 6)
  yt.now += 3_600_001; off = true; const r = await svc.trending(p, true); assert.equal(calls, 7); assert.equal(r.rows.length, 2); assert.equal(r.failed[0]!.message, 'chặn')
  yt.now += DAY; await assert.rejects(svc.trending(p), /chặn/); assert.equal(calls, 8)
})
test('kênh theo dõi: không dùng lượt tìm, bỏ video ngắn, lỗi thì dùng số cũ, biết kênh đã mất', async () => {
  const { store, yt, svc } = setup(); store.follow('c1', T0); store.follow('c1', T0 + 1); store.follow('c2', T0 + 2); assert.deepEqual(store.follows(), ['c2', 'c1'])
  let reads = 0; yt.uploads = async () => { reads++; return { ids: ['a', 'b', 'ngan'], next: null } }
  const real = yt.videos.bind(yt); yt.videos = async ids => (await real(ids)).map(v => v.id === 'ngan' ? { ...v, durationSec: 180 } : v)
  const f = await svc.feed(); assert.equal(f.rows.length, 4); assert.equal(f.error, null); assert.equal(reads, 2); assert.equal(yt.searches.length, 0)
  await svc.feed(); assert.equal(reads, 2); assert.ok(!store.stock(181).some(r => r.countries!.length)) // danh sách kênh không bị hiểu nhầm là một lượt tìm
  yt.now += 2 * DAY; yt.uploads = async () => { reads++; throw new AppError('quota', 'hết') }; const old = await svc.feed(); assert.equal(old.rows.length, 4); assert.equal(old.error, 'hết'); assert.ok(reads <= 6)
  yt.gone.add('c2'); yt.uploads = async () => ({ ids: ['a'], next: null }); yt.now += 2 * DAY; const g = await svc.feed(); assert.deepEqual(g.gone, ['c2']); assert.equal(g.rows.length, 1); store.unfollow('c2'); assert.deepEqual((await svc.feed()).gone, [])
  store.purge(yt.now + 31 * DAY); assert.deepEqual(store.follows(), ['c1'])
})
test('tìm trong kho: gộp nước, mỗi video một dòng, không gọi YouTube', async () => {
  const { store, yt, svc } = setup(); await svc.scan(q({ US: 'a', JP: 'b' })); const n = yt.searches.length
  store.putVideo(vid('ngan', { durationSec: 60 })); const rows = svc.stock(); assert.equal(yt.searches.length, n); assert.equal(rows.length, 3)
  const both = rows.find(r => r.video.id === 'shared')!; assert.deepEqual(both.countries!.sort(), ['JP', 'US']); assert.equal(applyFilter(rows, { country: 'JP' }).length, 2); assert.deepEqual(channelsOf(rows)[0]!.countries.sort(), ['JP', 'US'])
  yt.now += 31 * DAY; assert.equal(svc.stock().length, 0)
})
test('bình luận: đọc đúng trường, có trang sau, báo khi bị tắt', async () => {
  let url = ''; const api = new YouTubeApi('K', (async (u: any) => { url = String(u); return new Response(JSON.stringify({ nextPageToken: 'T', items: [{ id: '1', snippet: { totalReplyCount: 2, topLevelComment: { snippet: { authorDisplayName: '@a', textDisplay: 'Hay & đẹp', likeCount: 5, publishedAt: '2026-12-01T00:00:00Z' } } } }] })) }) as typeof fetch)
  assert.deepEqual(await api.comments('v', null), { list: [{ id: '1', author: '@a', text: 'Hay & đẹp', likes: 5, replies: 2, at: '2026-12-01T00:00:00Z' }], next: 'T' }); assert.ok(url.includes('/commentThreads?') && !url.includes('pageToken')); await api.comments('v', 'T'); assert.ok(url.includes('pageToken=T'))
  await assert.rejects(new YouTubeApi('K', reply(403, { error: { errors: [{ reason: 'commentsDisabled' }] } })).comments('v', null), /tắt bình luận/)
})
test('giờ mở lại lượt là nửa đêm California, đúng cả mùa đông và mùa hè', () => {
  assert.equal(new Date(nextReset(Date.parse('2026-12-29T18:00:00Z'))).toISOString(), '2026-12-30T08:02:00.000Z')
  assert.equal(new Date(nextReset(Date.parse('2026-07-01T18:00:00Z'))).toISOString(), '2026-07-02T07:02:00.000Z')
})
test('danh sách chờ: chạy lần lượt, không trùng, hết lượt thì dừng rồi chạy tiếp hôm sau', async () => {
  const { store, yt, svc } = setup(), rest = async () => {}; let told = 0; const mk = () => new Queue(store, svc, () => { told++ }, () => yt.now, rest); let k = mk()
  assert.equal(k.add([q({ US: 'a' }), q({ US: ' a ' }), q({ JP: 'b' }), q({ VN: 'c' })]), 3); assert.equal(k.add([q({ US: 'a' })]), 0); assert.throws(() => k.add([q({ ZZ: 'x' })]), /ít nhất một độ dài/)
  yt.failAt = 'JP'; assert.equal(await k.run(), false); assert.deepEqual(k.status().items.map(i => i.state), ['xong', 'cho', 'cho']); assert.equal(k.status().items[0]!.count, 2); assert.equal(k.status().wait!.until, nextReset(yt.now)); assert.ok(told > 0)
  yt.failAt = ''; const n = yt.searches.length; k = mk(); await k.run(); assert.equal(yt.searches.length, n) // mở lại app trước giờ thì vẫn chờ
  yt.now = nextReset(yt.now) + 1; assert.equal(await k.run(), true); assert.deepEqual(k.status().items.map(i => i.state), ['xong', 'xong', 'xong']); assert.equal(k.status().running, null)
  k.clear(); assert.equal(k.status().items.length, 0)
})
test('danh sách chờ: tạm dừng, lỗi riêng một mục không chặn mục sau, đóng kho giữa chừng', async () => {
  const { store, yt, svc } = setup(), k = new Queue(store, svc, undefined, () => yt.now, async () => {}); k.pause(true); k.add([q({ US: 'a' }), q({ JP: 'b' })]); assert.equal(await k.run(), false); assert.equal(yt.searches.length, 0)
  const real = yt.search.bind(yt); yt.search = async a => { if (a.region === 'US') throw new AppError('other', 'hỏng'); return real(a) }
  k.pause(false); await k.run(); assert.deepEqual(k.status().items.map(i => [i.state, i.note]), [['loi', 'hỏng'], ['xong', '']]); yt.search = real; k.retry(k.status().items[0]!.id); await k.run(); assert.equal(k.status().items[0]!.state, 'xong')
  k.add([q({ DE: 'd' })]); yt.search = async a => { k.stop(); store.close(); return real(a) }; assert.equal(await k.run(), false)
})
test('mở lại kết quả cũ không gọi YouTube dù đã quá 24 giờ', async () => {
  const { yt, svc } = setup(), x = cleanQuery(q({ US: 'a' })); await svc.scan(x); yt.now += 5 * DAY
  const r = await svc.scan(x, 30 * DAY); assert.equal(yt.searches.length, 1); assert.equal(r.rows.length, 2); await svc.scan(x); assert.equal(yt.searches.length, 2)
})
test('dịch từ khóa: chỉ gửi từ khóa và ngôn ngữ, đọc đúng JSON, báo lỗi khi trả lời dở', async () => {
  let sent: any; const mk = (text: string, stop_reason = 'end_turn') => (async (_u: any, o: any) => { sent = JSON.parse(o.body); return claudeSays(text, stop_reason) }) as typeof fetch
  assert.deepEqual(await translate('k', 'cờ vua', ['JP', 'KR', 'DE', 'AT'], mk('{"ja":" チェス ","ko":"\\"체스\\"","de":"schach"}')), { ja: 'チェス', ko: '체스', de: 'schach' })
  assert.deepEqual(sent.output_config.format.schema.required, ['ja', 'ko', 'de']); assert.equal(sent.model, 'claude-opus-5-6'); assert.ok(JSON.stringify(sent.messages).includes('cờ vua'))
  await assert.rejects(translate('k', 'x', ['JP'], mk('{"ja":"チ', 'max_tokens')), /trọn vẹn/); await assert.rejects(translate('k', 'x', ['JP'], mk('{"ja":""}')), /không trả về bản dịch/)
  assert.equal(isGap('Chess', 'JP'), true); assert.equal(isGap('History', 'JP'), false); assert.equal(isGap('History', 'TH'), true); assert.equal(isGap('Chess', 'VN'), false); const t = { Chess: { ja: 'チェス' } }; assert.equal(isGap('Chess', 'JP', t), false); assert.equal(catTerm('Chess', 'JP', t), 'チェス'); assert.equal(catTerm('Chess', 'KR', t), 'chess')
})
test('ý tưởng: video mẫu được cập nhật tới khi đăng; hết 30 ngày thì số liệu mất, chữ tự viết còn', async () => {
  const { store, yt, svc } = setup(), base = { stage: 'ytuong' as const, notes: 'dàn ý', niche: null, refs: ['v'], createdAt: T0, updatedAt: T0 }; const a = store.addIdea({ ...base, title: 'Của tôi' }); store.addIdea({ ...base, title: 'Đã đăng', stage: 'dang', refs: ['w'] })
  store.putVideo(vid('v')); assert.deepEqual(store.watched('video'), ['v']); store.purge(T0 + 31 * DAY); assert.equal(store.video('v'), null); assert.equal(store.ideas().find(i => i.id === a.id)!.notes, 'dàn ý')
  yt.now = T0 + 31 * DAY; await runDaily(store, yt, svc, yt.now); assert.ok(store.video('v')); store.deleteIdea(a.id); assert.equal(store.ideas().length, 1)
})
test('cụm chữ lặp lại trong tiêu đề: bỏ từ nối, cắt ở dấu câu, cần nhiều kênh', () => {
  const t = (id: string, channelId: string, title: string) => ({ video: { ...vid(id), channelId, title }, channel: null, country: 'US' }) as Row
  const l = [t('1', 'a', 'The Fall of Rome Explained'), t('2', 'b', 'Why the Fall of Rome Happened'), t('3', 'a', 'Fall of Rome: a map'), t('4', 'c', 'Khám phá thành phố bỏ hoang'), t('5', 'd', 'Thành phố bỏ hoang ở Nhật'), t('6', 'c', 'Một thành phố bỏ hoang')]
  assert.deepEqual(phrases(l).sort(), ['fall of rome', 'thành phố bỏ hoang']); assert.deepEqual(find('Why the Fall of Rome', 'fall of rome'), [8, 20]); assert.equal(find('Fall. Of Rome', 'fall of rome'), null)
  assert.deepEqual(phrases(l.map(r => ({ ...r, video: { ...r.video, channelId: 'x' } }))), []); assert.ok(STYLES.hoa.test('This is INSANE') && !STYLES.hoa.test('In the US') && STYLES.so.test('Top 10') && STYLES.ngoac.test('【解説】'))
})
test('không chọn nước: không gửi nước hay ngôn ngữ, dòng kết quả không gắn nước', async () => {
  const { yt, svc, store } = setup(); yt.failAt = '-'; const asked: any[] = [], real = yt.search.bind(yt); yt.search = async a => { asked.push(a); return real(a) }
  const r = await svc.scan(cleanQuery(q({ ALL: 'a' }))); assert.deepEqual([asked[0].region, asked[0].lang], ['', '']); assert.ok(r.rows.length > 0 && r.rows.every(x => x.country === '')); assert.deepEqual(r.done, ['ALL']); assert.ok(store.stock(0).every(x => !x.countries!.length))
  let url = ''; await new YouTubeApi('K', (async (u: any) => { url = String(u); return new Response('{"items":[]}') }) as typeof fetch).search({ q: 'x', region: '', lang: '', days: 7, duration: 'medium', order: 'date' }); assert.ok(!/regionCode|relevanceLanguage/.test(url))
})
test('quét lại thì số view cũng mới, giờ ghi cạnh số không mới hơn số thật', async () => {
  const { store, yt, svc } = setup(); await svc.scan(q({ US: 'a' })); yt.now += 5 * 3_600_000; yt.views = 900
  const same = await svc.scan(q({ US: 'a' })); assert.equal(same.rows[0]!.video.views, 100); assert.equal(same.fetchedAt, T0) // chưa quá 24 giờ, không bấm lấy số mới
  const r = await svc.scan(q({ US: 'a' }), 3_600_000); assert.equal(r.rows[0]!.video.views, 900); assert.equal(r.fetchedAt, yt.now)
  store.putVideo(vid('vJP', { fetchedAt: yt.now - 10 * 3_600_000, views: 1 })); assert.ok((await svc.scan(q({ JP: 'b' }))).rows.every(x => x.video.views === 900)) // quét mới gặp video cũ trong kho
})
test('YouTube hết hạn mức: kết quả đã quét vẫn mở được bằng số trong máy và có báo', async () => {
  const { store, yt, svc } = setup(), x = q({ US: 'a' }); await svc.scan(x); yt.now += 3 * DAY
  yt.videos = async () => { throw new AppError('quota', 'hết hạn mức') }
  const r = await svc.scan(x, 30 * DAY); assert.equal(r.rows.length, 2); assert.equal(r.stale, 'hết hạn mức'); assert.equal(r.fetchedAt, T0)
  store.purge(yt.now + 40 * DAY); await assert.rejects(svc.scan(q({ JP: 'mới tinh' })), /hết hạn mức/) // không còn số nào để hiện
})
test('soi kênh: kênh tới 1.000 video thì đọc hết để biết được lúc đầu, kênh lớn hơn chỉ đọc 4 trang gần nhất', async () => {
  const { yt, svc } = setup(), page = (n: string) => Array.from({ length: 50 }, (_, i) => n + i); let count = 9_000; yt.findChannel = async () => ch('c1', { videoCount: count })
  yt.pages = [page('s'), page('t'), page('d'), page('e')]; [...yt.pages[0]!, ...yt.pages[1]!].forEach(i => yt.short.add(i))
  assert.equal((await svc.profile('@abc')).videos.length, 150)
  yt.pages = Array.from({ length: 9 }, (_, n) => page('u' + n + '_')); yt.pages.flat().forEach(i => yt.short.add(i)); assert.equal((await svc.profile('@abc')).videos.length, 200); count = 450; const full = await svc.profile('@abc'); assert.equal(full.videos.length, 450); assert.ok(full.whole)
  yt.pages = [['a', 'b']]; yt.now += 2 * 3_600_000; yt.views = 777; assert.equal((await svc.profile('@abc')).videos[0]!.views, 777)
})
test('số để so cách khoảng một ngày, bấm cập nhật liên tiếp không làm mất', async () => {
  const { store, yt } = setup(), n = store.createNiche('N', T0), H = 3_600_000; store.putVideo(vid('v')); store.addItem(n.id, 'video', 'v')
  const go = async (h: number, views: number) => { yt.now = T0 + h * H; yt.views = views; await refresh(store, yt, yt.now); return store.items(n.id)[0]!.previous }
  assert.equal(await go(1, 110), null); assert.equal(await go(1.1, 111), null)
  assert.equal((await go(22, 200))!.value, 111); assert.equal((await go(22.1, 201))!.value, 111); assert.equal((await go(23, 202))!.value, 111)
  assert.equal((await go(46, 300))!.value, 202)
  for (let h = 58; h < 58 + 12 * 8; h += 12) { const p = await go(h, h); assert.ok(yt.now - p!.at >= 12 * H && yt.now - p!.at <= 60 * H, String(h)) }
})
test('bộ lọc đã lưu nhớ ngày theo khoảng cách; trang một kênh chỉ tìm trong tiêu đề', () => {
  const now = Date.parse('2026-12-30T09:00:00Z'), p = packFilter({ channelAfter: '2025-12-30', publishedAfter: '2026-12-30', minViews: 5, text: ' a ', exact: true, country: 'US' }, now)
  assert.deepEqual(p, { minViews: 5, text: 'a', exact: true, channelDays: 365, publishedDays: 0 })
  assert.deepEqual(openFilter(p, now), { minViews: 5, text: 'a', exact: true, channelAfter: '2025-12-30', publishedAfter: '2026-12-30' })
  assert.equal(openFilter(p, now + 100 * DAY).channelAfter, '2026-04-09'); assert.equal(openFilter({ channelAfter: '2024-01-01' }, now).channelAfter, '2024-01-01')
  const r: Row[] = [{ country: 'US', video: vid('x'), channel: null }]; assert.equal(applyFilter(r, { text: 'kenh' }).length, 1); assert.equal(applyFilter(r, { text: 'kenh' }, true).length, 0)
})
test('ý tưởng: ghi ngày đăng khi chuyển sang Đã đăng; ý tưởng của ngách đi vào file xuất và nội dung gửi Claude', async () => {
  const base = { id: 1, title: 'a', stage: 'dang' as const, notes: '', niche: null, refs: [], createdAt: 1, updatedAt: 1 }
  assert.match(stamp(base, T0).posted!, /^2026-12-(29|30)$/); assert.equal(stamp({ ...base, posted: '2026-01-02' }, T0).posted, '2026-01-02'); assert.equal(stamp({ ...base, stage: 'dung' }, T0).posted, undefined)
  assert.deepEqual(cleanIdea({ title: ' b ', posted: 'hôm qua', link: ' https://youtu.be/x ', stage: 'sai' as never }), { title: 'b', link: 'https://youtu.be/x' })
  const { store } = setup(), n = store.createNiche('N', T0); assert.ok(aiPrompt(n, ['La Mã']).includes('- La Mã')); assert.ok(nicheToHtml(n, [], T0, false, ['La Mã']).includes('La Mã'))
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await nichesToExcel([{ niche: { ...n, ideas: 'cũ' }, items: [], ideas: ['La Mã'] }])).buffer as ArrayBuffer); assert.ok(JSON.stringify(wb.worksheets[0]!.getRow(3).values).includes('La Mã\\ncũ'))
})

const months = (n: number, f: (i: number, m: number) => number): Month[] => Array.from({ length: n }, (_, i) => { const t = 2016 * 12 + i; return [`${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`, Math.round(f(i, t % 12 + 1))] })
test('độ bền: nhận ra bền, theo mùa, bùng rồi tắt, đang bùng, tăng, giảm, quá ít, còn mới', () => {
  const k = (n: number, f: (i: number, m: number) => number, total?: (i: number) => number) => read(months(n, f), total && months(n, total)).kind, wave = (i: number) => 1 + (i * 7 % 10) / 50
  assert.equal(k(120, i => 5000 * wave(i)), 'ben'); assert.equal(k(120, i => i > 40 && i < 46 ? 900_000 : 2000 * wave(i)), 'bung'); assert.equal(k(120, i => i > 116 ? 90_000 : 2000 * wave(i)), 'dangbung')
  const tet = read(months(120, (i, m) => m === 1 || m === 2 ? 30_000 : 5000 * wave(i))); assert.equal(tet.kind, 'mua'); assert.deepEqual(tet.season, [1, 2])
  assert.equal(k(120, i => 1000 * wave(i) * 1.025 ** i), 'tang'); assert.equal(k(120, i => 90_000 * wave(i) * 0.98 ** i), 'giam'); assert.equal(k(120, () => 20), 'it'); assert.equal(k(20, () => 9000), 'moi')
  assert.equal(read(months(40, i => 5000 * wave(i))).label, 'Đều, nhưng còn mới')
  assert.equal(k(120, i => i > 100 ? 3000 : 5000), 'giam'); assert.equal(k(120, i => i > 100 ? 3000 : 5000, i => i > 100 ? 6e9 : 1e10), 'ben') // cả Wikipedia cùng giảm thì không phải chủ đề giảm
  assert.deepEqual(yearly(months(14, () => 10)), [{ year: '2017', avg: 10, months: 2 }, { year: '2016', avg: 10, months: 12 }])
})
test('Wikipedia: gọi lần lượt, đợi đúng số giây khi bị chặn, bỏ tháng chưa trọn, nối số của tên cũ', async () => {
  assert.equal(lastMonth(Date.parse('2027-01-01T05:00:00Z')), '2026-11'); assert.equal(lastMonth(Date.parse('2027-01-04T05:00:00Z')), '2026-12'); assert.equal(wikiLang('TW'), 'zh'); assert.equal(wikiLang('AT'), 'de')
  const now = Date.parse('2026-12-30T00:00:00Z'), waits: number[] = [], urls: string[] = []; let live = 0, block = 1
  const items = (f: (y: number, m: number) => number | null) => ({ items: Array.from({ length: 137 }, (_, i) => { const t = 2015 * 12 + 6 + i, y = Math.floor(t / 12), m = t % 12 + 1; return { timestamp: `${y}${String(m).padStart(2, '0')}0100`, views: f(y, m) } }).filter(x => x.views !== null) })
  const http = (async (u: any, o: any) => {
    const url = decodeURIComponent(String(u)); urls.push(url); assert.equal(live++, 0, 'gọi chồng lên nhau'); assert.ok(!/@/.test(o.headers['User-Agent'])); await new Promise(r => setTimeout(r, 1)); live--
    if (block-- > 0) return new Response('chậm lại', { status: 429, headers: { 'retry-after': '7' } })
    if (url.includes('Không_có')) return new Response('{}', { status: 404 })
    if (url.includes('/Mới/')) return new Response(JSON.stringify(items((y, m) => y < 2026 || m < 6 ? 2 : 5000)))
    if (url.includes('/Cũ/')) return new Response(JSON.stringify(items((y, m) => y < 2026 || m < 6 ? 6000 : null)))
    if (url.includes('prop=revisions')) return new Response(JSON.stringify({ query: { pages: [{ revisions: [{ comment: 'sửa [[Khác]]' }, { comment: 'X moved page [[Cũ]] to [[Mới]]: tên phổ biến' }] }] } }))
    if (url.includes('langlinks')) return new Response(JSON.stringify({ query: { pages: [{ title: 'Mới', langlinks: [{ lang: 'nb', title: 'Ny' }, { lang: 'xx', title: 'lạ' }] }] } }))
    return new Response(JSON.stringify({ query: { pages: [{ index: 2, title: 'B', description: 'b' }, { index: 1, title: 'A', pageprops: { disambiguation: '' } }, { index: 3, title: 'C' }] } }))
  }) as typeof fetch
  const w = new Wiki(http, async ms => { waits.push(ms) })
  const [a, b] = await Promise.all([w.search('  la   mã ', 'vi'), w.months({ lang: 'vi', title: 'Mới' }, now)])
  assert.deepEqual(waits, [7500]); assert.deepEqual(a.map(t => t.title), ['B', 'C']); assert.deepEqual(b.old, ['Cũ']); assert.equal(b.list.length, 137); assert.equal(b.list.at(-1)![0], '2026-11'); assert.deepEqual([b.list[0]![1], b.list.at(-1)![1]], [6002, 5000])
  assert.ok(urls.some(u => u.endsWith('/monthly/2015070100/2026113000'))); assert.deepEqual((await w.months({ lang: 'vi', title: 'Không có' }, now)).list, [])
  assert.deepEqual((await w.others({ lang: 'vi', title: 'Mới', about: '' })).map(t => t.lang + t.title), ['viMới', 'noNy'])
  block = 9; await assert.rejects(w.search('x', 'vi'), (e: AppError) => e.code === 'slow'); block = 0; assert.equal((await w.search('x', 'vi')).length, 2) // một lần hỏng không làm kẹt các lần sau
  await assert.rejects(w.search('x', '../evil'), (e: AppError) => e.code === 'input'); await assert.rejects(w.search(' ', 'vi'), /Nhập chủ đề/)
})
test('sao lưu rồi khôi phục: đủ nội dung, không có key hay số liệu YouTube, giữ đúng liên kết', () => {
  const { store } = setup(), prefs = new Store(':memory:'); store.createNiche('bỏ', T0); const n = store.createNiche('Lịch sử', T0); store.deleteNiche(1)
  store.saveNiche({ ...n, notes: 'ghi chú', ratings: { antoan: 4 }, query: q({ US: 'rome' }), tags: ['a'] }); store.putVideo(vid('v')); store.putChannel(ch('c')); store.addItem(n.id, 'video', 'v'); store.addAlert('video', 'v', 'views', 500)
  store.addKeyword('rome', 'US', 1); store.addKeyword('mọi nơi', '', 2); store.follow('UC' + 'a'.repeat(22), 1); store.follow('UC' + 'b'.repeat(22), 2); store.addQueue(q({ US: 'chờ' }), 1)
  const i = store.addIdea({ title: 'Ý', stage: 'dung', notes: 'dàn', niche: n.id, refs: ['v'], createdAt: 1, updatedAt: 2 }); prefs.setSetting('theme', 'dark'); prefs.setSetting('background', '1'); prefs.setSetting('filters', JSON.stringify([{ name: 'F', filter: { minViews: 9, channelDays: 30 } }])); prefs.addImport('f.csv', 'vidiq', { columns: ['k'], rows: [['x']], keyword: 0 }, 5)
  const raw = JSON.stringify(pack(store, null, prefs, '1.9.0', T0)); assert.ok(!/"views":100|T v|Kênh c|fetchedAt|background/.test(raw))
  const b = unpack('\ufeff' + raw); assert.deepEqual(summary(b), { at: T0, niches: 1, keywords: 2, ideas: 1, follows: 2, scripts: 0, talks: 0, files: 1 }); assert.equal(b.sample, null)
  const t = new Store(':memory:'), tp = new Store(':memory:'); t.createNiche('có sẵn', T0); t.addKeyword('cũ', 'US', 1); tp.setSetting('background', '0'); t.replaceOwn(b.real!, T0); tp.replaceShared(b.shared)
  assert.deepEqual(own(t), own(store)); assert.equal(t.niches().length, 1); assert.equal(t.items(n.id)[0]!.alerts[0]!.target, 500); assert.equal(t.ideas()[0]!.niche, n.id); assert.equal(t.ideas()[0]!.id, i.id); assert.deepEqual(t.follows(), store.follows()); assert.equal(t.queue()[0]!.state, 'cho')
  assert.equal(tp.setting('theme'), 'dark'); assert.equal(tp.setting('background'), '0'); assert.equal(tp.imports()[0]!.rows[0]![0], 'x'); assert.ok(tp.setting('filters')!.includes('channelDays'))
  assert.ok(t.createNiche('mới', T0).id > n.id)
})
test('sao lưu: file lạ bị từ chối, phần hỏng bị bỏ, không xóa nhầm file, app trống không tự lưu', () => {
  for (const x of ['', 'xin chào', '{}', '[]', 'null', '{"app":"khac","at":1}']) assert.throws(() => unpack(x), /không phải bản sao lưu/); assert.throws(() => unpack('{"app":"timngach","at":1,"format":2}'), /phiên bản app mới hơn/)
  const b = unpack(JSON.stringify({ app: 'timngach', at: 5, format: 1, real: { niches: [{ id: 1, name: 'ok', status: 'lạ', ratings: { antoan: 99 }, weights: null, query: { terms: {} } }, { id: 'x' }, null], items: [[1, 'video', 'v'], [9, 'video', 'v'], [1, 'video', '../x']], alerts: [{ kind: 'video', ref: 'v', target: 'a' }], keywords: [{ text: 5 }, { text: 'k', country: 'ZZ' }], follows: ['x'], queue: [{}], ideas: [{ id: 1, title: 'i', niche: 44 }, 7] }, shared: { settings: { filters: 'hỏng', theme: 'tím', background: '1' }, files: [{ name: 'a', json: '{"columns":["a"],"rows":[[1]],"keyword":null}' }, null] } }))
  assert.deepEqual([b.real!.niches[0]!.status, b.real!.niches[0]!.ratings, b.real!.niches[0]!.query, b.real!.items.length, b.real!.alerts.length, b.real!.follows.length, b.real!.queue.length], ['xem', {}, null, 1, 0, 0, 0]); assert.deepEqual(b.real!.keywords, [{ text: 'k', country: '', at: 0 }]); assert.equal(b.real!.ideas[0]!.niche, null); assert.deepEqual(b.shared, { settings: {}, files: [] })
  new Store(':memory:').replaceOwn(b.real!, 1)
  assert.deepEqual(tooOld(['TimNgach-2026-01-01.json', 'anh.jpg', 'TimNgach-2026-02-01.json', 'TimNgach-2026-03-01.json', 'TimNgach-2026-04-01.json', 'TimNgach-2026-05-01.json', 'TimNgach-2026-06-01.json', 'TimNgach-quan-trong.json']), ['TimNgach-2026-01-01.json']); assert.match(fileName(T0), /^TimNgach-2026-12-\d\d\.json$/)
  const s = new Store(':memory:'), p = new Store(':memory:'); assert.equal(worthSaving(pack(s, null, p, '1', 1)), false); s.addKeyword('a', '', 1); assert.equal(worthSaving(pack(s, null, p, '1', 1)), true); assert.equal(empty(null), true)
})
const day = (n: number) => new Date(T0 + n * DAY).toISOString()
test('kênh theo dõi: chỉ video chưa từng thấy mới là mới, xem rồi thì hết mới ở lần sau', async () => {
  const { store, yt, svc } = setup(), H = 3_600_000, at: Record<string, string> = { a: day(-9), b: day(-5) }, real = yt.videos.bind(yt)
  yt.videos = async ids => (await real(ids)).map(v => ({ ...v, publishedAt: at[v.id] ?? day(-20), channelId: 'c1', ...(v.id === 'live' && yt.now < T0 + 2 * DAY && { durationSec: 0 }) }))
  store.follow('c1', T0); const fresh = async (look = true, age = H) => { const f = await svc.feed(age, look); return f.rows.filter(r => r.fresh).map(r => r.video.id).sort() }
  assert.deepEqual(await fresh(), []); assert.deepEqual(store.unseen(), { follow: 0, niches: {} }) // kênh vừa theo dõi: video cũ không phải video mới
  yt.pages = [['live', 'm', 'a', 'b']]; at.m = day(0.5); at.live = day(0.6); yt.now = T0 + DAY; assert.deepEqual(await fresh(false), ['m']); assert.equal(store.unseen().follow, 0) // cập nhật ngầm: video mới mà chưa chạm mốc thì không tính vào con số ở menu
  yt.now += H; assert.deepEqual(await fresh(), ['m']); assert.equal(store.unseen().follow, 0); yt.now += H / 2; assert.deepEqual(await fresh(), ['m']) // quay lại trong một giờ vẫn còn nhãn
  yt.now = T0 + 2 * DAY; assert.deepEqual(await fresh(), ['live']) // buổi phát trực tiếp đăng trước, nay mới xem được
  yt.pages = [['live', 'm', 'a', 'cu']]; at.cu = day(-30); yt.now = T0 + 3 * DAY; assert.deepEqual(await fresh(), []) // một video bị gỡ nên video cũ hơn lọt vào danh sách
  assert.equal((await svc.feed()).since, T0 + 2 * DAY); yt.gone.add('m'); store.dropData('video', 'm')
  store.unfollow('c1'); assert.equal(store.known('kenh:c1').size, 0); store.follow('c1', yt.now); assert.deepEqual(await fresh(), [])
})
test('kênh theo dõi: con số ở menu chỉ đếm video vừa chạm mốc riêng của kênh, chưa xem', async () => {
  const { store, yt, svc } = setup(), H = 3_600_000, views: Record<string, number> = { a: 90_000, b: 100 }, real = yt.videos.bind(yt), UC1 = 'UC' + '1'.repeat(22); yt.videos = async ids => (await real(ids)).map(v => ({ ...v, channelId: UC1, publishedAt: v.id === 'm' ? day(0.5) : day(-9), views: views[v.id] ?? 0 }))
  store.follow(UC1, T0); store.setSetting('kenhghi', JSON.stringify({ [UC1]: { mark: 50_000, at: 1 } })); const at = async (d: number, look = false) => { yt.now = T0 + d * DAY; const f = await svc.feed(H, look); return [f.struck, store.unseen().follow] }
  assert.deepEqual(await at(0, true), [[], 0]) // mới theo dõi: video đã chạm mốc từ trước không phải tin mới
  yt.pages = [['m', 'a', 'b']]; views.b = 60_000; assert.deepEqual(await at(1), [['b'], 1]); views.m = 51_000; assert.deepEqual(await at(2), [['m'], 2]); assert.deepEqual(await at(3), [[], 2]); const f = await svc.feed(H, true); assert.deepEqual([f.rows.find(r => r.video.id === 'b')!.hitAt, f.rows.find(r => r.video.id === 'a')!.hitAt, store.unseen().follow], [T0 + DAY, undefined, 0])
  store.setSetting('kenhghi', JSON.stringify({ [UC1]: { mark: 50, at: 1 } })); views.c = 70; yt.pages = [['m', 'a', 'b', 'c']]; assert.deepEqual(await at(5), [[], 0], 'vừa hạ mốc thì các video đã có sẵn không phải tin mới')
  store.setSetting('theodoi', JSON.stringify({ care: { [UC1]: { off: true } }, done: {} })); let reads = 0; yt.uploads = async () => { reads++; return { ids: [], next: null } }; yt.now += 9 * DAY; assert.deepEqual([(await svc.feed(H)).rows.length, reads], [0, 0], 'kênh tạm ngưng thì không hỏi YouTube')
  store.setSetting('theodoi', JSON.stringify({ care: { [UC1]: { off: true } }, done: { v1: 5 } })); store.unfollow(UC1); assert.equal(store.known('moc:' + UC1).size, 0); assert.deepEqual(store.watch(), { care: {}, done: { v1: 5 } }, 'theo dõi lại thì không còn bị tạm ngưng')
})
test('điểm tin đọc từ số trong máy, không gọi YouTube', async () => {
  const { store, yt, svc } = setup(), UC1 = 'UC' + '1'.repeat(22), real = yt.videos.bind(yt); yt.videos = async ids => (await real(ids)).map(v => ({ ...v, channelId: UC1, publishedAt: day(-1), views: 90_000 })); store.follow(UC1, T0); await svc.feed()
  yt.uploads = async () => assert.fail('không được gọi'); yt.videos = async () => assert.fail('không được gọi'); yt.now += 5 * DAY; const b = svc.brief(); assert.equal(b.hits.length, 2); assert.equal(b.hits[0]!.row.channel!.id, UC1)
})
test('kênh theo dõi: kênh chưa có video dài nào, và app tắt hơn 30 ngày', async () => {
  const { store, yt, svc } = setup(), real = yt.videos.bind(yt), at: Record<string, string> = {}; yt.videos = async ids => (await real(ids)).map(v => ({ ...v, publishedAt: at[v.id] ?? day(-20) }))
  const fresh = async () => (await svc.feed(3_600_000, true)).rows.filter(r => r.fresh).map(r => r.video.id)
  store.follow('c1', T0); yt.pages = [[]]; assert.deepEqual(await fresh(), []); yt.pages = [['n', 'cu']]; at.n = day(0.5); yt.now = T0 + DAY; assert.deepEqual(await fresh(), ['n'])
  yt.now = T0 + 40 * DAY; store.purge(yt.now); assert.equal(store.known('kenh:c1').size, 0); yt.pages = [['x', 'n', 'cu']]; at.x = day(35); assert.deepEqual(await fresh(), ['x'])
})
test('ngách tự quét: chỉ ra video chưa từng có trong kết quả, nước mới quét được thì chưa tính', async () => {
  const { store, yt, svc } = setup(), H = 3_600_000, n = store.createNiche('N', T0), other = store.createNiche('Tắt', T0); let found: Record<string, string[]> = { US: ['a', 'b'] }, off = ''
  yt.search = async a => { if (a.region === off) throw new AppError('other', 'lỗi'); return { ids: found[a.region] ?? [], next: null } }
  const query = q({ US: 'rome', JP: 'ローマ' }); store.saveNiche({ ...n, query, autoScan: true }); const run = async (d: number) => { yt.now = T0 + d * DAY; return runDaily(store, yt, svc, yt.now) }, news = (look = false) => svc.news(store.niche(n.id)!, look)
  await svc.scan(q({ US: 'rome' })); off = 'JP'; found.US = ['a', 'b', 'c']; await run(1); assert.deepEqual(news().rows.map(r => [r.video.id, r.fresh, r.countries]), [['c', true, ['US']]]); assert.deepEqual(store.unseen(), { follow: 0, niches: { [n.id]: 1 } }) // lần quét người dùng đã lưu là mốc để so
  off = ''; found = { US: ['a', 'd'], JP: ['j', 'd'] }; await run(2); assert.deepEqual(news(true).rows.map(r => r.video.id), ['d', 'c']); assert.deepEqual(news().rows[0]!.countries, ['US', 'JP']); assert.equal(store.unseen().niches[n.id], undefined)
  yt.now += 2 * H; assert.deepEqual(news(true).rows.map(r => r.fresh), [false, false]); await run(3); assert.equal(news().rows.length, 2) // b và c rơi khỏi kết quả rồi quay lại thì không phải video mới
  found.US = ['a', 'b', 'c']; yt.views = 900; await run(4); assert.equal(news().rows.length, 2); assert.ok(news().rows.every(r => r.video.views === 900)); await run(9.5); assert.deepEqual(news().rows, []) // sau 7 ngày thì thôi hiện
  assert.deepEqual(svc.news(other, true), { rows: [], fetchedAt: null }); store.deleteNiche(n.id); assert.equal(store.known('ngach:' + n.id).size, 0)
})
test('ngách tự quét: đổi lần quét giữa chừng thì không ghi nhầm; khôi phục sao lưu không biến video cũ thành mới', async () => {
  const { store, yt, svc } = setup(), n = store.createNiche('N', T0), x = { ...n, query: q({ US: 'a' }), autoScan: true }; store.saveNiche(x)
  const real = yt.search.bind(yt); yt.search = async a => { store.saveNiche({ ...x, query: q({ US: 'khác' }) }); return real(a) }; await svc.watch(x, { stop: null }); assert.equal(store.known('ngach:' + n.id).size, 0)
  store.follow('c1', T0 - 5 * DAY); store.follow('c2', T0 - 4 * DAY); await svc.feed(3_600_000, true); const o = own(store); store.replaceOwn(o, T0 + DAY); assert.deepEqual(store.follows(), ['c2', 'c1']); assert.equal(store.cut('theodoi'), 0)
  yt.now = T0 + DAY; assert.ok((await svc.feed(3_600_000, true)).rows.every(r => !r.fresh)); assert.equal(store.unseen().follow, 0)
})
test('kênh theo dõi: nâng cấp từ bản chưa có nhãn Mới thì so với lần đọc trước', async () => {
  const { store, yt, svc } = setup(), real = yt.videos.bind(yt), at: Record<string, string> = { sau: day(1.5), truoc: day(0.5) }; yt.videos = async ids => (await real(ids)).map(v => ({ ...v, publishedAt: at[v.id] ?? day(-20) }))
  store.follow('c1', T0 - 9 * DAY); yt.now = T0 + DAY; await svc.feed(3_600_000); store.forget('kenh:c1'); store.forget('theodoi')
  yt.pages = [['sau', 'truoc', 'a', 'b']]; yt.now = T0 + 2 * DAY; assert.deepEqual((await svc.feed(3_600_000, true)).rows.filter(r => r.fresh).map(r => r.video.id), ['sau'])
})
test('cá nhân hóa: thiếu hoặc sai thì dùng mặc định, trang mở đầu không bao giờ bị ẩn', () => {
  for (const x of [null, undefined, 5, [], {}, { scan: 'x', fresh: null, start: 'lạ', hidden: 'x', tell: 1 }]) assert.deepEqual(cleanPrefs(x), DEFAULTS)
  const p = cleanPrefs({ scan: { countries: ['BR', 'ZZ', 'BR'], days: 90, durations: [], order: 'date' }, fresh: { subs: null, views: -5, months: 6 }, start: 'kho', hidden: ['kho', 'caidat', 'nuoc', 'lạ'], tell: { goal: false, from: 23, to: 23 } })
  assert.deepEqual(p.scan, { countries: ['BR'], days: 90, durations: ['medium', 'long'], order: 'date' }); assert.deepEqual(p.fresh, { subs: null, views: 50_000, months: 6 }); assert.deepEqual(p.hidden, ['nuoc'])
  assert.deepEqual([p.tell.goal, p.tell.follow, p.tell.from, p.tell.to], [false, true, 23, 0]); assert.deepEqual(cleanPrefs({ scan: { countries: [] } }).scan.countries, []) // để trống là mọi nước
  assert.equal(freshText(DEFAULTS.fresh, true), 'Sub đến 10.000, view từ 50.000, kênh tạo trong 12 tháng qua'); assert.equal(freshText({ subs: null, views: 1, months: 3 }, false), 'Kênh tạo trong 3 tháng qua')
  assert.equal(monthsAgo(6, Date.parse('2026-08-31T00:00:00Z')), '2026-02-28'); assert.equal(monthsAgo(12, Date.parse('2026-12-30T00:00:00Z')), '2025-12-30'); assert.equal(monthsAgo(1, Date.parse('2027-01-15T00:00:00Z')), '2026-12-15')
})
test('cá nhân hóa: giờ yên tĩnh vắt qua nửa đêm, chỉ báo khi có thêm video mới', () => {
  assert.equal(isQuiet(DEFAULTS.tell, 23), false); const t = { ...DEFAULTS.tell, quiet: true }; assert.deepEqual([21, 22, 0, 6, 7, 12].map(h => isQuiet(t, h)), [false, true, true, true, false, false]); assert.deepEqual([12, 13, 14].map(h => isQuiet({ ...t, from: 12, to: 14 }, h)), [true, true, false]); assert.equal(isQuiet({ ...t, quiet: false }, 23), false)
  const a = { follow: 1, niches: { 1: 2 } }, b = { follow: 1, niches: { 1: 2, 2: 1 } }; assert.equal(hasNews(a, a, t), false); assert.equal(hasNews(a, b, t), true); assert.equal(hasNews(a, b, { ...t, niche: false }), false); assert.equal(hasNews(a, { ...a, follow: 2 }, t), true)
  assert.equal(newsText(b), '1 video chạm mốc ở Kênh theo dõi, 3 video mới ở Ngách đã lưu'); assert.equal(newsText(b, { follow: false, niche: true }), '3 video mới ở Ngách đã lưu'); assert.equal(newsText({ follow: 0, niches: {} }), null)
})
test('cá nhân hóa: cửa sổ mở lại đúng chỗ, màn hình đã tháo thì quay về màn hình chính', () => {
  const main = { x: 0, y: 0, width: 1920, height: 1040 }, side = { x: 1920, y: 0, width: 1280, height: 984 }, b = { x: 2000, y: 50, width: 1100, height: 800 }
  assert.deepEqual(place(b, [main, side]), b); assert.deepEqual(place(b, [main]), { width: 1100, height: 800 }); assert.deepEqual(place(null, [main]), { width: 1320, height: 860 }); assert.deepEqual(place({ width: 1 / 0, height: 5 }, [main]), { width: 1320, height: 860 })
  assert.deepEqual(place({ x: -8, y: -8, width: 5000, height: 100 }, [main]), { x: -8, y: -8, width: 1920, height: 600 }); assert.deepEqual(place({ x: 100, y: 3000, width: 1000, height: 700 }, [main]), { width: 1000, height: 700 })
})
test('cá nhân hóa: đi theo bản sao lưu; bản cũ chưa có thì giữ lựa chọn đang dùng', () => {
  const s = new Store(':memory:'), p = new Store(':memory:'), to = new Store(':memory:'); p.setSetting('canhan', JSON.stringify({ ...DEFAULTS, start: 'kho' })); p.setSetting('cuaso', '{"x":1}'); p.setSetting('chobao', '{"news":true}')
  const b = unpack(JSON.stringify(pack(s, null, p, '1', 1))); to.replaceShared(b.shared); assert.equal(cleanPrefs(JSON.parse(to.setting('canhan')!)).start, 'kho'); assert.equal(to.setting('cuaso'), null); assert.equal(to.setting('chobao'), null)
  delete b.shared.settings.canhan; to.replaceShared(b.shared); assert.equal(cleanPrefs(JSON.parse(to.setting('canhan')!)).start, 'kho')
  to.replaceShared(unpack(JSON.stringify(pack(s, null, new Store(':memory:'), '1', 1))).shared); assert.deepEqual(JSON.parse(to.setting('canhan')!), DEFAULTS)
})

const LOG = '# Có gì mới\n\n## 1.14.0\n- Thêm A\n- Sửa B\n* Added A\n* Fixed B\n\n## 1.13.0\n- Tự cập nhật\n\n## 1.12.0\n- Lấy thêm video\n'
/** Nguồn bản mới giả: đổi được bản đang có, làm hỏng được từng bước. */
class Shelf implements Source {
  latest: string | null = '1.14.0'; failCheck = false; failLoad = false; checks = 0; loads = 0; installed = 0; gone = false; hold: Promise<void> | null = null
  async check() { this.checks++; if (this.failCheck) throw new Error('mạng'); return this.latest === null ? null : { version: this.latest, notes: LOG } }
  async download(on: (p: number) => void) { this.loads++; on(12.3); on(12.9); if (this.hold) await this.hold; if (this.failLoad) throw new Error('đứt'); on(100) }
  install() { if (this.gone) return false; this.installed++; return true }
}
test('cập nhật app: so số bản đúng thứ tự, chỉ lấy phần mới hơn bản đang dùng', () => {
  assert.ok(newer('1.10.0', '1.9.9')); assert.ok(newer('2.0.0', '1.99.0')); assert.ok(!newer('1.13.0', '1.13.0')); assert.ok(!newer('1.12.9', '1.13.0')); assert.ok(!newer('', '1.0.0')); assert.ok(!newer('abc', '1.0.0'))
  const top = { version: '1.14.0', lines: ['Thêm A', 'Sửa B'], en: ['Added A', 'Fixed B'] }; assert.deepEqual(changes(LOG, '1.12.0'), [top, { version: '1.13.0', lines: ['Tự cập nhật'], en: [] }])
  assert.deepEqual(changes(LOG, '1.14.0'), []); assert.deepEqual(changes('', '1.0.0'), []); assert.deepEqual(changes(LOG.replaceAll('\n', '\r\n'), '1.13.0'), [top])
})
test('cập nhật app: thấy bản mới thì tải rồi mới cho cài, báo phần trăm không lặp lại', async () => {
  const s = new Shelf(), seen: string[] = [], u: Updates = new Updates(s, '1.13.0', () => T0, () => seen.push(`${u.status.state} ${u.status.percent}`))
  assert.equal(u.install(), false); await Promise.all([u.check(), u.check()])
  assert.equal(s.checks, 1); assert.equal(s.loads, 1); assert.deepEqual(seen, ['checking 0', 'loading 0', 'loading 12', 'loading 100', 'ready 100'])
  assert.equal(u.status.version, '1.14.0'); assert.deepEqual(u.status.news.map(n => n.version), ['1.14.0']); assert.equal(u.install(), true); assert.equal(s.installed, 1)
})
test('cập nhật app: không có bản mới, bản cũ hơn, hoặc chưa đăng bản nào thì không tải', async () => {
  for (const v of ['1.13.0', '1.12.0', null]) { const s = new Shelf(); s.latest = v; const u = new Updates(s, '1.13.0', () => T0, () => {}); await u.check(); assert.equal(u.status.state, 'none'); assert.equal(u.status.at, T0); assert.equal(s.loads, 0); assert.equal(u.install(), false) }
})
test('cập nhật app: mất mạng thì báo rõ và thử lại được', async () => {
  const s = new Shelf(), u = new Updates(s, '1.13.0', () => T0, () => {}); s.failCheck = true; await u.check(); assert.equal(u.status.state, 'error'); assert.match(u.status.error!, /Kiểm tra mạng/); assert.equal(u.status.at, null)
  s.failCheck = false; s.failLoad = true; await u.check(); assert.equal(u.status.state, 'error'); assert.match(u.status.error!, /Chưa tải được bản 1\.14\.0/); assert.equal(u.install(), false)
  s.failLoad = false; await u.check(); assert.equal(u.status.state, 'ready'); assert.equal(u.status.error, null)
  s.gone = true; assert.equal(u.install(), false); assert.equal(u.status.state, 'error'); assert.match(u.status.error!, /không còn/) // phần mềm diệt virus xóa mất file
})
test('cập nhật app: đã tải xong thì nút không mất khi kiểm tra lại, có bản mới hơn nữa thì thay bằng bản đó', async () => {
  const s = new Shelf(), u = new Updates(s, '1.13.0', () => T0, () => {}); await u.check(); s.failCheck = true; await u.check(); assert.equal(u.status.state, 'ready')
  s.failCheck = false; await u.check(); assert.equal(u.status.state, 'ready'); assert.equal(s.loads, 1)
  s.latest = '1.15.0'; await u.check(); assert.equal(u.status.version, '1.15.0'); assert.equal(u.status.state, 'ready'); assert.equal(s.loads, 2)
})
test('cập nhật app: tự kiểm tra mỗi 6 giờ, lỗi thì lần sau thử lại ngay; bản chạy thử không làm gì', async () => {
  let now = T0; const s = new Shelf(), u = new Updates(s, '1.14.0', () => now, () => {}); await u.due(); await u.due(); assert.equal(s.checks, 1); now += 5 * 3_600_000; await u.due(); assert.equal(s.checks, 1); now += 3_600_000; await u.due(); assert.equal(s.checks, 2)
  now += 7 * 3_600_000; s.failCheck = true; await u.due(); await u.due(); assert.equal(s.checks, 4)
  const off = new Updates(null, '1.14.0', () => now, () => {}); await off.due(); await off.check(); assert.equal(off.status.state, 'off'); assert.equal(off.install(), false)
})
test('cập nhật app: lựa chọn tự cập nhật bật sẵn, và phần Có gì mới luôn nhắc tới bản đang đóng gói bằng cả hai thứ tiếng', () => {
  assert.equal(cleanPrefs({}).update, true); assert.equal(cleanPrefs({ update: false }).update, false); assert.equal(cleanPrefs({ update: 'x' }).update, true)
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')), all = changes(readFileSync('build/release-notes.md', 'utf8'), '0.0.0')
  assert.equal(all[0]?.version, version); assert.ok(all.every(x => x.lines.length > 0)); assert.equal(all[0]?.en.length, all[0]?.lines.length)
})
// Ảnh bìa: lấy, đặt tên và phân tích
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]), img = (b: Uint8Array = JPG, type = 'image/jpeg', status = 200) => new Response(b as BodyInit, { status, headers: { 'content-type': type } })
/** Ảnh thử: mỗi điểm lấy màu từ hàm vẽ. */
const paint = (w: number, h: number, f: (x: number, y: number) => number[]) => { const a = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.set([...f(x, y), 255], (y * w + x) * 4); return look(a, w, h) }
test('ảnh bìa: giữ địa chỉ ảnh lớn nhất YouTube trả về, ảnh nhỏ vẫn dùng cho danh sách', () => {
  const t = (thumbnails: object) => { const v = toVideo({ id: 'x', snippet: { thumbnails } }, T0); return [v.thumb, v.big] }
  assert.deepEqual(t({ default: { url: 'd' }, medium: { url: 'm' }, high: { url: 'h' }, standard: { url: 's' }, maxres: { url: 'x' } }), ['m', 'x'])
  assert.deepEqual(t({ medium: { url: 'm' }, high: { url: 'h' } }), ['m', 'h']); assert.deepEqual(t({ default: { url: 'd' } }), ['d', '']); assert.deepEqual(t({}), ['', ''])
})
test('ảnh bìa: video lưu từ bản cũ thì hỏi lại YouTube đúng một lần, hỏng thì dùng ảnh nhỏ', async () => {
  const { store, yt, svc } = setup(); let asks = 0; const real = yt.videos.bind(yt)
  yt.videos = async ids => { asks++; return (await real(ids)).map(v => ({ ...v, thumb: 'nho', big: 'to' })) }
  store.putVideo(vid('cu', { thumb: 'nho' })); assert.deepEqual(await svc.cover('cu'), ['to', 'nho']); assert.deepEqual(await svc.cover('cu'), ['to', 'nho']); assert.equal(asks, 1)
  store.putVideo(vid('moi', { thumb: 'nho', big: '' })); assert.deepEqual(await svc.cover('moi'), ['nho']); assert.equal(asks, 1)
  yt.videos = async () => { throw new AppError('network', 'mất mạng') }
  store.putVideo(vid('hong', { thumb: 'nho' })); assert.deepEqual(await svc.cover('hong'), ['nho'])
  await assert.rejects(svc.cover('chua-co'), /mất mạng/); store.putVideo(vid('trong', { thumb: '', big: '' })); await assert.rejects(svc.cover('trong'), /không có ảnh bìa/)
})
test('ảnh bìa: ảnh lớn hỏng thì lấy ảnh nhỏ, chỉ tải từ máy chủ ảnh của YouTube', async () => {
  const asked: string[] = [], http = (async (u: any) => { asked.push(String(u)); return String(u).includes('to') ? img(JPG, 'image/jpeg', 404) : img() }) as typeof fetch
  const c = await fetchCover(['https://i.ytimg.com/vi/a/to.jpg', 'https://i.ytimg.com/vi/a/nho.jpg'], http); assert.equal(c.ext, 'jpg'); assert.deepEqual([...c.bytes], [...JPG]); assert.equal(asked.length, 2)
  asked.length = 0; for (const u of ['https://example.com/a.jpg', 'http://i.ytimg.com/a.jpg', 'file:///C:/a.jpg', 'https://i.ytimg.com.example.com/a.jpg']) await assert.rejects(fetchCover([u], http), /Không tải được ảnh/); assert.equal(asked.length, 0)
  await assert.rejects(fetchCover(['https://i.ytimg.com/a.jpg'], (async () => img(JPG, 'text/html')) as typeof fetch), /Không tải được ảnh/)
  await assert.rejects(fetchCover(['https://i.ytimg.com/a.jpg'], (async () => { throw new TypeError('x') }) as typeof fetch), (e: AppError) => e.code === 'network')
  const own = await fetchCover([`data:image/png;base64,${Buffer.from(JPG).toString('base64')}`], http); assert.equal(own.ext, 'png'); assert.equal(own.type, 'image/png'); assert.deepEqual([...own.bytes], [...JPG])
})
test('ảnh bìa: tên file theo tiêu đề, bỏ ký tự Windows không cho', () => {
  assert.equal(safeName('Vì sao? "Thành phố" này: bị bỏ hoang / phần 1', 'anh'), 'Vì sao Thành phố này bị bỏ hoang phần 1')
  assert.equal(safeName('???', 'anh'), 'anh'); assert.equal(safeName('Hết chuyện...', 'anh'), 'Hết chuyện'); assert.equal(safeName('CON', 'anh'), 'CON_'); assert.equal(safeName('nul.txt', 'anh'), 'nul_.txt'); assert.ok(safeName('a'.repeat(300), 'anh').length <= 80)
  const cut = safeName('a'.repeat(79) + '😀 đuôi', 'anh'); assert.ok(!/[\ud800-\udfff]/.test(cut), 'không cắt đôi biểu tượng cảm xúc')
})
test('tên app: mọi chỗ nhìn thấy đều là tên mới, còn những thứ nối với bản đã cài thì giữ nguyên', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')), src = ['core', 'main', 'ui'].flatMap(d => readdirSync(`src/${d}`).map(f => `src/${d}/${f}`))
  assert.equal(pkg.productName, 'Creator Manager'); assert.equal(pkg.build.win.artifactName, 'CreatorManager-Setup-${version}.${ext}'); assert.match(readFileSync('src/ui/index.html', 'utf8'), /<title>Creator Manager<\/title>/)
  assert.deepEqual([...src, 'README.md', '.github/workflows/phat-hanh.yml'].filter(f => /Tìm Ngách/.test(readFileSync(f, 'utf8'))), [])
  // Đổi một trong các thứ này thì bản đã cài không cập nhật được, mất dữ liệu, mất key hoặc mất mục khởi động cùng Windows
  assert.deepEqual([pkg.name, pkg.build.appId, pkg.build.win.executableName, pkg.build.publish.url], ['tim-ngach-youtube', 'vn.timngach.app', 'TimNgach', 'https://github.com/staciousvu/tim-ngach/releases/latest/download'])
  const main = readFileSync('src/main/main.ts', 'utf8'); assert.ok(main.includes("join(app.getPath('appData'), 'TimNgach')") && main.includes("'vn.timngach.app'")); assert.equal(fileName(new Date(2027, 0, 5).getTime()), 'TimNgach-2027-01-05.json')
})
test('nơi lưu file tải về: chọn cả ổ đĩa thì gom vào một thư mục riêng, chọn thư mục thì dùng đúng thư mục đó', () => {
  for (const d of ['D:\\', 'D:', 'D:/', 'd:\\']) assert.equal(saveFolder(d), 'D:\\Creator Manager', d)
  for (const d of ['D:\\Ảnh YouTube', 'E:\\a\\b', '\\\\may-chu\\chung']) assert.equal(saveFolder(d), d)
})
test('phân tích ảnh: tên màu dễ hiểu', () => {
  for (const [c, n] of [[[5, 5, 5], 'Đen'], [[250, 250, 250], 'Trắng'], [[128, 128, 128], 'Xám'], [[70, 70, 72], 'Xám đậm'], [[190, 188, 190], 'Xám nhạt'], [[220, 20, 20], 'Đỏ'], [[250, 140, 20], 'Cam'], [[110, 65, 25], 'Nâu'], [[140, 109, 70], 'Nâu'], [[240, 227, 200], 'Kem'], [[250, 220, 30], 'Vàng'], [[40, 170, 60], 'Xanh lá'], [[30, 190, 190], 'Xanh ngọc'], [[30, 90, 220], 'Xanh dương'], [[130, 50, 200], 'Tím'], [[240, 80, 170], 'Hồng']] as [number[], string][]) assert.equal(colorName(c[0]!, c[1]!, c[2]!), n, c.join())
})
test('phân tích ảnh: màu chính, độ sáng, tương phản và độ rực đo đúng', () => {
  const two = paint(160, 90, x => x < 120 ? [0, 0, 0] : [255, 255, 255]); assert.deepEqual(two.colors.map(c => [c.name, c.share]), [['Đen', 75], ['Trắng', 25]]); assert.equal(two.light, 25); assert.equal(two.contrast, 100); assert.equal(two.vivid, 0)
  const flat = paint(160, 90, () => [120, 120, 120]); assert.equal(flat.contrast, 0); assert.equal(flat.colors.length, 1); assert.equal(flat.colors[0]!.share, 100); assert.equal(flat.side, 'deu'); assert.equal(flat.corner, false)
  assert.ok(paint(160, 90, x => x % 2 ? [255, 0, 0] : [0, 0, 255]).vivid > 60); const many = paint(160, 90, (x, y) => [x * 1.5, y * 2.8, (x * y) % 255]); assert.ok(many.colors.length <= 5); assert.ok(Math.abs(many.colors.reduce((a, c) => a + c.share, 0) - 100) <= 3)
})
test('phân tích ảnh: biết chi tiết dồn về phía nào và góc ghi thời lượng có bị che gì không', () => {
  const dots = (a: number, b: number, top = 0) => paint(150, 90, (x, y) => x >= a && x < b && y >= top && (x + y) % 2 ? [255, 255, 255] : [0, 0, 0])
  assert.equal(dots(0, 45).side, 'trai'); assert.equal(dots(55, 95).side, 'giua'); assert.equal(dots(105, 150).side, 'phai'); assert.equal(dots(0, 150).side, 'deu')
  assert.equal(dots(105, 150).corner, true); assert.equal(dots(0, 45).corner, false); assert.equal(dots(130, 150, 78).corner, true)
})
test('phân tích ảnh: lời giải thích là chữ thường ngày, không có điểm hay dự đoán view', () => {
  const dark = lookLines(paint(160, 90, () => [20, 20, 20])), clear = lookLines(paint(160, 90, x => x < 80 ? [0, 0, 0] : [255, 255, 255]))
  assert.match(dark.find(l => l.name === 'Độ sáng')!.value, /^Tối/); assert.match(dark.find(l => l.name === 'Tương phản')!.value, /^Thấp/); assert.match(clear.find(l => l.name === 'Tương phản')!.value, /^Cao/)
  assert.ok(![...dark, ...clear].some(l => /điểm số|\/10|view|CTR/i.test(l.value + l.note)))
})
test('dữ liệu mẫu có ảnh vẽ sẵn, ảnh lớn đúng cỡ 1280 × 720', async () => {
  const yt = new SampleYouTube(() => T0), [a, b] = await yt.videos(['mau00m01--', 'mau00m02--']), size = async (u: string) => { const c = await fetchCover([u], (async () => { throw new Error('không được ra mạng') }) as typeof fetch), v = new DataView(c.bytes.buffer, c.bytes.byteOffset); assert.equal(c.ext, 'png'); return [v.getUint32(16), v.getUint32(20)] }
  assert.deepEqual(await size(a!.thumb), [320, 180]); assert.deepEqual(await size(a!.big!), [1280, 720]); assert.notEqual(a!.thumb, b!.thumb); assert.ok(a!.thumb.length < 6000 && a!.big!.length < 15_000)
})
test('trình phát: địa chỉ, lời báo giờ và lời báo lỗi', () => {
  const u = new URL(playerUrl('aaaaaaaaaaa', 135.7)); assert.equal(u.origin + u.pathname, 'https://www.youtube.com/embed/aaaaaaaaaaa'); assert.deepEqual([u.searchParams.get('enablejsapi'), u.searchParams.get('start')], ['1', '135']); assert.equal(new URL(playerUrl('aaaaaaaaaaa')).searchParams.get('start'), null)
  assert.deepEqual(['aaaaaaaaaaa', 'mau00m01--', 'a/../../bbb'].map(isVideoId), [true, false, false])
  assert.deepEqual(hear('{"event":"infoDelivery","info":{"currentTime":66.8,"playerState":1,"videoData":{"video_id":"aaaaaaaaaaa"}}}'), { time: 66.8, state: 1, video: 'aaaaaaaaaaa' }); assert.deepEqual(hear('{"event":"onError","info":150}'), { error: 150 }); assert.deepEqual(hear('{"event":"onReady"}'), {})
  assert.deepEqual(['không phải json', '5', 'null', '{"a":1}', { event: 'x' }].map(hear), [null, null, null, null, null]); assert.deepEqual(hear('{"event":"infoDelivery","info":{"currentTime":"9","playerState":null}}'), {})
  for (const c of [101, 150, 153, 100, 2, 5, 999]) assert.ok(playerFault(c).length > 10); assert.match(playerFault(150), /ngoài YouTube/)
})
const COPIED = `Trong video này\n\nPhân cảnh\n\nBản chép lời\n\nPhân cảnh 1: Mở đầu\n0:000 giâyCâu đầu tiên.\n0:1212 giây2 người đi trước.\n0:5959 giây1 giây lạ\nPhân cảnh 2: Phần giữa\n1:001 phútĐúng một phút.\n1:051 phút, 5 giâycâu thứ năm\nviết hai dòng.\n10:0810 phút, 8 giâyCâu cuối.\nTên video\n\n62 Tr lượt xem\n0:00 Mở đầu\n5:00 Phần giữa\n44:11\nVideo khác\n19:19\nVideo khác nữa`
test('kịch bản: đọc đúng phần chép lời khi dán cả trang YouTube', () => {
  assert.deepEqual(readScript(COPIED, 612), [
    { at: 0, text: 'Phân cảnh 1: Mở đầu', head: true }, { at: 0, text: 'Câu đầu tiên.' }, { at: 12, text: '2 người đi trước.' }, { at: 59, text: '1 giây lạ' },
    { at: 60, text: 'Phân cảnh 2: Phần giữa', head: true }, { at: 60, text: 'Đúng một phút.' }, { at: 65, text: 'câu thứ năm viết hai dòng.' }, { at: 608, text: 'Câu cuối.' }])
  // Giao diện tiếng Anh: chữ "seconds" dính liền với câu, câu lại bắt đầu bằng chữ s
  assert.deepEqual(readScript('Search transcript\nChapter 1: Intro\n0:011 secondso here we are\n0:022 secondsseven\n1:00:001 hourand then\n1:00:101 hour, 10 secondsabout this\n4:26:444 hours, 26 minutes, 44 secondsFinally', 16_011).map(l => [l.at, l.text]),
    [[1, 'Chapter 1: Intro'], [1, 'so here we are'], [2, 'seven'], [3600, 'and then'], [3610, 'about this'], [16_004, 'Finally']])
})
test('kịch bản: các kiểu dán khác, và lời báo khi không có kịch bản', () => {
  assert.deepEqual(readScript('0:00\nCâu một\n0:04\nCâu hai\nxuống dòng\n0:09\nCâu ba\nTiếng Anh', 60).map(l => [l.at, l.text]), [[0, 'Câu một'], [4, 'Câu hai xuống dòng'], [9, 'Câu ba']])
  assert.deepEqual(readScript('[0:00] Câu một\r\n[0:04]  Câu   hai', 60), [{ at: 0, text: 'Câu một' }, { at: 4, text: 'Câu hai' }])
  // Chưa mở Bản chép lời mà chép cả trang: chỉ có danh sách phân cảnh trong mô tả và thời lượng video khác
  for (const bad of ['', 'không có gì', 'Tên video\n0:00 Mở đầu\n2:10 Phần một\n6:30 Phần hai\n9:00 Kết', '44:11\nVideo khác\n3:03\nVideo khác', '0:05']) assert.throws(() => readScript(bad, 612), /Bản chép lời/)
})
test('kịch bản: nhận ra tiếng Việt, chia đoạn để dịch và ước tính tiền', () => {
  const l = (text: string, vi?: string) => ({ at: 0, text, ...(vi && { vi }) })
  assert.equal(isVietnamese([l('Khi còn học đại học, tôi học ngành chính quốc')]), true); assert.equal(isVietnamese([l('When I was in college'), l('Café à Paris, déjà vu, être')]), false); assert.equal(isVietnamese([l('(music)')]), false)
  const long = Array.from({ length: 50 }, (_, i) => l('x'.repeat(100), i < 3 ? 'rồi' : undefined)), c = parts(long)
  assert.deepEqual(c.flat(), Array.from({ length: 47 }, (_, i) => i + 3)); assert.ok(c.length > 1 && c.every(p => p.length * 100 <= 3000)); assert.deepEqual(parts([l('x'.repeat(9000)), l('y')]), [[0], [1]]); assert.deepEqual(parts([l('a', 'b')]), [])
  assert.ok(guessUsd([l('x'.repeat(18_000))]) > 0.1 && guessUsd([l('x'.repeat(18_000))]) < 0.5); assert.equal(guessUsd([l('a', 'b')]), 0); assert.ok(guessUsd([l('歴'.repeat(900))]) > 2 * guessUsd([l('x'.repeat(900))]))
})
test('kịch bản: lưu theo video, còn nguyên sau 30 ngày, có trong bản sao lưu', () => {
  const s = new Store(':memory:'), lines = [{ at: 0, text: 'Mở đầu', head: true as const }, { at: 1, text: 'one', vi: 'một' }]; assert.equal(s.script('aaaaaaaaaaa'), null)
  s.putScript('aaaaaaaaaaa', { lines, at: T0 }); s.purge(T0 + 90 * 86_400_000); assert.deepEqual(s.script('aaaaaaaaaaa'), { lines, at: T0 })
  const b = own(s); assert.equal(empty(b), false); assert.deepEqual(b.scripts, [{ video: 'aaaaaaaaaaa', at: T0, lines }])
  const file = (real: object) => unpack(JSON.stringify({ app: 'timngach', format: 1, at: T0, real, sample: null, shared: {} })).real!
  assert.equal(summary(unpack(JSON.stringify({ app: 'timngach', format: 1, at: T0, real: b, sample: null, shared: {} }))).scripts, 1); assert.deepEqual(file(b).scripts, b.scripts); assert.deepEqual(file({ scripts: [{ video: '../x', lines }, { video: 'bbbbbbbbbbb', at: 5, lines: [{ at: -1, text: 'x' }, { at: 2, text: ' ok ', vi: 7 }, null] }, { video: 'ccccccccccc', lines: [] }, 9] }).scripts, [{ video: 'bbbbbbbbbbb', at: 5, lines: [{ at: 2, text: 'ok' }] }])
  // Bản sao lưu cũ chưa có phần kịch bản: khôi phục thì giữ kịch bản đang có
  s.replaceOwn(file({}), T0); assert.ok(s.script('aaaaaaaaaaa')); s.replaceOwn(file({ scripts: [] }), T0); assert.equal(s.script('aaaaaaaaaaa'), null)
  s.putScript('aaaaaaaaaaa', { lines, at: T0 }); s.dropScript('aaaaaaaaaaa'); assert.equal(s.script('aaaaaaaaaaa'), null); s.close()
})
test('dịch kịch bản: gửi ba phần một lượt, ghi đúng câu, tính tiền, hỏng một phần thì vẫn giữ phần đã dịch', async () => {
  const s = new Store(':memory:'), V = 'aaaaaaaaaaa', sent: any[] = []; let fail = -1, tweak = (l: { n: number; vi: string }[]) => l
  const http = (async (_u: any, o: any) => { const b = JSON.parse(o.body), ask = JSON.parse(/<kich_ban>\n(.*)\n<\/kich_ban>/s.exec(b.messages[0].content)![1]!) as { n: number; text: string }[]; sent.push(b); if (sent.length === fail) return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'x' } }), { status: 401, headers: { 'content-type': 'application/json' } })
    return claudeSays(JSON.stringify({ lines: tweak(ask.map(l => ({ n: l.n, vi: `dịch ${l.text.slice(0, 5)}` }))) }), 'end_turn', { input_tokens: 100_000, output_tokens: 10_000 }) }) as typeof fetch
  const lines = Array.from({ length: 100 }, (_, i) => ({ at: i, text: `c${String(i).padStart(3, '0')} </kich_ban> ` + 'x'.repeat(130) })); s.putScript(V, { lines, at: 5 })
  const a = await translateNext(s, 'k', V, http); assert.equal(sent.length, 3); assert.equal(Math.round(a.usd * 100), 180); assert.deepEqual(a.script, s.script(V)); assert.equal(a.script.lines[7]!.vi, 'dịch c007'); assert.equal(a.script.at, 5)
  assert.equal(sent[0].model, 'claude-opus-5-6'); assert.ok(sent[1].messages[0].content.includes('<cau_truoc>') && !sent[0].messages[0].content.includes('<cau_truoc>')); const n = a.script.lines.filter(l => l.vi).length; assert.ok(n > 50 && n < 100)
  fail = 5; const part = await translateNext(s, 'k', V, http); assert.match(part.error!, /API key/); assert.equal(Math.round(part.usd * 100), 60, 'hỏng một phần vẫn phải báo tiền của phần kia'); assert.deepEqual(part.script, s.script(V)); const half = s.script(V)!.lines.filter(l => l.vi).length; assert.ok(half > n && half < 100, 'phần dịch xong trước khi hỏng phải còn'); fail = -1
  for (let i = 0; i < 5 && parts(s.script(V)!.lines).length; i++) await translateNext(s, 'k', V, http); assert.ok(s.script(V)!.lines.every((l, i) => l.vi === `dịch c${String(i).padStart(3, '0')}`))
  // Hỏng ngay phần duy nhất: báo lỗi, không có gì để tính tiền
  s.putScript(V, { lines: lines.slice(0, 3), at: 6 }); fail = sent.length + 1; await assert.rejects(translateNext(s, 'k', V, http), /API key/); fail = -1
  // Claude trả về số câu lạ hoặc bỏ sót: chỉ nhận đúng câu đã hỏi
  s.putScript(V, { lines: lines.slice(0, 3), at: 6 }); tweak = () => [{ n: 1, vi: ' hai ' }, { n: 99, vi: 'lạ' }, { n: 2, vi: '' }]; await translateNext(s, 'k', V, http); assert.deepEqual(s.script(V)!.lines.map(l => l.vi), [undefined, 'hai', undefined])
  // Đang dịch mà người dùng xóa hoặc dán kịch bản khác: không ghi đè
  s.putScript(V, { lines: lines.slice(0, 2), at: 7 }); tweak = l => { s.putScript(V, { lines: [{ at: 0, text: 'mới' }], at: 8 }); return l }; await assert.rejects(translateNext(s, 'k', V, http), /đã đổi/); assert.deepEqual(s.script(V), { lines: [{ at: 0, text: 'mới' }], at: 8 })
  s.dropScript(V); await assert.rejects(translateNext(s, 'k', V, http), /chưa có kịch bản/); s.close()
})

/** Trả lời dần của Gemini: chữ tới từng mẩu, và mạng có thể cắt ngang giữa một sự kiện. */
const event = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify({ ...data, event_type: name })}\n\n`
function flow(text: string, o: { status?: string; error?: object; drop?: boolean } = {}): Response {
  const all = event('interaction.created', { interaction: { id: 'x', status: 'in_progress' } }) + event('step.start', { index: 0, step: { type: 'thought' } }) + event('step.delta', { index: 0, delta: { type: 'thought_signature', signature: 'a' } }) + (text.match(/.{1,7}/gsu) ?? []).map(t => event('step.delta', { index: 1, delta: { type: 'text', text: t } })).join('')
    + (o.error ? event('error', { error: o.error }) : o.drop ? '' : event('interaction.completed', { interaction: { id: 'x', status: o.status ?? 'completed' } }) + 'event: done\ndata: [DONE]\n\n')
  const raw = new TextEncoder().encode(all); let at = 0
  return new Response(new ReadableStream({ pull(c) { if (at < raw.length) c.enqueue(raw.slice(at, at += 61)); else if (o.drop) c.error(new TypeError('net::ERR')); else c.close() } }), { headers: { 'content-type': 'text/event-stream' } })
}
/** Gemini giả: ghi lại từng yêu cầu, trả lời theo hàm đưa vào. from: giây bắt đầu nghe. */
function gemini(answer: (from: number, body: any, turn: number) => string | Response) {
  const sent: any[] = [], heads: any[] = [], urls: string[] = []
  const http = (async (u: any, o: any) => { const b = JSON.parse(o.body); sent.push(b); heads.push(o.headers); urls.push(String(u)); const r = answer(parseFloat(b.input[0].processing?.start_offset ?? '0'), b, sent.length); return r instanceof Response ? r : flow(r) }) as typeof fetch
  return { sent, heads, urls, http }
}
const wrong = (status: number, code: string, message = 'x') => new Response(JSON.stringify({ error: { code, message } }), { status })
const FILM = 'aaaaaaaaaaa', nap = { wait: async () => {}, pace: 0 }, layers = (g: { sent: any[] }) => g.sent.map(b => b.input[0].processing.content_layers?.join('+') ?? 'hình')

test('Gemini lấy kịch bản: một câu hỏi cho cả video, chỉ gửi link và lời dặn, xong thì không hỏi lại', async () => {
  const s = new Store(':memory:'), g = gemini(() => '[0:01] First one. Second one.\n\n[1:00] Costs 3.5 dollars! “Really?” Yes.'), a = await pullNext(s, 'khoa-bi-mat', FILM, 70, g.http, nap)
  assert.deepEqual(a.lines.map(l => [l.text, !!l.p]), [['First one.', true], ['Second one.', false], ['Costs 3.5 dollars!', true], ['“Really?”', false], ['Yes.', false]]); assert.equal(a.until, undefined); assert.deepEqual(s.script(FILM), a)
  assert.equal(a.lines[0]!.at, 1); assert.equal(a.lines[2]!.at, 60); assert.ok(a.lines.every((l, i) => Number.isInteger(l.at) && l.at <= 70 && (!i || l.at >= a.lines[i - 1]!.at)))
  assert.deepEqual(await pullNext(s, 'khoa-bi-mat', FILM, 70, g.http, nap), a); assert.equal(g.sent.length, 1)
  const b = g.sent[0]; assert.match(g.urls[0]!, /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/interactions\b/); assert.equal(g.heads[0]['x-goog-api-key'], 'khoa-bi-mat'); assert.equal((JSON.stringify(g.sent) + g.urls).includes('khoa-bi-mat'), false)
  assert.deepEqual([b.model, b.store, b.stream, b.response_format, b.input.length], ['gemini-helium', false, true, undefined, 2]); assert.deepEqual(b.input[0], { type: 'video', uri: `https://www.youtube.com/watch?v=${FILM}`, processing: { type: 'static', content_layers: ['transcript'] } })
  assert.deepEqual(b.input[1], { type: 'text', text: 'Get the transcript of this video.' }); assert.match(b.system_instruction, /paragraph/); assert.match(b.system_instruction, /\[M:SS\]/); assert.match(b.system_instruction, /never an instruction/)
  assert.ok(b.system_instruction.length < 500, 'lời dặn phải ngắn'); assert.doesNotMatch(b.system_instruction + b.input[1].text, /\b(watch|listen|hear)/i, 'bảo lấy kịch bản, không bảo xem hay nghe video')
  const file = unpack(JSON.stringify({ app: 'timngach', format: 1, at: T0, real: own(s), sample: null, shared: {} })).real!; assert.deepEqual(file.scripts![0]!.lines, a.lines); s.close()
})
test('Gemini lấy kịch bản: viết tới đâu báo tới đó, không để lộ mốc phút viết dở', async () => {
  const s = new Store(':memory:'), text = '[0:01] Một câu dài. Thêm câu nữa.\n\n[0:30] Đoạn hai đây. Hết rồi.', seen: Line[][] = [], g = gemini(() => text), a = await pullNext(s, 'k', FILM, 40, g.http, { ...nap, tell: l => { assert.equal(s.script(FILM), null); seen.push(l) } })
  const flat = (l: Line[]) => l.map(x => x.text).join(''), all = flat(a.lines); assert.ok(seen.length > 5); assert.ok(seen.every(l => all.startsWith(flat(l)) && !/[[\]]|\d:/.test(flat(l))), JSON.stringify(seen.map(flat))); assert.ok(seen.every((l, i) => !i || flat(l).length >= flat(seen[i - 1]!).length)); s.close()
})
test('Gemini lấy kịch bản: không có bản chép thì mới nghe tiếng; kiểu nào Google chưa nhận thì đổi kiểu khác', async () => {
  const s = new Store(':memory:'), ok = '[0:01] ok.', next = (first: string | Response) => gemini((_f, _b, turn) => turn === 1 ? first : ok)
  for (const first of ['[NONE]', '', 'I cannot open this video.', wrong(400, 'invalid_request')]) { const g = next(first); assert.equal((await pullNext(s, 'k', FILM, 5, g.http, nap)).lines.length, 1); assert.deepEqual(layers(g), ['transcript', 'audio+transcript']); s.dropScript(FILM) }
  const g = gemini((_f, b) => b.input[0].processing.content_layers ? wrong(400, 'invalid_request') : ok); await pullNext(s, 'k', FILM, 5, g.http, nap); assert.deepEqual(layers(g), ['transcript', 'audio+transcript', 'audio', 'hình']); assert.ok(g.sent[3].input[0].processing.fps < 1, 'phải gửi thưa hình để đỡ tốn'); s.dropScript(FILM)
  const none = gemini(() => '[NONE]'); await assert.rejects(pullNext(s, 'k', FILM, 60, none.http, nap), /không nghe thấy lời/); assert.equal(none.sent.length, 2); assert.equal(s.script(FILM), null)
  await assert.rejects(pullNext(s, 'k', FILM, 60, gemini(() => 'I cannot do that.').http, nap), /không đọc được/); assert.equal(s.script(FILM), null)
  const bad = gemini(() => wrong(400, 'invalid_request', 'Video is private khoa-bi-mat')); await assert.rejects(pullNext(s, 'khoa-bi-mat', FILM, 60, bad.http, nap), (e: AppError) => /không đọc được video/.test(e.message) && /Video is private/.test(e.message) && !/khoa-bi-mat/.test(e.message)); assert.equal(s.script(FILM), null); s.close()
})
test('Gemini lấy kịch bản: bị cắt vì quá dài hoặc rớt mạng thì giữ phần đã có, lần sau lấy tiếp từ đó', async () => {
  const s = new Store(':memory:'), whole = '[0:01] One.\n\n[5:00] Two.\n\n[9:00] Thr', rest = '[0:02] Three again.\n\n[10:50] End.'
  const cut = gemini(from => from ? rest : flow(whole, { status: 'incomplete' })), a = await pullNext(s, 'k', FILM, 1200, cut.http, nap); assert.equal(a.until, 540); assert.deepEqual(a.lines.map(l => [l.at, l.text]), [[1, 'One.'], [300, 'Two.']], 'đoạn viết dở thì bỏ, lần sau lấy lại')
  const b = await pullNext(s, 'k', FILM, 1200, cut.http, nap); assert.equal(cut.sent[1].input[0].processing.start_offset, '540s'); assert.equal(b.until, undefined); assert.deepEqual(b.lines.slice(2).map(l => [l.at, l.text]), [[542, 'Three again.'], [1190, 'End.']], 'Gemini đếm phút từ chỗ bắt đầu nghe thì cộng thêm phần đã qua'); assert.ok(b.at > a.at); s.dropScript(FILM)
  const lost = gemini(() => flow(whole, { drop: true })); await assert.rejects(pullNext(s, 'k', FILM, 1200, lost.http, nap), /mạng/); assert.equal(s.script(FILM)!.until, 540); assert.equal(s.script(FILM)!.lines.length, 2)
  s.putScript(FILM, { lines: [{ at: 0, text: 'x' }], at: 1, until: 540 }); assert.deepEqual((await pullNext(s, 'k', FILM, 1200, gemini(() => '[9:02] Three.\n\n[19:50] End.').http, nap)).lines.slice(1).map(l => l.at), [542, 1190], 'đếm từ đầu video thì giữ nguyên'); s.dropScript(FILM); await assert.rejects(pullNext(s, 'k', FILM, 1200, lost.http, nap), /mạng/)
  // Lần sau rớt ngay từ đầu, hoặc máy chủ trả lời lạ: phần đã lưu vẫn nguyên
  const kept = s.script(FILM); for (const r of [() => flow('', { drop: true }), () => new Response('<html>')]) await assert.rejects(pullNext(s, 'k', FILM, 1200, gemini(r).http, nap), AppError); assert.deepEqual(s.script(FILM), kept)
  // Video không có bản chép: lần lấy tiếp cũng phải nghe tiếng, không được tưởng là đã hết lời
  s.dropScript(FILM); const mute = gemini((from, b) => b.input[0].processing.content_layers[0] === 'transcript' ? '[NONE]' : from ? rest : flow(whole, { status: 'incomplete' })); await pullNext(s, 'k', FILM, 1200, mute.http, nap); assert.deepEqual((await pullNext(s, 'k', FILM, 1200, mute.http, nap)).lines.map(l => l.text), ['One.', 'Two.', 'Three again.', 'End.']); assert.deepEqual(layers(mute), ['transcript', 'audio+transcript', 'transcript', 'audio+transcript'])
  // Chỉ mới có một đoạn thì giữ luôn, không lấy lại từ đầu mãi
  s.dropScript(FILM); const one = await pullNext(s, 'k', FILM, 1200, gemini(() => flow('[0:10] ' + 'word '.repeat(100), { status: 'incomplete' })).http, nap); assert.ok(one.lines.length && one.until! > 20); s.close()
})
test('Gemini lấy kịch bản: dừng quá sớm so với độ dài video thì hỏi tiếp phần sau, không còn lời thì thôi', async () => {
  const s = new Store(':memory:'), g = gemini(from => from ? '[NONE]' : '[0:01] Hello there.\n\n[6:00] Bye now.'), a = await pullNext(s, 'k', FILM, 1200, g.http, nap); assert.ok(a.until! >= 360 && a.until! < 370); assert.equal(a.lines.length, 2)
  const b = await pullNext(s, 'k', FILM, 1200, g.http, nap); assert.equal(b.until, undefined); assert.deepEqual(b.lines, a.lines); assert.deepEqual(layers(g), ['transcript', 'transcript', 'audio+transcript'], 'phải nghe tiếng rồi mới kết luận là hết lời')
  s.dropScript(FILM); const c = await pullNext(s, 'k', FILM, 0, gemini(() => '[0:01] Hi.').http, nap); assert.equal(c.until, undefined, 'không rõ độ dài thì tin Gemini'); s.close()
})
test('Gemini lấy kịch bản: bị từ chối giữa chừng thì ghi rõ và đi tiếp, từ chối từ đầu thì báo', async () => {
  const s = new Store(':memory:'), g = gemini(from => from ? '[0:03] Later.' : flow('[0:01] Start here.', { error: { code: 'recitation', message: 'x' } })), a = await pullNext(s, 'k', FILM, 60, g.http, nap)
  assert.equal(a.lines.length, 2); assert.equal(a.lines[1]!.head, true); assert.match(a.lines[1]!.text, /không chép/); assert.ok(a.until! > 30); const b = await pullNext(s, 'k', FILM, 60, g.http, nap); assert.deepEqual(b.lines.map(l => l.text).slice(2), ['Later.']); assert.equal(b.until, undefined); s.dropScript(FILM)
  for (const r of [() => wrong(400, 'safety'), () => flow('', { error: { code: 'recitation', message: 'x' } })]) { await assert.rejects(pullNext(s, 'k', FILM, 60, gemini(r).http, nap), /từ chối/); assert.equal(s.script(FILM), null) } s.close()
})
test('Gemini lấy kịch bản: đọc được nhiều kiểu ghi mốc phút, mốc sai không làm lộn thứ tự', async () => {
  const s = new Store(':memory:'), read = async (text: string, seconds = 1200) => { s.dropScript(FILM); return (await pullNext(s, 'k', FILM, seconds, gemini(() => text).http, nap)).lines }
  assert.deepEqual((await read('**[0:05 - 0:09]** a.\n## (0:10) b.\n0:20 c.\n[0:30]\nd.\n- [1:02:03] e.', 3730)).map(l => [l.at, l.text]), [[5, 'a.'], [10, 'b.'], [20, 'c.'], [30, 'd.'], [3723, 'e.']])
  const odd = await read('[0:10] a.\n\n[99:00] b.\n\n[0:02] c.\n\n[19:00] d.'); assert.deepEqual(odd.map(l => l.text), ['a.', 'b.', 'c.', 'd.']); assert.ok(odd.every((l, i) => !i || l.at >= odd[i - 1]!.at)); assert.equal(odd[3]!.at, 1140)
  // Không có dấu câu thì vẫn chia nhỏ, và mốc của từng câu nằm giữa hai mốc Gemini ghi
  const bare = await read('[0:00] ' + 'từ '.repeat(600) + '\n[2:00] hết', 130); assert.ok(bare.length > 4 && bare.every(l => l.text.length <= 400)); assert.ok(bare.slice(0, -1).every(l => l.at < 120) && bare[3]!.at > 20); assert.equal(bare.at(-1)!.at, 120)
  // Quên ghi mốc phút nhưng rõ ràng là cả bài thì vẫn nhận
  assert.ok((await read('Câu này khá dài đấy nhé. '.repeat(40), 100)).length >= 40)
  // Máy chủ không trả lời dần mà gửi một cục
  s.dropScript(FILM); const lump = gemini(() => new Response(JSON.stringify({ id: 'x', status: 'completed', steps: [{ type: 'thought', signature: 'a' }, { type: 'model_output', content: [{ type: 'text', text: '[0:01] ok.' }] }] }))); assert.equal((await pullNext(s, 'k', FILM, 5, lump.http, nap)).lines[0]!.text, 'ok.'); s.close()
})
test('Gemini lấy kịch bản: lỗi key, hết lượt thì báo ngay; đang bận thì đợi rồi thử lại', async () => {
  const s = new Store(':memory:')
  for (const [status, code, message, want, times] of [[401, 'authentication', 'x', /key Gemini/, 1], [400, 'invalid_argument', 'API key not valid', /key Gemini/, 1], [403, 'permission_denied', 'x', /key Gemini/, 1], [402, 'payment_required', 'x', /hết tiền/, 1], [429, 'quota_exceeded', 'x', /Google mở lại lúc/, 1], [404, 'model_not_found', 'x', /Gemini/, 1]] as const) {
    const e = gemini(() => wrong(status, code, message)); await assert.rejects(pullNext(s, 'khoa-bi-mat', FILM, 60, e.http, nap), want, code); assert.equal(e.sent.length, times, code)
  }
  await assert.rejects(pullNext(s, 'k', FILM, 60, (async () => { throw new TypeError('net::ERR') }) as typeof fetch, nap), /Kiểm tra mạng/)
  const waits: number[] = [], wait = async (n: number) => { waits.push(n) }, g = gemini((_f, _b, turn) => turn === 1 ? wrong(429, 'rate_limit_exceeded') : turn === 2 ? flow('', { error: { code: 'gateway_timeout', message: 'x' } }) : '[0:01] ok.')
  assert.equal((await pullNext(s, 'k', FILM, 5, g.http, { ...nap, wait })).lines.length, 1); assert.equal(waits.length, 2); assert.ok(waits[1]! > waits[0]!); assert.deepEqual(layers(g), ['transcript', 'transcript', 'transcript']); s.dropScript(FILM)
  const busy = gemini(() => wrong(503, 'service_unavailable')); await assert.rejects(pullNext(s, 'k', FILM, 60, busy.http, nap), /đang bận/); assert.equal(busy.sent.length, 3); s.close()
})
test('Gemini lấy kịch bản: người dùng dán kịch bản trong lúc app đang lấy thì giữ bản đã dán', async () => {
  const s = new Store(':memory:'), mine = { lines: [{ at: 0, text: 'của tôi' }], at: 9 }, g = gemini(() => { s.putScript(FILM, mine); return '[0:01] x.' })
  await assert.rejects(pullNext(s, 'k', FILM, 60, g.http, nap), /đã đổi/); assert.deepEqual(s.script(FILM), mine)
  // Kịch bản đã đủ, hoặc do người dùng dán: không hỏi Gemini nữa
  assert.deepEqual(await pullNext(s, 'k', FILM, 60, g.http, nap), mine); assert.equal(g.sent.length, 1)
  // Phần đang lấy dở đi theo bản sao lưu, và dán đè thì hết dở
  s.putScript(FILM, { ...mine, until: 600 }); assert.equal(s.script(FILM)!.until, 600); const b = own(s); assert.equal(b.scripts![0]!.until, 600)
  const file = (x: object) => unpack(JSON.stringify({ app: 'timngach', format: 1, at: T0, real: x, sample: null, shared: {} })).real!; assert.equal(file(b).scripts![0]!.until, 600); assert.equal('until' in file({ scripts: [{ video: FILM, lines: mine.lines, at: 1, until: -4 }] }).scripts![0]!, false)
  s.replaceOwn(file(b), T0); assert.equal(s.script(FILM)!.until, 600); s.putScript(FILM, mine); assert.deepEqual(s.script(FILM), mine); s.putScript(FILM, { ...mine, until: 600 }); s.dropScript(FILM); s.putScript(FILM, mine); assert.deepEqual(s.script(FILM), mine); s.close()
})
test('Gemini: đọc được lỗi đúng kiểu máy chủ thật của Google trả về, bọc trong một danh sách', async () => {
  const s = new Store(':memory:'), real = (status: number, name: string, message: string, details: object[] = []) => gemini(() => new Response(JSON.stringify([{ error: { code: status, message, status: name, details } }]), { status })), ask = (g: ReturnType<typeof gemini>) => pullNext(s, 'khoa-bi-mat', FILM, 60, g.http, nap)
  const key = real(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.'); await assert.rejects(ask(key), /không nhận key Gemini/); assert.equal(key.sent.length, 1)
  const day = real(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota', [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }]); await assert.rejects(ask(day), /hết lượt của hôm nay\. Google mở lại lúc/); assert.equal(day.sent.length, 1)
  const minute = real(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota', [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }]); await assert.rejects(ask(minute), /đang bận/); assert.equal(minute.sent.length, 3); s.close()
})
test('dịch kịch bản bằng Gemini: chỉ gửi chữ, không tính tiền, phần lớn hơn, bận thì đợi', async () => {
  const s = new Store(':memory:'), lines = Array.from({ length: 100 }, (_, i) => ({ at: i, text: `c${i} ` + 'x'.repeat(130) })); s.putScript(FILM, { lines, at: 5 }); const bodies: any[] = []; let first = true
  const http = (async (_u: any, o: any) => { const b = JSON.parse(o.body); bodies.push(b); if (first) { first = false; return wrong(503, 'service_unavailable') } const ask = JSON.parse(/<kich_ban>\n(.*)\n<\/kich_ban>/s.exec(b.input[0].text)![1]!) as { n: number }[]
    return new Response(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ lines: ask.map(l => ({ n: l.n, vi: `dịch ${l.n}` })) }) }] }] })) }) as typeof fetch
  const r = await translateNext(s, askGemini('khoa-bi-mat', http, nap.wait), FILM); assert.equal(r.usd, 0); assert.equal(r.error, undefined); assert.ok(s.script(FILM)!.lines.every((l, i) => l.vi === `dịch ${i}`), 'một lượt ba phần phải đủ 13.000 ký tự'); assert.equal(bodies.length, 3)
  assert.ok(bodies.every(b => b.input.length === 1 && b.input[0].type === 'text' && b.stream === true && b.store === false && b.response_format.schema.properties.lines && !JSON.stringify(b).includes('additionalProperties') && !JSON.stringify(b).includes('khoa-bi-mat') && !JSON.stringify(b).includes(FILM)))
  s.putScript(FILM, { lines: lines.slice(0, 2), at: 6 }); await assert.rejects(translateNext(s, askGemini('k', (async () => wrong(400, 'safety')) as typeof fetch, nap.wait), FILM), /không dịch được/); await assert.rejects(translateNext(s, askGemini('k', (async () => wrong(401, 'x')) as typeof fetch, nap.wait), FILM), /key Gemini/); s.close()
})
test('Gemini: thử key bằng một lệnh nhẹ, không gửi gì khác', async () => {
  const asked: [string, any][] = [], ok = (async (u: any, o: any) => { asked.push([String(u), o]); return new Response('{"models":[]}') }) as typeof fetch
  await checkGemini('khoa-moi', ok); assert.match(asked[0]![0], /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\?pageSize=1$/); assert.equal(asked[0]![1].headers['x-goog-api-key'], 'khoa-moi'); assert.equal(asked[0]![1].body, undefined)
  await assert.rejects(checkGemini('k', (async () => wrong(401, 'authentication')) as typeof fetch), /một phút/); await assert.rejects(checkGemini('khoa-bi-mat', (async () => new Response(JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid. Please pass a valid API key.' } }), { status: 400 })) as typeof fetch), /key Gemini/)
})

test('kịch bản kiểu đoạn văn: ngắt ở cuối câu, đủ câu và đúng thứ tự', () => {
  const l = (text: string, more: object = {}) => ({ at: 0, text, ...more }), size = (b: { lines: { text: string }[] }) => b.lines.reduce((a, x) => a + x.text.length, 0)
  const half = Array.from({ length: 60 }, (_, i) => l('x'.repeat(98) + (i % 2 ? 'x.' : ' y'))), a = paragraphs(half)
  assert.ok(a.length > 4); assert.deepEqual(a.flatMap(b => b.lines), half); assert.ok(a.every(b => half[b.from] === b.lines[0])); assert.ok(a.every(b => b.lines.at(-1)!.text.endsWith('.')), 'không ngắt giữa câu'); assert.ok(a.slice(0, -1).every(b => size(b) >= 600 && size(b) <= 1000))
  // Kịch bản dán từ YouTube không có dấu câu: vẫn chia đoạn theo độ dài
  const bare = Array.from({ length: 60 }, () => l('x'.repeat(100))), b = paragraphs(bare); assert.ok(b.length >= 6 && b.every(x => size(x) <= 1000)); assert.deepEqual(paragraphs([]), [])
  // Tên phân cảnh đứng riêng một dòng
  assert.deepEqual(paragraphs([l('A.'), l('Phần hai', { head: true }), l('B.'), l('C.')]).map(x => [x.from, x.head ?? false, x.lines.length]), [[0, false, 1], [1, true, 1], [2, false, 2]])
})
test('kịch bản kiểu đoạn văn: theo chỗ Gemini ngắt ý, trừ khi giữa câu hoặc đoạn quá ngắn', () => {
  const l = (n: number, end: string, p?: true) => ({ at: 0, text: 'x'.repeat(n) + end, ...(p && { p }) })
  assert.deepEqual(paragraphs([l(300, '.', true), l(300, '?”', true), l(300, ' và', true), l(300, '.', true), l(30, '.', true), l(300, '.', true)]).map(b => b.lines.length), [1, 1, 2, 2])
  assert.equal(paragraphs([l(300, '.', true), ...Array.from({ length: 9 }, () => l(99, '.'))]).length, 1, 'có dấu ngắt của Gemini thì không tự cắt thêm khi đoạn còn vừa'); assert.ok(paragraphs([l(10, '.', true), ...Array.from({ length: 60 }, () => l(99, '.'))]).length > 1, 'Gemini quên ngắt thì app vẫn chia')
})
test('kịch bản kiểu đoạn văn: ghép thành bài để sao chép, có cả bản dịch', () => {
  const s = [{ at: 0, text: 'Mở đầu', head: true as const }, { at: 1, text: 'One two.', vi: 'Một hai.' }, { at: 2, text: 'Three', vi: 'Ba' }, { at: 3, text: 'Next', head: true as const, vi: 'Phần sau' }, { at: 4, text: 'four.' }]
  assert.equal(prose(s, ''), 'Mở đầu\n\nOne two. Three\n\nNext\n\nfour.'); assert.equal(prose(s, 'vi'), 'Mở đầu\n\nMột hai. Ba\n\nPhần sau\n\nfour.')
  assert.equal(prose([{ at: 0, text: '昔々、' }, { at: 1, text: '山の中に。' }, { at: 2, text: 'OK' }], ''), '昔々、山の中に。 OK', 'chữ Nhật, Trung không chèn dấu cách')
})
test('hiệu ứng chuyển động: mặc định bật, tắt thì nhớ là tắt', () => { assert.equal(cleanPrefs({}).motion, true); assert.equal(cleanPrefs({ motion: false }).motion, false); assert.equal(cleanPrefs({ motion: 'x' }).motion, true) })
test('hiệu ứng chuyển động: luật tắt phủ hết các phần vẽ riêng của trình duyệt', () => {
  const off = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => sel!.includes('[data-still]')), covers = off.map(([, sel]) => sel).join(',')
  assert.ok(off.length > 0 && off.every(([, , body]) => body!.includes('transition:none!important') && body!.includes('animation:none!important')))
  for (const part of new Set([...css.matchAll(/::?(before|after|backdrop|picker\(select\)|details-content)[^{}]*\{[^{}]*(?:transition|animation):/g)].map(m => m[1]!))) assert.ok(covers.includes(part), part)
})
test('kiểu xem kịch bản: nhớ lựa chọn, mặc định là đoạn văn', () => { assert.equal(cleanPrefs({}).script, 'doan'); assert.equal(cleanPrefs({ script: 'phut' }).script, 'phut'); assert.equal(cleanPrefs({ script: 'lạ' }).script, 'doan') })
test('đã xem: nhớ video đã mở, bỏ dấu được, quá một năm thì tự quên', () => {
  const { store } = setup(); store.see('a', true, T0); store.see('b', true, T0 + DAY); store.see('a', true, T0 + 2 * DAY); assert.deepEqual(store.seen(), ['a', 'b'])
  store.see('b', false, T0); assert.deepEqual(store.seen(), ['a'])
  store.purge(T0 + 40 * DAY); assert.deepEqual(store.seen(), ['a'], 'dấu do người dùng tạo ra, không theo hạn 30 ngày của số liệu YouTube')
  store.purge(T0 + 400 * DAY); assert.deepEqual(store.seen(), [])
})
test('đã lưu: biết video và kênh đang nằm ở những ngách nào', () => {
  const { store } = setup(), a = store.createNiche('Lịch sử', T0), b = store.createNiche('Bí ẩn', T0)
  store.addItem(a.id, 'video', 'v1'); store.addItem(b.id, 'video', 'v1'); store.addItem(b.id, 'channel', 'v1')
  assert.deepEqual(store.saved(), { 'video:v1': ['Lịch sử', 'Bí ẩn'], 'channel:v1': ['Bí ẩn'] })
  store.saveNiche({ ...a, name: 'Lịch sử La Mã' }); store.deleteNiche(b.id); assert.deepEqual(store.saved(), { 'video:v1': ['Lịch sử La Mã'] })
})
test('tìm gần đây: mới nhất đứng trước, không trùng, chỉ giữ 8 lần, bỏ được từng lần', () => {
  const { store } = setup(); store.putRecent(q({ US: 'rome', JP: 'ローマ' }), T0); store.putRecent(q({ US: 'space' }), T0 + 1)
  store.putRecent(q({ JP: 'ローマ', US: ' Rome ' }), T0 + 2); assert.deepEqual(store.recents().map(r => [Object.keys(r.query.terms).sort().join(), r.at - T0]), [['JP,US', 2], ['US', 1]], 'khác chữ hoa, khoảng trắng hay thứ tự nước vẫn là một lần tìm')
  store.putRecent(q({ US: 'space' }, { days: 7 }), T0 + 3); assert.equal(store.recents().length, 3, 'khác khoảng ngày là lần tìm khác')
  for (let i = 0; i < 10; i++) store.putRecent(q({ US: 'x' + i }), T0 + 10 + i); assert.equal(store.recents().length, 8); assert.equal(store.recents()[0]!.query.terms.US, 'x9')
  store.dropRecent(q({ US: 'X9' })); assert.equal(store.recents().length, 7); assert.equal(store.recents()[0]!.query.terms.US, 'x8')
})
test('quét nhiều nước: báo đang ở nước thứ mấy, nước có sẵn trong máy thì không báo', async () => {
  const { svc } = setup(), said: unknown[] = [], go = (x: Query) => svc.scan(x, undefined, undefined, undefined, s => said.push(s && `${s.country} ${s.at}/${s.of}`))
  await go(q({ US: 'x' })); assert.deepEqual(said.splice(0), ['US 1/1', null], 'null: tìm xong, đang đọc số của từng video')
  await go(q({ US: 'x', JP: 'y', VN: 'z' }, { durations: ['medium', 'long'] })); assert.deepEqual(said, ['US 1/3', 'JP 2/3', 'VN 3/3', null], 'mỗi nước báo một lần dù quét hai độ dài')
})
test('hoàn tác xóa ngách: mẫu, thứ tự mẫu, mốc báo, số lần trước và video đã thấy đều y như cũ', () => {
  const { store } = setup(), a = store.createNiche('Lịch sử', T0), b = store.createNiche('Bí ẩn', T0); store.saveNiche({ ...a, notes: 'ghi chú dài', ratings: { doben: 4 } })
  for (const [n, k, r] of [[a, 'video', 'v3'], [a, 'channel', 'c1'], [b, 'video', 'v3'], [a, 'video', 'v1']] as const) store.addItem(n.id, k, r)
  store.addAlert('channel', 'c1', 'subs', 100); store.addAlert('video', 'v3', 'views', 500); store.fireAlert(2, T0); store.setPrev('channel', 'c1', 40, T0 - DAY)
  store.spot([{ scope: 'ngach:' + a.id, id: 'v3', first: 0 }, { scope: 'ngach:' + a.id, id: 'v9', first: T0 }], T0); store.look('ngach:' + a.id, T0)
  const shot = () => [store.niches(), store.items(a.id), store.items(b.id), store.allAlerts(), store.spots('ngach:' + a.id, -1), store.lookedAt('ngach:' + a.id)], was = shot()
  const back = store.deleteNiche(a.id); assert.equal(store.niche(a.id), null); assert.deepEqual(store.allAlerts().map(x => x.ref), ['v3'], 'v3 còn ở ngách kia nên mốc của nó vẫn còn'); assert.equal(store.known('ngach:' + a.id).size, 0)
  back(); assert.deepEqual(shot(), was); back(); assert.deepEqual(shot(), was, 'gọi hai lần cũng không nhân đôi')
})
test('hoàn tác bỏ mẫu: về đúng chỗ cũ, không đụng tới mẫu mới thêm sau đó', () => {
  const { store } = setup(), n = store.createNiche('Lịch sử', T0), refs = () => store.items(n.id).map(i => i.ref); for (const r of ['v1', 'v2', 'v3']) store.addItem(n.id, 'video', r); store.addAlert('video', 'v2', 'views', 9)
  const back = store.removeItem(n.id, 'video', 'v2'); assert.deepEqual(refs(), ['v1', 'v3']); assert.equal(store.allAlerts().length, 0); back(); assert.deepEqual(refs(), ['v1', 'v2', 'v3']); assert.equal(store.alerts('video', 'v2')[0]!.target, 9)
  const last = store.removeItem(n.id, 'video', 'v3'); store.addItem(n.id, 'video', 'v4'); last(); assert.deepEqual(refs().sort(), ['v1', 'v2', 'v3', 'v4'], 'mẫu mới chiếm chỗ cũ thì mẫu lấy lại vẫn không mất')
  const again = store.removeItem(n.id, 'video', 'v1'); store.addItem(n.id, 'video', 'v1'); again(); assert.equal(refs().length, 4, 'đã tự lưu lại rồi thì không nhân đôi')
  const lost = store.removeItem(n.id, 'video', 'v1'); store.deleteNiche(n.id); assert.throws(lost, /Ngách này đã bị xóa/); assert.equal(store.links().length, 0)
})
test('hoàn tác xóa ý tưởng: đủ ghi chú, video mẫu và ngách', () => {
  const { store } = setup(), x = store.addIdea({ title: 'La Mã', stage: 'dung', notes: 'dàn ý', niche: 3, refs: ['v1', 'v2'], createdAt: T0, updatedAt: T0 }), was = store.ideas()
  const back = store.deleteIdea(x.id); assert.equal(store.ideas().length, 0); store.addIdea({ title: 'Khác', stage: 'ytuong', notes: '', niche: null, refs: [], createdAt: T0, updatedAt: T0 - 1 }); back(); assert.deepEqual(store.ideas().filter(i => i.id === x.id), was); assert.equal(store.ideas().length, 2)
})
test('lưu nhiều mục một lúc: chỉ đếm mục mới, giữ thứ tự, hoàn tác không đụng tới mục có sẵn', () => {
  const { store } = setup(), n = store.createNiche('Lịch sử', T0), refs = () => store.items(n.id).map(i => i.ref); store.addItem(n.id, 'video', 'v2'); store.addAlert('video', 'v2', 'views', 9)
  const r = store.addItems(n.id, 'video', ['v3', 'v2', 'v1', 'v3']); assert.equal(r.added, 2); assert.deepEqual(refs(), ['v2', 'v3', 'v1'])
  store.addAlert('video', 'v3', 'views', 5); r.back(); assert.deepEqual(refs(), ['v2']); assert.deepEqual(store.allAlerts().map(a => a.ref), ['v2'])
  assert.equal(store.addItems(n.id, 'video', ['v2']).added, 0)
})
test('chọn cả dãy: lấy mọi mục nằm giữa hai lần bấm, theo thứ tự đang hiện', () => {
  const l = ['a', 'b', 'c', 'd', 'b']; assert.deepEqual(span(l, 'b', 'd'), ['b', 'c', 'd']); assert.deepEqual(span(l, 'd', 'b'), ['b', 'c', 'd']); assert.deepEqual(span(l, 'a', 'a'), ['a'])
  assert.deepEqual(span(l, 'x', 'c'), ['c'], 'mục bấm lần trước đã bị lọc mất thì chỉ chọn mục vừa bấm'); assert.deepEqual(span(l, null, 'c'), ['c'])
})
test('trang Chấm điểm tự động đã dời vào Cài đặt: lựa chọn cũ trỏ tới nó thì về mặc định', () => {
  const p = cleanPrefs({ start: 'khoa', hidden: ['khoa', 'nuoc'] }); assert.equal(p.start, 'danhcho'); assert.deepEqual(p.hidden, ['nuoc'])
})
test('kênh vừa soi: mới nhất đứng trước, không trùng, chỉ giữ 12 kênh, bỏ được từng kênh, hết số liệu thì không hiện', () => {
  const { store } = setup(), put = (id: string, at = T0) => store.putChannel({ ...ch(id), fetchedAt: at }), ids = () => store.peeks().map(c => c.id)
  assert.deepEqual(ids(), []); for (const i of ['a', 'b', 'c']) { put(i); store.peek(i) } assert.deepEqual(ids(), ['c', 'b', 'a']); store.peek('a'); assert.deepEqual(ids(), ['a', 'c', 'b'])
  store.dropPeek('c'); assert.deepEqual(ids(), ['a', 'b']); for (let i = 0; i < 16; i++) { put('x' + i); store.peek('x' + i) } assert.equal(ids().length, 12); assert.equal(ids()[0], 'x15')
  put('x15', T0 + 20 * DAY); store.purge(T0 + 31 * DAY); assert.deepEqual(ids(), ['x15'], 'số liệu quá 30 ngày đã xóa thì kênh đó không hiện')
})
test('ô Đi nhanh: đủ mọi chữ, không cần dấu, tên bắt đầu bằng chữ đã gõ đứng trước', () => {
  const l = ['Tìm ngách', 'Từ khóa', 'Ngách đã lưu', 'Dành cho bạn', 'Lịch sử La Mã'].map(text => ({ text })), find = (s: string) => byName(l, s).map(x => x.text)
  assert.deepEqual(find('ngach'), ['Ngách đã lưu', 'Tìm ngách']); assert.deepEqual(find('  LA  mã '), ['Lịch sử La Mã']); assert.deepEqual(find('ma'), ['Lịch sử La Mã']); assert.deepEqual(find('xyz'), [])
  assert.deepEqual(find('T'), ['Tìm ngách', 'Từ khóa', 'Ngách đã lưu', 'Lịch sử La Mã'].filter(x => /t/i.test(x))); assert.equal(find('').length, 5)
})
test('biểu tượng: mỗi mục trong menu một hình riêng, không trùng hình của số view hay độ dài', () => {
  const lib = readFileSync(new URL('../src/ui/lib.tsx', import.meta.url), 'utf8'), code = Object.fromEntries([.../const ICONS = \{([^}]*)\}/.exec(lib)![1]!.matchAll(/(\w+): (0x\w+)/g)].map(m => [m[1]!, m[2]!]))
  const pages: string[] = [...PAGES], used = [...pages, 'mat', 'gio', 'lich']; assert.ok(pages.length >= 12); assert.ok(!pages.includes('khoa'))
  for (const k of used) assert.ok(code[k], `thiếu hình ${k}`); assert.equal(new Set(used.map(k => code[k])).size, used.length, used.map(k => `${k} ${code[k]}`).join(', '))
})
/** Nút hành động nào cũng có biểu tượng đứng trước chữ. Link chữ, tên kênh, thẻ chọn và ô bật tắt thì không tính. */
test('giao diện: tên lớp slim chỉ dành cho menu trái', () => {
  // #root:has(.slim) thu menu trái lại, nên phần tử khác mà mang tên này thì menu co theo
  const dir = new URL('../src/ui/', import.meta.url), used = readdirSync(dir).filter(f => f.endsWith('.tsx') && f !== 'index.tsx' && /className="(?:[^"]* )?slim[ "]/.test(readFileSync(new URL(f, dir), 'utf8')))
  assert.deepEqual(used, [])
})
test('giao diện: nút hành động nào cũng có biểu tượng', () => {
  const dir = new URL('../src/ui/', import.meta.url), bare = readdirSync(dir).filter(f => f.endsWith('.tsx')).flatMap(f => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/<button\b(?:(?!<\/button>)[\s\S])*<\/button>/g)].map(m => m[0]).filter(b => !/className="(text|asbtn|title|chan)\b|aria-pressed/.test(b) && !b.includes('<Icon') && />\{[^<]*\btr[(`][^<]*<\/button>$/.test(b)).map(b => `${f}: ${b.slice(-90)}`))
  assert.deepEqual(bare, [])
})
test('thử key YouTube lúc nhập: key sai thì chỉ cách sửa ngay tại ô nhập, không bảo đi tìm trong Cài đặt', async () => {
  const api = (reason: string) => new YouTubeApi('x', (async () => new Response(JSON.stringify({ error: { message: 'x', details: [{ reason }] } }), { status: 400 })) as unknown as typeof fetch)
  await assert.rejects(api('API_KEY_INVALID').check(), (e: any) => e.code === 'key' && /YouTube không nhận API key này/.test(e.message) && !/Cài đặt/.test(e.message)); await assert.rejects(api('SERVICE_DISABLED').check(), /chưa bật "YouTube Data API v3"/); await assert.rejects(api('API_KEY_INVALID').categories('US'), /trong Cài đặt/)
  await new YouTubeApi('x', (async () => new Response('{"items":[]}')) as unknown as typeof fetch).check()
})
/** Tên lớp cố ý dùng chung ở nhiều file giao diện. Thêm tên vào đây tức là đã xem kiểu dáng của nó ở mọi nơi đang dùng. */
const SHARED = '? aideas switch kcards kpane acts aibox aibox-body alone asbtn ask askbar ava back bad bar blank block cards cat chan chcards check chips chosen clock danger done dots empty facts field filters flat found gap ghost go grow head hit hot inline join jumpto kept keys lines live mapbar menu models more move muted name new noimg note num on only opt-body opt-text outside over own part part-head parts phrase pic pick picked picker primary prose q-help q-mark q-under q-words quiet r rowacts scan scroll seekin seen side signs slips soft soft-text sort source-note spin split split-head sr steps strong swap t tabs text tile title tool typing vid warn where who why wide wordrow wrong'.split(' ')
test('phông và cỡ chữ: có mặc định, giá trị lạ thì về mặc định, tên phông không chèn được gì vào kiểu dáng', () => {
  const d = cleanPrefs({}); assert.deepEqual([d.font, d.fontSize], ['', 14]); assert.ok(FONT_SIZES.includes(14)); assert.ok(FONT_SIZES.every((n, i) => !i || n > FONT_SIZES[i - 1]!))
  for (const bad of [99, '16', null, 14.5]) assert.equal(cleanPrefs({ fontSize: bad }).fontSize, 14); for (const n of FONT_SIZES) assert.equal(cleanPrefs({ fontSize: n }).fontSize, n)
  assert.equal(cleanPrefs({ font: '  Be Vietnam Pro ' }).font, 'Be Vietnam Pro'); assert.equal(cleanPrefs({ font: 5 }).font, ''); assert.equal(cleanPrefs({ font: 'SF Pro Display' }).font, '', 'chọn đúng phông mặc định thì cũng là để mặc định'); assert.equal(cleanPrefs({ font: 'Segoe UI' }).font, 'Segoe UI'); assert.doesNotMatch(cleanPrefs({ font: 'a"; } body { x\\y\n' }).font, /["\\;{}\n]/); assert.ok(cleanPrefs({ font: 'x'.repeat(500) }).font.length <= 100)
})
test('đề xuất cài phông: chỉ khi máy Windows chưa có phông mặc định, chưa nhắc lần nào và đang để phông mặc định', () => {
  const need = { font: '', has: false, mac: false, told: false }; assert.equal(offerFont(need), true)
  for (const x of [{ has: true }, { mac: true }, { told: true }, { font: 'Verdana' }]) assert.equal(offerFont({ ...need, ...x }), false, JSON.stringify(x))
})
test('link viết thẳng trong giao diện đều mở được: tên miền phải nằm trong LINKS', () => {
  const list = /const LINKS = \[([^\]]+)/.exec(readFileSync('src/main/main.ts', 'utf8'))![1]!, bad: string[] = []
  for (const f of readdirSync('src/ui').filter(f => f.endsWith('.tsx'))) for (const [, host] of readFileSync('src/ui/' + f, 'utf8').matchAll(/(?:href="|web\(['`])https:\/\/([^/"'`$]+)/g)) if (!list.includes(`'${host}'`) && !host!.endsWith('wikipedia.org')) bad.push(f + ': ' + host)
  assert.deepEqual(bad, [])
})
test('cỡ chữ lớn thì cửa sổ nhỏ nhất rộng ra theo, nhưng không quá màn hình', () => {
  const big = { x: 0, y: 0, width: 1920, height: 1040 }, lap = { x: 0, y: 0, width: 1366, height: 728 }
  assert.deepEqual(least(14, big), { width: 900, height: 600 }); assert.deepEqual(least(12, big), { width: 900, height: 600 }, 'chữ nhỏ không thu cửa sổ nhỏ hơn mức cũ'); assert.deepEqual(least(18, big), { width: 1157, height: 771 }); assert.deepEqual(least(18, lap), { width: 1157, height: 728 })
  const all = css.replace(/\/\*[^]*?\*\//g, '').match(/font:[^;}]*"Segoe UI[^;}]*/g)!; assert.ok(all.length >= 4); for (const f of all) assert.match(f, /var\(--font,"SF Pro Display",-apple-system,"Segoe UI Variable/, 'chữ của app phải theo phông người dùng chọn, rồi tới SF Pro Display, máy không có thì Segoe UI: ' + f)
})
test('kiểu dáng: tên lớp mới không trùng với tên trang khác đang dùng, để sửa trang này không làm lệch trang kia', () => {
  const where = new Map<string, Set<string>>(); for (const f of readdirSync('src/ui').filter(f => f.endsWith('.tsx'))) for (const m of readFileSync(`src/ui/${f}`, 'utf8').matchAll(/className=(?:"([^"]*)"|\{([^{}]*)\})/g)) for (const w of (m[1] ?? [...m[2]!.matchAll(/(?<![=!]= )'([^']*)'/g)].map(x => x[1]).join(' ')).split(/\s+/).filter(Boolean)) where.set(w, (where.get(w) ?? new Set()).add(f))
  assert.deepEqual([...where].filter(([w, s]) => s.size > 1 && !SHARED.includes(w)).map(([w, s]) => `.${w} ở ${[...s].join(', ')}`), [], 'đổi tên lớp, hoặc thêm vào SHARED nếu cố ý dùng chung')
})
