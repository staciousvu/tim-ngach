import { AppError, type Channel, type Comment, type CommentPage, type Duration, type Order, type Video } from './types.ts'
import { lang, tr } from './lang.ts'

export interface SearchArgs { q: string; region: string; lang: string; days: number; duration: Duration; order: Order; cursor?: string | null }
export interface SearchPage { ids: string[]; next: string | null }
export interface YouTube {
  search(a: SearchArgs): Promise<SearchPage>
  videos(ids: string[]): Promise<Video[]>
  channels(ids: string[]): Promise<Channel[]>
  findChannel(by: { handle: string } | { username: string }): Promise<Channel | null>
  /** Mã các kênh có tên khớp với chữ vừa gõ, sát nhất đứng đầu. */
  findChannels(name: string): Promise<string[]>
  uploads(playlist: string, cursor?: string | null): Promise<SearchPage>
  popular(region: string, category: string): Promise<Video[]>
  categories(region: string): Promise<{ id: string; title: string }[]>
  comments(video: string, cursor: string | null): Promise<CommentPage>
}

export function seconds(iso: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? '')
  return m ? +(m[1] ?? 0) * 86400 + +(m[2] ?? 0) * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0) : 0
}
const num = (v: unknown): number | null => (v === undefined || v === null || v === '' ? null : Number(v))
const chunks = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

