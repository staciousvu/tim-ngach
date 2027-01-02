import { channelScope, DAY, FOLLOWS, hitScope, nicheScope, type Store } from './db.ts'
import { category, catTerm } from './categories.ts'
import { cleanNotes, type Find, type Notes } from './channel.ts'
import { type Brief, brief, markOf } from './follow.ts'
import { fold } from './filters.ts'
import { ANY, COUNTRIES } from './places.ts'
import { clean } from './words.ts'
import { MAX_WORDS } from './similar.ts'
import { AppError, type Channel, type CommentPage, type Duration, type ErrorCode, type Feed, type ForYouPrefs, type Fresh, type News, type Niche, type Query, type Row, type ScanResult, type Step, type Video } from './types.ts'
import type { YouTube } from './youtube.ts'
import { tr } from './lang.ts'

export const HOUR = 3_600_000
/** Video từ 3 phút trở xuống không phải video dài. */
export const LONG = 181
/** Kênh đăng nhiều Shorts thì 50 video gần nhất có rất ít video dài, nên app đọc thêm trang, tối đa 4 trang 50 video. */
const ENOUGH = 50, PAGES = 4
/** Lúc soi, kênh có tới chừng này video thì đọc hết, để biết kênh mất bao lâu mới nổi. */
const WHOLE = 1000
/** Khi YouTube đã chặn, mọi lượt gọi sau đều gặp đúng lỗi này nên không gọi nữa. Dùng chung cho nhiều lần quét liền nhau. */
export type Gate = { stop: AppError | null }
export const STOP: ErrorCode[] = ['key', 'quota', 'slow', 'network']
type Job = { country: string; q: string; duration: Duration; key: string }
/** whole: đã đọc hết video của kênh. */
export interface Profile { channel: Channel; videos: Video[]; whole: boolean }
export interface Merged { rows: Row[]; gone: string[]; fetchedAt: number | null }

/** wrong: lời báo khi link không đọc được, mặc định nói về link kênh. */
export function parseChannelLink(input: string, wrong = tr('Không đọc được link này. Dán link dạng youtube.com/@tenkenh, link kênh có /channel/ hoặc link một video của kênh.')): { id: string } | { handle: string } | { username: string } | { video: string } {
  const s = input.trim()
  const bad = () => new AppError('input', wrong)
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
  if (p[0] === 'c') throw new AppError('input', tr('YouTube không cho tra link dạng /c/. Mở kênh đó, rồi dán link có @tenkenh hoặc link một video của kênh.'))
  throw bad()
}

const late = (l: Video[]) => l.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
const asError = (e: unknown) => e instanceof AppError ? e : new AppError('other', tr('Có lỗi khi quét. Thử lại.'))

export class Service {
  private store: Store; private yt: YouTube; private clock: () => number
  constructor(store: Store, yt: YouTube, clock: () => number = Date.now) { this.store = store; this.yt = yt; this.clock = clock }

  /** open: cho phép để trống từ khóa, YouTube trả về video của mọi chủ đề. Chỉ trang Dành cho bạn dùng. */
  private jobs(q: Query, open = false): Job[] {
    return Object.entries(q.terms).filter(([c, t]) => (open || t.trim()) && (c === ANY || COUNTRIES.some(x => x.code === c))).flatMap(([country, t]) =>
      q.durations.map(duration => {
        const term = t.trim().replace(/\s+/g, ' ')
        return { country, q: term, duration, key: JSON.stringify([term.toLowerCase(), country, duration, q.days, q.order]) }
      }))
  }
  private cached(j: Job, maxAge: number) { return this.store.search(j.key, this.clock() - Math.max(maxAge, DAY)) }

