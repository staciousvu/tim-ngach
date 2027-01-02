import type { Hint } from './landai.ts'
import { groupOf, levels, million, num, type Picked, worthy } from './lands.ts'
import type { Market } from './market.ts'
import { ANY, COUNTRIES, countryName } from './places.ts'
import type { Rise } from './rising.ts'
import type { Niche, Recent } from './types.ts'
import { type Known, LANGS, type Topic } from './wiki.ts'
import { dayText, lang as mine, locale, tr } from './lang.ts'

// Trang So nước lúc chưa gõ gì: bản đồ có số sẵn, chủ đề đang được đọc nhiều lên ở từng nước, chủ đề đáng so và những lần so gần đây. Số đều là số mở, không có số của YouTube.

/** Một chủ đề nhìn từ trang đầu. topic: bài để đem so, lấy tiếng của app nếu có. en: tên bài tiếng Anh, để vẽ đường lên xuống. langs: có bài ở mấy thứ tiếng. */
export interface Seed { topic: Topic; name: string; about: string; en: string; langs: number }
/** times: được đọc gấp mấy lần trước đó. */
export interface Hot extends Seed { at: Topic[]; times: number; least: boolean }
/** why, lands: AI nói vì sao và nên xem nước nào trước. Trống khi app tự chọn. */
export interface Idea extends Seed { why: string; lands: string[]; times?: number }
const WIDE = 3 // ít thứ tiếng hơn thì không có gì để so
const places = (k: Known): Topic[] => LANGS.flatMap(l => k.at[l] && groupOf(l, []).length ? [{ lang: l, title: k.at[l], about: '' }] : [])
function seed(k: Known): Seed & { at: Topic[] } | null {
  const at = places(k), own = at.find(t => t.lang === mine()) ?? at.find(t => t.lang === 'en') ?? at[0]; if (!own || at.length < WIDE) return null
  const about = k.about[mine()] ?? k.about.en ?? ''; return { topic: { ...own, about }, name: k.names[mine()] ?? k.names.en ?? k.title, about, en: k.at.en ?? '', langs: at.length, at }
}
/** Xét bằng lời giải thích tiếng Anh, vì bài ở tiếng nào cũng có. */
export const tellable = (k: Known) => worthy({ title: k.names.en ?? k.title, about: k.about.en ?? '' })
/** Chủ đề kể được lâu trong danh sách đang lên của một nước, giữ nguyên thứ tự. */
export function hotHere(rise: Rise[], known: Known[], most = 5): Hot[] {
  const by = new Map(known.map(k => [k.title, k])), seen = new Set<string>()
  return rise.flatMap((r): Hot[] => { const k = by.get(r.title), s = k && tellable(k) ? seed(k) : null; if (!s || seen.has(s.name)) return []; seen.add(s.name); return [{ ...s, times: r.times, least: r.least }] }).slice(0, most)
}
/** Gợi ý của AI đã tìm ra bài thật. null: không có bài, hoặc quá ít nước có bài để so. */
export function ideaOf(h: Hint, k: Known | undefined): Idea | null {
  const s = k && seed(k); if (!s) return null; const { at, ...rest } = s; return { ...rest, name: h.name, why: h.why, lands: h.lands.filter(l => at.some(t => t.lang === l)) }
}

/** Bậc từ 1 tới 5 để tô bản đồ. suc: thu nhập bình quân. mang: số người dùng internet. 0: chưa có số. */
const online = (x: Market) => x.pop && x.net ? x.pop.v * x.net.v / 100 : null
export function marketRanks(m: Record<string, Market>): { suc: Record<string, number>; mang: Record<string, number> } {
  const of = (f: (x: Market) => number | null) => levels(Object.entries(m).map(([lang, x]) => ({ lang, share: f(x) }))); return { suc: of(x => x.gdp?.v ?? null), mang: of(online) }
}
/** Nước này đứng thứ mấy trong các nước có số. null: nước này chưa có số. */
export function standing(m: Record<string, Market>, country: string): { suc: [number, number] | null; mang: [number, number] | null } {
  const of = (f: (x: Market) => number | null): [number, number] | null => { const all = Object.values(m).map(f).filter(v => v !== null), own = m[country] && f(m[country]); return own == null ? null : [1 + all.filter(v => v > own).length, all.length] }
  return { suc: of(x => x.gdp?.v ?? null), mang: of(online) }
}
/** Số của một nước, chưa có số thì trống. money, people: viết gọn cho thẻ nước. suc, mang: viết đủ cho bản đồ. */
export const marketText = (m: Market | undefined) => ({ money: m?.gdp ? tr`${num(Math.round(m.gdp.v))} USD mỗi năm` : '', people: m && online(m) !== null ? tr`${million(online(m)!)} người` : '', suc: m?.gdp ? tr`Thu nhập bình quân ${num(Math.round(m.gdp.v))} USD mỗi năm` : '', mang: m && online(m) !== null ? tr`${million(online(m)!)} người dùng internet` : '' })

