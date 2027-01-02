import { monthsAgo, type NewChannel } from './prefs.ts'
import type { Channel, Row, Video } from './types.ts'
import { clean, find, phrases, START, type Style, STYLES } from './words.ts'

// Mọi con số ở đây chỉ là đếm video và so số gốc của YouTube với mốc người dùng đặt. Không tính trung bình, tăng trưởng, view mỗi ngày hay điểm.

/** Các nấc của mốc view: 1, 2, 5 rồi nhân mười. */
export const MARKS: number[] = [3, 4, 5, 6, 7, 8].flatMap(p => [1, 2, 5].map(k => k * 10 ** p)).filter(n => n <= 1e8)
/** Mốc điền sẵn: nấc tròn lớn nhất không vượt số sub. Kênh ẩn số sub thì 10.000. */
export const markFor = (subs: number | null): number => subs === null ? 10_000 : MARKS.findLast(m => m <= subs) ?? MARKS[0]!
export interface Tally { of: number; hit: number; ids: string[]; hits: string[] }
export const tally = (l: Video[], mark: number): Tally => { const hits = l.filter(v => v.views !== null && v.views >= mark).map(v => v.id); return { of: l.length, hit: hits.length, ids: l.map(v => v.id), hits } }
const late = (l: Video[]) => [...l].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
const high = (l: Video[]) => [...l].sort((a, b) => (b.views ?? -1) - (a.views ?? -1))

/** Video chạm mốc đầu tiên của kênh. why: dai là kênh có nhiều video hơn số app đọc nên chưa biết, chua là chưa video nào chạm. */
export interface Early { video?: Video; nth?: number; months?: number; why?: 'dai' | 'chua' }
export function early(c: Channel, l: Video[], mark: number, whole: boolean): Early {
  if (!whole) return { why: 'dai' }
  const old = late(l).reverse(), at = old.findIndex(v => v.views !== null && v.views >= mark), v = old[at]; if (!v) return { why: 'chua' }
  const a = new Date(c.createdAt), b = new Date(v.publishedAt), m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0); return { video: v, nth: at + 1, months: Math.max(0, m) }
}
/** Mười video mới nhất đặt cạnh mười video liền trước. from, until: ngày đăng cũ nhất và mới nhất của nhóm mới. */
export interface Recent { now: Tally; before: Tally | null; from: string; until: string }
export function recent(l: Video[], mark: number, size = 10): Recent {
  const all = late(l), now = all.slice(0, size), old = all.slice(size, size * 2); return { now: tally(now, mark), before: old.length ? tally(old, mark) : null, from: now.at(-1)?.publishedAt ?? '', until: now[0]?.publishedAt ?? '' }
}
/** Nhóm độ dài tính bằng phút. to null: không giới hạn. */
export interface Band extends Tally { from: number; to: number | null }
export const bands = (l: Video[], mark: number): Band[] => ([[3, 8], [8, 20], [20, null]] as const).map(([from, to]) => ({ from, to, ...tally(l.filter(v => (from === 3 || v.durationSec >= from * 60) && (to === null || v.durationSec < to * 60)), mark) }))
/** Nhóm có nhiều video chạm mốc nhất. */
export const bestBand = (b: Band[]): Band | null => b.reduce<Band | null>((a, x) => x.hit > (a?.hit ?? 0) ? x : a, null)

