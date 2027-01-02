import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row } from '../src/core/types.ts'
import type { Month } from '../src/core/wiki.ts'
import { bestLand, cleanPicked, clues, fits, groupOf, hotIn, type Land, landOf, lastWide, levels, pickedFor, room, TONGUE_LANDS, dailyOf, tonguesFor, worthy } from '../src/core/lands.ts'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { askLand, landKey, type Deep, type Overview } from '../src/core/landai.ts'
import { fetchMarkets, type Market, parseMarkets } from '../src/core/market.ts'
import { COLS, dots, LINES, ON_MAP, SPOT, spread } from '../src/core/worldmap.ts'
import { COUNTRIES } from '../src/core/places.ts'

const months = (f: (i: number) => number, n = 96): Month[] => Array.from({ length: n }, (_, i) => { const y = 2018 + Math.floor(i / 12); return [`${y}-${String(i % 12 + 1).padStart(2, '0')}`, f(i)] })
const total = months(() => 1e8), T = (lang: string, title = 'X') => ({ lang, title, about: '' }), NOW = Date.parse('2026-01-10')
const even = (lang: string, n = 1000): Land => landOf(T(lang), months(() => n), total), rising = (lang: string, n = 1000): Land => landOf(T(lang), months(i => n * 1.02 ** i), total)
const rich: Market = { pop: { v: 123e6, year: 2024 }, net: { v: 85, year: 2023 }, gdp: { v: 35951, year: 2024 } }, poor: Market = { pop: { v: 100e6, year: 2024 }, net: { v: 80, year: 2023 }, gdp: { v: 5066, year: 2024 } }
const ask = (l: Land | null, x: Partial<Parameters<typeof clues>[1]> = {}) => Object.fromEntries(clues(l, { country: 'JP', lang: 'ja', market: rich, hot: null, room: null, now: NOW, ...x }).map(c => [c.id, c]))

