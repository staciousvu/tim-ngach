import type { Row } from './types.ts'

export interface Filter {
  minViews?: number | null; maxViews?: number | null; minSubs?: number | null; maxSubs?: number | null
  maxVideos?: number | null; channelAfter?: string; publishedAfter?: string; text?: string; country?: string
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
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

export function applyFilter(rows: Row[], f: Filter): Row[] {
  const t = fold(f.text?.trim() ?? '')
  return rows.filter(r => between(r.video.views, f.minViews, f.maxViews) && between(r.channel?.subs, f.minSubs, f.maxSubs)
    && between(r.channel?.videoCount, null, f.maxVideos)
    && (!f.channelAfter || (!!r.channel?.createdAt && r.channel.createdAt.slice(0, 10) >= f.channelAfter))
    && (!f.publishedAfter || r.video.publishedAt.slice(0, 10) >= f.publishedAfter)
    && (!f.country || r.country === f.country)
    && (!t || fold(r.video.title + ' ' + r.video.channelTitle).includes(t)))
}
export function sortRows(rows: Row[], key: SortKey, desc = true): Row[] {
  return [...rows].sort((a, b) => {
    const x = raw[key](a), y = raw[key](b)
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1 // số ẩn luôn ở cuối
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
}