/** Nước này dính tới bạn ra sao. settled: các chủ đề đã chốt làm ở đây. */
export interface Own { settled: string[]; often: boolean; niches: number; scanned: boolean }
export function ownLands(x: { picked: Picked[]; often: string[]; niches: Pick<Niche, 'query'>[]; recents: Recent[] }): Record<string, Own> {
  const out: Record<string, Own> = {}, of = (c: string): Own | null => c !== ANY && COUNTRIES.some(k => k.code === c) ? out[c] ??= { settled: [], often: false, niches: 0, scanned: false } : null
  for (const p of x.picked) of(p.country)?.settled.push(p.topic.title); for (const c of x.often) { const o = of(c); if (o) o.often = true }
  for (const n of x.niches) for (const c of Object.keys(n.query?.terms ?? {})) { const o = of(c); if (o) o.niches++ } for (const r of x.recents) for (const c of Object.keys(r.query.terms)) { const o = of(c); if (o) o.scanned = true } return out
}
/** Nước mở sẵn khi vào trang: nước có mặt trong nhiều lần quét nhất, rồi tới nước hay quét, rồi tới nước đã chốt. */
export function homeLand(x: { recents: Recent[]; often: string[]; picked: Picked[] }): string {
  const n = new Map<string, number>(), real = (c: string) => c !== ANY && COUNTRIES.some(k => k.code === c); for (const r of x.recents) for (const c of Object.keys(r.query.terms)) if (real(c)) n.set(c, (n.get(c) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? x.often.find(real) ?? x.picked[0]?.country ?? ''
}
export const ownLevel = (o: Own | undefined) => !o ? 0 : o.settled.length ? 5 : o.often ? 4 : o.niches ? 3 : o.scanned ? 2 : 0

/** Một chủ đề đã đem so. langs: các nhóm nước đáng làm nhất lúc đó, đáng nhất đứng đầu. ai: do AI chọn. at: 0 là không rõ ngày. */
export interface Seen { topic: Topic; at: number; langs: string[]; ai: boolean }
const MAX_SEEN = 12, same = (a: Topic, b: Topic) => a.lang === b.lang && a.title === b.title
export const putSeen = (l: Seen[], s: Seen): Seen[] => [s, ...l.filter(x => !same(x.topic, s.topic))].slice(0, MAX_SEEN)
/** Lần so ghi lúc AI chưa trả lời xong thì lấy theo câu trả lời đã có sau đó. picks: các nhóm nước AI chọn cho chủ đề này. */
export const withAi = (l: Seen[], picks: (t: Topic) => string[] | undefined): Seen[] => l.map(s => { const p = s.ai ? undefined : picks(s.topic); return p?.length ? { ...s, langs: p.slice(0, 3), ai: true } : s })
export function cleanSeen(v: unknown): Seen[] {
  return (Array.isArray(v) ? v : []).flatMap((s): Seen[] => s && LANGS.includes(s.topic?.lang) && typeof s.topic.title === 'string' && s.topic.title ? [{ topic: { lang: s.topic.lang, title: s.topic.title.slice(0, 300), about: String(s.topic.about ?? '').slice(0, 300) }, at: Number(s.at) || 0, langs: (Array.isArray(s.langs) ? s.langs : []).filter((l: unknown) => LANGS.includes(l as string)).slice(0, 3), ai: s.ai === true }] : []).slice(0, MAX_SEEN)
}
/** Bản cũ chưa ghi lại lần so, nhưng câu trả lời của AI trong tháng thì còn. got: mã câu hỏi và câu trả lời, mới nhất nằm cuối. */
export function pastLooks(got: Record<string, unknown>): Seen[] {
  return cleanSeen(Object.entries(got).reverse().map(([id, o]) => { const q = /^nuoc:\w+:chon:(\[.+)$/.exec(id)?.[1]; try { const [, lang, title] = /^([^:]+):(.+)$/s.exec(JSON.parse(q!)[0])!; return { topic: { lang, title, about: '' }, at: 0, langs: (o as any).picks.map((p: any) => p.lang), ai: true } } catch { return null } }))
}
/** Một câu tóm tắt lần so đó: so lúc nào, nghiêng về nước nào. often: nước hay quét, để gọi tên nhóm nước theo nước bạn hay làm. */
export function leanSaid(s: Seen, often: string[], now: number): string {
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0), ago = Math.round((day(now) - day(s.at)) / 864e5), when = !s.at ? tr('Trong tháng này') : ago <= 0 ? tr('Hôm nay') : ago === 1 ? tr('Hôm qua') : tr`Ngày ${dayText(s.at)}`, [first, ...rest] = s.langs.map(l => countryName(groupOf(l, often)[0]!))
  if (!first) return tr`${when}, chưa nước nào nổi hẳn.`; const then = new Intl.ListFormat(locale(), { type: 'conjunction' }).format(rest)
  return s.ai ? rest.length ? tr`${when}, AI nghiêng về ${first}, rồi ${then}.` : tr`${when}, AI nghiêng về ${first}.` : rest.length ? tr`${when}, đáng xem nhất là ${first}, rồi ${then}.` : tr`${when}, đáng xem nhất là ${first}.`
}
