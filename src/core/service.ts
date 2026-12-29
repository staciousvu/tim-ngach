import { DAY, type Store } from './db.ts'
import { COUNTRIES } from './places.ts'
import { AppError, type Channel, type Duration, type Query, type Row, type ScanResult, type Video } from './types.ts'
import type { YouTube } from './youtube.ts'

type Job = { country: string; q: string; duration: Duration; key: string }

export function parseChannelLink(input: string): { id: string } | { handle: string } | { username: string } | { video: string } {
  const s = input.trim()
  const bad = () => new AppError('input', 'Không đọc được link này. Dán link dạng youtube.com/@tenkenh, link kênh có /channel/ hoặc link một video của kênh.')
  if (/^UC[\w-]{22}$/.test(s)) return { id: s }
  if (/^@[^\s/?#]+$/.test(s)) return { handle: s }
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s) } catch { throw bad() }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '')
  const p = u.pathname.split('/').filter(Boolean)
  const isId = (v?: string | null): v is string => !!v && /^[\w-]{11}$/.test(v)
  if (host === 'youtu.be' && isId(p[0])) return { video: p[0] }
  if (host !== 'youtube.com') throw bad()
  if (p[0]?.startsWith('@')) { try { return { handle: decodeURIComponent(p[0]) } } catch { throw bad() } }
  if (p[0] === 'channel' && /^UC[\w-]{22}$/.test(p[1] ?? '')) return { id: p[1]! }
  if (p[0] === 'user' && p[1]) return { username: p[1] }
  if (p[0] === 'watch' && isId(u.searchParams.get('v'))) return { video: u.searchParams.get('v')! }
  if ((p[0] === 'shorts' || p[0] === 'live') && isId(p[1])) return { video: p[1] }
  if (p[0] === 'c') throw new AppError('input', 'YouTube không cho tra link dạng /c/. Mở kênh đó, rồi dán link có @tenkenh hoặc link một video của kênh.')
  throw bad()
}

export class Service {
  private store: Store; private yt: YouTube; private clock: () => number
  constructor(store: Store, yt: YouTube, clock: () => number = Date.now) { this.store = store; this.yt = yt; this.clock = clock }

  private jobs(q: Query): Job[] {
    return Object.entries(q.terms).filter(([c, t]) => t.trim() && COUNTRIES.some(x => x.code === c)).flatMap(([country, t]) =>
      q.durations.map(duration => {
        const term = t.trim().replace(/\s+/g, ' ')
        return { country, q: term, duration, key: JSON.stringify([term.toLowerCase(), country, duration, q.days, q.order]) }
      }))
  }
  private cached(j: Job) { return this.store.search(j.key, this.clock() - DAY) }
  cost(q: Query): number { return this.jobs(q).filter(j => !this.cached(j)).length }

  async scan(q: Query, force = false): Promise<ScanResult> {
    const jobs = this.jobs(q)
    if (!jobs.length) throw new AppError('input', 'Nhập từ khóa, chọn ít nhất một nước và một độ dài video.')
    const ids = new Map<string, Set<string>>(), failed: ScanResult['failed'] = []
    let oldest: number | null = null
    let stop: AppError | null = null
    for (const j of jobs) {
      if (failed.some(f => f.country === j.country)) continue
      try {
        let hit = force ? null : this.cached(j)
        if (!hit) {
          if (stop) throw stop
          const lang = COUNTRIES.find(c => c.code === j.country)!.lang
          hit = { ids: await this.yt.search({ q: j.q, region: j.country, lang, days: q.days, duration: j.duration, order: q.order }), at: this.clock() }
          this.store.putSearch(j.key, hit.ids, hit.at)
        }
        oldest = Math.min(oldest ?? hit.at, hit.at)
        const set = ids.get(j.country) ?? new Set(); hit.ids.forEach(i => set.add(i)); ids.set(j.country, set)
      } catch (e) {
        const err = e instanceof AppError ? e : new AppError('other', 'Có lỗi khi quét. Thử lại.')
        if (['key', 'quota', 'network'].includes(err.code)) stop = err // các nước sau sẽ gặp đúng lỗi này
        failed.push({ country: j.country, message: err.message })
      }
    }
    if (!ids.size && stop) throw stop
    const videos = await this.loadVideos([...new Set([...ids.values()].flatMap(s => [...s]))])
    const channels = await this.loadChannels([...new Set([...videos.values()].map(v => v.channelId))])
    const rows: Row[] = []
    for (const [country, set] of ids) for (const id of set) {
      const video = videos.get(id)
      if (video) rows.push({ country, video, channel: channels.get(video.channelId) ?? null })
    }
    const bad = new Set(failed.map(f => f.country))
    return { rows, done: [...ids.keys()].filter(c => !bad.has(c)), failed, fetchedAt: oldest }
  }

  private async loadVideos(ids: string[]) {
    const out = new Map<string, Video>(), need: string[] = []
    for (const id of ids) { const v = this.store.video(id); if (v && v.fetchedAt > this.clock() - DAY) out.set(id, v); else need.push(id) }
    if (need.length) {
      const got = await this.yt.videos(need); got.forEach(v => { this.store.putVideo(v); out.set(v.id, v) })
      const ok = new Set(got.map(v => v.id)); need.filter(i => !ok.has(i)).forEach(i => this.store.dropData('video', i))
    }
    return out
  }
  private async loadChannels(ids: string[]) {
    const out = new Map<string, Channel>(), need: string[] = []
    for (const id of ids.filter(Boolean)) { const c = this.store.channel(id); if (c && c.fetchedAt > this.clock() - DAY) out.set(id, c); else need.push(id) }
    if (need.length) (await this.yt.channels(need)).forEach(c => { this.store.putChannel(c); out.set(c.id, c) })
    return out
  }

  async profile(link: string): Promise<{ channel: Channel; videos: Video[] }> {
    let ref = parseChannelLink(link), channel: Channel | null = null
    if ('video' in ref) {
      const v = (await this.loadVideos([ref.video])).get(ref.video)
      if (!v) throw new AppError('notfound', 'Video này không còn trên YouTube.')
      ref = { id: v.channelId }
    }
    if ('id' in ref) channel = (await this.loadChannels([ref.id])).get(ref.id) ?? null
    else { channel = await this.yt.findChannel(ref); if (channel) this.store.putChannel(channel) }
    if (!channel) throw new AppError('notfound', 'Không tìm thấy kênh này trên YouTube.')
    let ids: string[] = []
    if (channel.uploads) try { ids = await this.yt.uploads(channel.uploads) } catch (e) { if (!(e instanceof AppError && e.code === 'notfound')) throw e }
    const map = await this.loadVideos(ids)
    return { channel, videos: ids.map(i => map.get(i)).filter(v => !!v).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)) }
  }

  categories(region: string) { return this.yt.categories(region) }
  async popular(region: string, category: string): Promise<ScanResult> {
    const videos = (await this.yt.popular(region, category)).filter(v => v.durationSec >= 240)
    videos.forEach(v => this.store.putVideo(v))
    const ch = await this.loadChannels([...new Set(videos.map(v => v.channelId))])
    return { rows: videos.map(video => ({ country: region, video, channel: ch.get(video.channelId) ?? null })), done: [region], failed: [], fetchedAt: this.clock() }
  }
}
