import type { Rise } from './rising.ts'
import type { Trend } from './trends.ts'
import type { Idea, Niche, Query, QueueItem } from './types.ts'
import { type Kind, type Month, avg, read } from './wiki.ts'
import { clean, type Keyword, LINK, seg } from './words.ts'
import { locale, tr } from './lang.ts'

// Phần tính của trang Từ khóa: gom cụm, ẩn từ rác, đọc tín hiệu, dấu hành trình và rổ. Số ở đây là của Wikipedia và Google Trends, không có số của YouTube.

/** Một từ trong cụm. topic: tên bài Wikipedia. hot: lượt tìm Google Trends báo. times: được đọc gấp mấy lần trước đó. */
export interface Term { text: string; vi?: string; about?: string; topic?: string; hot?: string; times?: number; news?: string }
export interface Cluster { id: string; name: string; vi?: string; terms: Term[] }
/** Một từ nằm trong rổ. set: cụm hay ngách mà nó được lấy ra. */
export interface Held { text: string; country: string; set?: string }

export const fold = (s: string) => clean(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
/** Chủ đề đang nóng: bài Wikipedia đang được đọc nhiều lên, rồi tới từ đang được tìm nhiều trên Google. Trùng nhau thì gộp làm một. */
export function hotTerms(rise: (Rise & { about: string })[], trends: Trend[]): Term[] {
  const out = new Map<string, Term>()
  for (const r of rise) out.set(fold(r.title), { text: r.title, topic: r.title, times: r.times, ...(r.about && { about: r.about }) })
  for (const t of trends) { const k = fold(t.text), had = out.get(k), news = t.news[0]?.title; if (had) had.hot = t.traffic || '+'; else out.set(k, { text: t.text, hot: t.traffic || '+', ...(news && { news }) }) }
  return [...out.values()]
}

const COMMON = new Set('news video videos vlog live full new best top funny viral trending trend shorts short youtube us usa uk world today latest breaking documentary documentaries movie movies film music song songs official channel subscribe hd 4k update updates story stories history tin tuc moi nhat hay hot phim nhac video clip review reviews tutorial how why what'.split(' '))
/** Từ quá chung, chỉ có số, hoặc đúng bằng tên một kênh thì không tìm ra ngách nào. names: tên kênh đã gộp dấu. */
export function junk(text: string, names: ReadonlySet<string> = new Set()): boolean {
  const t = fold(text).replace(/^#/, ''), words = t.split(' '); return t.length < 2 || /^[\d\s.,/-]+$/.test(t) || names.has(t) || words.every(w => COMMON.has(w) || /^\d+$/.test(w))
}
/** Chữ có trong lời giải thích của rất nhiều bài nhưng không nói lên ngách nào, đã gộp dấu. */
const BLAND = new Set('born died united states state kingdom series serie season episode former current upcoming first second third national international general name names list liste lista set part teil partie parte based known since between during several people person year years century siecle jahr jahre annee ano anos geboren nee nacido nacida nascido nascida ehemaliger ehemalige ancien ancienne wikimedia 日本 時代 中国 韓国 한국 대한민국 미국'.split(' '))
/** Tên nước và quốc tịch ở các thứ tiếng app hỗ trợ: chủ đề chỉ chung quốc tịch thì không thành ngách. */
const NATION = /^(ameri[ck]|estadounid|norteameric|brit(i|ann)|engl(and|ish|isch)|angla?is|ingles|scott?ish|irish|irland|welsh|deutsch|german[yi]?|aleman|allemand|franzos|francais|frances|france$|french|espan|spani|spain|ital[iy]|brasil|brazil|portug|mexi[ckq]|argentin|colombi|kolumb|japan|japon|[ck]orea|coree|chin(a|ese|ois|esisch)|taiwan|india(n|ns)?$|indien|indisch|austri|autrich|osterreich|ungar|hungar|hongr|russi|russe$|ukrain|turk(ey|ish|isch)|turc|turquie|polish|poland|polnisch|polonais|canad|kanad|austral|nigeri|belg)/
/** Tiếng Việt viết rời từng tiếng, một tiếng lẻ thường không có nghĩa nên lấy từng cặp: "ca sĩ", "cầu thủ". */
const VIET = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, SPLIT = new Set('nguoi nam sinh mat thu lan cac nhung'.split(' ')), PAIRS = new Set(['viet nam', 'han quoc', 'trung quoc', 'nhat ban', 'thai lan', 'hoa ky', 'quoc gia', 'tri gia', 'nguyen van', 'nguyen thi', 'tran van', 'le van'])
const wordy = (s: string) => [...seg.segment(s)].filter(x => x.isWordLike).map(x => x.segment), dull = (w: string) => /^\d+$/.test(w) || LINK.has(w.toLowerCase())
const tokens = (s: string) => [...new Set(wordy(s).filter(w => w.length > 2 && !dull(w) && !BLAND.has(fold(w))))]
/** Chữ để gom các chủ đề nóng. Phần trong ngoặc là năm sinh, năm mất hoặc loại bài nên bỏ. Chữ Hán, chữ Hàn thì hai chữ đã là một từ. */
function labels(s: string): string[] {
  const bare = s.replace(/[(（][^)）]*[)）]?/g, ' ')
  if (VIET.test(bare)) return [...new Set(bare.split(/[,;:.–-]/).flatMap(part => { const w = wordy(part); return w.slice(1).flatMap((b, i) => { const a = w[i]!, pair = `${a} ${b}`; return [a, b].some(x => dull(x) || SPLIT.has(fold(x))) || PAIRS.has(fold(pair)) ? [] : [pair] }) }))]
  return [...new Set(wordy(bare).filter(w => (w.length > 2 || /^[\p{Script=Han}\p{Script=Hangul}]{2}$/u.test(w)) && !dull(w) && !BLAND.has(fold(w)) && !BLAND.has(w) && !NATION.test(fold(w))))]
}
/** Gom các từ có chung một chữ. Chữ nào gom được nhiều từ nhất thì gom trước. least: ít nhất bao nhiêu từ mới thành cụm. Trả về các cụm và những từ còn lẻ. */
export function bunch(terms: Term[], least = 2, full = false): { clusters: Cluster[]; rest: Term[] } {
  const by = new Map<string, { name: string; at: Set<number> }>()
  terms.forEach((t, i) => { for (const w of full ? labels(`${t.text}, ${t.about ?? ''}`) : tokens(t.text)) { const k = fold(w); if (COMMON.has(k)) continue; const g = by.get(k) ?? { name: w, at: new Set<number>() }; g.at.add(i); by.set(k, g) } })
  const left = new Set(terms.keys()), clusters: Cluster[] = [], live = [...by.entries()].filter(([, g]) => g.at.size >= least)
  for (;;) {
    let top: [string, number[]] | null = null; for (const [k, g] of live) { const mine = [...g.at].filter(i => left.has(i)); if (mine.length >= least && (!top || mine.length > top[1].length)) top = [k, mine] }
    if (!top) break; for (const i of top[1]) left.delete(i)
    clusters.push({ id: top[0], name: by.get(top[0])!.name, terms: top[1].map(i => terms[i]!) })
  }
  return { clusters, rest: [...left].map(i => terms[i]!) }
}
const alone = (t: Term): Cluster => ({ id: fold(t.text), name: t.text, terms: [t] })
/** Cụm của các chủ đề nóng. groups: cách AI xếp, items là số thứ tự tính từ 1. Chưa có AI thì gom theo chữ chung trong lời giải thích của Wikipedia. */
export function hotClusters(terms: Term[], groups: { name: string; vi: string; items: number[] }[] = [], skip: number[] = []): Cluster[] {
  if (!groups.length) { const b = bunch(terms, 3, true); return [...b.clusters, ...b.rest.map(alone)] }
  const used = new Set(skip), out = groups.flatMap((g): Cluster[] => { const mine = g.items.filter(n => terms[n - 1] && !used.has(n) && !!used.add(n)); return mine.length ? [{ id: fold(g.name), name: g.name, ...(g.vi && { vi: g.vi }), terms: mine.map(n => terms[n - 1]!) }] : [] })
  return [...out, ...terms.filter((_, i) => !used.has(i + 1)).map(alone)]
}

/** Cả Wikipedia của thứ tiếng đó tăng hay giảm bao nhiêu lần trong cùng những tháng ấy. Người đọc Wikipedia đang ít đi, mỗi tiếng giảm một kiểu, nên phải trừ ra thì mới so được giữa các nước. Thiếu tháng nào thì trả về 1. */
function tide(list: Month[], total: Month[]): number { const by = new Map(total), sum = (l: Month[]) => l.reduce((n, m) => n + (by.get(m[0]) || NaN), 0), x = sum(list.slice(-3)) / sum(list.slice(-15, -12)); return x > 0 && Number.isFinite(x) ? x : 1 }
/** Lượt đọc gần đây so với cùng kỳ năm trước, và cả quãng dài thì bền hay chỉ nổi một lần. spark: 48 tháng để vẽ. */
export interface Signal { dir: 'len' | 'xuong' | 'ngang' | 'chua'; change: number; kind: Kind; label: string; why: string; recent: number; spark: number[]; month: string; title: string; lang: string }
export function signal(title: string, lang: string, list: Month[], total: Month[] = []): Signal {
  const v = list.map(m => m[1]), now = avg(v.slice(-3)), was = v.length >= 15 ? avg(v.slice(-15, -12)) : 0, r = read(list, total), change = was ? now / was / tide(list, total) - 1 : 0
  return { dir: !was ? 'chua' : change > .15 ? 'len' : change < -.15 ? 'xuong' : 'ngang', change, kind: r.kind, label: r.label, why: r.why, recent: Math.round(r.recent), spark: v.slice(-48), month: list.at(-1)?.[0] ?? '', title, lang }
}
const LASTING: Record<Kind, number> = { ben: 3, tang: 3, mua: 2, dangbung: 1, giam: 0, moi: 0, bung: -1, it: -2 }
/** Vừa đang lên vừa bền thì cao nhất. Chỉ để xếp thứ tự, không hiện ra. */
export const rank = (s?: Signal | null) => !s ? 0 : LASTING[s.kind] + (s.dir === 'len' ? 2 : s.dir === 'xuong' ? -1 : 0)
export const lasting = (s: Signal) => LASTING[s.kind] >= 2
/** So với cùng kỳ năm trước, viết thành chữ. */
export const moveText = (s: Signal) => s.dir === 'chua' ? tr('Chưa đủ số để so') : s.dir === 'ngang' ? tr('Ngang năm trước') : s.change >= 1 ? tr`Gấp ${(1 + s.change).toLocaleString(locale(), { maximumFractionDigits: 1 })} lần năm trước` : s.dir === 'len' ? tr`Tăng ${Math.round(s.change * 100)}%` : tr`Giảm ${Math.round(-s.change * 100)}%`

/** Một từ khóa đã đi tới đâu trong app. */
export interface Trail { saved?: true; scanned?: Query; waiting?: true; niche?: { id: number; name: string }; idea?: { id: number; title: string; written: boolean } }
export interface Places { keywords: Keyword[]; recents: Query[]; queue: QueueItem[]; niches: Niche[]; ideas: Idea[] }
export function trailsOf(words: string[], p: Places): Trail[] {
  const has = (q: Query | null, k: string) => !!q && Object.values(q.terms).some(t => fold(t) === k), names = p.niches.map(n => ({ n, notes: new Set(n.notes.split('\n').map(l => fold(l.replace(/^- /, '')))) })), titles = p.ideas.map(i => ({ i, t: ` ${fold(i.title)} ` }))
  return words.map(w => {
    const k = fold(w), scanned = p.recents.find(q => has(q, k)) ?? p.queue.find(q => q.state === 'xong' && has(q.query, k))?.query, niche = names.find(x => has(x.n.query, k) || fold(x.n.name) === k || x.notes.has(k))?.n, idea = k.length > 2 ? titles.find(x => x.t.includes(` ${k} `))?.i : undefined
    return { ...(p.keywords.some(x => fold(x.text) === k) && { saved: true as const }), ...(scanned && { scanned }), ...(p.queue.some(q => q.state === 'cho' && has(q.query, k)) && { waiting: true as const }), ...(niche && { niche: { id: niche.id, name: niche.name } }), ...(idea && { idea: { id: idea.id, title: idea.title, written: !!idea.draft?.parts.length } }) }
  })
}
const DAY = 86_400_000, IDLE = 7 * DAY, AGAIN = 30 * DAY
/** Từ lưu đã lâu mà chưa đụng tới. Mỗi ngày nhắc nhiều nhất một từ, trả lời Giữ thì 30 ngày sau mới nhắc lại. */
export interface Nudged { day: string; id: number; kept: Record<string, number> }
export function forgotten(list: Keyword[], trails: Trail[], n: Nudged, day: string, now: number): Keyword | null {
  const idle = list.filter((k, i) => { const t = trails[i] ?? {}; return now - k.at >= IDLE && !t.scanned && !t.waiting && !t.niche && !t.idea && !(now - (n.kept[k.id] ?? 0) < AGAIN) })
  return n.day === day ? idle.find(k => k.id === n.id) ?? null : idle.sort((a, b) => a.at - b.at)[0] ?? null
}
export function cleanHeld(v: unknown): Held[] {
  const seen = new Set<string>(); return (Array.isArray(v) ? v : []).flatMap((x): Held[] => { const text = clean(String(x?.text ?? '')).slice(0, 100), country = String(x?.country ?? '').slice(0, 3), k = fold(text); if (!k || seen.has(k)) return []; seen.add(k); const set = clean(String(x?.set ?? '')).slice(0, 60); return [{ text, country, ...(set && { set }) }] }).slice(0, 100)
}
/** Chữ người dùng bôi đen có giống một từ khóa không: một dòng, không quá dài. */
export const pickable = (s: string): string => { const t = clean(s).replace(/^["“”'‘’.,:;!?()[\]-]+|["“”'‘’.,:;()[\]-]+$/g, '').trim(); return t.length >= 2 && t.length <= 80 && !/\n/.test(s.trim()) && t.split(' ').length <= 10 && /\p{L}/u.test(t) ? t : '' }
