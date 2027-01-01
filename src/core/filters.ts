import type { Channel, Row } from './types.ts'

export interface Filter {
  minViews?: number | null; maxViews?: number | null; minSubs?: number | null; maxSubs?: number | null
  maxVideos?: number | null; channelAfter?: string; publishedAfter?: string; text?: string; country?: string
  exact?: boolean; minMinutes?: number | null; maxMinutes?: number | null
}
/** Bộ lọc lưu lại nhớ ngày theo khoảng cách tới hôm nay, để "kênh tạo trong 12 tháng qua" không cũ dần. */
export type StoredFilter = Filter & { channelDays?: number; publishedDays?: number }
const DAY = 86_400_000, NUMS = ['minViews', 'maxViews', 'minSubs', 'maxSubs', 'maxVideos', 'minMinutes', 'maxMinutes'] as const, DATES = [['channelAfter', 'channelDays'], ['publishedAfter', 'publishedDays']] as const
export function packFilter(f: StoredFilter, now: number): StoredFilter {
  const o: StoredFilter = {}
  for (const k of NUMS) if (typeof f?.[k] === 'number' && Number.isFinite(f[k])) o[k] = f[k]
  for (const [k, d] of DATES) { const v = f?.[k] ?? '', n = f?.[d]; if (/^\d{4}-\d\d-\d\d$/.test(v)) o[d] = Math.max(0, Math.floor((now - Date.parse(v)) / DAY)); else if (typeof n === 'number' && n >= 0) o[d] = Math.round(n) }
  if (typeof f?.text === 'string' && f.text.trim()) { o.text = f.text.trim().slice(0, 200); if (f.exact) o.exact = true }
  return o
}
export function openFilter({ channelDays, publishedDays, ...f }: StoredFilter, now: number): Filter {
  const day = (n: number) => new Date(now - n * DAY).toISOString().slice(0, 10)
  return { ...f, ...(channelDays !== undefined && { channelAfter: day(channelDays) }), ...(publishedDays !== undefined && { publishedAfter: day(publishedDays) }) }
}
export type SortKey = 'views' | 'likes' | 'comments' | 'subs' | 'videoCount' | 'published' | 'created' | 'duration'

const raw: Record<SortKey, (r: Row) => number | string | null> = {
  views: r => r.video.views, likes: r => r.video.likes, comments: r => r.video.comments, subs: r => r.channel?.subs ?? null,
  videoCount: r => r.channel?.videoCount ?? null, published: r => r.video.publishedAt || null, created: r => r.channel?.createdAt || null,
  duration: r => r.video.durationSec,
}
/** Số bị ẩn (null) không bao giờ được coi là 0: khi lọc theo số đó, dòng bị loại. */
const between = (v: number | null | undefined, lo?: number | null, hi?: number | null) => {
  if (lo == null && hi == null) return true
  if (v == null) return false
  return (lo == null || v >= lo) && (hi == null || v <= hi)
}
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

export const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u
/** Mặc định: có đủ các chữ, không cần đúng thứ tự hay dấu. Đúng cụm từ: liền nhau, đúng dấu, không phân biệt hoa thường. */
export function matcher(text: string | undefined, exact = false): (s: string) => boolean {
  const t = (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!t) return () => true
  if (exact) {
    const body = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(NO_SPACES.test(t) ? body : `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'iu')
    return s => re.test(s.normalize('NFC').replace(/\s+/g, ' '))
  }
  const words = fold(t).split(' ')
  return s => { const x = fold(s); return words.every(w => x.includes(w)) }
}

export function applyFilter(rows: Row[], f: Filter, titleOnly = false): Row[] {
  const match = matcher(f.text, f.exact)
  return rows.filter(r => between(r.video.views, f.minViews, f.maxViews) && between(r.channel?.subs, f.minSubs, f.maxSubs)
    && between(r.channel?.videoCount, null, f.maxVideos)
    && (!f.channelAfter || (!!r.channel?.createdAt && r.channel.createdAt.slice(0, 10) >= f.channelAfter))
    && (!f.publishedAfter || r.video.publishedAt.slice(0, 10) >= f.publishedAfter)
    && (!f.country || (r.countries ?? [r.country]).includes(f.country))
    && between(r.video.durationSec, f.minMinutes == null ? null : f.minMinutes * 60, f.maxMinutes == null ? null : f.maxMinutes * 60)
    && (match(r.video.title) || (!titleOnly && match(r.video.channelTitle))))
}
export function sortRows(rows: Row[], key: SortKey, desc = true): Row[] {
  return [...rows].sort((a, b) => {
    const x = raw[key](a), y = raw[key](b)
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1 // số ẩn luôn ở cuối
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
}

/** Giữ Shift bấm mục thứ hai thì chọn cả dãy: mọi mục từ lần bấm trước tới lần bấm này, theo thứ tự đang hiện. */
export function span(ids: string[], from: string | null, to: string): string[] {
  const a = from === null ? -1 : ids.indexOf(from), b = ids.indexOf(to)
  return a < 0 ? [to] : ids.slice(Math.min(a, b), Math.max(a, b) + 1)
}

/** Tìm theo tên trong hộp Đi nhanh: có đủ các chữ đã gõ, không cần dấu. Tên bắt đầu bằng chữ đã gõ đứng trước, sau đó tới tên có một từ bắt đầu như vậy, còn lại giữ thứ tự cũ. */
export function byName<T extends { text: string }>(list: T[], text: string): T[] {
  const t = fold(text).replace(/\s+/g, ' ').trim(), rank = (s: string) => s.startsWith(t) ? 0 : s.includes(' ' + t) ? 1 : 2
  return list.filter(x => matcher(text)(x.text)).sort((a, b) => rank(fold(a.text)) - rank(fold(b.text)))
}

/** Kênh xuất hiện trong kết quả quét, mỗi kênh một dòng, chỉ gồm số gốc. */
export interface ChannelRow { channel: Channel; countries: string[] }
export interface ChannelFilter { minSubs?: number | null; maxSubs?: number | null; minViews?: number | null; maxViews?: number | null; maxVideos?: number | null; after?: string; text?: string; country?: string }
export type ChannelSort = 'subs' | 'totalViews' | 'videoCount' | 'createdAt'
export function channelsOf(rows: Row[]): ChannelRow[] {
  const m = new Map<string, ChannelRow>()
  for (const { channel, country, countries } of rows) if (channel) {
    let x = m.get(channel.id)
    if (!x) m.set(channel.id, x = { channel, countries: [] })
    for (const c of countries ?? [country]) if (c && !x.countries.includes(c)) x.countries.push(c)
  }
  return [...m.values()]
}
export function applyChannelFilter(list: ChannelRow[], f: ChannelFilter): ChannelRow[] {
  const match = matcher(f.text)
  return list.filter(({ channel: c, countries }) => between(c.subs, f.minSubs, f.maxSubs) && between(c.totalViews, f.minViews, f.maxViews) && between(c.videoCount, null, f.maxVideos)
    && (!f.after || (!!c.createdAt && c.createdAt.slice(0, 10) >= f.after)) && (!f.country || countries.includes(f.country)) && match(c.title + ' ' + c.handle))
}
export function sortChannels(list: ChannelRow[], key: ChannelSort, desc = true): ChannelRow[] {
  return [...list].sort((a, b) => {
    const get = (r: ChannelRow) => r.channel[key] === '' ? null : r.channel[key], x = get(a), y = get(b)
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
}
