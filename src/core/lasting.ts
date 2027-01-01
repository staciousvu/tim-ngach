import { avg, type Kind, mid, type Month, monthNames, type Reading, read, step, type Topic } from './wiki.ts'
import { tr } from './lang.ts'

// Các phép tính của trang Độ bền chủ đề. Chỉ dùng lượt đọc Wikipedia, là số mở nên app được phép tính toán. Không nhận số của YouTube.

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), score = (v: number) => Math.round(clamp(v, 0, 100)), monthOf = (m: string) => +m.slice(5)
const byMonth = (total: Month[]) => new Map(total)

/** Bỏ phần cả Wikipedia cùng tăng giảm, giữ nguyên mức của 12 tháng gần nhất. Thiếu tổng của tháng nào thì để nguyên cả chuỗi. */
export function detrend(list: Month[], total: Month[]): Month[] {
  const all = byMonth(total), base = avg(list.slice(-12).map(([m]) => all.get(m) ?? 0)); if (!list.length || !list.every(([m]) => (all.get(m) ?? 0) > 0)) return list
  return list.map(([m, v]) => [m, Math.round(v * base / all.get(m)!)])
}
/** Đường xu hướng: mức giữa của từng quãng 3 tháng để bỏ tháng vọt, rồi trung bình 13 tháng quanh nó để san mùa. wide: nửa bề rộng. */
export function smooth(v: number[], wide = 6): number[] {
  const calm = v.map((_, i) => { const from = clamp(i - 1, 0, Math.max(0, v.length - 3)); return mid(v.slice(from, from + 3)) }) // ở hai đầu vẫn lấy đủ 3 tháng, để tháng vọt mới nhất không kéo đường lên
  // Ở hai mép chưa đủ 13 tháng quanh một điểm: mượn số cùng tháng của năm liền kề, chỉnh theo mức tăng giảm, để mùa vừa qua không làm đường ngóc lên.
  if (wide === 6 && v.length >= 24) {
    const a = avg(calm.slice(-12)) / (avg(calm.slice(-24, -12)) || 1), b = avg(calm.slice(0, 12)) / (avg(calm.slice(12, 24)) || 1), long = [...calm.slice(6, 12).map(x => x * b), ...calm, ...calm.slice(-12, -6).map(x => x * a)]
    return calm.map((_, i) => { const near = long.slice(i, i + 13); return (avg(near.slice(0, -1)) + avg(near.slice(1))) / 2 })
  }
  return calm.map((_, i) => { const r = Math.min(wide, i, v.length - 1 - i), near = calm.slice(Math.max(0, i - Math.max(r, 2)), i + Math.max(r, 2) + 1); if (r < wide) return avg(near); return (avg(near.slice(0, -1)) + avg(near.slice(1))) / 2 })
}

/** Mức của từng tháng trong năm so với mức thường, 1 là bằng. Lấy mức giữa qua các năm nên một năm bất thường không làm lệch. */
function index(v: number[], first: number): { at: number[]; up: number[] } {
  const r: number[][] = Array.from({ length: 12 }, () => [])
  v.forEach((x, i) => { const from = clamp(i - 6, 0, Math.max(0, v.length - 12)), near = avg(v.slice(from, from + 12)); if (near > 0) r[(first - 1 + i) % 12]!.push(x / near) })
  const raw = r.map(l => l.length ? mid(l) : 1), all = avg(raw) || 1, at = raw.map(x => x / all)
  return { at, up: r.map(l => l.length ? l.filter(x => x / all >= 1.1).length / l.length : 0) }
}
export interface Season { /** Mỗi tháng trong năm: cao hay thấp hơn mức thường, 1 là bằng. */ list: { month: number; index: number }[]; /** Các tháng đông hẳn ở gần như mọi năm, tháng đầu mùa đứng trước. Rỗng là không có mùa rõ. */ peak: number[]; /** Nên đăng trong quãng này để kịp mùa sắp tới, YYYY-MM-DD. */ from: string | null; until: string | null; years: number }
const LEAD = [42, 14], DAY = 86_400_000
/** Lịch mùa. last: tháng gần nhất có số, để biết mùa sắp tới là năm nào. Dưới 3 năm số liệu thì null. */
export function seasons(list: Month[], total: Month[], last = list.at(-1)?.[0] ?? ''): Season | null {
  if (list.length < 36) return null
  const v = detrend(list, total).map(m => m[1]), { at, up } = index(v, monthOf(list[0]![0])), high = at.flatMap((x, i) => x >= 1.2 && up[i]! >= 0.7 ? [i + 1] : [])
  const start = high.findIndex(m => !high.includes(m === 1 ? 12 : m - 1)), peak = high.length > 6 || start < 0 ? [] : [...high.slice(start), ...high.slice(0, start)]
  let from: string | null = null, until: string | null = null
  if (peak[0]) {
    let year = +last.slice(0, 4), open = Date.UTC(year, peak[0] - 1, 1); const now = Date.parse(`${step(last, 1)}-01T00:00:00Z`)
    while (open - LEAD[1]! * DAY < now) open = Date.UTC(++year, peak[0] - 1, 1) // mùa này không kịp nữa thì tính mùa sau
    from = new Date(open - LEAD[0]! * DAY).toISOString().slice(0, 10); until = new Date(open - LEAD[1]! * DAY).toISOString().slice(0, 10)
  }
  return { list: at.map((x, i) => ({ month: i + 1, index: x })), peak, from, until, years: Math.floor(list.length / 12) }
}

