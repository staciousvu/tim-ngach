import { tr } from './lang.ts'

// Phần tính của trang Dành cho bạn: nhật ký việc đã làm, chuỗi ngày, mục tiêu tuần, việc hôm nay, có gì mới từ lần trước. Không đụng tới kho dữ liệu nên giao diện dùng thẳng được.

/** Việc người dùng đã làm cho kênh. xem: xem video mới. quet: quét từ khóa. ytuong: lưu ý tưởng. viet: viết kịch bản. bai: viết xong một kịch bản. luu: lưu ngách. theo: theo dõi kênh. dang: đánh dấu đã đăng. */
export const DEEDS = ['xem', 'quet', 'ytuong', 'viet', 'bai', 'luu', 'theo', 'dang', 'duyet'] as const
export type Deed = typeof DEEDS[number]
/** Ngày trên máy (YYYY-MM-DD) và những thứ đã làm trong ngày đó, mỗi thứ ghi một lần. */
export type Journal = Record<string, Partial<Record<Deed, string[]>>>
/** Chỉ xong một lần: sửa lại kịch bản cũ không phải là viết thêm một kịch bản. */
const ONCE: Deed[] = ['bai', 'dang'], KEEP = 400, MOST = 100
/** Số ngày nghỉ liền nhau mà chuỗi vẫn còn. */
export const REST = 2
const two = (n: number) => String(n).padStart(2, '0')
export const dayOf = (now: number): string => { const d = new Date(now); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }
/** Cùng giờ của ngày cách đó n ngày. Tính theo lịch nên tuần đổi giờ mùa hè không bị lệch. */
const shift = (now: number, n: number) => { const d = new Date(now); d.setDate(d.getDate() + n); return d.getTime() }

/** Ghi một việc. Đã ghi rồi thì trả về đúng nhật ký cũ. */
export function note(j: Journal, deed: Deed, ref: string, now: number): Journal {
  const day = dayOf(now), had = j[day]?.[deed] ?? []; if (had.includes(ref) || had.length >= MOST || ONCE.includes(deed) && Object.values(j).some(d => d[deed]?.includes(ref))) return j
  const first = dayOf(shift(now, -KEEP)); return { ...Object.fromEntries(Object.entries(j).filter(([d]) => d >= first)), [day]: { ...j[day], [deed]: [...had, ref] } }
}
export function cleanJournal(x: unknown): Journal {
  const out: Journal = {}; if (!x || typeof x !== 'object') return out
  for (const [day, l] of Object.entries(x)) { if (!/^\d{4}-\d\d-\d\d$/.test(day) || !l || typeof l !== 'object') continue
    const kept = DEEDS.flatMap(k => { const v = Array.isArray(l[k]) ? [...new Set<string>(l[k].filter((r: unknown) => typeof r === 'string' && r).map((r: string) => r.slice(0, 200)))].slice(0, MOST) : []; return v.length ? [[k, v]] : [] }); if (kept.length) out[day] = Object.fromEntries(kept) }
  return out
}
export const did = (j: Journal, deed: Deed, now: number): string[] => j[dayOf(now)]?.[deed] ?? []
/** Chuỗi ngày làm kênh. days: số ngày có làm. rest: còn nghỉ được mấy ngày mà không mất chuỗi. Hôm nay chưa làm gì thì chưa tính là nghỉ. */
export function chain(j: Journal, now: number): { days: number; today: boolean; rest: number } {
  const today = !!j[dayOf(now)]; let days = +today, gap = 0, rest = today ? REST : -1
  for (let n = 1; n <= KEEP; n++) if (j[dayOf(shift(now, -n))]) { if (rest < 0) rest = REST - gap; days++; gap = 0 } else if (++gap > REST) break
  return { days, today, rest: days ? rest : REST }
}
export interface WeekDay { day: string; at: number; on: boolean; today: boolean; later: boolean }
/** Bảy ngày của tuần này, bắt đầu từ thứ hai. */
export function weekOf(j: Journal, now: number): WeekDay[] {
  const back = (new Date(now).getDay() + 6) % 7, today = dayOf(now)
  return Array.from({ length: 7 }, (_, i) => { const at = shift(now, i - back), day = dayOf(at); return { day, at, on: !!j[day], today: day === today, later: day > today } })
}
/** Mục tiêu một tuần, n bằng 0 là chưa đặt. chain: có hiện chuỗi ngày không. */
export interface Aim { what: 'bai' | 'ytuong' | 'dang'; n: number; chain: boolean }
export const AIMS: Record<Aim['what'], string> = { bai: 'Viết xong kịch bản', ytuong: 'Lưu ý tưởng mới', dang: 'Đăng video' }, AIM: Aim = { what: 'bai', n: 0, chain: true }, AIM_MAX = 20
export const reached = (j: Journal, what: Aim['what'], now: number): number => new Set(weekOf(j, now).flatMap(d => j[d.day]?.[what] ?? [])).size

