import { test } from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { DAY, Store } from '../src/core/db.ts'
import { QuotaMeter, pacificDay, nextReset } from '../src/core/quota.ts'
import { YouTubeApi, seconds, toChannel, type YouTube } from '../src/core/youtube.ts'
import { Service, parseChannelLink } from '../src/core/service.ts'
import { applyFilter, sortRows } from '../src/core/filters.ts'
import { ownIncome, ownScore, PRESETS } from '../src/core/review.ts'
import { runDaily } from '../src/core/monitor.ts'
import { rowsToExcel, nichesToExcel, nicheToHtml } from '../src/core/export.ts'
import { aiPrompt } from '../src/core/ai.ts'
import { SampleYouTube } from '../src/core/sample.ts'
import { AppError, type Channel, type Query, type Row, type Video } from '../src/core/types.ts'

const T0 = Date.parse('2026-12-29T20:00:00Z')
const vid = (id: string, o: Partial<Video> = {}): Video => ({ id, channelId: 'c1', channelTitle: 'Kênh', title: 'T ' + id, publishedAt: '2026-12-01T00:00:00Z', durationSec: 600, views: 100, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: T0, ...o })
const ch = (id: string, o: Partial<Channel> = {}): Channel => ({ id, title: 'Kênh ' + id, handle: '', createdAt: '2026-01-01T00:00:00Z', subs: 50, totalViews: 1, videoCount: 1, uploads: 'UU', thumb: '', fetchedAt: T0, ...o })
class Fake implements YouTube {
  now = T0; searches: string[] = []; failAt = ''; gone = new Set<string>(); views = 100; subs: number | null = 50
  async search(a: any) { if (a.region === this.failAt) throw new AppError('quota', 'hết lượt'); this.searches.push(a.region + a.duration); return ['v' + a.region, 'shared'] }
  async videos(ids: string[]) { return ids.filter(i => !this.gone.has(i)).map(i => vid(i, { views: this.views, fetchedAt: this.now })) }
  async channels(ids: string[]) { return ids.filter(i => !this.gone.has(i)).map(i => ch(i, { subs: this.subs, fetchedAt: this.now })) }
  async findChannel() { return ch('c1') }
  async uploads() { return ['a', 'b'] }
  async popular() { return [vid('p')] }
  async categories() { return [] }
}
const setup = () => { const store = new Store(':memory:'), yt = new Fake(); return { store, yt, svc: new Service(store, yt, () => yt.now) } }
const q = (terms: Record<string, string>, o: Partial<Query> = {}): Query => ({ terms, days: 30, durations: ['medium'], order: 'viewCount', ...o })
const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch

test('hạn mức đặt lại theo nửa đêm giờ Thái Bình Dương, kể cả ngày đổi giờ', () => {
  assert.equal(pacificDay(Date.parse('2026-12-29T07:59:00Z')), '2026-12-28')
  assert.equal(pacificDay(Date.parse('2026-12-29T08:00:00Z')), '2026-12-29')
  assert.ok(Math.abs(nextReset(T0) - Date.parse('2026-12-30T08:00:00Z')) <= 1000)
  assert.ok(Math.abs(nextReset(Date.parse('2026-11-01T07:30:00Z')) - Date.parse('2026-11-02T08:00:00Z')) <= 1000)
})
test('chặn lượt tìm thứ 101 trước khi gọi mạng', async () => {
  const s = new Store(':memory:'), m = new QuotaMeter(s, () => T0); let calls = 0
  const api = new YouTubeApi('K', m, (async () => { calls++; return new Response('{"items":[]}') }) as typeof fetch, () => T0)
  const a = { q: 'x', region: 'US', lang: 'en', days: 7, duration: 'medium' as const, order: 'date' as const }
  for (let i = 0; i < 100; i++) await api.search(a)
  await assert.rejects(api.search(a), (e: AppError) => e.code === 'quota')
  assert.equal(calls, 100); assert.equal(m.read().units, 0)
})
test('key đi trong header, không nằm trong URL hay thông báo lỗi', async () => {
  const m = new QuotaMeter(new Store(':memory:'), () => T0); let url = '', head = ''
  const api = new YouTubeApi('BIMAT', m, (async (u: any, o: any) => { url = String(u); head = o.headers['X-goog-api-key']; return new Response(JSON.stringify({ error: { message: 'BIMAT', details: [{ reason: 'API_KEY_INVALID' }] } }), { status: 400 }) }) as typeof fetch)
  await assert.rejects(api.videos(['a']), (e: AppError) => e.code === 'key' && !e.message.includes('BIMAT'))
  assert.ok(!url.includes('BIMAT')); assert.equal(head, 'BIMAT')
})
test('phân biệt hết lượt, chưa bật API và mất mạng', async () => {
  const mk = (f: typeof fetch) => new YouTubeApi('K', new QuotaMeter(new Store(':memory:'), () => T0), f)
  await assert.rejects(mk(reply(403, { error: { errors: [{ reason: 'quotaExceeded' }] } })).videos(['a']), (e: AppError) => e.code === 'quota')
  await assert.rejects(mk(reply(403, { error: { errors: [{ reason: 'accessNotConfigured' }] } })).videos(['a']), /chưa bật/)
  await assert.rejects(mk((async () => { throw new TypeError('x') }) as typeof fetch).videos(['a']), (e: AppError) => e.code === 'network')
})
test('sub ẩn là null; đọc đúng độ dài video', () => {
  assert.equal(toChannel({ id: 'x', statistics: { hiddenSubscriberCount: true, subscriberCount: '0' } }, T0).subs, null)
  assert.equal(seconds('PT1H2M3S'), 3723); assert.equal(seconds('P1DT1S'), 86401); assert.equal(seconds('P0D'), 0)
})
test('báo đúng số lượt và dùng lại kết quả trong 24 giờ', async () => {
  const { yt, svc } = setup(), x = q({ US: 'history', JP: '歴史', ZZ: 'sai', DE: ' ' }, { durations: ['medium', 'long'] })
  assert.equal(svc.cost(x), 4)
  const r = await svc.scan(x); assert.equal(yt.searches.length, 4); assert.equal(r.rows.length, 4)
  assert.equal(svc.cost(x), 0); await svc.scan(x); assert.equal(yt.searches.length, 4)
  yt.now += DAY + 1; assert.equal(svc.cost(x), 4)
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
  store.putVideo(vid('v')); store.putChannel(ch('c')); store.addItem(n.id, 'video', 'v'); store.setPrev('video', 'v', 1, T0); store.putSearch('k', ['v'], T0)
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