const pad = (n: number) => String(n).padStart(2, '0'), dayKey = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
/** state: chuadoc là trước video cũ nhất app đọc được nên không biết, chuatoi là ngày chưa tới. */
export interface Cell { day: string; ids: string[]; state: '' | 'chuadoc' | 'chuatoi' }
/** month: số video 28 ngày qua. rest: số ngày từ video gần nhất. days: thứ trong tuần (0 là Chủ nhật), hours: khung ba giờ, nhiều video đứng trước. */
export interface Calendar { weeks: Cell[][]; month: number; rest: number | null; days: { day: number; of: number }[]; hours: { from: number; of: number }[] }
export function calendar(l: Video[], now: number, whole: boolean, weeks = 12): Calendar {
  const all = late(l), at = new Map<string, string[]>(), today = dayKey(now), oldest = all.at(-1) ? dayKey(new Date(all.at(-1)!.publishedAt)) : today, count = (f: (d: Date) => number) => { const m = new Map<number, number>(); for (const v of all) { const k = f(new Date(v.publishedAt)); m.set(k, (m.get(k) ?? 0) + 1) } return [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0]) }
  for (const v of all) { const k = dayKey(new Date(v.publishedAt)); at.set(k, [...(at.get(k) ?? []), v.id]) }
  const end = new Date(now), monday = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (end.getDay() + 6) % 7, 12)
  return { weeks: Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d): Cell => { const x = new Date(monday); x.setDate(x.getDate() - (weeks - 1 - w) * 7 + d); const day = dayKey(x); return { day, ids: at.get(day) ?? [], state: day > today ? 'chuatoi' : !whole && day < oldest ? 'chuadoc' : '' } })),
    month: all.filter(v => now - Date.parse(v.publishedAt) < 28 * 86_400_000).length, rest: all[0] ? Math.max(0, Math.floor((now - Date.parse(all[0].publishedAt)) / 86_400_000)) : null,
    days: count(d => d.getDay()).map(([day, of]) => ({ day, of })), hours: count(d => Math.floor(d.getHours() / 3) * 3).map(([from, of]) => ({ from, of })) }
}