/** Một đỉnh bất thường. times: gấp mấy lần mức thường quanh đó. */
export interface Spike { month: string; views: number; times: number }
/** Các tháng vọt hẳn lên so với quanh nó, đã trừ phần do mùa. Các tháng liền nhau gộp thành một đỉnh. */
export function spikes(list: Month[], most = 6): Spike[] {
  const v = list.map(m => m[1]), first = list.length ? monthOf(list[0]![0]) : 1, at = list.length >= 36 ? index(v, first).at : Array.from({ length: 12 }, () => 1), plain = v.map((x, i) => x / Math.max(0.2, at[(first - 1 + i) % 12]!)), out: Spike[] = []
  let run: Spike | null = null
  list.forEach(([month, views], i) => {
    const near = [...plain.slice(Math.max(0, i - 7), Math.max(0, i - 1)), ...plain.slice(i + 2, i + 8)], usual = mid(near), times = usual ? plain[i]! / usual : 0
    if (near.length >= 4 && times >= 1.8 && views >= 100) { if (!run) out.push(run = { month, views, times }); else if (times > run.times) Object.assign(run, { month, views, times }) } else run = null
  })
  return out.toSorted((a, b) => b.times - a.times).slice(0, most).sort((a, b) => a.month.localeCompare(b.month))
}
export const explainable = (list: Month[], month: string) => spikes(list, 99).find(s => s.month === month) ?? null

export interface Guess { month: string; mid: number; low: number; high: number }
function ahead(v: number[], first: number, n: number): number[] {
  const { at } = index(v, first), d = v.map((x, i) => x / Math.max(0.2, at[(first - 1 + i) % 12]!)), now = mid(d.slice(-6)), was = mid(d.slice(-18, -6)), year = clamp(was ? now / was : 1, 0.6, 1.5)
  return Array.from({ length: n }, (_, h) => now * year ** (0.5 * (h + 1) / 12) * at[(first - 1 + v.length + h) % 12]!)
}
/**
 * Ước đoán các tháng tới: lặp lại mùa, đi tiếp một nửa nhịp tăng giảm của năm qua. Khoảng dao động đo thật:
 * đứng ở 1, 2, 3 năm trước đoán thử rồi so với số đã xảy ra. miss: lệch thường gặp của các lần đoán thử đó.
 */
export function forecast(list: Month[], n = 12): { list: Guess[]; miss: number } | null {
  if (list.length < 48 || mid(list.slice(-12).map(m => m[1])) < 10) return null
  const v = list.map(m => m[1]), first = monthOf(list[0]![0]), off: number[] = []
  for (const back of [12, 24, 36]) { if (v.length - back < 36) break; ahead(v.slice(0, -back), first, 12).forEach((g, h) => { const real = v[v.length - back + h]!; if (g > 0 && real > 0) off.push(Math.abs(Math.log(real / g))) }) }
  const sorted = off.sort((a, b) => a - b), wide = Math.exp(Math.max(0.08, sorted[Math.floor(sorted.length * 0.8)] ?? 0.3)), last = list.at(-1)![0]
  return { list: ahead(v, first, n).map((g, h) => ({ month: step(last, h + 1), mid: Math.round(g), low: Math.round(g / wide), high: Math.round(g * wide) })), miss: Math.exp(mid(sorted)) - 1 }
}

