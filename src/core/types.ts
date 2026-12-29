export interface Video {
  id: string; channelId: string; channelTitle: string; title: string; publishedAt: string
  durationSec: number; views: number | null; likes: number | null; comments: number | null
  tags: string[]; thumb: string; fetchedAt: number
}
export interface Channel {
  id: string; title: string; handle: string; createdAt: string
  subs: number | null; totalViews: number | null; videoCount: number | null
  uploads: string; thumb: string; fetchedAt: number
}
export interface Row { country: string; video: Video; channel: Channel | null }
export type Duration = 'medium' | 'long'
export type Order = 'viewCount' | 'relevance' | 'date'
export interface Query {
  terms: Record<string, string> // mã nước -> từ khóa
  days: number; durations: Duration[]; order: Order
}
export interface ScanResult {
  rows: Row[]; done: string[]; failed: { country: string; message: string }[]; fetchedAt: number | null
}
export interface Quota { searches: number; searchLimit: number; units: number; unitLimit: number; resetsAt: number }
export type Status = 'xem' | 'thu' | 'lam' | 'bo'
export type RatingKey = 'nhucau' | 'doben' | 'canhtranh' | 'bkt' | 'khonglomat' | 'antoan'
export type Ratings = Partial<Record<RatingKey, number>>
export interface Niche {
  id: number; name: string; status: Status; tags: string[]; notes: string; ideas: string
  ratings: Ratings; preset: string; weights: Record<RatingKey, number>
  targetViews: number | null; rpmLow: number | null; rpmHigh: number | null
  query: Query | null; autoScan: boolean; lastAutoScan: number | null; aiText: string
  createdAt: number; updatedAt: number
}
export type ItemKind = 'video' | 'channel'
export type Metric = 'views' | 'subs'
export interface Alert { id: number; kind: ItemKind; ref: string; metric: Metric; target: number; firedAt: number | null }
export interface NicheItem {
  kind: ItemKind; ref: string; video: Video | null; channel: Channel | null
  previous: { value: number | null; at: number } | null; alerts: Alert[]
}
export type ErrorCode = 'key' | 'quota' | 'network' | 'notfound' | 'input' | 'other'
export class AppError extends Error {
  code: ErrorCode
  constructor(code: ErrorCode, message: string) { super(message); this.code = code }
}
