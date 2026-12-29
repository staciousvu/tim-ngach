import type { QuotaMeter } from './quota.ts'
import { quotaError } from './quota.ts'
import { AppError, type Channel, type Duration, type Order, type Video } from './types.ts'

export interface SearchArgs { q: string; region: string; lang: string; days: number; duration: Duration; order: Order }
export interface YouTube {
  search(a: SearchArgs): Promise<string[]>
  videos(ids: string[]): Promise<Video[]>
  channels(ids: string[]): Promise<Channel[]>
  findChannel(by: { handle: string } | { username: string }): Promise<Channel | null>
  uploads(playlist: string): Promise<string[]>
  popular(region: string, category: string): Promise<Video[]>
  categories(region: string): Promise<{ id: string; title: string }[]>
}

export function seconds(iso: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? '')
  return m ? +(m[1] ?? 0) * 86400 + +(m[2] ?? 0) * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0) : 0
}
const num = (v: unknown): number | null => (v === undefined || v === null || v === '' ? null : Number(v))
const chunks = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

export function toVideo(i: any, now: number): Video {
  const s = i.snippet ?? {}, st = i.statistics ?? {}
  return {
    id: i.id, channelId: s.channelId ?? '', channelTitle: s.channelTitle ?? '', title: s.title ?? '', publishedAt: s.publishedAt ?? '',
    durationSec: seconds(i.contentDetails?.duration), views: num(st.viewCount), likes: num(st.likeCount), comments: num(st.commentCount),
    tags: s.tags ?? [], thumb: s.thumbnails?.medium?.url ?? s.thumbnails?.default?.url ?? '', fetchedAt: now,
  }
}
export function toChannel(i: any, now: number): Channel {
  const s = i.snippet ?? {}, st = i.statistics ?? {}
  return {
    id: i.id, title: s.title ?? '', handle: s.customUrl ?? '', createdAt: s.publishedAt ?? '',
    subs: st.hiddenSubscriberCount ? null : num(st.subscriberCount), totalViews: num(st.viewCount), videoCount: num(st.videoCount),
    uploads: i.contentDetails?.relatedPlaylists?.uploads ?? '', thumb: s.thumbnails?.default?.url ?? '', fetchedAt: now,
  }
}

export class YouTubeApi implements YouTube {
  private key: string; private meter: QuotaMeter; private http: typeof fetch; private clock: () => number
  constructor(key: string, meter: QuotaMeter, http: typeof fetch = fetch, clock: () => number = Date.now) {
    this.key = key; this.meter = meter; this.http = http; this.clock = clock
  }
  private async call(path: string, params: Record<string, string>): Promise<any> {
    const bucket = path === 'search' ? 'search' : 'unit'
    this.meter.spend(bucket)
    let res: Response
    try {
      res = await this.http(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`,
        { headers: { 'X-goog-api-key': this.key }, signal: AbortSignal.timeout(20_000) })
    } catch { throw new AppError('network', 'Không kết nối được tới YouTube. Kiểm tra mạng rồi thử lại.') }
    const body: any = await res.json().catch(() => null)
    if (res.ok && body) return body
    const reason = [body?.error?.errors?.[0]?.reason, ...(body?.error?.details ?? []).map((d: any) => d.reason)].join(' ')
    if (/quotaExceeded|dailyLimitExceeded/i.test(reason)) { this.meter.exhaust(bucket); throw quotaError(bucket) }
    if (/rateLimit/i.test(reason) || res.status === 429) throw new AppError('other', 'YouTube đang giới hạn tốc độ. Đợi một phút rồi thử lại.')
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) throw new AppError('key', 'Dự án Google của key này chưa bật "YouTube Data API v3". Hãy bật rồi thử lại.')
    if (/API_KEY|keyInvalid|ipRefererBlocked/i.test(reason) || res.status === 401) throw new AppError('key', 'YouTube không nhận API key này. Kiểm tra lại key trong Cài đặt.')
    if (res.status === 404) throw new AppError('notfound', 'Không tìm thấy nội dung này trên YouTube.')
    throw new AppError('other', `YouTube trả về lỗi ${res.status}. Thử lại sau ít phút.`)
  }
  async search(a: SearchArgs) {
    const after = new Date(Math.floor(this.clock() / 86_400_000) * 86_400_000 - a.days * 86_400_000).toISOString().replace('.000', '')
    const r = await this.call('search', {
      part: 'snippet', type: 'video', maxResults: '50', q: a.q, regionCode: a.region, relevanceLanguage: a.lang,
      publishedAfter: after, videoDuration: a.duration, order: a.order,
    })
    return (r.items ?? []).map((i: any) => i.id?.videoId).filter(Boolean) as string[]
  }
  async videos(ids: string[]) {
    const out: Video[] = []
    for (const c of chunks(ids, 50)) {
      const r = await this.call('videos', { part: 'snippet,statistics,contentDetails', id: c.join(','), maxResults: '50' })
      out.push(...(r.items ?? []).map((i: any) => toVideo(i, this.clock())))
    }
    return out
  }
  async channels(ids: string[]) {
    const out: Channel[] = []
    for (const c of chunks(ids, 50)) {
      const r = await this.call('channels', { part: 'snippet,statistics,contentDetails', id: c.join(','), maxResults: '50' })
      out.push(...(r.items ?? []).map((i: any) => toChannel(i, this.clock())))
    }
    return out
  }
  async findChannel(by: { handle: string } | { username: string }) {
    const r = await this.call('channels', { part: 'snippet,statistics,contentDetails', ...('handle' in by ? { forHandle: by.handle } : { forUsername: by.username }) })
    return r.items?.[0] ? toChannel(r.items[0], this.clock()) : null
  }
  async uploads(playlist: string) {
    const r = await this.call('playlistItems', { part: 'contentDetails', playlistId: playlist, maxResults: '50' })
    return (r.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean) as string[]
  }
  async popular(region: string, category: string) {
    const r = await this.call('videos', { part: 'snippet,statistics,contentDetails', chart: 'mostPopular', regionCode: region, videoCategoryId: category, maxResults: '50' })
    return (r.items ?? []).map((i: any) => toVideo(i, this.clock())) as Video[]
  }
  async categories(region: string) {
    const r = await this.call('videoCategories', { part: 'snippet', regionCode: region, hl: 'vi' })
    return (r.items ?? []).filter((i: any) => i.snippet?.assignable).map((i: any) => ({ id: i.id as string, title: i.snippet.title as string }))
  }
}
