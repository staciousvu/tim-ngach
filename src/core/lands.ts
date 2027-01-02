import { fold, lasting, moveText, rank, type Signal, signal } from './hunt.ts'
import { type Season, seasons, share } from './lasting.ts'
import type { Market } from './market.ts'
import { COUNTRIES, countryName } from './places.ts'
import type { Trend } from './trends.ts'
import type { Query, Recent, Row, ScanResult } from './types.ts'
import { hoarse, VOICE_MODELS } from './voice.ts'
import { langIn, langName, LANGS, type Month, type Topic, wikiLang } from './wiki.ts'
import { lang as mine, locale, tr } from './lang.ts'

// Phần tính của trang So nước: một chủ đề, nên làm ở nước nào. Lời nhận xét chỉ dựa vào số mở của Wikipedia, Google Trends và Ngân hàng Thế giới. Số của YouTube chỉ lọc, đếm và xếp theo số gốc.

/** Chủ đề ở một thứ tiếng. share: bao nhiêu lượt đọc bài này trên mỗi triệu lượt đọc Wikipedia tiếng đó. */
export interface Land { lang: string; title: string; sig: Signal; share: number | null; season: Season | null }
export const landOf = (t: Pick<Topic, 'lang' | 'title'>, months: Month[], total: Month[]): Land => ({ lang: t.lang, title: t.title, sig: signal(t.title, t.lang, months, total), share: share(months, total), season: seasons(months, total) })

/** Các nước chung một thứ tiếng Wikipedia, vì số liệu chỉ tách được theo tiếng chứ không tách được theo nước. */
export const TONGUE_LANDS: { lang: string; codes: string[] }[] = LANGS.flatMap(lang => { const codes = COUNTRIES.filter(c => wikiLang(c.code) === lang).map(c => c.code); return codes.length ? [{ lang, codes }] : [] })
/** Nước trong nhóm, nước người dùng hay quét đứng đầu. */
export const groupOf = (lang: string, often: string[]): string[] => { const l = TONGUE_LANDS.find(g => g.lang === lang)?.codes ?? []; return [...new Set([...often.filter(c => l.includes(c)), ...l])] }
/** Tên nhóm: một nước thì gọi tên nước, nhiều nước thì gọi tên tiếng. */
export const groupName = (lang: string) => { const l = groupOf(lang, []); return l.length === 1 ? countryName(l[0]!) : langName(lang) }

/** Bậc quan tâm từ 1 tới 5 so với thứ tiếng quan tâm nhất, mỗi bậc kém nhau hai lần. 0: chưa có số. */
export function levels(lands: Pick<Land, 'lang' | 'share'>[]): Record<string, number> {
  const top = Math.max(0, ...lands.map(l => l.share ?? 0)); return Object.fromEntries(lands.map(l => [l.lang, !l.share || !top ? 0 : Math.max(1, 5 - Math.floor(Math.log2(top / l.share) + 1e-9))]))
}
/** Nước đáng xem nhất: phải làm được lâu và không đang xuống, rồi mới xét mức quan tâm. null: chưa nước nào đủ tin. */
export const bestLand = (lands: Land[]): Land | null => lands.filter(l => lasting(l.sig) && l.sig.dir !== 'xuong').sort((a, b) => rank(b.sig) - rank(a.sig) || (b.share ?? 0) - (a.share ?? 0))[0] ?? null

/** cho: còn chỗ cho kênh mới. can: có đủ người quan tâm. mua: nên đăng lúc nào. suc: sức mua. lam: mình làm nổi không. google: hôm nay có trên Google. */
export type Ask = 'cho' | 'can' | 'mua' | 'suc' | 'lam' | 'google'
/** nen: nghiêng về nên làm. nghi: cần cân nhắc. thuong: chỉ để biết. chua: chưa đủ số. */
export type Side = 'nen' | 'nghi' | 'thuong' | 'chua'
export interface Clue { id: Ask; side: Side; text: string; note?: string }
export const askName = (id: Ask): string => ({ cho: tr('Kênh mới còn cửa không?'), can: tr('Có đủ người quan tâm không?'), mua: tr('Nên đăng lúc nào?'), suc: tr('Sức mua ra sao?'), lam: tr('Mình làm nổi không?'), google: tr('Hôm nay có ai tìm không?') })[id]