  /** Kết quả mới hơn maxAge thì dùng lại, không gọi YouTube. Gọi hỏng thì vẫn giữ kết quả của 24 giờ qua nếu có. tell: báo mỗi khi sang một nước phải hỏi YouTube. */
  async scan(q: Query, maxAge = DAY, gate: Gate = { stop: null }, open = false, tell?: (s: Step) => void): Promise<ScanResult> {
    const jobs = this.jobs(q, open), places = [...new Set(jobs.map(j => j.country))]; let told = ''
    if (!jobs.length) throw new AppError('input', tr('Nhập từ khóa và chọn ít nhất một độ dài video.'))
    const ids = new Map<string, Set<string>>(), failed: ScanResult['failed'] = []
    let oldest: number | null = null, more = false, fresh = maxAge < DAY
    for (const j of jobs) {
      let hit = this.cached(j, maxAge)
      if ((!hit || hit.at <= this.clock() - maxAge) && !failed.some(f => f.country === j.country)) try {
        if (gate.stop) throw gate.stop
        if (told !== j.country) tell?.({ country: told = j.country, at: places.indexOf(j.country) + 1, of: places.length, got: new Set([...ids.values()].flatMap(s => [...s])).size })
        hit = { ...await this.page(q, j, null), at: this.clock() }
        this.store.putSearch(j.key, hit.ids, hit.next, hit.at); fresh = true
      } catch (e) {
        const err = asError(e)
        if (STOP.includes(err.code)) gate.stop = err
        failed.push({ country: j.country, message: err.message })
      }
      if (!hit) continue
      oldest = Math.min(oldest ?? hit.at, hit.at); more ||= !!hit.next
      const set = ids.get(j.country) ?? new Set(); hit.ids.forEach(i => set.add(i)); ids.set(j.country, set)
    }
    if (!ids.size && gate.stop) throw gate.stop
    tell?.(null)
    return this.collect(ids, failed, oldest, more, fresh ? HOUR : DAY, gate)
  }
  private page(q: Query, j: Job, cursor: string | null) {
    const place = COUNTRIES.find(c => c.code === j.country)
    return this.yt.search({ q: j.q, region: place?.code ?? '', lang: place?.lang ?? '', days: q.days, duration: j.duration, order: q.order, cursor })
  }
  /** Lấy trang tiếp theo cho mỗi nước và độ dài, giữ nguyên những gì đã có. */
  async more(q: Query): Promise<ScanResult> {
    const gate: Gate = { stop: null }, r = await this.extend(q, gate)
    if (!r.ids.size) throw new AppError('other', tr('Kết quả này đã quá cũ. Bấm Quét để lấy lại.'))
    if (!r.got && r.failed[0]) throw gate.stop ?? new AppError('other', r.failed[0].message)
    return this.collect(r.ids, r.failed, r.oldest, r.more, DAY, gate)
  }
  /** got: số trang mới lấy được. ids rỗng: chưa từng quét hoặc kết quả đã bị xóa. */
  private async extend(q: Query, gate: Gate, open = false) {
    const ids = new Map<string, Set<string>>(), failed: ScanResult['failed'] = []
    let oldest: number | null = null, more = false, got = 0
    for (const j of this.jobs(q, open)) {
      let hit = this.store.search(j.key, 0)
      if (!hit) continue
      if (hit.next && !failed.some(f => f.country === j.country)) try {
        if (gate.stop) throw gate.stop
        const p = await this.page(q, j, hit.next)
        hit = { ids: [...new Set([...hit.ids, ...p.ids])], next: p.next, at: hit.at }; got++
        this.store.putSearch(j.key, hit.ids, hit.next, hit.at)
      } catch (e) {
        const err = asError(e)
        if (STOP.includes(err.code)) gate.stop = err
        failed.push({ country: j.country, message: err.message })
      }
      oldest = Math.min(oldest ?? hit.at, hit.at); more ||= !!hit.next
      const set = ids.get(j.country) ?? new Set(); hit.ids.forEach(i => set.add(i)); ids.set(j.country, set)
    }
    return { ids, failed, oldest, more, got }
  }
  /** Chạy nhiều lần tìm ở một nước rồi gộp, mỗi video một dòng. next: lấy trang tiếp theo của mỗi lần tìm, lần nào chưa có gì thì lấy trang đầu. Lần nào hỏng thì các lần khác vẫn được giữ. */
  private async many(country: string, list: Query[], next: boolean, maxAge = DAY, open = false): Promise<ScanResult> {
    const gate: Gate = { stop: null }, rows = new Map<string, Row>(); let oldest: number | null = null, more = false, bad: AppError | null = null, got = 0, stale: string | undefined
    for (const q of list) try {
      const x = next ? await this.extend(q, gate, open) : null, had = !!x?.ids.size
      const r = had ? await this.collect(x!.ids, x!.failed, x!.oldest, x!.more, DAY, gate) : await this.scan(q, maxAge, gate, open)
      got += had ? x!.got : 1; more ||= r.more; stale ??= r.stale
      for (const y of r.rows) if (!rows.has(y.video.id)) rows.set(y.video.id, y)
      if (r.fetchedAt) oldest = Math.min(oldest ?? r.fetchedAt, r.fetchedAt)
      if (r.failed[0]) bad ??= new AppError('other', r.failed[0].message)
    } catch (e) { bad ??= asError(e) }
    if (bad && (!rows.size || (next && !got))) throw bad
    return { rows: [...rows.values()], done: rows.size ? [country] : [], failed: bad ? [{ country, message: bad.message }] : [], fetchedAt: oldest, more, ...(stale && { stale }) }
  }
  /** maxAge: số view, sub cũ hơn mức này thì lấy lại, để số đang hiện đúng với giờ ghi cạnh nó. YouTube chặn thì dùng số còn trong máy. */
  private async collect(ids: Map<string, Set<string>>, failed: ScanResult['failed'], fetchedAt: number | null, more: boolean, maxAge = DAY, gate: Gate = { stop: null }): Promise<ScanResult> {
    let stale: string | undefined
    const soft = async <T,>(want: string[], load: () => Promise<Map<string, T>>, kept: (id: string) => T | null) => {
      try { return await load() } catch (e) {
        const err = asError(e), have = new Map(want.flatMap(i => { const x = kept(i); return x ? [[i, x] as const] : [] }))
        if (!STOP.includes(err.code) || !have.size) throw err
        gate.stop ??= err; stale ??= err.message; return have
      }
    }
    const all = [...new Set([...ids.values()].flatMap(s => [...s]))], videos = await soft(all, () => this.loadVideos(all, maxAge), i => this.store.video(i))
    const owners = [...new Set([...videos.values()].map(v => v.channelId))], channels = await soft(owners, () => this.loadChannels(owners, maxAge), i => this.store.channel(i))
    if (fetchedAt !== null) for (const x of [...videos.values(), ...channels.values()]) fetchedAt = Math.min(fetchedAt, x.fetchedAt)
    const rows: Row[] = []
    for (const [country, set] of ids) for (const id of set) {
      const video = videos.get(id)
      if (video) rows.push({ country: country === ANY ? '' : country, video, channel: channels.get(video.channelId) ?? null })
    }
    const bad = new Set(failed.map(f => f.country))
    return { rows, done: [...ids.keys()].filter(c => !bad.has(c)), failed, fetchedAt, more, ...(stale && { stale }) }
  }