export function toVideo(i: any, now: number): Video {
  const s = i.snippet ?? {}, st = i.statistics ?? {}, t = s.thumbnails ?? {}
  return {
    id: i.id, channelId: s.channelId ?? '', channelTitle: s.channelTitle ?? '', title: s.title ?? '', publishedAt: s.publishedAt ?? '',
    durationSec: seconds(i.contentDetails?.duration), views: num(st.viewCount), likes: num(st.likeCount), comments: num(st.commentCount),
    tags: s.tags ?? [], thumb: t.medium?.url ?? t.default?.url ?? '', big: t.maxres?.url ?? t.standard?.url ?? t.high?.url ?? '', fetchedAt: now,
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
  private key: string; private http: typeof fetch; private clock: () => number
  constructor(key: string, http: typeof fetch = fetch, clock: () => number = Date.now) {
    this.key = key; this.http = http; this.clock = clock
  }
  private async call(path: string, params: Record<string, string>): Promise<any> {
    let res: Response
    try {
      res = await this.http(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`,
        { headers: { 'X-goog-api-key': this.key }, signal: AbortSignal.timeout(20_000) })
    } catch { throw new AppError('network', tr('Không kết nối được tới YouTube. Kiểm tra mạng rồi thử lại.')) }
    const body: any = await res.json().catch(() => null)
    if (res.ok && body) return body
    const reason = [body?.error?.errors?.[0]?.reason, ...(body?.error?.details ?? []).map((d: any) => d.reason)].join(' ')
    // YouTube dùng cùng mã 429 cho hết lượt ngày và gọi quá nhanh; chỉ phần mô tả mới nói rõ là giới hạn nào.
    const limited = /rateLimit|RATE_LIMIT|RESOURCE_EXHAUSTED/i.test(reason + ' ' + body?.error?.status) || res.status === 429
    const about = limited ? JSON.stringify([body?.error?.message, body?.error?.details]) : ''
    if (/quotaExceeded|dailyLimitExceeded/i.test(reason) || /per ?day|1\/d\//i.test(about)) throw new AppError('quota', tr`YouTube báo key này đã dùng hết hạn mức ${path === 'search' ? tr('tìm kiếm') : tr('đọc dữ liệu')} hôm nay. Kết quả đã quét vẫn xem được. YouTube mở lại vào khoảng 14 đến 15 giờ chiều, giờ Việt Nam.`)
    if (limited) throw new AppError('slow', /per ?minute|1\/min\//i.test(about) ? tr('App gọi YouTube quá nhanh nên bị YouTube chặn tạm. Đợi một phút rồi thử lại.')
      : tr('YouTube đang chặn bớt lượt gọi và không nói rõ lý do. Đợi vài phút rồi thử lại. Nếu vẫn báo thì key này đã hết lượt hôm nay, YouTube mở lại vào khoảng 14 đến 15 giờ chiều, giờ Việt Nam.'))
    if (/commentsDisabled/i.test(reason)) throw new AppError('notfound', tr('Chủ kênh đã tắt bình luận của video này.'))
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) throw new AppError('key', tr('Dự án Google của key này chưa bật "YouTube Data API v3". Hãy bật rồi thử lại.'))
    if (/API_KEY|keyInvalid|ipRefererBlocked/i.test(reason) || res.status === 401) throw new AppError('key', tr('YouTube không nhận API key này. Kiểm tra lại key trong Cài đặt.'))
    if (/invalidPageToken/i.test(reason)) throw new AppError('other', tr('YouTube không nhận trang tiếp theo này nữa. Đổi khoảng ngày hoặc quét lại vào ngày mai.'))
    if (res.status === 404) throw new AppError('notfound', tr('Không tìm thấy nội dung này trên YouTube.'))
    throw new AppError('other', tr`YouTube trả về lỗi ${res.status}. Thử lại sau ít phút.`)
  }
  async search(a: SearchArgs) {
    // Trang sau phải dùng đúng mốc ngày của trang đầu, nếu không YouTube coi là một lượt tìm khác.
    const [kept, token] = a.cursor?.split('|') ?? []
    const after = kept ?? new Date(Math.floor(this.clock() / 86_400_000) * 86_400_000 - a.days * 86_400_000).toISOString().replace('.000', '')
    const r = await this.call('search', {
      part: 'snippet', type: 'video', maxResults: '50', ...(a.q && { q: a.q }), ...(a.region && { regionCode: a.region }), ...(a.lang && { relevanceLanguage: a.lang }),
      publishedAfter: after, videoDuration: a.duration, order: a.order, ...(token ? { pageToken: token } : {}),
    })
    const ids = (r.items ?? []).map((i: any) => i.id?.videoId).filter(Boolean) as string[]
    return { ids, next: ids.length && r.nextPageToken ? `${after}|${r.nextPageToken}` : null }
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
  async findChannels(name: string) {
    const r = await this.call('search', { part: 'snippet', type: 'channel', maxResults: '12', q: name })
    return (r.items ?? []).map((i: any) => i.id?.channelId).filter(Boolean) as string[]
  }
  async uploads(playlist: string, cursor: string | null = null) {
    const r = await this.call('playlistItems', { part: 'contentDetails', playlistId: playlist, maxResults: '50', ...(cursor ? { pageToken: cursor } : {}) })
    return { ids: (r.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean) as string[], next: (r.nextPageToken as string) || null }
  }
  async popular(region: string, category: string) {
    const r = await this.call('videos', { part: 'snippet,statistics,contentDetails', chart: 'mostPopular', regionCode: region, videoCategoryId: category, maxResults: '50' })
    return (r.items ?? []).map((i: any) => toVideo(i, this.clock())) as Video[]
  }
  /** Thử key lúc người dùng vừa nhập, bằng một lệnh nhẹ. Họ đang đứng ở ô nhập key nên không bảo họ mở Cài đặt. */
  async check() {
    try { await this.categories('US') } catch (e) {
      if (e instanceof AppError && e.message === tr('YouTube không nhận API key này. Kiểm tra lại key trong Cài đặt.')) throw new AppError('key', tr('YouTube không nhận API key này. Sao chép lại cho đủ, hoặc tạo key mới rồi dán vào đây.'))
      throw e
    }
  }
  async categories(region: string) {
    const r = await this.call('videoCategories', { part: 'snippet', regionCode: region, hl: lang() })
    return (r.items ?? []).filter((i: any) => i.snippet?.assignable).map((i: any) => ({ id: i.id as string, title: i.snippet.title as string }))
  }
  async comments(video: string, cursor: string | null) {
    const r = await this.call('commentThreads', { part: 'snippet', videoId: video, order: 'relevance', maxResults: '100', textFormat: 'plainText', ...(cursor ? { pageToken: cursor } : {}) })
    const list = (r.items ?? []).map((i: any): Comment => {
      const c = i.snippet?.topLevelComment?.snippet ?? {}
      return { id: i.id, author: c.authorDisplayName ?? '', text: c.textDisplay ?? '', likes: Number(c.likeCount ?? 0), replies: Number(i.snippet?.totalReplyCount ?? 0), at: c.publishedAt ?? '' }
    })
    return { list, next: (list.length && r.nextPageToken) || null } as CommentPage
  }
}
