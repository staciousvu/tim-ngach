import { tr } from './lang.ts'

/** Lúc ms (giờ máy) thì AI đã làm tới at: giây của video khi lấy kịch bản, số câu khi dịch. */
export interface Mark { ms: number; at: number }
/** Chỉ tính tốc độ trong khoảng này, vì AI viết lúc nhanh lúc chậm. */
const SPAN = 30_000
/** Còn khoảng bao nhiêu giây nữa thì tới total, theo tốc độ viết thật gần đây. null là chưa đoán được. Tính cả thời gian đứng lại, nên AI ngừng viết thì con số tăng dần chứ không đếm lùi về 0. */
export function timeLeft(marks: Mark[], total: number, now: number): number | null {
  const end = marks.at(-1); if (!end || !total) return null
  const from = marks.findLast(m => m.ms <= now - SPAN) ?? marks[0]!, done = end.at - from.at, spent = now - from.ms
  return done <= 0 || spent < 2000 ? null : Math.max(0, Math.round((total - end.at) * spent / done / 1000))
}
/** 84 thành "1 phút 20 giây". exact: đúng từng giây; không thì làm tròn cho đỡ nhảy số. */
export function spanText(sec: number, exact = false): string {
  const step = exact ? 1 : sec < 58 ? 5 : 10, n = Math.max(exact ? 0 : 5, Math.round(sec / step) * step), m = Math.floor(n / 60), s = n % 60
  return !m ? tr`${s} giây` : s ? tr`${m} phút ${s} giây` : tr`${m} phút`
}