/** Kênh dưới chừng này sub thì gọi là kênh nhỏ, tạo chưa tới một năm thì gọi là kênh mới. */
export const SMALL = 10_000, YOUNG = 365 * 86_400_000
export interface Room { all: number; small: Row[]; young: Row[] }
/** Video của kênh nhỏ và kênh mới trong kết quả đã quét ở một nước, nhiều view đứng trước. null: chưa quét. */
export function room(rows: Row[], country: string, now: number): Room | null {
  const l = rows.filter(r => r.country === country).sort((a, b) => (b.video.views ?? 0) - (a.video.views ?? 0))
  return l.length ? { all: l.length, small: l.filter(r => r.channel?.subs != null && r.channel.subs < SMALL), young: l.filter(r => r.channel && now - Date.parse(r.channel.createdAt) < YOUNG) } : null
}
const low = (s: string) => s.replace(/^./, c => c.toLowerCase())
export const num = (v: number, digits = 0) => v.toLocaleString(locale(), { maximumFractionDigits: digits }), million = (v: number) => tr`${num(v / 1e6, v < 1e7 ? 1 : 0)} triệu`
const dayShort = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale(), mine() === 'vi' ? { day: 'numeric', month: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }), monthNames = (l: number[]) => mine() === 'vi' ? `tháng ${l.join(', ')}` : l.map(m => new Date(Date.UTC(2024, m - 1, 15)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' })).join(', ')
const DAY = 86_400_000, daysTo = (d: string, now: number) => Math.ceil((Date.parse(`${d}T00:00:00Z`) - now) / DAY)
/** Ngày cuối nên đăng của đợt đang mở, hoặc đợt sắp tới. */
function when(s: Season, now: number): Pick<Clue, 'side' | 'note'> {
  const from = s.from!, until = s.until!, span = tr`Nên đăng từ ${dayShort(from)} đến ${dayShort(until)}`, left = daysTo(until, now)
  if (left < 0) return { side: 'thuong', note: tr('Đợt đăng của mùa này vừa qua, nên để dành cho mùa sau.') }
  return daysTo(from, now) <= 0 ? { side: 'nen', note: tr`${span}. Đang đúng lúc, còn ${left} ngày.` } : { side: 'thuong', note: tr`${span}, còn ${daysTo(from, now)} ngày để chuẩn bị.` }
}
/** hot: undefined là chưa lấy được danh sách của Google. market: undefined là chưa lấy được số. */
export interface Around { country: string; lang: string; market?: Market | null; hot?: Trend | null; room: Room | null; now: number }
/** Sáu câu hỏi trước khi chọn một nước, mỗi câu một dòng trả lời kèm số. land: null khi Wikipedia tiếng đó chưa có bài. */
export function clues(land: Land | null, x: Around): Clue[] {
  const place = countryName(x.country), tongue = langIn(x.lang), s = land?.sig, r = x.room, m = x.market, top = r && (r.small[0] ?? r.young[0]), deaf = VOICE_MODELS.every(v => hoarse(v, x.lang)), weak = !!s && (['bung', 'it', 'giam'].includes(s.kind) || s.dir === 'xuong' && !lasting(s))
  return [
    r ? { id: 'cho', side: 'thuong', text: tr`${r.small.length} trong ${r.all} video là của kênh dưới ${num(SMALL)} sub, ${r.young.length} video của kênh tạo chưa tới một năm.`, ...(top && { note: tr`Cao nhất trong nhóm này: ${num(top.video.views ?? 0)} view.` }) } : { id: 'cho', side: 'chua', text: tr`Chưa biết. Quét ${place} rồi app lọc ra kênh nhỏ và kênh mới.` },
    land && s ? { id: 'can', side: weak ? 'nghi' : lasting(s) && s.dir !== 'xuong' ? 'nen' : 'thuong', text: tr`${moveText(s)}, nhìn nhiều năm thì ${low(s.label)}.`, ...(land.share !== null && { note: tr`Cứ 1 triệu lượt đọc Wikipedia ${tongue} thì có ${num(land.share, land.share < 10 ? 1 : 0)} lượt đọc chủ đề này.` }) } : { id: 'can', side: 'nghi', text: tr`Wikipedia ${tongue} chưa có bài về chủ đề này, có thể ít người quan tâm.` },
    !land?.season ? { id: 'mua', side: 'chua', text: tr('Chưa đủ 3 năm số liệu để biết mùa.') } : land.season.peak.length && land.season.from ? { id: 'mua', text: tr`Đông người quan tâm nhất vào ${monthNames(land.season.peak)}.`, ...when(land.season, x.now) } : { id: 'mua', side: 'nen', text: tr('Quanh năm gần như nhau, đăng lúc nào cũng được.') },
    m?.pop && m.net ? { id: 'suc', side: m.gdp && m.gdp.v >= 14_000 ? 'nen' : 'thuong', text: [tr`${million(m.pop.v * m.net.v / 100)} người dùng internet`, m.gdp && tr`thu nhập bình quân ${num(Math.round(m.gdp.v))} USD mỗi năm`].filter(Boolean).join(', ') + '.', note: tr`Ngân hàng Thế giới, số năm ${m.gdp?.year ?? m.pop.year}. Chỉ để đoán, app không biết giá quảng cáo thật.` } : { id: 'suc', side: 'chua', text: tr`Ngân hàng Thế giới chưa có số của ${place}.` },
    { id: 'lam', side: deaf ? 'thuong' : 'nen', text: deaf ? tr`Giọng AI ${tongue} còn yếu, nên nghe thử trước.` : tr`Có giọng AI ${tongue}, app dịch được kịch bản để bạn soát lại.` },
    x.hot ? { id: 'google', side: 'nen', text: tr`Có. Google Trends đang có "${x.hot.text}"${x.hot.traffic && tr`, ${x.hot.traffic} lượt tìm`}.` } : x.hot === null ? { id: 'google', side: 'thuong', text: tr('Hôm nay không nằm trong danh sách tìm nhiều. Chuyện kể lâu dài thì không cần có.') } : { id: 'google', side: 'chua', text: tr('Chưa lấy được danh sách của Google Trends.') },
  ]
}
/** Chủ đề có nằm trong danh sách đang tìm nhiều trên Google không. names: tên bài và các cách gọi của nó. */
export function hotIn(names: string[], list: Trend[]): Trend | null {
  const mine = names.map(fold).filter(n => n.length > (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}]/u.test(n) ? 1 : 3)), has = (text: string) => { const t = ` ${fold(text)} `; return mine.some(n => /^[\x20-\x7e]+$/.test(n) ? t.includes(` ${n} `) : t.includes(n)) }
  return list.find(t => has(t.text) || t.news.some(n => has(n.title))) ?? null
}
/** Nên tìm bài ở Wikipedia tiếng nào trước, đoán theo loại chữ đang gõ. */
export function tonguesFor(text: string, often: string[]): string[] {
  const near = mine() === 'vi' ? ['vi', 'en'] : ['en', 'vi'], by = /\p{Script=Hiragana}|\p{Script=Katakana}/u.test(text) ? ['ja'] : /\p{Script=Hangul}/u.test(text) ? ['ko'] : /\p{Script=Han}/u.test(text) ? ['ja', 'zh'] : /\p{Script=Thai}/u.test(text) ? ['th'] : /\p{Script=Arabic}/u.test(text) ? ['ar'] : /\p{Script=Devanagari}/u.test(text) ? ['hi'] : /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text) ? ['vi'] : []
  return [...new Set([...by, ...near, ...often.map(wikiLang)])].slice(0, 4)
}
/** Bài đứng đầu có đúng là chủ đề đang hỏi không. Không khớp thì app thử tiếng khác trước khi dùng tạm. */
export const fits = (text: string, l: Pick<Topic, 'title'>[]) => { const q = fold(text), t = fold(l[0]?.title ?? ''); return !!q && !!t && (t.includes(q) || q.includes(t)) }
/** Mỗi ngày bắt đầu từ một chỗ khác trong danh sách. day: số ngày. */
export const dailyOf = <T>(l: T[], day: number, n: number): T[] => l.length ? Array.from({ length: Math.min(l.length, n) }, (_, i) => l[(day * n + i) % l.length]!) : []
const PASSING = /\b(films?|movies?|albums?|songs?|bands?|(girl|boy|idol|musical|pop|music) groups?|tele(vision|novela)|series|seasons?|episode|character|tournaments?|championships?|competitions?|contest|elections?|club|team|websites?|online|internet|encyclopedia|google|company|app|software|games?|casino|gambling|bookmaker|betting|domain|repository|theorem|hypothesis|conjecture|statement about|protocol|programming|chatbot|letter of|wikimedia|disambiguation|same term|list of|political|electoral|parliament|legislature|congress|franchise|novels?|books?|media|bank|pay-per-view|martial arts|sexual|rape|porn\w*)\b/i
/** Nghề và vai của người đang nổi. Người xưa thì vẫn kể được. */
const FAMOUS = /\b(born|died|\(\d{4}\s?[–-]\s?\d{4}\)|singers?|rappers?|musicians?|actors?|actress|comedians?|players?|footballers?|boxers?|wrestlers?|skaters?|swimmers?|racing driver|coach|politicians?|president|presenter|minister|governor|senator|lawyer|youtuber|influencer|idols?|executive|business(man|woman|person|people)|entrepreneurs?|novelists?|writers?|authors?|journalists?|mangaka|manga artist|director|producer|first lady|wife|spouse|economist|activist|CEO|(co-)?founder|mayor|representative|officer|guitarist|conductor|model$|jurist|judge|personality|competitor|athlete|tarento)\b/i
/** Người mất trước năm 1950, hoặc lời giải thích nói rõ là thời xưa. */
const LONG_AGO = /\(?\b(c\. ?)?\d{3,4}\s?[–-]\s?(c\. ?)?(\d{3}|1[0-8]\d\d|19[0-4]\d)\b\)?|\b(ancient|medieval|BCE?|1?\d(st|nd|rd|th)[ -]century)\b/i
/** Chuyện kể được lâu, làm được nhiều tập. Người nổi tiếng, phim mới, trận đấu và trang web chỉ đông vài tuần. */
export const worthy = (t: Pick<Topic, 'title' | 'about'>) => t.about.length > 6 && !PASSING.test(t.about) && (LONG_AGO.test(t.about) || !FAMOUS.test(t.about)) && !/^(list|deaths|index) /i.test(t.title) && !/\b(19|20)\d\d\b/.test(t.title)

