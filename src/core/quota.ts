import type { Store } from './db.ts'
import { AppError, type Quota } from './types.ts'

export const SEARCH_LIMIT = 100
export const UNIT_LIMIT = 10_000
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' })
export const pacificDay = (now: number) => fmt.format(now)

export function nextReset(now: number): number {
  const day = pacificDay(now)
  let lo = now, hi = now + 26 * 3_600_000 // ngày đổi giờ có thể dài 25 tiếng
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (pacificDay(mid) === day) lo = mid; else hi = mid }
  return hi
}

export class QuotaMeter {
  private store: Store; private clock: () => number
  constructor(store: Store, clock: () => number = Date.now) { this.store = store; this.clock = clock }
  read(): Quota {
    const now = this.clock(), q = this.store.quota(pacificDay(now))
    return { ...q, searchLimit: SEARCH_LIMIT, unitLimit: UNIT_LIMIT, resetsAt: nextReset(now) }
  }
  /** Ghi trước khi gọi, vì YouTube tính cả lệnh bị lỗi. */
  spend(bucket: 'search' | 'unit') {
    const day = pacificDay(this.clock()), q = this.store.quota(day)
    if (bucket === 'search' ? q.searches >= SEARCH_LIMIT : q.units >= UNIT_LIMIT) throw quotaError(bucket)
    this.store.setQuota(day, q.searches + (bucket === 'search' ? 1 : 0), q.units + (bucket === 'unit' ? 1 : 0))
  }
  exhaust(bucket: 'search' | 'unit') {
    const day = pacificDay(this.clock()), q = this.store.quota(day)
    this.store.setQuota(day, bucket === 'search' ? SEARCH_LIMIT : q.searches, bucket === 'unit' ? UNIT_LIMIT : q.units)
  }
}
export const quotaError = (b: 'search' | 'unit') => new AppError('quota', b === 'search'
  ? 'Đã hết lượt tìm hôm nay. Kết quả đã quét vẫn xem được; lượt mới có sau nửa đêm giờ Thái Bình Dương.'
  : 'Đã hết hạn mức đọc dữ liệu hôm nay. Hãy thử lại sau nửa đêm giờ Thái Bình Dương.')