/** Một loạt video cùng kiểu tên. top: video nhiều view nhất của loạt. */
export interface Series extends Tally { name: string; top: Video }
const LEAST = 3
/** Các phần cố định có thể có trong một tên: từng khúc giữa dấu gạch, dấu hai chấm, và chữ mở đầu. */
function frames(title: string): string[] {
  const t = clean(title), cut = t.split(/\s*[|｜/•·:：()[\]【】「」]\s*|\s+[-–—]\s+/).map(s => clean(s.replace(/[#№]?\s*\d+\s*$/u, '').replace(/^(?:tập|phần|part|ep\.?|episode|folge|#)\s*\d+\s*/iu, ''))).filter(s => /\p{L}{2}/u.test(s)), ask = START.exec(t)?.[0]
  return [...new Set([...cut, ...(ask ? [`${ask} …`] : [])])]
}
/** Gom video cùng loạt: loạt đông đứng trước, mỗi video chỉ nằm trong một loạt. Phần có ở gần hết video (tên kênh, khẩu hiệu) thì bỏ. */
export function series(l: Video[], mark: number, max = 8): Series[] {
  const at = new Map<string, { name: string; list: Video[] }>(); for (const v of l) for (const f of frames(v.title)) { const k = f.toLowerCase(), x = at.get(k) ?? { name: f, list: [] }; x.list.push(v); at.set(k, x) }
  const used = new Set<string>(), out: Series[] = [], most = Math.max(LEAST, l.length * .8)
  for (const x of [...at.values()].filter(x => x.list.length >= LEAST && x.list.length <= most).sort((a, b) => b.list.length - a.list.length || b.name.length - a.name.length)) {
    const mine = x.list.filter(v => !used.has(v.id)); if (mine.length < LEAST) continue
    for (const v of mine) used.add(v.id); out.push({ name: x.name, top: high(mine)[0]!, ...tally(mine, mark) }); if (out.length >= max) break
  }
  return out.sort((a, b) => b.of - a.of)
}
const rowsOf = (l: Video[]): Row[] => l.map(video => ({ country: '', video, channel: null }))
export interface Worded extends Tally { text: string }
/** Kiểu đặt tiêu đề và các cụm chữ kênh dùng đi dùng lại. */
export function titles(l: Video[], mark: number): { styles: (Tally & { key: Style; label: string })[]; words: Worded[] } {
  return { styles: (Object.entries(STYLES) as [Style, typeof STYLES[Style]][]).map(([key, s]) => ({ key, label: s.label, ...tally(l.filter(v => s.test(v.title)), mark) })), words: phrases(rowsOf(l), 16, 1).map(text => ({ text, ...tally(l.filter(v => find(v.title, text)), mark) })) }
}
/** Chủ đề của kênh, viết bằng chữ của chính kênh: cụm hay lặp trong tiêu đề, thiếu thì lấy thẻ dùng ở nhiều video. */
export function topics(l: Video[], max = 8): string[] {
  const tags = new Map<string, number>(); for (const v of l) for (const t of new Set(v.tags.map(t => clean(t).toLowerCase()))) if (t && t.length <= 60) tags.set(t, (tags.get(t) ?? 0) + 1)
  const all = [...new Set([...phrases(rowsOf(l.map(v => ({ ...v, title: v.title.replace(/[[(【][^\])】]*[\])】]/g, ' ') }))), max, 1).filter(t => t.length > 3), ...[...tags].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([t]) => t)])]
  // Mảnh của một cụm dài hơn đã đứng trước thì bỏ, ví dụ "người đã đi" khi đã có "người đã đi trước thời đại".
  return all.filter((t, i) => !all.slice(0, i).some(x => ` ${x} `.includes(` ${t} `))).slice(0, max)
}

/** Kênh gặp trong các lần quét: mới, ít sub mà có video nhiều view, theo mốc người dùng đặt trong Cài đặt. hits: các video đó, cao nhất trước. */
export interface Find { channel: Channel; hits: Video[] }
export function finds(rows: Row[], f: NewChannel, now: number, skip: ReadonlySet<string>, max = 8): Find[] {
  const since = monthsAgo(f.months, now), at = new Map<string, { channel: Channel; hits: Map<string, Video> }>()
  for (const { channel: c, video: v } of rows) { if (!c || skip.has(c.id) || c.subs === null || (f.subs !== null && c.subs > f.subs) || c.createdAt.slice(0, 10) < since || v.views === null || v.views < (f.views ?? 0)) continue; const x = at.get(c.id) ?? { channel: c, hits: new Map() }; x.hits.set(v.id, v); at.set(c.id, x) }
  return [...at.values()].map(x => ({ channel: x.channel, hits: high([...x.hits.values()]) })).sort((a, b) => b.hits.length - a.hits.length || (b.hits[0]!.views ?? 0) - (a.hits[0]!.views ?? 0)).slice(0, max)
}

/** Người dùng kết luận về một kênh. */
export type Say = 'hoc' | 'xem' | 'bo'
export const SAYS: Record<Say, string> = { hoc: 'Học theo', xem: 'Xem thêm', bo: 'Bỏ' }
/** mark: mốc view riêng của kênh này. */
export interface Note { mark?: number; say?: Say; why?: string; at: number }
export type Notes = Record<string, Note>
const isId = (id: string) => /^UC[\w-]{22}$/.test(id)
export function cleanNotes(x: any): Notes {
  return Object.fromEntries(Object.entries(x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, any> : {}).flatMap(([id, v]): [string, Note][] => {
    const mark = Number.isInteger(v?.mark) && v.mark > 0 ? v.mark as number : 0, say = Object.hasOwn(SAYS, v?.say) ? v.say as Say : undefined, why = typeof v?.why === 'string' ? v.why.trim().slice(0, 300) : ''
    return isId(id) && (mark || say) ? [[id, { ...(mark && { mark }), ...(say && { say, ...(why && { why }) }), at: typeof v.at === 'number' ? v.at : 0 }]] : []
  }).sort((a, b) => b[1].at - a[1].at).slice(0, 1000))
}
/** Sửa một phần ghi chú. null: bỏ phần đó. */
export const putNote = (m: Notes, id: string, p: { mark?: number | null; say?: Say | null; why?: string }, now: number): Notes => cleanNotes({ ...m, [id]: { ...m[id], ...p, at: now } })

/** Một kênh gói gọn trên một thẻ hoặc một cột so sánh. */
export interface Card { channel: Channel; mark: number; of: number; hit: number; last: string; tops: Video[]; early: Early; recent: Recent; best: Band | null; month: number; whole: boolean; note?: Note }
export function cardOf(channel: Channel, l: Video[], whole: boolean, note?: Note, mark = note?.mark ?? markFor(channel.subs), now = Date.now()): Card {
  const { of, hit } = tally(l, mark); return { channel, mark, of, hit, last: late(l)[0]?.publishedAt ?? '', tops: high(l).slice(0, 3), early: early(channel, l, mark, whole), recent: recent(l, mark), best: bestBand(bands(l, mark)), month: calendar(l, now, whole, 1).month, whole, ...(note && { note }) }
}
/** Các link kênh, link video hoặc @tên trong một đoạn chữ vừa dán. */
export const linksIn = (s: string, max = 10): string[] => [...new Set(s.split(/[\s,;]+/).filter(w => /^(https?:\/\/)?((www|m)\.)?(youtube\.com|youtu\.be)\/./i.test(w) || /^@[^\s/?#]+$/.test(w) || isId(w)))].slice(0, max)
