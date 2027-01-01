import { tr } from './lang.ts'

/** Các múi giờ hay dùng, từ tây sang đông. c: mã nước để hiện cờ, rỗng là không có cờ. at: nơi đó thuộc nước nào. */
export const ZONES: { id: string; c: string; name: string; at: string }[] = [
  ['America/Los_Angeles', 'US', 'Los Angeles', 'Mỹ, bờ Tây'], ['America/Chicago', 'US', 'Chicago', 'Mỹ, miền Trung'], ['America/New_York', 'US', 'New York', 'Mỹ, bờ Đông'], ['America/Mexico_City', 'MX', 'Mexico City', 'Mexico'], ['America/Sao_Paulo', 'BR', 'Sao Paulo', 'Brazil'],
  ['UTC', '', 'UTC', 'Giờ quốc tế'], ['Europe/London', 'GB', 'London', 'Anh'], ['Europe/Paris', 'FR', 'Paris', 'Pháp'], ['Europe/Berlin', 'DE', 'Berlin', 'Đức'], ['Europe/Istanbul', 'TR', 'Istanbul', 'Thổ Nhĩ Kỳ'], ['Asia/Dubai', 'AE', 'Dubai', 'UAE'],
  ['Asia/Kolkata', 'IN', 'New Delhi', 'Ấn Độ'], ['Asia/Ho_Chi_Minh', 'VN', 'Hà Nội', 'Việt Nam'], ['Asia/Singapore', 'SG', 'Singapore', 'Singapore'], ['Asia/Tokyo', 'JP', 'Tokyo', 'Nhật Bản'], ['Asia/Seoul', 'KR', 'Seoul', 'Hàn Quốc'], ['Australia/Sydney', 'AU', 'Sydney', 'Úc'],
].map(([id, c, name, at]) => ({ id: id!, c: c!, name: name!, at: at! }))
/** on: có hiện trên thanh tiêu đề không. zone: rỗng là giờ của máy. h12: kiểu 12 giờ. */
export interface Clock { on: boolean; zone: string; h12: boolean }
export const CLOCK: Clock = { on: true, zone: '', h12: false }

const made = new Map<string, Intl.DateTimeFormat>()
/** Các phần của giờ ở một nơi. Bộ đọc giờ được giữ lại vì đồng hồ hỏi mỗi giây. */
function read(zone: string, now: number) {
  let f = made.get(zone); if (!f) made.set(zone, f = new Intl.DateTimeFormat('en-GB', { timeZone: zone || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }))
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, +x.value])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>
  return { ...p, day: Date.UTC(p.year, p.month - 1, p.day) / 86_400_000 }
}
const two = (n: number) => String(n).padStart(2, '0')
export function clockAt(zone: string, now: number, h12 = false): { time: string; sec: string; half: string; night: boolean } {
  const { hour, minute, second } = read(zone, now)
  return { time: `${h12 ? hour % 12 || 12 : two(hour)}:${two(minute)}`, sec: two(second), half: !h12 ? '' : hour < 12 ? tr('SA') : tr('CH'), night: hour < 6 || hour >= 18 }
}
/** Nơi đó chênh bao nhiêu so với giờ của máy, và đang là hôm qua hay ngày mai. home chỉ đổi khi chạy thử. */
export function apart(zone: string, now: number, home = ''): string {
  const a = read(zone, now), b = read(home, now), day = a.day - b.day, gap = day * 1440 + (a.hour - b.hour) * 60 + a.minute - b.minute, h = Math.floor(Math.abs(gap) / 60), m = Math.abs(gap) % 60
  if (!gap) return tr('cùng giờ với máy')
  const long = [h && tr`${h} giờ`, m && tr`${m} phút`].filter(Boolean).join(' '), far = gap > 0 ? tr`nhanh ${long}` : tr`chậm ${long}`
  return day ? `${day > 0 ? tr('ngày mai') : tr('hôm qua')}, ${far}` : far
}
