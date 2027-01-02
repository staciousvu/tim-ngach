import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bunch, cleanHeld, fold, forgotten, hotClusters, hotTerms, junk, lasting, pickable, rank, signal, trailsOf } from '../src/core/hunt.ts'
import { askHunt, type Found, type Gloss, type Grown, huntKey, placesFor } from '../src/core/huntai.ts'
import type { Month } from '../src/core/wiki.ts'

const months = (f: (i: number) => number, n = 96): Month[] => Array.from({ length: n }, (_, i) => { const y = 2018 + Math.floor(i / 12); return [`${y}-${String(i % 12 + 1).padStart(2, '0')}`, f(i)] })

test('từ khóa: từ rác là từ quá chung, toàn số hoặc trùng tên kênh', () => {
  const names = new Set([fold('BBC News')])
  for (const t of ['news', 'us', 'BBC news', '2024', 'breaking news', '#shorts', 'a']) assert.equal(junk(t, names), true, t)
  for (const t of ['cuba', 'fidel castro', 'cuban missile crisis', 'bay of pigs']) assert.equal(junk(t, names), false, t)
})
test('từ khóa: gom theo chữ chung, từ không hợp với ai thì để lẻ', () => {
  const r = bunch(['fidel castro', 'raúl castro', 'castro speech', 'guantanamo bay', 'guantanamo prison', 'soviet union', 'us news'].map(text => ({ text })))
  assert.deepEqual(r.clusters.map(c => [c.name, c.terms.length]), [['castro', 3], ['guantanamo', 2]]); assert.deepEqual(r.rest.map(t => t.text), ['soviet union', 'us news'])
})
test('từ khóa: chủ đề nóng gộp bài Wikipedia với từ Google đang tìm', () => {
  const l = hotTerms([{ title: 'Pompeii', views: 9, times: 4, least: false, about: 'Roman city' }], [{ text: 'pompeii', traffic: '5.000+', at: null, news: [] }, { text: 'lakers vs suns', traffic: '9.000+', at: null, news: [{ title: 'Tỉ số', source: 'x' }] }])
  assert.equal(l.length, 2); assert.equal(l[0]!.hot, '5.000+'); assert.equal(l[0]!.topic, 'Pompeii'); assert.equal(l[1]!.news, 'Tỉ số')
  const c = hotClusters(l, [{ name: 'Thành phố mất tích', vi: 'Nơi bị chôn vùi', items: [1, 1, 9] }], [2]); assert.equal(c.length, 1); assert.equal(c[0]!.terms.length, 1)
  assert.equal(hotClusters(l).length, 2, 'chưa có AI thì mỗi chủ đề một cụm')
})
test('từ khóa: cụm đặt tên theo nghề hay loại, không theo năm sinh, quốc tịch hay một tiếng lẻ', () => {
  const names = (l: [string, string][]) => hotClusters(l.map(([text, about]) => ({ text, about }))).filter(c => c.terms.length > 1).map(c => [c.name, c.terms.length])
  assert.deepEqual(names([['Jensen Huang', 'Taiwanese-American business executive (born 1963)'], ['Robert Pattinson', 'English actor (born 1986)'], ['Russell Brand', 'English comedian and actor (born 1975)'], ['David Walliams', 'English comedian, writer and actor (born 1971)'], ['Jon Ossoff', 'American politician (born 1987)'], ['Nvidia', 'American multinational technology company']]), [['actor', 3]])
  assert.deepEqual(names([['2026 United States elections', ''], ['2026 United States Senate elections', ''], ['2026 United States House of Representatives elections', '']]), [['elections', 3]])
  assert.deepEqual(names([['A', 'deutscher Schauspieler (1982–2026)'], ['B', 'US-amerikanischer Schauspieler'], ['C', 'britischer Schauspieler'], ['D', 'deutscher Illustrator'], ['E', 'deutscher Offizier']]), [['Schauspieler', 3]])
  assert.deepEqual(names([['Phi Nhung', 'ca sĩ người Việt Nam (1970–2021)'], ['Yim Si-wan', 'nam ca sĩ và diễn viên người Hàn Quốc'], ['Sơn Tùng', 'ca sĩ người Việt Nam (sinh năm 1994)'], ['Ma Ran Đô', 'diễn viên người Việt Nam (sinh 1997)']]), [['ca sĩ', 3]])
  assert.deepEqual(names([['長野凌大', '日本の俳優'], ['金子大地', '日本の俳優 (1996-)'], ['作間龍斗', '日本のアイドル、俳優、タレント (2002-)'], ['関芳弘', '日本の政治家']]), [['俳優', 3]])
})
test('từ khóa: tín hiệu lên xuống so cùng kỳ, vừa lên vừa bền thì đứng đầu', () => {
  const up = signal('A', 'en', months(i => i > 90 ? 2000 : 1000)), flat = signal('B', 'en', months(() => 1000)), once = signal('C', 'en', months(i => i >= 40 && i < 46 ? 90_000 : 400)), young = signal('D', 'en', months(() => 500, 6))
  assert.equal(up.dir, 'len'); assert.equal(Math.round(up.change * 100), 100); assert.equal(flat.dir, 'ngang'); assert.equal(flat.kind, 'ben'); assert.equal(once.kind, 'bung'); assert.equal(young.dir, 'chua')
  assert.ok(rank(up) > rank(once)); assert.ok(rank(flat) > rank(once)); assert.equal(lasting(flat), true); assert.equal(lasting(once), false); assert.equal(flat.spark.length, 48)
})
const query = (t: string) => ({ terms: { US: t }, days: 30, durations: [], order: 'viewCount' as const })
test('từ khóa: dấu hành trình tìm đúng lần quét, ngách, ý tưởng', () => {
  const p: any = { keywords: [{ id: 1, text: 'Pompeii', country: 'US', at: 0 }], recents: [query('pompeii')], queue: [{ state: 'cho', query: query('lost city') }, { state: 'xong', query: query('petra') }], niches: [{ id: 7, name: 'Thành phố cổ', notes: 'Từ khóa:\n- petra\n- machu picchu', query: query('lost city') }], ideas: [{ id: 3, title: 'Đêm cuối của Pompeii', draft: { parts: [1] } }] }
  const [a, b, c, d, e] = trailsOf(['pompeii', 'Lost City', 'petra', 'machu picchu', 'rome'], p)
  assert.ok(a!.saved && a!.scanned); assert.deepEqual(a!.idea, { id: 3, title: 'Đêm cuối của Pompeii', written: true }); assert.ok(b!.waiting); assert.equal(b!.niche!.id, 7); assert.ok(c!.scanned); assert.equal(c!.niche!.id, 7); assert.equal(d!.niche!.id, 7); assert.deepEqual(e, {})
})
test('từ khóa: mỗi ngày nhắc một từ bỏ quên, giữ lại thì thôi nhắc', () => {
  const D = 86_400_000, now = 100 * D, l = [{ id: 1, text: 'a', country: '', at: now - 9 * D }, { id: 2, text: 'b', country: '', at: now - 20 * D }, { id: 3, text: 'c', country: '', at: now - D }], none = { day: '', id: 0, kept: {} }
  assert.equal(forgotten(l, [{}, {}, {}], none, 'x', now)!.id, 2); assert.equal(forgotten(l, [{}, { waiting: true }, {}], none, 'x', now)!.id, 1)
  assert.equal(forgotten(l, [{}, {}, {}], { day: 'x', id: 1, kept: {} }, 'x', now)!.id, 1); assert.equal(forgotten(l, [{}, {}, {}], { day: 'x', id: 2, kept: { 2: now } }, 'x', now), null, 'hôm nay trả lời rồi thì không hỏi thêm từ khác')
  assert.equal(forgotten(l, [{}, {}, {}], { day: 'hôm qua', id: 2, kept: { 2: now - D } }, 'x', now)!.id, 1)
})
test('từ khóa: rổ bỏ từ trùng, chữ bôi đen phải giống từ khóa', () => {
  assert.deepEqual(cleanHeld([{ text: ' Pompeii ', country: 'US', set: 'Cổ' }, { text: 'pompeii', country: 'JP' }, { text: '' }, null]), [{ text: 'Pompeii', country: 'US', set: 'Cổ' }])
  assert.equal(pickable(' “lost city”, '), 'lost city'); assert.equal(pickable('một\nhai'), ''); assert.equal(pickable('1234'), ''); assert.equal(pickable('a b c d e f g h i k l m'), ''); assert.equal(pickable('why is rome empty?'), 'why is rome empty?')
})

