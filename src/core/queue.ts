import { queueScope, type Store } from './db.ts'
import { changeQuery, cleanExtra, due, type Extra, LASTS, LENGTHS, ORDERS, type Patch } from './lineup.ts'
import { ANY, COUNTRIES } from './places.ts'
import { type Gate, HOUR, type Service, STOP } from './service.ts'
import { AppError, type Query, type QueueItem, type QueueStatus, type Step } from './types.ts'
import { tr } from './lang.ts'

const MAX = 500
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
  return { terms, days: LASTS.includes(q.days) ? q.days : 30, durations, order: ORDERS.includes(q.order) ? q.order : 'viewCount' }
}

/** Quét lần lượt các mục tới lượt. YouTube chặn thì dừng, tới giờ thì chạy tiếp. Việc nào sửa hay xóa thì trả về hàm để hoàn tác. */
export class Queue {
  private store: Store; private service: Service; private clock: () => number; private rest: () => Promise<void>; private told: () => void
  private running: number | null = null; private busy = false; private stopped = false; private step: Step = null; private got = 0; private since: number | null = null
  /** Mục vừa bấm Quét ngay: quét trước mọi mục, kể cả khi danh sách đang tạm dừng. */
  private only: number | null = null
  constructor(store: Store, service: Service, told: () => void = () => {}, clock: () => number = Date.now, rest: () => Promise<void> = () => new Promise(r => setTimeout(r, 2000))) {
    this.store = store; this.service = service; this.told = told; this.clock = clock; this.rest = rest
  }
  status(): QueueStatus { return { items: this.store.queue(), running: this.running, paused: this.paused, wait: this.wait, step: this.step, got: this.got, since: this.since, usual: this.usual } }
  get paused() { return this.store.setting('hangcho.dung') === '1' }
  private get wait(): QueueStatus['wait'] {
    const w = JSON.parse(this.store.setting('hangcho.doi') ?? 'null') as QueueStatus['wait']
    return w && w.until > this.clock() ? w : null
  }
  private hold(w: QueueStatus['wait']) { this.store.setSetting('hangcho.doi', JSON.stringify(w)) }
  private get usual(): number | null { return Number(this.store.setting('hangcho.lau')) || null }
  /** Nhớ một mục thường mất bao lâu, lần gần đây tính nặng hơn. Lấy toàn bộ từ kho thì không tính. */
  private timed(sec: number) { if (sec < 0.5) return; const had = this.usual; this.store.setSetting('hangcho.lau', String(Math.round((had === null ? sec : had * 0.7 + sec * 0.3) * 10) / 10)) }
  /** Nơi nhớ các mã video một mục đã từng ra. */
  scope(id: number) { return queueScope(id) }

  /** Thêm vào cuối danh sách, trả về mã các mục mới. Mục đang chờ y hệt thì bỏ qua. */
  put(list: Query[], extra: Extra = {}): number[] {
    const clean = list.map(cleanQuery), waiting = this.store.queue().filter(i => i.state === 'cho'), had = new Set(waiting.map(i => JSON.stringify(i.query)))
    const fresh = clean.filter(q => { const k = JSON.stringify(q); return !had.has(k) && !!had.add(k) })
    if (waiting.length + fresh.length > MAX) throw new AppError('input', tr`Danh sách chờ chứa tối đa ${MAX} mục. Xóa bớt rồi thêm lại.`)
    const now = this.clock(), x = cleanExtra(extra, now), ids = fresh.map(q => this.store.addQueue(q, now, x))
    this.told(); return ids
  }
  add(list: Query[]): number { return this.put(list).length }
  pause(on: boolean) { this.store.setSetting('hangcho.dung', on ? '1' : '0'); if (!on) this.hold(null); this.told() }
  private some(ids: number[]) { const set = new Set(ids); return this.store.queue().filter(i => set.has(i.id)) }
  /** Quét lại và lấy số mới từ YouTube. */
  again(ids: number[]): () => void {
    const was = this.some(ids); this.store.putQueue(was.map(({ after: _, ...i }) => ({ ...i, state: 'cho', note: '', anew: true }))); this.told()
    return () => this.restore(was)
  }
  retry(id: number) { this.again([id]) }
  /** Đưa lên đầu và quét luôn, bỏ giờ hẹn. */
  first(id: number) {
    const i = this.some([id])[0]; if (!i) return
    if (i.state !== 'cho') this.again([id]); else if (i.after) this.store.putQueue([{ ...i, after: undefined }])
    this.only = id; this.hold(null); this.place(id, this.store.queue()[0]?.id ?? null)
  }
  /** Kéo một mục tới trước mục khác và vào luôn nhóm của mục đó. null: xuống cuối, giữ nhóm cũ. */
  move(id: number, before: number | null) { const to = before === null ? undefined : this.some([before])[0], i = this.some([id])[0]; if (!i || (before !== null && !to)) return; if (to && to.group !== i.group) this.store.putQueue([{ ...i, group: to.group }]); this.place(id, before) }
  private place(id: number, before: number | null) {
    const l = this.store.queue(), me = l.find(i => i.id === id)!; if (before !== id) { const rest = l.filter(i => i.id !== id), at = before === null ? rest.length : rest.findIndex(i => i.id === before); rest.splice(at, 0, me); this.store.putQueue(rest.flatMap((i, pos) => i.pos === pos ? [] : [{ ...i, pos }])) }
    this.told()
  }
  /** Đổi lựa chọn của nhiều mục. Đổi thứ ảnh hưởng kết quả thì mục đó chờ quét lại, chỉ đổi nhóm hay lịch thì kết quả còn nguyên. null là bỏ. */
  edit(ids: number[], p: Patch & { group?: string | null; every?: number | null; after?: number | null }): () => void {
    const was = this.some(ids), now = this.clock()
    this.store.putQueue(was.map(i => {
      const query = changeQuery(i.query, p), same = query === i.query, extra = cleanExtra({ group: p.group === undefined ? i.group : p.group, every: p.every === undefined ? i.every : p.every, after: p.after === undefined ? i.after : p.after, mean: p.terms ? undefined : i.mean }, now)
      const { group: _g, every: _e, after: _a, mean: _m, fresh, ...rest } = i
      return same ? { ...rest, ...(fresh !== undefined && { fresh }), ...extra } : { ...rest, ...extra, query: cleanQuery(query), state: 'cho' as const, note: '', count: null, doneAt: null }
    })); this.told()
    return () => this.restore(was)
  }
  private restore(was: QueueItem[]) { if (this.stopped) return; this.store.putQueue(was); this.told() }
  remove(ids: number[]): () => void { const was = this.some(ids); this.store.whole(() => was.forEach(i => this.store.deleteQueue(i.id))); this.told(); return () => this.restore(was) }
  /** Dọn các mục đã xong. Mục quét lặp lại thì còn việc nên giữ. */
  clear(): () => void { return this.remove(this.store.queue().filter(i => i.state === 'xong' && !i.every).map(i => i.id)) }
  /** Gọi khi đóng kho dữ liệu: không đụng tới kho nữa. */
  stop() { this.stopped = true }

