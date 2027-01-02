import { bands, bestBand, calendar, type Cell, early, recent, series, tally, titles } from './channel.ts'
import { dayText, tr } from './lang.ts'
import type { Channel, Video } from './types.ts'
import type { Style } from './words.ts'

// "Kênh này làm thế nào", viết thành câu từ các phép đếm của channel.ts. Mỗi câu nói một điều về cách làm, kèm bằng chứng và đúng các video đứng sau nó để tô sáng trên bản đồ.

export const FACTS = ['loat', 'dodai', 'tieude', 'lich', 'dau', 'gan'] as const
export type FactKey = typeof FACTS[number]
/** say: điều rút ra. more: đếm được từ đâu. ids: các video đứng sau câu này, rỗng khi không có video nào để chỉ. */
export interface Fact { key: FactKey; say: string; more: string; ids: string[] }
const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const NAMED: Record<Style, string> = { so: 'Tiêu đề hay có con số', hoi: 'Tiêu đề hay là câu hỏi', hoa: 'Tiêu đề hay có chữ VIẾT HOA', ngoac: 'Tiêu đề hay có ngoặc hoặc gạch đứng' }

/** Ngày theo giờ máy, cho khớp với ngày ghi ở các chỗ khác trên trang. */
const onDay = (iso: string) => { const d = new Date(iso); return dayText(new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)) }
function rhythm(l: Video[], whole: boolean, now: number): Fact | null {
  const k = calendar(l, now, whole), all = k.weeks.flat(), first = all.find(c => c.ids.length)?.day, last = l[0]; if (!last) return null
  const began = all.some(c => c.ids.includes(l.at(-1)!.id)) ? first! : '', known = (w: Cell[]) => w.some(c => c.state === '' && c.day >= began) // tuần trước khi kênh có video đầu tiên thì không tính là nghỉ
  const weeks = k.weeks.filter(known), on = weeks.filter(w => w.some(c => c.ids.length)).length, often = <T extends { of: number }>(x?: T) => x && x.of >= l.length / 4 && x.of > 1 ? x : null, day = often(k.days[0]), hour = often(k.hours[0])
  if (k.rest! >= 28) return { key: 'lich', say: tr`Đã ${k.rest!} ngày chưa đăng video dài nào`, more: tr`Video gần nhất đăng ngày ${onDay(last.publishedAt)}`, ids: [last.id] }
  const more = [tr`${k.month} video trong 28 ngày qua`, day ? tr`hay lên ${tr(DAYS[day.day]!)}` : tr('không cố định ngày nào'), hour && tr`khoảng ${hour.from} đến ${hour.from + 3} giờ`].filter(Boolean).join(', ')
  return { key: 'lich', say: on === weeks.length && on > 1 ? tr`Đăng đều, ${on} tuần gần nhất tuần nào cũng có video` : tr`Có video trong ${on} trên ${weeks.length} tuần gần nhất`, more, ids: weeks.flat().flatMap(c => c.ids).sort((a, b) => l.findIndex(v => v.id === a) - l.findIndex(v => v.id === b)) }
}
function runs(l: Video[], mark: number): Fact | null {
  const s = [...series(l, mark)].sort((a, b) => b.hit - a.hit || b.of - a.of)[0]; if (!s) return l.length < 10 ? null : { key: 'loat', say: tr('Không làm theo loạt'), more: tr('Tên các video không có phần nào lặp lại từ ba lần trở lên'), ids: [] }
  return s.hit ? { key: 'loat', say: tr`Loạt chạm mốc nhiều nhất: ${s.name}`, more: tr`${s.hit} trong ${s.of} video của loạt chạm mốc`, ids: s.ids } : { key: 'loat', say: tr`Loạt đông nhất: ${s.name}`, more: tr`${s.of} video, chưa video nào chạm mốc`, ids: s.ids }
}
function length(l: Video[], mark: number): Fact | null {
  const b = bands(l, mark), best = bestBand(b), x = best ?? [...b].sort((a, c) => c.of - a.of)[0]; if (!x?.of) return null
  if (best) return { key: 'dodai', say: x.to === null ? tr`Video trên ${x.from} phút chạm mốc nhiều nhất` : tr`Video ${x.from} đến ${x.to} phút chạm mốc nhiều nhất`, more: tr`${x.hit} trong ${x.of} video của nhóm này chạm mốc`, ids: x.ids }
  return { key: 'dodai', say: x.to === null ? tr`Hay làm video trên ${x.from} phút` : tr`Hay làm video ${x.from} đến ${x.to} phút`, more: tr`${x.of} trong ${l.length} video, chưa video nào chạm mốc`, ids: x.ids }
}
function naming(l: Video[], mark: number): Fact | null {
  const hits = tally(l, mark).hit, from = hits ? l.filter(v => (v.views ?? 0) >= mark) : l, best = titles(from, mark).styles.sort((a, b) => b.of - a.of)[0]; if (!best || from.length < 2) return null
  const named = best.of >= from.length / 2; return { key: 'tieude', say: named ? tr(NAMED[best.key]) : tr('Tiêu đề không theo một kiểu nào'), more: !named ? tr('Không kiểu đặt tên nào có ở nửa số video trở lên') : hits ? tr`${best.of} trong ${from.length} video chạm mốc đặt tên như vậy` : tr`${best.of} trong ${from.length} video đặt tên như vậy`, ids: named ? best.ids : [] }
}
function start(c: Channel, l: Video[], mark: number, whole: boolean): Fact | null {
  const e = early(c, l, mark, whole), v = e.video; if (e.why === 'dai') return null // chưa đọc hết kênh thì không biết, nên không nói
  if (!v) return { key: 'dau', say: tr('Chưa video nào chạm mốc này'), more: tr('Kéo đường mốc trên bản đồ xuống để xem video nào lên cao nhất'), ids: [] }
  const m = e.months!, n = e.nth!; return { key: 'dau', say: n === 1 ? tr('Chạm mốc ngay từ video đầu tiên') : m < 1 ? tr`Chạm mốc ngay tháng đầu, ở video thứ ${n}` : m < 24 ? tr`Mất ${m} tháng, tới video thứ ${n} mới chạm mốc` : tr`Mất ${Math.floor(m / 12)} năm, tới video thứ ${n} mới chạm mốc`, more: tr`${v.title}, đăng ${onDay(v.publishedAt)}`, ids: [v.id] }
}
function lately(l: Video[], mark: number): Fact | null {
  const r = recent(l, mark); return r.before && { key: 'gan', say: tr`${r.now.hit} trong ${r.now.of} video mới nhất chạm mốc`, more: tr`${r.before.of} video trước đó có ${r.before.hit}. Video mới còn ít thời gian gom view.`, ids: r.now.ids }
}
/** Các điều rút ra về cách kênh làm. Điều nào chưa đủ số để nói thì bỏ, không báo "chưa rõ". */
export function facts(c: Channel, list: Video[], mark: number, whole: boolean, now = Date.now()): Fact[] {
  const l = [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), at: Record<FactKey, Fact | null> = { loat: runs(l, mark), dodai: length(l, mark), tieude: naming(l, mark), lich: rhythm(l, whole, now), dau: l.length ? start(c, l, mark, whole) : null, gan: lately(l, mark) }
  return FACTS.flatMap(k => at[k] ?? [])
}

/** Khung của bản đồ video: trục ngang là ngày đăng, trục đứng là view theo nấc nhân mười để video nhỏ và video lớn cùng thấy rõ. */
export interface Frame { from: number; until: number; low: number; high: number; ticks: number[] }
export function mapFrame(l: Video[], mark: number): Frame {
  const v = [...l.flatMap(x => x.views ? [x.views] : []), mark], low = 10 ** Math.floor(Math.log10(Math.min(...v))), high = Math.max(low * 10, 10 ** Math.ceil(Math.log10(Math.max(...v)))), days = l.map(x => Date.parse(x.publishedAt)), a = Math.min(...days), b = Math.max(...days), room = Math.max(86_400_000, (b - a) * .02)
  return { from: a - room, until: b + room, low, high, ticks: Array.from({ length: Math.round(Math.log10(high / low)) + 1 }, (_, i) => low * 10 ** i) }
}
/** Mốc view sau khi kéo: số tròn hai chữ số, từ 100 tới 100 triệu. */
export function snap(v: number): number { const x = Math.max(100, Math.min(1e8, v)), k = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / k) * k }