/** Lần quét gần nhất có video ở từ hai nước trở lên. kept: kết quả còn lưu trong máy. */
export function lastWide(recents: Recent[], kept: (q: Query) => ScanResult | null | undefined): { data: ScanResult; query: Query } | null {
  for (const { query } of recents) { if (Object.keys(query.terms).length < 2) continue; const data = kept(query); if (data && new Set(data.rows.map(r => r.country)).size > 1) return { data, query } } return null
}
/** Một nước đã chốt cho một chủ đề, kèm những gì thấy lúc đó. niche, name: ngách giữ lý do. backup: nước dự phòng. */
export interface Picked { topic: Topic; lang: string; country: string; word: string; niche: number; name: string; backup: string; at: number; facts: string[] }
export const MAX_PICKED = 100
export function cleanPicked(v: unknown): Picked[] {
  const real = (c: unknown) => COUNTRIES.some(k => k.code === c), text = (s: unknown, max: number) => typeof s === 'string' ? s.slice(0, max) : ''
  return (Array.isArray(v) ? v : []).flatMap((p): Picked[] => p && LANGS.includes(p.topic?.lang) && text(p.topic?.title, 300) && LANGS.includes(p.lang) && real(p.country) ? [{ topic: { lang: p.topic.lang, title: text(p.topic.title, 300), about: text(p.topic.about, 300) }, lang: p.lang, country: p.country, word: text(p.word, 200), niche: Number(p.niche) || 0, name: text(p.name, 100), backup: real(p.backup) ? p.backup : '', at: Number(p.at) || 0, facts: (Array.isArray(p.facts) ? p.facts : []).slice(0, 8).map((f: unknown) => text(f, 400)) }] : []).slice(0, MAX_PICKED)
}
export const pickedFor = (l: Picked[], t: Pick<Topic, 'lang' | 'title'>) => l.filter(p => p.topic.lang === t.lang && p.topic.title === t.title)
/** Câu chào để mèo dạy, theo thứ tiếng. */
export const HELLO: Record<string, string> = { en: 'Hello', vi: 'Xin chào', de: 'Hallo', fr: 'Bonjour', es: 'Hola', pt: 'Olá', it: 'Ciao', nl: 'Hoi', sv: 'Hej', no: 'Hei', da: 'Hej', pl: 'Cześć', ja: 'こんにちは', ko: '안녕하세요', zh: '你好', hi: 'नमस्ते', id: 'Halo', th: 'สวัสดี', tr: 'Merhaba', ar: 'مرحبا' }
