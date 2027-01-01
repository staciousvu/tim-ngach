import type { Store } from './db.ts'
import { ANY, COUNTRIES } from './places.ts'
import { type Gate, HOUR, type Service, STOP } from './service.ts'
import { AppError, type Duration, type Order, type Query, type QueueItem, type QueueStatus } from './types.ts'
import { tr } from './lang.ts'

const DAYS = [7, 30, 90, 180, 365, 1095], ORDERS: Order[] = ['viewCount', 'relevance', 'date'], LENGTHS: Duration[] = ['medium', 'long'], MAX = 500
/** YouTube mở lại lượt vào nửa đêm giờ California. Cộng thêm hai phút cho chắc. */
export function nextReset(now: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, Number(x.value)]))
  return now + (86_400 - p.hour! * 3600 - p.minute! * 60 - p.second! + 120) * 1000
}
/** Phần miễn phí của tháng mở lại vào đầu tháng, cũng theo giờ California. Nhảy từng ngày cho tới khi sang tháng. */
export function nextMonth(now: number): number { const m = monthOf(now); let t = now; while (monthOf(t) === m) t = nextReset(t); return t }
/** Tháng theo giờ California, viết kiểu 2027-01. */
export const monthOf = (now: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit' }).format(now).slice(0, 7)
export function cleanQuery(q: Query): Query {
  const terms = Object.fromEntries([ANY, ...COUNTRIES.map(c => c.code)].map(c => [c, String(q?.terms?.[c] ?? '').trim().replace(/\s+/g, ' ').slice(0, 200)] as const).filter(([, t]) => t))
  const durations = LENGTHS.filter(d => q?.durations?.includes(d))
  if (!Object.keys(terms).length || !durations.length) throw new AppError('input', tr('Nhập từ khóa và chọn ít nhất một độ dài video.'))
  return { terms, days: DAYS.includes(q.days) ? q.days : 30, durations, order: ORDERS.includes(q.order) ? q.order : 'viewCount' }
}

/** Quét lần lượt các mục đang chờ. YouTube chặn thì dừng, tới giờ thì chạy tiếp. */
export class Queue {
  private store: Store; private service: Service; private clock: () => number; private rest: () => Promise<void>; private told: () => void
  private running: number | null = null; private busy = false; private stopped = false
  constructor(store: Store, service: Service, told: () => void = () => {}, clock: () => number = Date.now, rest: () => Promise<void> = () => new Promise(r => setTimeout(r, 2000))) {
    this.store = store; this.service = service; this.told = told; this.clock = clock; this.rest = rest
  }
  status(): QueueStatus { return { items: this.store.queue(), running: this.running, paused: this.paused, wait: this.wait } }
  get paused() { return this.store.setting('hangcho.dung') === '1' }
  private get wait(): QueueStatus['wait'] {
    const w = JSON.parse(this.store.setting('hangcho.doi') ?? 'null') as QueueStatus['wait']
    return w && w.until > this.clock() ? w : null
  }
  private hold(w: QueueStatus['wait']) { this.store.setSetting('hangcho.doi', JSON.stringify(w)) }
  /** Trả về số mục mới thêm; mục đang chờ y hệt thì bỏ qua. */
  add(list: Query[]): number {
    const clean = list.map(cleanQuery), waiting = this.store.queue().filter(i => i.state === 'cho'), had = new Set(waiting.map(i => JSON.stringify(i.query)))
    const fresh = clean.filter(q => { const k = JSON.stringify(q); return !had.has(k) && !!had.add(k) })
    if (waiting.length + fresh.length > MAX) throw new AppError('input', tr`Danh sách chờ chứa tối đa ${MAX} mục. Xóa bớt rồi thêm lại.`)
    for (const q of fresh) this.store.addQueue(q, this.clock())
    this.told(); return fresh.length
  }
  pause(on: boolean) { this.store.setSetting('hangcho.dung', on ? '1' : '0'); if (!on) this.hold(null); this.told() }
  retry(id: number) { this.store.setQueue(id, { state: 'cho', note: '' }); this.told() }
  remove(id: number) { this.store.deleteQueue(id); this.told() }
  clear() { for (const i of this.store.queue()) if (i.state === 'xong') this.store.deleteQueue(i.id); this.told() }
  /** Gọi khi đóng kho dữ liệu: không đụng tới kho nữa. */
  stop() { this.stopped = true }

  /** Trả về true nếu lần chạy này đã quét xong mục cuối cùng đang chờ. */
  async run(): Promise<boolean> {
    if (this.busy || this.stopped) return false
    this.busy = true; let did = 0
    try {
      while (!this.stopped && !this.paused && !this.wait) {
        const item = this.store.queue().find(i => i.state === 'cho')
        if (!item) return did > 0
        this.running = item.id; this.told()
        const blocked = await this.one(item); if (this.stopped) return false
        this.running = null
        if (blocked) this.hold(blocked); else did++
        this.told()
        if (!blocked) await this.rest()
      }
      return false
    } finally { this.busy = false; this.running = null }
  }
  private async one(item: QueueItem): Promise<QueueStatus['wait']> {
    const gate: Gate = { stop: null }, now = () => this.clock()
    const block = (e: AppError) => ({ until: e.code === 'quota' ? nextReset(now()) : now() + (e.code === 'key' ? HOUR : 600_000), message: e.message })
    try {
      const r = await this.service.scan(item.query, undefined, gate)
      if (this.stopped) return null
      if (gate.stop) return block(gate.stop) // nước đã quét được giữ trong máy nên lần sau không gọi lại
      this.store.setQueue(item.id, r.done.length ? { state: 'xong', note: r.failed[0]?.message ?? '', count: new Set(r.rows.map(x => x.video.id)).size, doneAt: now() } : { state: 'loi', note: r.failed[0]?.message ?? tr('YouTube không trả về kết quả.') })
    } catch (e) {
      if (this.stopped) return null
      const err = e instanceof AppError ? e : new AppError('other', tr('Có lỗi khi quét.'))
      if (STOP.includes(err.code)) return block(err)
      this.store.setQueue(item.id, { state: 'loi', note: err.message })
    }
    return null
  }
}