/** demand: được quan tâm nhiều hay ít. steady: có đều không. trend: đang lên hay xuống, 50 là đứng yên. all: điểm chung. */
export interface Scores { all: number; demand: number; steady: number; trend: number }
/** Số lượt đọc chủ đề trên mỗi một triệu lượt đọc Wikipedia thứ tiếng đó, trong 12 tháng qua. */
export function share(list: Month[], total: Month[]): number | null {
  const all = byMonth(total), l = list.slice(-12), sum = l.reduce((a, [m]) => a + (all.get(m) ?? 0), 0); return sum > 0 && l.every(([m]) => all.get(m)) ? l.reduce((a, [, v]) => a + v, 0) / sum * 1e6 : null
}
export function scores(list: Month[], total: Month[]): Scores {
  const v = detrend(list, total).map(m => m[1]), part = share(list, total), recent = avg(list.slice(-12).map(m => m[1]))
  const demand = part === null ? score((Math.log10(Math.max(1, recent)) - 2) / 3.5 * 100) : score((Math.log10(Math.max(1e-3, part)) + 1) / 3.2 * 100)
  const first = list.length ? monthOf(list[0]![0]) : 1, at = v.length >= 36 ? index(v, first).at : Array.from({ length: 12 }, () => 1), plain = v.map((x, i) => x / Math.max(0.2, at[(first - 1 + i) % 12]!)), line = smooth(plain)
  const shake = mid(plain.flatMap((x, i) => line[i] ? [Math.abs(x / line[i]! - 1)] : [])), years = Array.from({ length: Math.floor(plain.length / 12) }, (_, k) => avg(plain.slice(plain.length - 12 * (k + 1), plain.length - 12 * k))), even = years.length ? Math.sqrt(mid(years) / (Math.max(...years) || 1)) : 0.5
  const now = mid(v.slice(-12)), was = mid(v.slice(-48, -12)), trend = score(50 + 50 * Math.log2(was && now ? now / was : 1)), steady = score((1 - 2 * shake) * even * 100)
  return { all: score(demand * 0.35 + steady * 0.35 + trend * 0.3), demand, steady, trend }
}

export type Path = 'lau' | 'mua' | 'nhanh' | 'can' | 'tranh' | 'rong' | 'chua'
export type Step = 'video' | 'ytuong' | 'mua' | 'nhanh' | 'tieng'
export interface Verdict { kind: Path; title: string; why: string; next: { to: Step; text: string }[] }
/** Kết luận cho người làm video, suy từ nhận xét và điểm bằng quy tắc cố định. */
export function verdict(r: Reading, s: Scores): Verdict {
  const go = { video: tr('Tìm video về chủ đề này'), ytuong: tr('Nhờ AI gợi ý video'), mua: tr('Xem nên đăng lúc nào'), nhanh: tr('Xem nhánh nhỏ bền hơn'), tieng: tr('Xem ngôn ngữ khác') }
  const out = (kind: Path, title: string, why: string, ...to: Step[]): Verdict => ({ kind, title, why, next: to.map(k => ({ to: k, text: go[k] })) })
  switch (r.kind) {
    case 'moi': return out('chua', tr('Chưa đủ số để kết luận'), tr('Bài này mới có ít tháng số liệu. Xem thử một bài gần nghĩa đã có từ lâu.'), 'nhanh', 'tieng')
    case 'it': return out('rong', tr('Nên chọn chủ đề rộng hơn'), tr('Quá ít người đọc nên khó biết chủ đề có sống lâu không. Thử bài rộng hơn hoặc ngôn ngữ đông người hơn.'), 'tieng', 'nhanh')
    case 'bung': return out('tranh', tr('Nên tránh'), tr('Chủ đề đã qua thời đông và chưa quay lại. Chỉ nên nhắc tới trong một video rộng hơn.'), 'nhanh')
    case 'dangbung': return out('nhanh', tr('Làm nhanh nếu muốn bắt kịp'), tr('Chủ đề đang nóng nhưng chưa chắc giữ được. Hợp với một hai video, chưa nên lập cả kênh.'), 'video', 'ytuong', 'nhanh')
    case 'mua': return out('mua', tr('Nên làm theo mùa'), tr`Năm nào cũng đông vào tháng ${monthNames(r.season)}. Làm xong và đăng trước mùa vài tuần, video cũ sẽ có người xem lại mỗi năm.`, 'mua', 'ytuong', 'video')
    case 'giam': return s.trend < 5 ? out('tranh', tr('Nên tránh'), tr('Người quan tâm chỉ còn chừng một nửa so với mấy năm trước, hoặc ít hơn. Nên tìm một nhánh nhỏ còn sống.'), 'nhanh', 'tieng') : out('can', tr('Nên cân nhắc'), tr('Vẫn còn người quan tâm nhưng ít dần. Nên chọn một nhánh nhỏ đang đều hoặc đang lên, thay vì làm cả chủ đề.'), 'nhanh', 'tieng', 'video')
    case 'tang': return out('lau', tr('Nên làm lâu dài'), tr('Ngày càng nhiều người quan tâm. Vào sớm thì càng dễ có chỗ đứng.'), 'video', 'ytuong', 'nhanh')
    default: return s.demand < 20 ? out('can', tr('Nên cân nhắc'), tr('Có người đọc đều nhưng ít. Hợp làm một phần của kênh rộng hơn, khó nuôi riêng một kênh.'), 'tieng', 'nhanh', 'video') : out('lau', tr('Nên làm lâu dài'), tr('Người ta quan tâm đều qua nhiều năm, nên video cũ vẫn có người tìm. Hợp để xây cả kênh.'), 'video', 'ytuong', 'nhanh')
  }
}
const KIND_NAME: Record<Kind, string> = { ben: 'Bền', tang: 'Đang tăng', giam: 'Đang giảm', mua: 'Theo mùa', bung: 'Bùng lên rồi tắt', dangbung: 'Đang bùng lên', it: 'Ít người đọc', moi: 'Chưa đủ dữ liệu' }
export const kindName = (k: Kind) => tr(KIND_NAME[k])
/** Gợi ý cho mục Độ bền người dùng tự chấm ở một ngách, 1 tới 5. Thiếu số thì không gợi ý. */
export function needNiche(r: Reading, s: Scores): number | null {
  if (r.kind === 'moi' || r.kind === 'it') return null
  return r.kind === 'bung' ? 1 : r.kind === 'dangbung' ? 2 : clamp(Math.round(1 + (s.steady * 0.6 + Math.min(100, s.trend * 1.6) * 0.4) / 25), 1, r.kind === 'giam' ? 3 : 5)
}