  private next(): QueueItem | undefined {
    const l = this.store.queue(), now = this.clock(), wanted = this.only === null ? undefined : l.find(i => i.id === this.only); this.only = null
    return wanted ?? (this.paused ? undefined : l.find(i => due(i, now)))
  }
  /** Trả về true nếu lần chạy này đã quét xong mục cuối cùng tới lượt. */
  async run(): Promise<boolean> {
    if (this.busy || this.stopped) return false
    this.busy = true; let did = 0
    try {
      while (!this.stopped && !this.wait) {
        const item = this.next()
        if (!item) return did > 0 && !this.paused
        this.running = item.id; this.since = this.clock(); this.got = 0; this.told()
        const blocked = await this.one(item); if (this.stopped) return false
        if (!blocked) this.timed((this.clock() - this.since) / 1000)
        this.running = this.since = this.step = null
        if (blocked) this.hold(blocked); else did++
        this.told()
        if (!blocked) await this.rest()
      }
      return false
    } finally { this.busy = false; this.running = this.since = this.step = null }
  }
  private async one(item: QueueItem): Promise<QueueStatus['wait']> {
    const gate: Gate = { stop: null }, now = () => this.clock(), { anew: _, after: _a, ...clean } = item
    const block = (e: AppError) => ({ until: e.code === 'quota' ? nextReset(now()) : now() + (e.code === 'key' ? HOUR : 600_000), message: e.message })
    /** Mục có thể vừa bị xóa, đổi nhóm hay đổi từ khóa lúc đang quét. Đổi từ khóa thì kết quả này không còn là của nó. */
    const save = (p: Partial<QueueItem>) => { const cur = this.some([item.id])[0]; if (cur && JSON.stringify(cur.query) === JSON.stringify(item.query)) this.store.putQueue([{ ...clean, group: cur.group, every: cur.every, pos: cur.pos, ...p }]) }
    try {
      const r = await this.service.scan(item.query, item.anew || item.every ? HOUR : undefined, gate, false, s => { if (this.stopped) return; this.step = s; if (s) this.got = s.got; this.told() })
      if (this.stopped) return null
      if (gate.stop) return block(gate.stop) // nước đã quét được giữ trong máy nên lần sau không gọi lại
      if (!r.done.length) { save({ state: 'loi', note: r.failed[0]?.message ?? tr('YouTube không trả về kết quả.'), doneAt: now(), fresh: undefined }); return null }
      const at = now(), scope = queueScope(item.id), known = item.doneAt === null ? new Set<string>() : this.store.known(scope), ids = [...new Set(r.rows.map(x => x.video.id))], news = known.size ? ids.filter(i => !known.has(i)) : [], isNew = new Set(news)
      this.store.spot(ids.map(id => ({ scope, id, first: isNew.has(id) ? at : 0 })), at)
      save({ state: 'xong', note: r.failed[0]?.message ?? '', count: ids.length, fresh: news.length, doneAt: at })
    } catch (e) {
      if (this.stopped) return null
      const err = e instanceof AppError ? e : new AppError('other', tr('Có lỗi khi quét.'))
      if (STOP.includes(err.code)) return block(err)
      save({ state: 'loi', note: err.message, doneAt: now(), fresh: undefined })
    }
    return null
  }
}