/** Một việc nên làm hôm nay. moi: xem video mới, where là mã ngách hoặc 0 nếu ở Kênh theo dõi. viet: viết tiếp. batdau: bắt đầu viết từ một ý tưởng. */
export type Job = { kind: 'moi'; n: number; where: number } | { kind: 'viet' | 'batdau'; id: number; title: string } | { kind: 'quet' | 'ytuong' | 'theo' | 'luu' | 'duyet' }
export interface Standing { fresh: number; where: number; draft: { id: number; title: string } | null; idea: { id: number; title: string } | null; follows: number; niches: number; /** Có AI để gợi ý ngách đáng xem. */ hunt?: boolean }
/** Ba việc hợp với chỗ đang làm dở. Chưa có gì dở thì dắt người mới đi từ đầu. */
export const plan = (s: Standing): Job[] => ([
  s.fresh > 0 && { kind: 'moi', n: s.fresh, where: s.where }, s.draft && { kind: 'viet', ...s.draft }, s.idea && { kind: 'batdau', ...s.idea }, s.hunt && { kind: 'duyet' },
  { kind: 'quet' }, { kind: 'ytuong' }, !s.follows && { kind: 'theo' }, !s.niches && { kind: 'luu' }, !!s.follows && !!s.niches && { kind: 'theo' },
] as (Job | false | null)[]).filter((t): t is Job => !!t).slice(0, 3)
export function doneJob(t: Job, j: Journal, now: number): boolean {
  if (t.kind === 'moi') return did(j, 'xem', now).length > 0
  if (t.kind === 'viet' || t.kind === 'batdau') return [...did(j, 'viet', now), ...did(j, 'bai', now)].includes(String(t.id))
  return did(j, t.kind, now).length > 0
}

/** Những mã đã thấy ở một danh sách. base: trước lần xem này. last: tới lúc này. since: lần xem trước, 0 nếu chưa có. */
export interface Known { base: string[]; last: string[]; at: number; since: number }
const SITTING = 3_600_000, MANY = 1000
/** So danh sách đang xem với lần xem trước. Lần đầu thì chưa có gì để so, nên chỉ phần lấy thêm mới là mới. */
export function visit(old: Known | undefined, ids: string[], now: number): { known: Known; fresh: string[]; since: number } {
  if (!old) return { known: { base: ids, last: ids, at: now, since: 0 }, fresh: [], since: 0 }
  const again = now - old.at > SITTING, base = again && ids.length ? old.last : old.base, since = again && ids.length ? old.at : old.since, seen = new Set(base)
  return { known: ids.length ? { base, last: [...new Set([...ids, ...old.last])].slice(0, MANY), at: now, since } : old, fresh: ids.filter(i => !seen.has(i)), since }
}

/** Trang kết quả lấy thêm là phần sâu hơn của danh sách, không phải thứ vừa xuất hiện, nên coi như đã thấy. */
export const widen = (old: Known | undefined, ids: string[], now: number): Known => { const all = (l: string[]) => [...new Set([...l, ...ids])].slice(0, MANY); return old ? { ...old, base: all(old.base), last: all(old.last), at: now } : { base: ids, last: ids, at: now, since: 0 } }

export const greet = (hour: number): string => hour >= 5 && hour < 11 ? tr('Chào buổi sáng') : hour >= 11 && hour < 14 ? tr('Chào buổi trưa') : hour >= 14 && hour < 18 ? tr('Chào buổi chiều') : tr('Chào buổi tối')
/** Góc theo kiểu kênh: bấm một cái là có video để xem. cats: mã thể loại, tối đa bốn. */
export const KINDS: { id: string; name: string; cats: string[] }[] = [
  { id: 'lichsu', name: 'Lịch sử', cats: ['History', 'Military'] },
  { id: 'bian', name: 'Bí ẩn', cats: ['Unsolved mysteries', 'Paranormal', 'Urban legends'] },
  { id: 'vuan', name: 'Vụ án', cats: ['Crime', 'Court cases & legal proceedings', 'Investigative documentaries'] },
  { id: 'vutru', name: 'Vũ trụ', cats: ['Space & exploration', 'Future & discoveries'] },
  { id: 'taichinh', name: 'Tiền bạc', cats: ['Personal finance', 'Investing', 'Major companies'] },
  { id: 'tamly', name: 'Tâm lý', cats: ['Psychology', 'Self improvement', 'Stoicism'] },
  { id: 'congnghe', name: 'Công nghệ', cats: ['Tech', 'Artificial intelligence'] },
  { id: 'kythuat', name: 'Công trình', cats: ['Engineering', 'Infrastructure', 'Architecture'] },
  { id: 'suckhoe', name: 'Sức khỏe', cats: ['Health', 'Longevity', 'Nutrition'] },
  { id: 'dongvat', name: 'Động vật', cats: ['Wildlife', 'Pets rescue'] },
  { id: 'kechuyen', name: 'Kể chuyện', cats: ['Life stories', 'Reddit stories', 'Myths and folktales'] },
  { id: 'thethao', name: 'Thể thao', cats: ['Soccer', 'Sports'] },
]