/** Hàng số nhanh. best: tháng trong năm đông nhất. change: 12 tháng qua so với 12 tháng trước đó. */
export interface Quick { month: Month; recent: number; change: number | null; best: number | null; top: Month }
export function quick(list: Month[]): Quick {
  const v = list.map(m => m[1]), recent = avg(v.slice(-12)), was = avg(v.slice(-24, -12)), s = list.length >= 36 ? index(v, monthOf(list[0]![0])).at : null
  return { month: list.at(-1)!, recent: Math.round(recent), change: v.length >= 24 && was ? recent / was - 1 : null, best: s && Math.max(...s) >= 1.08 ? s.indexOf(Math.max(...s)) + 1 : null, top: list.reduce((a, b) => b[1] > a[1] ? b : a) }
}
/** Mỗi năm một dòng 12 ô, năm mới nhất đứng đầu. null: tháng chưa có số. */
export function compareYears(list: Month[]): { year: string; list: (number | null)[] }[] {
  const by = new Map<string, (number | null)[]>(); for (const [m, v] of list) { const y = m.slice(0, 4), l = by.get(y) ?? Array.from({ length: 12 }, () => null); l[monthOf(m) - 1] = v; by.set(y, l) }
  return [...by].map(([year, list]) => ({ year, list })).reverse()
}
/** Một dòng trong các bảng so sánh. change: 12 tháng qua so với 3 năm trước đó, đã trừ phần chung của Wikipedia. spark: 60 tháng gần nhất. */
export interface Brief { topic: Topic; kind: Kind; label: string; recent: number; share: number | null; change: number | null; score: number; spark: number[] }
export function brief(topic: Topic, list: Month[], total: Month[]): Brief {
  const r = read(list, total), v = detrend(list, total).map(m => m[1]), now = mid(v.slice(-12)), was = mid(v.slice(-48, -12))
  return { topic, kind: r.kind, label: r.label, recent: Math.round(r.recent), share: share(list, total), change: v.length >= 24 && was ? now / was - 1 : null, score: scores(list, total).all, spark: list.slice(-60).map(m => m[1]) }
}
/** Mốc tròn cho trục đứng, luôn bắt đầu từ 0. */
export function scale(max: number, lines: number): number[] {
  const rough = Math.max(max, 1) / lines, p = 10 ** Math.floor(Math.log10(rough)), step = Math.max(1, [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= rough)!)
  return Array.from({ length: Math.ceil(max / step) + 1 || 1 }, (_, i) => i * step)
}
/** Viết hoa chữ đầu, cho tháng đứng một mình: "Tháng 9/2026". */
export const cap = (s: string) => s.replace(/^./, c => c.toUpperCase())
/** Độ đậm của một ô tháng, 8 tới 100. Dưới 80% mức thường thì nhạt nhất, để tháng đông nổi hẳn lên. high: mức của tháng đông nhất. */
export const shade = (index: number, high: number) => Math.round(8 + 92 * Math.max(0, (index - 0.8) / (Math.max(1.3, high) - 0.8)))