  /** Các địa chỉ ảnh bìa, lớn trước nhỏ sau. Video lưu từ bản cũ chưa có địa chỉ ảnh lớn thì hỏi lại YouTube một lần, không tốn lượt tìm. */
  async cover(id: string): Promise<string[]> {
    const had = this.store.video(id); let v = had
    if (had?.big === undefined) try { v = (await this.loadVideos([id], 0)).get(id) ?? had } catch (e) { if (!had?.thumb) throw e }
    const urls = [v?.big, v?.thumb].filter(u => !!u) as string[]
    if (!urls.length) throw new AppError('notfound', tr('Video này không có ảnh bìa.'))
    return urls
  }
  private async loadVideos(ids: string[], maxAge = DAY) {
    const out = new Map<string, Video>(), need: string[] = []
    for (const id of ids) { const v = this.store.video(id); if (v && v.fetchedAt > this.clock() - maxAge) out.set(id, v); else need.push(id) }
    if (need.length) {
      const got = await this.yt.videos(need); got.forEach(v => { this.store.putVideo(v); out.set(v.id, v) })
      const ok = new Set(got.map(v => v.id)); need.filter(i => !ok.has(i)).forEach(i => this.store.dropData('video', i))
    }
    return out
  }
  /** Dữ liệu mẫu có chữ theo ngôn ngữ của app: đổi ngôn ngữ thì viết lại tên và tiêu đề mẫu đã nhớ, số liệu và giờ lấy giữ nguyên. Không dùng cho dữ liệu thật. */
  async relabel() {
    for (const v of await this.yt.videos(this.store.refs('video'))) { const had = this.store.video(v.id); if (had) this.store.putVideo({ ...had, title: v.title, channelTitle: v.channelTitle, tags: v.tags }) }
    for (const c of await this.yt.channels(this.store.refs('channel'))) { const had = this.store.channel(c.id); if (had) this.store.putChannel({ ...had, title: c.title }) }
  }
  private async loadChannels(ids: string[], maxAge = DAY) {
    const out = new Map<string, Channel>(), need: string[] = []
    for (const id of ids.filter(Boolean)) { const c = this.store.channel(id); if (c && c.fetchedAt > this.clock() - maxAge) out.set(id, c); else need.push(id) }
    if (need.length) (await this.yt.channels(need)).forEach(c => { this.store.putChannel(c); out.set(c.id, c) })
    return out
  }