test('bản đồ: đủ 30 nước, nước nào cũng có chấm và chỗ cắm ghim nằm trong bản đồ', () => {
  const d = dots(); assert.deepEqual([...ON_MAP].sort(), COUNTRIES.map(c => c.code).sort()); assert.ok(d['']!.length > 1000)
  for (const c of ON_MAP) { assert.match(d[c] ?? '', /^(M[\d.]+ [\d.]+h0)+$/, c); const [x, y] = SPOT[c]!; assert.ok(x > 0 && x < COLS && y > 0 && y < LINES, c) }
})
test('bản đồ: các ghim không chồng nhau, ghim đầu đứng yên, nước ở xa không bị xê dịch', () => {
  const pins = ['DE', 'NL', 'DK', 'PL', 'FR', 'IT', 'ES', 'PT', 'SE', 'NO', 'GB', 'AT', 'JP'].map(code => ({ code, x: SPOT[code]![0], y: SPOT[code]![1] })), out = spread(pins, 5, COLS, LINES)
  for (const [i, a] of out.entries()) for (const b of out.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 4.9, `${a.code} ${b.code}`)
  assert.deepEqual([out[0]!.x, out[0]!.y], [...SPOT['DE']!]); assert.deepEqual([out.at(-1)!.x, out.at(-1)!.y], [...SPOT['JP']!]); assert.equal(pins[1]!.x, SPOT['NL']![0], 'không sửa danh sách gốc')
})
test('so nước: nước chung tiếng nằm một nhóm, nước hay quét đứng đầu nhóm', () => {
  assert.equal(TONGUE_LANDS.length, 20); assert.deepEqual(groupOf('en', []), ['US', 'GB', 'CA', 'AU', 'PH']); assert.deepEqual(groupOf('en', ['DE', 'CA']), ['CA', 'US', 'GB', 'AU', 'PH']); assert.deepEqual(groupOf('ja', ['CA']), ['JP']); assert.deepEqual(groupOf('zh', []), ['TW'])
})
test('so nước: mức quan tâm so theo cỡ của từng thứ tiếng, không theo số lượt đọc thô', () => {
  const big = landOf(T('en'), months(() => 9000), months(() => 9e9)), small = landOf(T('da'), months(() => 900), months(() => 1e7)), l = levels([big, small, { ...small, lang: 'no', share: null }]); assert.ok(small.share! > big.share!); assert.equal(l.da, 5); assert.equal(l.en, 1); assert.equal(l.no, 0)
})
test('so nước: nước đáng xem nhất phải vừa lên vừa bền, chỉ bùng một đợt thì không chọn', () => {
  const burst = landOf(T('ko'), months(i => i > 40 && i < 46 ? 90000 / (i - 40) : 400), total); assert.equal(bestLand([even('de'), rising('ja'), burst])?.lang, 'ja'); assert.equal(bestLand([burst]), null); assert.equal(bestLand([]), null)
})
test('so nước: mỗi câu hỏi có một dòng trả lời, thiếu số thì nói là chưa biết', () => {
  const a = ask(rising('ja')); assert.deepEqual(Object.keys(a), ['cho', 'can', 'mua', 'suc', 'lam', 'google']); assert.equal(a.can!.side, 'nen'); assert.match(a.can!.text, /Tăng|Gấp/); assert.equal(a.cho!.side, 'chua'); assert.match(a.suc!.text, /105 triệu/); assert.equal(a.suc!.side, 'nen'); assert.match(a.suc!.text, /35\.951/); assert.equal(a.lam!.side, 'nen')
  assert.equal(ask(even('vi'), { market: poor }).suc!.side, 'thuong'); assert.equal(ask(even('zh'), { market: null }).suc!.side, 'chua'); const none = ask(null); assert.equal(none.can!.side, 'nghi'); assert.match(none.can!.text, /chưa có bài/); assert.equal(none.mua!.side, 'chua')
  assert.equal(ask(landOf(T('ja'), months(() => 900, 20), total)).mua!.side, 'chua', 'dưới 3 năm thì chưa biết mùa'); assert.equal(ask(landOf(T('ja'), months(i => 20000 / (1 + i * i / 50)), total)).can!.side, 'nghi')
})
test('so nước: mùa nói rõ nên đăng từ ngày nào và còn kịp không', () => {
  const sept = landOf(T('ja'), months(i => i % 12 === 8 ? 5000 : 1000), total), a = clues(sept, { country: 'JP', lang: 'ja', market: null, hot: null, room: null, now: Date.parse('2026-05-01') }).find(c => c.id === 'mua')!
  assert.match(a.text, /tháng 9/); assert.match(a.note!, /20\/7.*18\/8|21\/7.*18\/8/); assert.match(a.note!, /còn 8\d ngày/); assert.equal(a.side, 'thuong')
  const open = clues(sept, { country: 'JP', lang: 'ja', market: null, hot: null, room: null, now: Date.parse('2026-08-01') }).find(c => c.id === 'mua')!; assert.equal(open.side, 'nen'); assert.match(open.note!, /Đang đúng lúc/); assert.match(ask(even('ja')).mua!.text, /Quanh năm/)
})
test('so nước: đang có trên Google Trends, khớp cả tên bài và tên bản xứ', () => {
  const l = [{ text: 'ツタンカーメン 展', traffic: '2.000+', at: null, news: [] }, { text: 'lakers', traffic: '9+', at: null, news: [{ title: 'Ancient Egypt show opens', source: 'x' }] }]
  assert.equal(hotIn(['ツタンカーメン'], l)?.text, 'ツタンカーメン 展'); assert.equal(hotIn(['Ancient Egypt'], l)?.text, 'lakers'); assert.equal(hotIn(['Rome', ''], l), null); assert.equal(hotIn(['la'], l), null, 'chữ quá ngắn thì không tính')
  assert.equal(ask(even('ja'), { hot: l[0]! }).google!.side, 'nen'); assert.match(ask(even('ja'), { hot: l[0]! }).google!.text, /ツタンカーメン 展/); assert.equal(ask(even('ja'), { hot: undefined }).google!.side, 'chua')
})
const row = (id: string, subs: number | null, createdAt: string, views: number, country = 'JP'): Row => ({ country, video: { id, channelId: `c${id}`, channelTitle: id, title: id, publishedAt: '2026-01-01', durationSec: 900, views, likes: 0, comments: 0, tags: [], thumb: '', fetchedAt: 0 }, channel: { id: `c${id}`, title: id, handle: '', createdAt, subs, totalViews: 1, videoCount: 1, uploads: '', thumb: '', fetchedAt: 0 } })
test('so nước: chỗ cho kênh mới chỉ đếm và xếp theo số gốc', () => {
  const r = room([row('a', 900, '2025-09-01', 5000), row('b', 2e6, '2012-01-01', 9e6), row('c', null, '2025-12-01', 70), row('d', 8000, '2019-01-01', 812000), row('e', 10, '2020-01-01', 4, 'US')], 'JP', NOW)!
  assert.deepEqual([r.all, r.small.map(x => x.video.id), r.young.map(x => x.video.id)], [4, ['d', 'a'], ['a', 'c']]); assert.equal(room([], 'JP', NOW), null)
  const c = ask(even('ja'), { room: r }).cho!; assert.equal(c.side, 'thuong', 'số của YouTube thì không khen chê'); assert.match(c.text, /2 trong 4 video/); assert.match(c.note!, /812\.000/)
})
test('so nước: chủ đề đáng so là chuyện kể được lâu, không phải người nổi tiếng hay phim mới', () => {
  for (const about of ['American actor (born 1990)', '2026 film by X', 'Season of television series', 'English footballer', 'Topics referred to by the same term', 'Date']) assert.equal(worthy({ title: 'X', about }), false, about)
  for (const about of ['Ancient Roman city near Naples', 'Volcano in southern Italy', 'Species of deep-sea fish']) assert.equal(worthy({ title: 'X', about }), true, about); assert.equal(worthy({ title: '2026 FIFA World Cup', about: 'Football tournament' }), false); assert.equal(worthy({ title: 'X', about: '' }), false)
})
test('so nước: đọc nước đã chốt từ máy, bỏ dòng hỏng', () => {
  const ok = { topic: { lang: 'vi', title: 'Ai Cập cổ đại', about: '' }, lang: 'ja', country: 'JP', word: '古代エジプト', niche: 3, name: 'Ai Cập', backup: 'DE', at: 5, facts: ['a'] }
  assert.deepEqual(cleanPicked([ok, { ...ok, country: 'ZZ' }, { ...ok, topic: null }, null]), [ok]); assert.deepEqual(cleanPicked('x'), []); assert.equal(cleanPicked([{ ...ok, backup: 'ZZ' }])[0]!.backup, ''); const prefs = new Store(':memory:'); prefs.setSetting('chotnuoc', JSON.stringify([ok])); assert.deepEqual(cleanPicked(JSON.parse(unpack(JSON.stringify(pack(null, null, prefs, '1', 1))).shared.settings.chotnuoc!)), [ok], 'đi theo bản sao lưu'); assert.equal(pickedFor([ok], { lang: 'vi', title: 'Ai Cập cổ đại' }).length, 1)
})
test('sức mua: gộp ba bảng của Ngân hàng Thế giới, nước thiếu số thì bỏ trống', async () => {
  const body = (id: string, v: number | null) => [{}, [{ country: { id: 'JP' }, date: '2024', value: v, indicator: { id } }, { country: { id: 'XX' }, date: '2024', value: 1, indicator: { id } }]]
  const m = parseMarkets([body('p', 123e6), body('n', null), body('g', 35951)]); assert.deepEqual(m.JP, { pop: { v: 123e6, year: 2024 }, net: null, gdp: { v: 35951, year: 2024 } }); assert.equal(m.XX, undefined); assert.equal(m.TW, undefined)
  const urls: string[] = [], got = await fetchMarkets((async (u: string) => { urls.push(u); return new Response(JSON.stringify(body('x', 7))) }) as unknown as typeof fetch); assert.equal(urls.length, 3); assert.ok(urls.every(u => u.startsWith('https://api.worldbank.org/v2/country/US;GB'))); assert.equal(got.JP!.gdp!.v, 7)
  await assert.rejects(fetchMarkets((async () => new Response('lỗi', { status: 500 })) as unknown as typeof fetch), /Ngân hàng Thế giới/)
})
const FACTS = [{ id: 'can' as const, side: 'nen' as const, text: 'Tăng 32%' }, { id: 'mua' as const, side: 'thuong' as const, text: 'Đông nhất tháng 9' }, { id: 'cho' as const, side: 'thuong' as const, text: '7 trong 25 video là của kênh dưới 10.000 sub' }]
test('AI so nước: số của YouTube không bao giờ nằm trong câu gửi đi, chữ hiện dần', async () => {
  let sent = ''; const parts: unknown[] = [], said = { lean: 'nen', line: 'Nên thử', pros: [{ text: 'Đang lên', from: 'can' }, { text: 'Bịa', from: 'cho' }], cons: [{ text: 'Qua mùa', from: 'mua' }], angle: 'Góc', care: 'Tránh đùa', tries: [{ title: 'ミイラ', vi: 'Xác ướp' }, { title: '', vi: 'x' }] }
  const a = await askLand(async (_s, p, _f, _n, show) => { sent = p; const t = JSON.stringify(said); show?.(t.slice(0, 60)); return t }, 'ky', { topic: 'Ai Cập', lang: 'ja', country: 'JP' }, { lands: [{ lang: 'ja', facts: FACTS }], about: 'kênh lịch sử' }, p => parts.push(p)) as Deep
  assert.doesNotMatch(sent, /10\.000 sub|25 video/); assert.match(sent, /can: Tăng 32%/); assert.match(sent, /kênh lịch sử/); assert.equal(a.lean, 'nen'); assert.deepEqual(a.pros.map(x => x.from), ['can', '']); assert.deepEqual(a.tries, [{ title: 'ミイラ', vi: 'Xác ướp' }]); assert.equal((parts[0] as Deep).line, 'Nên thử')
})
test('AI so nước: chọn nước đáng làm trong các nước đã đọc số, kèm cách gọi bản xứ', async () => {
  const lands = [{ lang: 'ja', facts: FACTS }, { lang: 'de', facts: FACTS }], o = await askLand(async () => JSON.stringify({ picks: [{ lang: 'ja', why: 'Vì đang lên' }, { lang: 'fr', why: 'không có trong danh sách' }, { lang: 'ja', why: 'lặp' }], words: [{ lang: 'de', text: 'altes ägypten', vi: 'Ai Cập cổ đại' }, { lang: 'zz', text: 'x', vi: '' }] }), 'chon', { topic: 'Ai Cập' }, { lands, about: '' }) as Overview
  assert.deepEqual(o, { picks: [{ lang: 'ja', why: 'Vì đang lên' }], words: { de: { text: 'altes ägypten', vi: 'Ai Cập cổ đại' } } }); await assert.rejects(askLand(null, 'chon', { topic: 'Ai Cập' }, { lands, about: '' }), /key/); await assert.rejects(askLand(async () => '{}', 'chon', { topic: 'x' }, { lands, about: '' }), /AI chưa/)
  assert.notEqual(landKey('ky', { topic: 'a', lang: 'ja', country: 'JP' }), landKey('ky', { topic: 'a', lang: 'en', country: 'US' }))
})
test('so nước: gõ chữ nước nào thì tìm ở Wikipedia nước đó trước, bài không khớp thì thử tiếng khác', () => {
  assert.deepEqual(tonguesFor('Ai Cập cổ đại', ['JP']), ['vi', 'en', 'ja']); assert.equal(tonguesFor('古代エジプト', [])[0], 'ja'); assert.equal(tonguesFor('피라미드', [])[0], 'ko'); assert.deepEqual(tonguesFor('ancient egypt', ['DE', 'FR', 'IT']), ['vi', 'en', 'de', 'fr'])
  assert.equal(fits('ancient egypt', [{ title: 'Ancient Egypt' }]), true); assert.equal(fits('ancient egypt', [{ title: 'Cleopatra VII' }]), false); assert.equal(fits('x', []), false)
  assert.deepEqual([dailyOf([1, 2, 3, 4, 5], 0, 2), dailyOf([1, 2, 3, 4, 5], 2, 2), dailyOf([1], 9, 4), dailyOf([], 3, 2)], [[1, 2], [5, 1], [1], []])
})
test('lần quét gần nhất có từ hai nước: đọc từ máy, bỏ lần đã hết hạn lưu và lần chỉ một nước', () => {
  const q = (...l: string[]) => ({ terms: Object.fromEntries(l.map(c => [c, `tu ${c}`])), days: 30, durations: ['medium', 'long'], order: 'viewCount' }) as never, rows = (...l: string[]) => ({ rows: l.map((c, i) => row(`v${i}`, 10, '2020-01-01', 5, c)), fetchedAt: NOW }) as never, one = q('US'), gone = q('US', 'JP'), thin = q('US', 'DE'), good = q('FR', 'JP'), kept = new Map<unknown, never>([[one, rows('US')], [thin, rows('US', 'US')], [good, rows('FR', 'JP')]])
  assert.equal(lastWide([one, gone, thin, good].map(query => ({ query, at: 1 })), x => kept.get(x) ?? null)?.query, good); assert.equal(lastWide([{ query: one, at: 1 }], x => kept.get(x) ?? null), null)
})