const from = { terms: [{ text: 'Pompeii', about: 'Roman city' }, { text: 'lakers score' }], saved: ['petra'], niches: ['Chiến tranh'], about: 'Kênh lịch sử', had: ['Kim tự tháp'], places: ['JP', 'DE'] }
test('AI từ khóa: ba ngách và cụm, số ngoài danh sách thì bỏ', async () => {
  let asked = ''; const parts: unknown[] = []
  const got = await askHunt(async (_s, prompt, _f, _c, show) => { asked = prompt; const t = JSON.stringify({ picks: [{ name: 'Thành phố mất tích', vi: '', why: 'Nhiều chuyện.', words: [{ text: 'lost city', vi: 'thành phố mất tích' }, { text: 'Lost City', vi: '' }], items: [1, 8] }], groups: [{ name: 'Cổ đại', vi: 'Nơi xưa', items: [1] }, { name: 'Rỗng', vi: '', items: [99] }], skip: [2] }); show?.(t.slice(0, 90)); return t }, 'ngach', { country: 'US' }, from, p => parts.push(p)) as Found
  assert.deepEqual(got.picks[0]!.items, [1]); assert.equal(got.picks[0]!.words.length, 1); assert.equal(got.groups.length, 1); assert.deepEqual(got.skip, [2]); assert.ok(parts.length)
  for (const t of ['1. Pompeii: Roman city', '- petra', '- Chiến tranh', 'Kênh lịch sử', '- Kim tự tháp']) assert.ok(asked.includes(t), t)
})
test('AI từ khóa: giải nghĩa kèm cách gọi, mở rộng không lặp từ', async () => {
  const g = await askHunt(async () => JSON.stringify({ vi: 'Thành Pompeii', what: 'Bị chôn vùi.', JP: 'ポンペイ', DE: 'Pompeji', XX: 'bỏ' }), 'tu', { country: 'US', text: 'Pompeii' }, from) as Gloss; assert.deepEqual(g.names, { JP: 'ポンペイ', DE: 'Pompeji' })
  const m = await askHunt(async () => JSON.stringify({ nguoi: [{ text: 'pliny the elder', vi: 'x' }, { text: 'pompeii', vi: '' }], moc: [{ text: 'pliny the elder', vi: '' }, { text: 'ad 79 eruption', vi: '' }], hoi: [], so: [], hep: [] }), 'moc', { country: 'US', text: 'pompeii' }, from) as Grown
  assert.deepEqual(m.map(b => [b.way, b.words.map(w => w.text)]), [['nguoi', ['pliny the elder']], ['moc', ['ad 79 eruption']]])
  await assert.rejects(askHunt(null, 'tu', { country: 'US', text: 'x' }, from), /Chưa có key/); await assert.rejects(askHunt(async () => '{}', 'moc', { country: 'US', text: 'x' }, from), /chưa đưa ra được gì/); await assert.rejects(askHunt(null, 'ngach', { country: 'US' }, { ...from, terms: [] }), /Chưa có chủ đề/)
  assert.deepEqual(placesFor('US', ['GB', 'VN']), ['VN', 'JP', 'DE', 'ES', 'FR']); assert.notEqual(huntKey('tu', { country: 'US', text: 'a' }), huntKey('moc', { country: 'US', text: 'a' }))
})
test('lên hay xuống phải trừ phần cả Wikipedia cùng giảm, không thì nước nào cũng bị coi là đi xuống', () => {
  const run = (late: number) => Array.from({ length: 48 }, (_, i): [string, number] => [`${2022 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`, i < 36 ? 10_000 : 10_000 * late]), all = run(.7).map(([m, n]): [string, number] => [m, n * 1e5])
  const same = signal('a', 'vi', run(.7), all); assert.equal(same.dir, 'ngang'); assert.ok(Math.abs(same.change) < .001)
  const up = signal('a', 'vi', run(1), all); assert.equal(up.dir, 'len'); assert.equal(Math.round(up.change * 100), 43)
  assert.equal(signal('a', 'vi', run(.7)).dir, 'xuong', 'chưa có tổng thì so số gốc'); assert.equal(signal('a', 'vi', run(.7), all.slice(-5)).dir, 'xuong', 'tổng thiếu tháng cũ thì so số gốc')
})
