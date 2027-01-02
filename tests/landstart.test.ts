import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { askTopics, type Hint } from '../src/core/landai.ts'
import { cleanSeen, homeLand, hotHere, ideaOf, leanSaid, marketRanks, marketText, standing, ownLands, ownLevel, pastLooks, putSeen, type Seen, withAi } from '../src/core/landstart.ts'
import { type Picked, worthy } from '../src/core/lands.ts'
import type { Rise } from '../src/core/rising.ts'
import type { Niche, Query, Recent } from '../src/core/types.ts'
import { type Known, Wiki } from '../src/core/wiki.ts'

const known = (title: string, about: string, at: string[], x: Partial<Known> = {}): Known => ({ title, names: { en: `${title} EN` }, about: { en: about }, at: Object.fromEntries(at.map(l => [l, `${title} ${l}`])), ...x })
const rise = (title: string, times = 2): Rise & { about: string } => ({ title, views: 1000, times, least: false, about: '' }), WIDE = ['en', 'de', 'ja', 'fr']

test('Wikidata: một lượt hỏi ra tên, lời giải thích và các thứ tiếng có bài', async () => {
  const urls: string[] = [], body = { entities: { Q1: { labels: { vi: { value: 'Nước Nhật' }, en: { value: 'Japan' } }, descriptions: { en: { value: 'island country' } }, sitelinks: { jawiki: { title: '日本' }, viwiki: { title: 'Nhật Bản' }, nowiki: { title: 'Japan' }, commonswiki: { title: 'x' } } }, '-1': { site: 'jawiki', title: 'không có', missing: '' } } }
  const w = new Wiki((async (u: string) => { urls.push(decodeURIComponent(u)); return new Response(JSON.stringify(body)) }) as unknown as typeof fetch), l = await w.known('ja', ['日本', 'không có'])
  assert.deepEqual(l, [{ title: '日本', names: { vi: 'Nước Nhật', en: 'Japan' }, about: { en: 'island country' }, at: { ja: '日本', vi: 'Nhật Bản', no: 'Japan' } }]); assert.equal(urls.length, 1); assert.match(urls[0]!, /^https:\/\/www\.wikidata\.org\/w\/api\.php\?.*sites=jawiki/); assert.deepEqual(await w.known('ja', []), []); assert.equal(urls.length, 1, 'không có gì để hỏi thì không gọi')
  await w.known('en', Array.from({ length: 60 }, (_, i) => `t${i}`)); assert.equal(urls.length, 3, 'mỗi lượt nhiều nhất 50 tên')
})
test('chủ đề đáng so: nhân vật lịch sử thì được, tên miền, định lý và kho truyện thì không', () => {
  for (const about of ['Japanese samurai and daimyo (1537–1598)', 'pharaoh of ancient Egypt', 'English playwright and author (1564–1616)', 'ancient Greek writer and geographer', 'ethnic group in Scandinavia', '1950–1953 war between North Korea and South Korea']) assert.equal(worthy({ title: 'X', about }), true, about)
  for (const about of ['Japanese novelist (1950–2024)', 'Internet top-level domain', 'Statement about zeros of the zeta function', 'Nonprofit fanfiction repository', 'Casino game', '17th letter of the basic Latin alphabet', 'Wikimedia list article', 'artificial intelligence chatbot', 'American business executive', 'Japanese writer and novelist', 'Japanese female idol, mangaka and member of =LOVE', 'Japanese figure skater', 'free online encyclopedia', 'online bookmaker', 'South Korean girl group', 'fictional character from Touhou Project', 'wife of the General Secretary', 'sexual assault case', 'political party in Spain', 'lower house of the United States Congress', 'American media franchise', 'Spanish model', 'Spanish economist', 'CEO and co-founder of a startup']) assert.equal(worthy({ title: 'X', about }), false, about)
})
test('đang được đọc nhiều lên ở một nước: lọc bằng lời giải thích tiếng Anh, tên viết bằng tiếng của app', () => {
  const l = hotHere([rise('A', 3), rise('B'), rise('C'), rise('D'), rise('E')], [known('A', 'volcano in Japan', WIDE, { names: { vi: 'Núi lửa A', en: 'A' }, about: { en: 'volcano in Japan', vi: 'núi lửa ở Nhật Bản' } }), known('B', 'Japanese actor', WIDE), known('C', 'castle in Osaka', ['ja']), known('E', 'castle in Himeji', [...WIDE, 'vi'])])
  assert.deepEqual(l.map(h => [h.name, h.about, h.times, h.topic.lang, h.topic.title]), [['Núi lửa A', 'núi lửa ở Nhật Bản', 3, 'en', 'A en'], ['E EN', 'castle in Himeji', 2, 'vi', 'E vi']], 'bỏ diễn viên, bài chỉ có ở một tiếng và bài không tra được')
  assert.equal(l[0]!.at.length, 4); assert.equal(hotHere([rise('A'), rise('A')], [known('A', 'volcano', WIDE)]).length, 1)
})
test('màu bản đồ: sức mua và số người dùng mạng đều so với nước đứng đầu, thiếu số thì để trống', () => {
  const m = (pop: number, net: number, gdp: number | null) => ({ pop: { v: pop, year: 2024 }, net: { v: net, year: 2024 }, gdp: gdp === null ? null : { v: gdp, year: 2024 } }), r = marketRanks({ US: m(340e6, 95, 85000), IN: m(1450e6, 56, 2700), VN: m(100e6, 80, 4700), NO: m(5.5e6, 99, 87000), DE: m(84e6, 93, 55000), TR: m(85e6, 88, null) })
  assert.deepEqual([r.suc.NO, r.suc.US, r.suc.DE, r.suc.VN, r.suc.IN, r.suc.TR], [5, 5, 5, 1, 1, 0]); assert.deepEqual([r.mang.IN, r.mang.US, r.mang.VN, r.mang.NO], [5, 4, 2, 1]); assert.deepEqual(marketRanks({}), { suc: {}, mang: {} })
})
const T = (title: string, lang = 'vi') => ({ lang, title, about: '' }), picked = (country: string, title: string): Picked => ({ topic: T(title), lang: 'de', country, word: '', niche: 0, name: '', backup: '', at: 1, facts: [] })
test('nước của bạn: đã chốt đứng trên hay quét, rồi tới có ngách và đã quét', () => {
  const q = (...l: string[]) => ({ terms: Object.fromEntries(l.map(c => [c, 'x'])) }) as unknown as Query, o = ownLands({ picked: [picked('DE', 'La Mã'), picked('DE', 'Titanic')], often: ['US', 'DE'], niches: [{ query: q('JP', 'US') }, { query: q('JP') }, { query: null }] as unknown as Niche[], recents: [{ query: q('FR', '*'), at: 1 }] as Recent[] })
  assert.deepEqual(o.DE, { settled: ['La Mã', 'Titanic'], often: true, niches: 0, scanned: false }); assert.deepEqual([o.US!.niches, o.JP!.niches], [1, 2]); assert.deepEqual(['DE', 'US', 'JP', 'FR', 'BR'].map(c => ownLevel(o[c])), [5, 4, 3, 2, 0]); assert.deepEqual(Object.keys(o).sort(), ['DE', 'FR', 'JP', 'US'])
})
test('so gần đây: mới nhất đứng đầu, so lại thì không lặp, đọc lại từ máy thì bỏ dòng hỏng', () => {
  const s = (title: string, at: number, langs = ['de']): Seen => ({ topic: T(title), at, langs, ai: true }), l = putSeen(putSeen([s('A', 1)], s('B', 2)), s('A', 3, ['en', 'pl'])); assert.deepEqual(l.map(x => [x.topic.title, x.at, x.langs]), [['A', 3, ['en', 'pl']], ['B', 2, ['de']]])
  assert.equal(Array.from({ length: 30 }, (_, i) => s(`t${i}`, i)).reduce(putSeen, [] as Seen[]).length, 12); const db = new Store(':memory:'); db.setSetting('nuocxem', JSON.stringify([...l, { topic: null }, { ...l[0], topic: T('x', 'zz') }, { ...l[0], topic: T('C'), langs: ['de', 'zz', 7] }]))
  const back = cleanSeen(JSON.parse(db.setting('nuocxem')!)); assert.deepEqual(back.slice(0, 2), l); assert.deepEqual(back[2]!.langs, ['de']); assert.equal(back.length, 3); assert.deepEqual(cleanSeen('hỏng'), [])
})
test('so gần đây: lần đầu lên bản mới thì lấy lại các chủ đề AI đã chọn nước trong tháng', () => {
  const o = { picks: [{ lang: 'en', why: 'a' }, { lang: 'pl', why: 'b' }], words: {} }, got = { 'nuoc:vi:chon:["vi:Ai Cập cổ đại","",""]': o, 'nuoc:vi:ky:["vi:Ai Cập cổ đại","en","US"]': {}, 'nuoc:en:chon:["en:Rome: the city","",""]': o, 'nuoc:vi:chon:hỏng': o }
  assert.deepEqual(pastLooks(got), [{ topic: T('Rome: the city', 'en'), at: 0, langs: ['en', 'pl'], ai: true }, { topic: T('Ai Cập cổ đại'), at: 0, langs: ['en', 'pl'], ai: true }])
})
test('AI chọn chủ đề đáng so: chữ hiện dần, không gửi số YouTube, mã tiếng lạ thì bỏ', async () => {
  let sent = '', who = ''; const parts: Hint[][] = [], said = { picks: [{ name: 'Thành phố biến mất', wiki: 'Lost city', why: 'Kể được hàng chục tập.', lands: ['de', 'zz', 'fr', 'en', 'es'] }, { name: '', wiki: 'x', why: 'y', lands: [] }, { name: 'Thành phố biến mất', wiki: 'Lost city', why: 'lặp', lands: [] }] }
  const a = await askTopics(async (s, p, _f, _n, show) => { who = s; sent = p; const t = JSON.stringify(said); show?.(t.slice(0, 60)); return t }, { up: [{ name: 'Petra', about: 'ancient city in Jordan' }], about: 'kênh lịch sử', niches: ['La Mã'], had: ['Titanic'] }, x => parts.push(x))
  assert.deepEqual(a, [{ name: 'Thành phố biến mất', wiki: 'Lost city', why: 'Kể được hàng chục tập.', lands: ['de', 'fr', 'en'] }]); assert.match(sent, /1\. Petra: ancient city in Jordan/); assert.match(sent, /kênh lịch sử/); assert.match(sent, /- La Mã/); assert.match(sent, /- Titanic/); assert.match(who, /đúng 6 chủ đề/); assert.equal(parts[0]![0]!.name, 'Thành phố biến mất')
  await assert.rejects(askTopics(null, { up: [], about: '', niches: [], had: [] }), /key/); await assert.rejects(askTopics(async () => '{"picks":[]}', { up: [], about: '', niches: [], had: [] }), /AI chưa đưa ra được gì/)
})
test('chủ đề AI chọn: chỉ nhận khi Wikipedia có bài ở nhiều nước, nước xem trước phải có bài', () => {
  const hint: Hint = { name: 'Thành phố biến mất', wiki: 'Lost city', why: 'Hay', lands: ['de', 'pl', 'en'] }, i = ideaOf(hint, known('Lost city', 'kind of settlement', WIDE))!
  assert.deepEqual([i.name, i.why, i.lands, i.topic.lang, i.langs, i.en], ['Thành phố biến mất', 'Hay', ['de', 'en'], 'en', 4, 'Lost city en']); assert.equal(ideaOf(hint, known('Lost city', 'x', ['en'])), null); assert.equal(ideaOf(hint, undefined), null)
})
test('Wikipedia: lấy danh sách đang lên dài hơn, và tìm tên thật của bài khi AI viết lệch', async () => {
  const top = (k: number) => ({ items: [{ articles: Array.from({ length: 200 }, (_, i) => ({ article: `Bài_${i}`, views: (1000 - i) * k })) }] }), urls: string[] = [], w = new Wiki((async (u: string) => { const x = decodeURIComponent(u); urls.push(x); return new Response(JSON.stringify(x.includes('/pageviews/top/') ? top(urls.length === 2 ? 4 : 1) : x.includes('siteinfo') ? { query: { general: { mainpage: 'Main Page' } } }
    : { query: { normalized: [{ from: 'lost city', to: 'Lost city' }], redirects: [{ from: 'Lost city', to: 'Lost cities' }], pages: [{ title: 'Lost cities' }, { title: 'Không có', missing: true }, { title: 'Petra' }] } })) }) as unknown as typeof fetch)
  const r = await w.lifts('en', Date.parse('2026-12-20'), 150); assert.equal(r.month, '2026-11'); assert.equal(r.list.length, 150); assert.equal(urls.length, 4, 'không hỏi thêm lời giải thích')
  assert.deepEqual(await w.real('en', ['lost city', 'Không có', 'Petra']), { 'lost city': 'Lost cities', Petra: 'Petra' }); assert.deepEqual(await w.real('en', []), {})
})
test('nước mở sẵn khi vào trang: nước quét nhiều nhất, rồi tới hay quét, rồi tới nước đã chốt', () => {
  const r = (...l: string[]) => ({ query: { terms: Object.fromEntries(l.map(c => [c, 'x'])) }, at: 1 }) as unknown as Recent
  assert.equal(homeLand({ recents: [r('VN'), r('US'), r('US', 'VN'), r('US'), r('*')], often: ['DE'], picked: [] }), 'US'); assert.equal(homeLand({ recents: [], often: ['*', 'DE'], picked: [picked('JP', 'x')] }), 'DE'); assert.equal(homeLand({ recents: [], often: [], picked: [picked('JP', 'x')] }), 'JP'); assert.equal(homeLand({ recents: [], often: [], picked: [] }), '')
})
test('so gần đây nằm trong file sao lưu, dòng hỏng thì bỏ', () => {
  const prefs = new Store(':memory:'), l: Seen[] = [{ topic: T('Ai Cập cổ đại'), at: 5, langs: ['en'], ai: true }]; prefs.setSetting('nuocxem', JSON.stringify([...l, { topic: 1 }])); const b = unpack(JSON.stringify(pack(null, null, prefs, '1', 1))); assert.deepEqual(JSON.parse(b.shared.settings.nuocxem!), l)
})
test('thẻ nước: đứng thứ mấy về sức mua và số người dùng mạng, nước thiếu số thì không xếp', () => {
  const m = (pop: number, net: number, gdp: number | null) => ({ pop: { v: pop, year: 2024 }, net: { v: net, year: 2024 }, gdp: gdp === null ? null : { v: gdp, year: 2024 } }), l = { US: m(340e6, 95, 85000), IN: m(1450e6, 56, 2700), NO: m(5.5e6, 99, 87000), TR: m(85e6, 88, null) }
  assert.deepEqual([marketText(l.US).money, marketText(l.US).people, marketText(l.TR).money, marketText(undefined).suc], ['85.000 USD mỗi năm', '323 triệu người', '', '']); assert.deepEqual(standing(l, 'US'), { suc: [2, 3], mang: [2, 4] }); assert.deepEqual(standing(l, 'TR'), { suc: null, mang: [3, 4] }); assert.deepEqual(standing(l, 'TW'), { suc: null, mang: null })
})
test('so gần đây: nói rõ so lúc nào và nghiêng về nước nào', () => {
  const now = Date.parse('2026-12-20T12:00:00'), s = (x: Partial<Seen>): Seen => ({ topic: T('A'), at: now, langs: ['en', 'pl', 'ja'], ai: true, ...x }); assert.equal(leanSaid(s({}), [], now), 'Hôm nay, AI nghiêng về Mỹ, rồi Ba Lan và Nhật Bản.'); assert.equal(leanSaid(s({ at: now - 864e5, langs: ['en'] }), ['GB'], now), 'Hôm qua, AI nghiêng về Anh.')
  assert.equal(leanSaid(s({ at: 0, ai: false, langs: ['de'] }), [], now), 'Trong tháng này, đáng xem nhất là Đức.'); assert.match(leanSaid(s({ at: now - 9 * 864e5, langs: [] }), [], now), /^Ngày 11\/12\/2026, chưa nước nào nổi hẳn\.$/)
})
test('so gần đây: rời trang khi AI chưa trả lời xong thì sau đó vẫn nhận nước AI chọn', () => {
  const l: Seen[] = [{ topic: T('A'), at: 2, langs: ['de'], ai: false }, { topic: T('B'), at: 1, langs: ['ja'], ai: false }, { topic: T('C'), at: 1, langs: ['fr'], ai: true }], said: Record<string, string[]> = { A: ['en', 'pl'], C: ['es'] }
  assert.deepEqual(withAi(l, t => said[t.title]).map(s => [s.langs, s.ai]), [[['en', 'pl'], true], [['ja'], false], [['fr'], true]])
})