  /** Kênh của một link kênh hoặc link video. */
  async channel(link: string, maxAge = DAY): Promise<Channel> {
    let ref = parseChannelLink(link), channel: Channel | null = null
    if ('video' in ref) {
      const v = (await this.loadVideos([ref.video])).get(ref.video)
      if (!v) throw new AppError('notfound', tr('Video này không còn trên YouTube.'))
      ref = { id: v.channelId }
    }
    if ('id' in ref) channel = (await this.loadChannels([ref.id], maxAge)).get(ref.id) ?? null
    else { channel = await this.yt.findChannel(ref); if (channel) this.store.putChannel(channel) }
    if (!channel) throw new AppError('notfound', tr('Không tìm thấy kênh này trên YouTube.'))
    return channel
  }
  /** Một link dán vào: link video thì ra video kèm kênh của nó, link kênh thì ra kênh. */
  async lookup(link: string): Promise<{ row: Row | null; channel: Channel | null }> {
    const ref = parseChannelLink(link, tr('Không đọc được link này. Dán link một video hoặc một kênh YouTube.')); if (!('video' in ref)) return { row: null, channel: await this.channel(link) }
    const video = (await this.loadVideos([ref.video])).get(ref.video); if (!video) throw new AppError('notfound', tr('Video này không còn trên YouTube.'))
    return { row: { country: '', video, channel: (await this.loadChannels([video.channelId])).get(video.channelId) ?? null }, channel: null }
  }
  /** Các video gần nhất của kênh, đọc tới khi đủ video dài. Kênh chưa đăng gì thì YouTube báo không tìm thấy danh sách. */
  /** all: đọc hết kênh, không dừng khi đủ video dài. */
  private async uploads(c: Channel, maxAge: number, all = false): Promise<{ ids: string[]; whole: boolean }> {
    const ids: string[] = []; let whole = true; if (!c.uploads) return { ids, whole }
    let cursor: string | null = null, long = 0
    try {
      for (let page = 0; page < (all ? WHOLE / 50 : PAGES) && (all || long < ENOUGH); page++) {
        const r = await this.yt.uploads(c.uploads, cursor); ids.push(...r.ids)
        long += [...(await this.loadVideos(r.ids, maxAge)).values()].filter(v => v.durationSec >= LONG).length
        whole = !r.next; if (!r.next) break; cursor = r.next
      }
    } catch (e) { if (!(e instanceof AppError && e.code === 'notfound')) throw e }
    return { ids: [...new Set(ids)], whole }
  }
  /** Soi kênh luôn dùng số mới trong vòng một giờ. whole: đã đọc hết video của kênh, nên biết được video đầu tiên. */
  async profile(link: string): Promise<Profile> {
    const channel = await this.channel(link, HOUR), { ids, whole } = await this.uploads(channel, HOUR, (channel.videoCount ?? Infinity) <= WHOLE), map = await this.loadVideos(ids, HOUR)
    this.store.putSearch('soi:' + channel.id, ids, whole ? null : 'con', this.clock()); return { channel, videos: late(ids.map(i => map.get(i)).filter(v => !!v)), whole }
  }
  /** Lần soi gần nhất, hoặc lần đọc ở Kênh theo dõi, từ số còn trong máy. Không gọi YouTube. null: máy không còn số của kênh. */
  held(id: string): Profile | null {
    const channel = this.store.channel(id), soi = this.store.search('soi:' + id, 0), hit = soi ?? this.store.search('uploads:' + id, 0); if (!channel || !hit) return null
    return { channel, videos: late(hit.ids.map(i => this.store.video(i)).filter(v => v !== null)), whole: !!soi && !soi.next }
  }
  /** Kênh trong máy có tên hoặc @tên chứa chữ vừa gõ, tên mở đầu bằng chữ đó đứng trước. */
  named(name: string, max = 8): Channel[] {
    const k = fold(name).trim(), at = (c: Channel) => { const i = fold(c.title).indexOf(k); return i >= 0 ? i : fold(c.handle).includes(k) ? 500 : -1 }; if (!k) return []
    return this.store.channelsHere().map(c => [at(c), c] as const).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0] || a[1].title.length - b[1].title.length).slice(0, max).map(x => x[1])
  }
  private guessed = new Map<string, Channel | null>()
  /** Đoán @tên từ chữ đang gõ: bỏ dấu, bỏ dấu cách rồi tra đúng tên đó. Không dùng lượt tìm. Không có hoặc hỏi hỏng thì null, vì đây chỉ là gợi ý. */
  async guess(name: string): Promise<Channel | null> {
    const h = fold(name).replace(/\s+/g, ''), had = this.guessed.get(h); if (had !== undefined) return had; if (!/^[a-z0-9][\w.-]{2,29}$/.test(h)) return null
    try { const c = await this.yt.findChannel({ handle: '@' + h }); if (c) this.store.putChannel(c); this.guessed.set(h, c); return c } catch { return null }
  }
  /** Nhờ YouTube tìm kênh theo tên. Tốn một lượt tìm. */
  async nameSearch(name: string): Promise<Channel[]> {
    const q = clean(name).slice(0, 100); if (!q) throw new AppError('input', tr('Gõ tên kênh cần tìm.')); const ids = await this.yt.findChannels(q), map = await this.loadChannels(ids); return ids.map(i => map.get(i)).filter(c => !!c)
  }
  /** Kênh khác có video dài khớp các cụm chữ này, kênh nhiều video khớp đứng trước. */
  async kin(words: string[], self: string, country: string, max = 12): Promise<Find[]> {
    const at = new Map<string, Find>(); for (const { channel: c, video } of (await this.similar('', words, country, 365)).rows) { if (!c || c.id === self) continue; const x = at.get(c.id) ?? { channel: c, hits: [] }; if (!x.hits.some(v => v.id === video.id)) x.hits.push(video); at.set(c.id, x) }
    return [...at.values()].sort((a, b) => b.hits.length - a.hits.length).slice(0, max)
  }

  /** Video mới của các kênh đang theo dõi. Không dùng lượt tìm. Gọi hỏng thì dùng số đã có trong máy. */
  async feed(maxAge = DAY, look = false): Promise<Feed> {
    const { care } = this.store.watch(), follows = this.store.follows().filter(i => !care[i]?.off), gate: Gate = { stop: null }; let error: string | null = null
    const bad = (e: unknown) => { const err = asError(e); error ??= err.message; if (STOP.includes(err.code)) gate.stop = err }
    const kept = <T,>(ids: string[], get: (id: string) => T | null) => new Map(ids.flatMap(i => { const x = get(i); return x ? [[i, x] as const] : [] }))
    let channels: Map<string, Channel>, whole = true
    try { channels = await this.loadChannels(follows, maxAge) } catch (e) { bad(e); whole = false; channels = kept(follows, i => this.store.channel(i)) }
    const before = new Map(follows.map(i => [i, this.store.search('uploads:' + i, 0)?.at ?? null]))
    const lists = new Map<string, string[]>(), queue = [...channels.values()]; let oldest: number | null = null
    const work = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const key = 'uploads:' + c.id; let hit = this.store.search(key, 0)
        if (!hit || hit.at <= this.clock() - maxAge) try {
          if (gate.stop) throw gate.stop
          hit = { ids: (await this.uploads(c, maxAge)).ids, next: null, at: this.clock() }; this.store.putSearch(key, hit.ids, null, hit.at)
        } catch (e) { bad(e) }
        if (hit) { lists.set(c.id, hit.ids); oldest = Math.min(oldest ?? hit.at, hit.at) }
      }
    }
    await Promise.all([1, 2, 3, 4].map(work))
    const ids = [...new Set([...lists.values()].flat())]; let videos: Map<string, Video>
    try { if (gate.stop) throw gate.stop; videos = await this.loadVideos(ids, maxAge) } catch (e) { bad(e); videos = kept(ids, i => this.store.video(i)) }
    const rows = [...lists].flatMap(([id, l]) => l.flatMap((i): Row[] => { const video = videos.get(i); return video && video.durationSec >= LONG ? [{ country: '', video, channel: channels.get(id)! }] : [] }))
    this.spotUploads(rows, before); const struck = this.spotHits(rows), hit = this.hitTimes(follows)
    const since = look ? this.store.look(FOLLOWS, this.clock()) : this.store.cut(FOLLOWS), first = new Map(follows.flatMap(i => this.store.spots(channelScope(i), since).map(s => [s.id, s.first] as const)))
    for (const r of rows) { const at = first.get(r.video.id), hitAt = hit.get(r.video.id); if (at) { r.fresh = true; r.spottedAt = at } if (hitAt) r.hitAt = hitAt }
    return { rows, channels: follows.flatMap(i => channels.get(i) ?? []), gone: whole ? follows.filter(i => !channels.has(i)) : [], fetchedAt: oldest, error, since, titles: this.store.retitles(), struck }
  }
  private notes(): Notes { try { return cleanNotes(JSON.parse(this.store.setting('kenhghi') ?? '{}')) } catch { return {} } }
  private hitTimes(ids: string[]) { return new Map(ids.flatMap(i => this.store.spots(hitScope(i), 0).map(s => [s.id, s.first] as const))) }
  /** Ghi nhớ video vượt mốc của từng kênh, trả về những video vừa vượt ở lần đọc này. Lần đầu với một mốc thì các video đã vượt sẵn không tính là vừa vượt. */
  private spotHits(rows: Row[]): string[] {
    const now = this.clock(), notes = this.notes(), by = new Map<Channel, Row[]>(), out: { scope: string; id: string; first: number }[] = [], struck: string[] = []
    for (const r of rows) { const l = by.get(r.channel!); if (l) l.push(r); else by.set(r.channel!, [r]) }
    for (const [c, l] of by) {
      const scope = hitScope(c.id), known = this.store.known(scope), mark = markOf(c, notes), flag = `=${mark}`, ready = known.has(flag); out.push({ scope, id: flag, first: 0 })
      for (const { video: v } of l) if (v.views !== null && v.views >= mark) { const first = ready && !known.has(v.id) ? now : 0; if (first) struck.push(v.id); out.push({ scope, id: v.id, first }) }
    }
    this.store.spot(out, now); return struck
  }
  /** Điểm tin đọc từ số đang có trong máy, không gọi YouTube. */
  brief(): Brief {
    this.store.purge(this.clock()); const ids = this.store.follows(), hit = this.hitTimes(ids), here = ids.flatMap(i => this.held(i) ?? []), rows = here.flatMap(p => p.videos.filter(v => v.durationSec >= LONG).map((video): Row => ({ country: '', video, channel: p.channel, ...(hit.has(video.id) && { hitAt: hit.get(video.id)! }) })))
    return brief({ rows, channels: here.map(p => p.channel), notes: this.notes(), watch: this.store.watch(), titles: this.store.retitles(), since: this.store.lookedAt(FOLLOWS), now: this.clock() })
  }
  /** Ghi nhớ video của từng kênh. Video chưa từng thấy là mới, trừ video cũ lọt vào danh sách vì một video khác bị gỡ. */
  private spotUploads(rows: Row[], before: Map<string, number | null>) {
    const now = this.clock(), by = new Map<string, Video[]>(), out: { scope: string; id: string; first: number }[] = []
    for (const r of rows) { const l = by.get(r.channel!.id); if (l) l.push(r.video); else by.set(r.channel!.id, [r.video]) }
    for (const [id, videos] of by) {
      const scope = channelScope(id), known = this.store.known(scope), had = videos.filter(v => known.has(v.id)).map(v => v.publishedAt).sort()
      // Chưa từng ghi nhớ kênh này: chỉ tính video đăng sau lần đọc trước, hoặc sau khi bắt đầu theo dõi.
      const from = had[0] ?? new Date(Math.max(this.store.followedAt(id), before.get(id) ?? this.store.lookedAt(FOLLOWS))).toISOString()
      for (const v of videos) out.push({ scope, id: v.id, first: !known.has(v.id) && v.publishedAt > from ? now : 0 })
    }
    this.store.spot(out, now)
  }

  /** Kết quả còn trong máy của một lần quét, theo từng nước và độ dài. Không gọi YouTube. */
  private lists(q: Query): Map<string, { country: string; ids: string[] }> { return new Map(this.jobs(q).flatMap(j => { const hit = this.store.search(j.key, 0); return hit ? [[j.key, { country: j.country, ids: hit.ids }] as const] : [] })) }
  /** Quét tự động cho một ngách và ghi nhớ video nào chưa từng có trong kết quả. Phần quét được lần đầu thì chỉ ghi nhớ, chưa tính là mới. */
  async watch(n: Niche, gate: Gate): Promise<ScanResult> {
    const q = n.query!, before = this.lists(q), r = await this.scan(q, HOUR, gate), cur = this.store.niche(n.id)
    if (cur && JSON.stringify(cur.query) === JSON.stringify(q)) {
      const scope = nicheScope(n.id), now = this.clock(), mark = (ids: string[], first: number) => ids.map(id => ({ scope, id, first }))
      this.store.spot([...before.values()].flatMap(l => mark(l.ids, 0)), now)
      this.store.spot([...this.lists(q)].flatMap(([key, l]) => mark(l.ids, before.has(key) ? now : 0)), now)
    }
    return r
  }
  /** Kết quả còn giữ trong máy của một lần quét, mỗi video một dòng. Không gọi YouTube. since: video app thấy lần đầu từ lúc đó thì đánh dấu mới. */
  kept(q: Query, o?: { scope: string; since: number }): ScanResult {
    this.store.purge(this.clock())
    const at = new Map<string, string[]>(), hits = this.jobs(q).map(j => ({ country: j.country, hit: this.store.search(j.key, 0) })), fresh = new Set(o && this.store.spots(o.scope, o.since - 1).map(s => s.id))
    for (const { country, hit } of hits) for (const id of hit?.ids ?? []) { const l = at.get(id) ?? []; if (country !== ANY && !l.includes(country)) l.push(country); at.set(id, l) }
    const rows = [...at].flatMap(([id, countries]): Row[] => { const video = this.store.video(id); return video ? [{ country: countries[0] ?? '', ...(countries.length > 1 && { countries }), video, channel: this.store.channel(video.channelId), ...(fresh.has(id) && { fresh: true }) }] : [] })
    return { rows, done: [...new Set(hits.filter(h => h.hit).map(h => h.country))], failed: [], fetchedAt: rows.length ? Math.min(...rows.map(r => r.video.fetchedAt)) : null, more: hits.some(h => h.hit?.next) }
  }
  /** Gộp kết quả của nhiều lần quét, mỗi video một dòng kèm các từ khóa đã ra nó. gone: lần quét không còn kết quả trong máy. step: báo đang đọc mục thứ mấy, đã có bao nhiêu video. */
  async merge(list: { name: string; q: Query; mark?: { scope: string; since: number } }[], step?: (at: number, of: number, got: number, name: string) => Promise<void>): Promise<Merged> {
    const all = new Map<string, Row>(), gone: string[] = []; let fetchedAt: number | null = null
    for (const [n, { name, q, mark }] of list.entries()) {
      await step?.(n + 1, list.length, all.size, name)
      const r = this.kept(q, mark); if (!r.rows.length) { gone.push(name); continue }
      fetchedAt = Math.min(fetchedAt ?? r.fetchedAt!, r.fetchedAt!)
      for (const x of r.rows) {
        const had = all.get(x.video.id); if (!had) { all.set(x.video.id, { ...x, from: [name] }); continue }
        const countries = [...new Set([...(had.countries ?? [had.country]), ...(x.countries ?? [x.country])])].filter(Boolean)
        all.set(x.video.id, { ...had, country: countries[0] ?? '', ...(countries.length > 1 && { countries }), from: had.from!.includes(name) ? had.from! : [...had.from!, name], ...((had.fresh || x.fresh) && { fresh: true }) })
      }
    }
    return { rows: [...all.values()], gone, fetchedAt }
  }
  /** Video mới xuất hiện ở một ngách: trong 7 ngày qua và mọi video chưa xem. */
  news(n: Niche, look: boolean): News {
    const scope = nicheScope(n.id), now = this.clock(), cut = look ? this.store.look(scope, now) : this.store.cut(scope), at = n.query ? [...this.lists(n.query).values()] : []
    const rows = this.store.spots(scope, Math.min(cut, now - 7 * DAY)).flatMap((s): Row[] => {
      const video = this.store.video(s.id), countries = [...new Set(at.filter(l => l.country !== ANY && l.ids.includes(s.id)).map(l => l.country))]
      return video ? [{ country: countries[0] ?? '', countries, video, channel: this.store.channel(video.channelId), fresh: s.first > cut, spottedAt: s.first }] : []
    })
    return { rows, fetchedAt: rows.length ? Math.min(...rows.map(r => r.video.fetchedAt)) : null }
  }
  /** Video mới chưa xem ở từng ngách và ở kênh theo dõi, mới thấy đứng trước. niche bằng 0 là kênh theo dõi. Chỉ đọc trong máy, không tính là đã xem. */
  waiting(most = 12): Fresh[] {
    const read = (niche: number, name: string, list: { id: string; first: number }[]): Fresh[] => { const rows = list.flatMap((s): Row[] => { const video = this.store.video(s.id); return video ? [{ country: '', video, channel: this.store.channel(video.channelId), fresh: true, spottedAt: s.first }] : [] }); return rows.length ? [{ niche, name, count: rows.length, rows: rows.slice(0, most) }] : [] }
    const mark = this.store.lookedAt(FOLLOWS), follows = this.store.follows().flatMap(c => this.store.spots(channelScope(c), mark)).sort((a, b) => b.first - a.first)
    return [...read(0, '', follows), ...this.store.niches().flatMap(n => read(n.id, n.name, this.store.spots(nicheScope(n.id), this.store.lookedAt(nicheScope(n.id)))))]
  }
  /** Lấy lại số của các video mới đã rơi khỏi kết quả, để số đang hiện không cũ dần. */
  async renew(niches: Niche[]) { const now = this.clock(); await this.loadVideos([...new Set(niches.flatMap(n => this.store.spots(nicheScope(n.id), Math.min(this.store.cut(nicheScope(n.id)), now - 7 * DAY)).map(s => s.id)))], HOUR) }
  stock(): Row[] { this.store.purge(this.clock()); return this.store.stock(LONG) }
  tags(): string[] { this.store.purge(this.clock()); return this.store.tags() }
  comments(video: string, cursor: string | null): Promise<CommentPage> { return this.yt.comments(video, cursor) }

  /** Video dài nhiều view mới đăng theo từng chủ đề, gộp lại, mỗi video một dòng. Không chọn chủ đề nào thì lấy chung mọi chủ đề. Làm mới thì chỉ lấy lại phần đã cũ hơn một giờ. */
  trending(p: ForYouPrefs, fresh = false, term = catTerm) { return this.hot(p, term, false, fresh ? HOUR : DAY) }
  /** Thêm một trang kết quả cho mỗi chủ đề đang chọn. */
  trendingMore(p: ForYouPrefs, term = catTerm) { return this.hot(p, term, true) }
  private hot(p: ForYouPrefs, term: typeof catTerm, next: boolean, maxAge = DAY) {
    const words = p.topics.length ? p.topics.filter(id => category(id)).map(id => term(id, p.country)) : ['']
    return this.many(p.country, words.map(t => ({ terms: { [p.country]: t }, days: p.days, durations: ['medium', 'long'], order: 'viewCount' })), next, maxAge, !p.topics.length)
  }

  /** Video dài khớp các cụm chữ lấy từ một video, giữ thứ tự sát chủ đề do YouTube xếp: hạng nhất của mỗi lần tìm, rồi tới hạng nhì. */
  async similar(id: string, phrases: string[], country: string, days: number, next = false): Promise<ScanResult> {
    const words = [...new Map(phrases.map(clean).filter(Boolean).map(t => [t.toLowerCase(), t])).values()].slice(0, MAX_WORDS), place = country || ANY
    if (!words.length) throw new AppError('input', tr('Chọn ít nhất một cụm chữ để tìm.'))
    const list = words.map((t): Query => ({ terms: { [place]: t }, days, durations: ['medium', 'long'], order: 'relevance' })), r = await this.many(place, list, next)
    const ranks = list.flatMap(q => [...this.lists(q).values()].map(l => l.ids)), at = new Map<string, number>()
    ranks.forEach((ids, n) => ids.forEach((v, i) => at.set(v, Math.min(at.get(v) ?? Infinity, i * ranks.length + n))))
    return { ...r, rows: r.rows.filter(x => x.video.id !== id).sort((a, b) => at.get(a.video.id)! - at.get(b.video.id)!) }
  }

  categories(region: string) { return this.yt.categories(region) }
  async popular(region: string, category: string): Promise<ScanResult> {
    const videos = (await this.yt.popular(region, category)).filter(v => v.durationSec >= LONG)
    videos.forEach(v => this.store.putVideo(v))
    const ch = await this.loadChannels([...new Set(videos.map(v => v.channelId))])
    return { rows: videos.map(video => ({ country: region, video, channel: ch.get(video.channelId) ?? null })), done: [region], failed: [], fetchedAt: this.clock(), more: false }
  }
}
