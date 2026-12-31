import { AppError } from './types.ts'
import { tr } from './lang.ts'

/** Ảnh bìa của một video: tải về bộ nhớ, đặt tên file, và đọc những gì nhìn thấy trên ảnh. App không tự giữ bản sao nào. */
export interface Cover { bytes: Uint8Array; type: string; ext: string }
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }, BIG = 10_000_000
/** Thử từng địa chỉ, lớn trước nhỏ sau. Chỉ nhận ảnh từ máy chủ ảnh của YouTube, hoặc ảnh mẫu vẽ sẵn trong app. */
export async function fetchCover(urls: string[], http: typeof fetch): Promise<Cover> {
  let offline = false
  for (const url of urls) {
    const own = /^data:(image\/\w+);base64,(.+)$/.exec(url)
    if (own && TYPES[own[1]!]) return { bytes: Uint8Array.from(atob(own[2]!), c => c.charCodeAt(0)), type: own[1]!, ext: TYPES[own[1]!]! }
    if (!URL.canParse(url)) continue
    const u = new URL(url); if (u.protocol !== 'https:' || u.hostname !== 'i.ytimg.com') continue
    try {
      const r = await http(u.href, { signal: AbortSignal.timeout(20_000) }), type = (r.headers.get('content-type') ?? '').split(';')[0]!.trim()
      if (!r.ok || !TYPES[type]) continue
      const bytes = new Uint8Array(await r.arrayBuffer()); if (bytes.length && bytes.length < BIG) return { bytes, type, ext: TYPES[type]! }
    } catch { offline = true }
  }
  throw offline ? new AppError('network', tr('Chưa tải được ảnh. Kiểm tra mạng rồi thử lại.')) : new AppError('notfound', tr('Không tải được ảnh. Chủ kênh có thể vừa đổi hoặc gỡ ảnh bìa.'))
}
/** Tên file Windows chấp nhận. */
export function safeName(name: string, none: string): string {
  const s = [...name.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ')].reduce((a, c) => a.length + c.length <= 80 ? a + c : a.padEnd(80), '').trim().replace(/[. ]+$/, '')
  return s.replace(/^(con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/i, '$1_') || none
}
/** Nơi lưu file tải về. Chọn cả ổ đĩa thì gom vào một thư mục riêng, để file không nằm rải ở gốc ổ. */
export const saveFolder = (picked: string): string => /^[a-z]:[\\/]*$/i.test(picked) ? `${picked[0]!.toUpperCase()}:\\Creator Manager` : picked

export interface Swatch { name: string; r: number; g: number; b: number; share: number }
export type Side = 'trai' | 'giua' | 'phai' | 'deu'
/** light, contrast, vivid từ 0 đến 100. side: chi tiết dồn về đâu. corner: góc YouTube ghi thời lượng có chi tiết không. */
export interface Look { colors: Swatch[]; light: number; contrast: number; vivid: number; side: Side; corner: boolean }
export function colorName(r: number, g: number, b: number): string {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 510, s = hi ? d / hi : 0
  if (hi < 45) return tr('Đen')
  if (s < 0.14 || d < 18) return l > 0.86 ? tr('Trắng') : l < 0.16 ? tr('Đen') : l < 0.36 ? tr('Xám đậm') : l > 0.62 ? tr('Xám nhạt') : tr('Xám')
  const h = (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60
  if (h >= 14 && h < 46 && hi < 175) return tr('Nâu')
  if (h >= 20 && h < 68 && s < 0.35 && l > 0.65) return 'Kem'
  return h < 14 || h >= 345 ? tr('Đỏ') : h < 40 ? tr('Cam') : h < 68 ? tr('Vàng') : h < 160 ? tr('Xanh lá') : h < 195 ? tr('Xanh ngọc') : h < 255 ? tr('Xanh dương') : h < 290 ? tr('Tím') : tr('Hồng')
}
/** Đo trên từng điểm ảnh (RGBA). Chỉ tả ảnh, không chấm điểm và không liên quan tới lượt xem. */
export function look(px: Uint8ClampedArray, w: number, h: number): Look {
  const n = w * h, y = new Float64Array(n), bins = new Map<number, number[]>(), tones = new Array<number>(256).fill(0)
  let sum = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < n; i++) {
    const r = px[i * 4]!, g = px[i * 4 + 1]!, b = px[i * 4 + 2]!, v = y[i] = 0.299 * r + 0.587 * g + 0.114 * b, rg = r - g, yb = (r + g) / 2 - b, k = r >> 5 << 6 | g >> 5 << 3 | b >> 5, t = bins.get(k)
    sum += v; tones[Math.round(v)]!++; a1 += rg; a2 += rg * rg; b1 += yb; b2 += yb * yb
    if (t) { t[0]!++; t[1]! += r; t[2]! += g; t[3]! += b } else bins.set(k, [1, r, g, b])
  }
  // Độ rực theo Hasler và Süsstrunk: màu trải rộng và lệch khỏi xám bao nhiêu.
  const dev = (s: number, q: number) => Math.max(0, q / n - (s / n) ** 2), vivid = Math.sqrt(dev(a1, a2) + dev(b1, b2)) + 0.3 * Math.hypot(a1 / n, b1 / n)
  const at = (part: number) => { let c = 0; for (let i = 0; i < 256; i++) if ((c += tones[i]!) >= n * part) return i; return 255 }
  // Gom màu: màu phổ biến nhất làm gốc, các màu gần gốc nào thì nhập vào gốc đó.
  const list = [...bins.values()].map(([c, r, g, b]) => ({ c: c!, r: r! / c!, g: g! / c!, b: b! / c! })).sort((p, q) => q.c - p.c), far = (p: { r: number; g: number; b: number }, q: { r: number; g: number; b: number }) => Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b)
  const roots: typeof list = []; for (const p of list) if (roots.length < 5 && roots.every(q => far(p, q) > 70)) roots.push(p)
  const sums = roots.map(() => [0, 0, 0, 0]); for (const p of list) { let best = 0; roots.forEach((q, i) => { if (far(p, q) < far(p, roots[best]!)) best = i }); const s = sums[best]!; s[0]! += p.c; s[1]! += p.r * p.c; s[2]! += p.g * p.c; s[3]! += p.b * p.c }
  const colors = sums.map(([c, r, g, b]) => { const m = [r! / c!, g! / c!, b! / c!].map(Math.round) as [number, number, number]; return { name: colorName(...m), r: m[0], g: m[1], b: m[2], share: Math.round(c! / n * 100) } }).filter(c => c.share >= 2).sort((p, q) => q.share - p.share)
  // Chi tiết: chỗ độ sáng đổi mạnh giữa hai điểm cạnh nhau.
  const thirds = [0, 0, 0], cx = Math.floor(w * 0.86), cy = Math.floor(h * 0.85); let all = 0, corner = 0, cells = 0
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const k = j * w + i, e = Math.abs(y[k]! - y[k + 1]!) + Math.abs(y[k]! - y[k + w]!)
    all += e; thirds[Math.min(2, Math.floor(i * 3 / w))]! += e; if (i >= cx && j >= cy) { corner += e; cells++ }
  }
  const top = Math.max(...thirds), mean = cells ? corner / cells : 0
  return { colors, light: Math.round(sum / n / 2.55), contrast: Math.round((at(0.95) - at(0.05)) / 2.55), vivid: Math.min(100, Math.round(vivid)), side: all && top / all >= 0.45 ? (['trai', 'giua', 'phai'] as const)[thirds.indexOf(top)]! : 'deu', corner: mean >= 12 && mean >= all / n }
}
export interface Line { name: string; value: string; note: string }
const SIDES: Record<Side, string> = { trai: 'Bên trái', giua: 'Ở giữa', phai: 'Bên phải', deu: 'Trải đều' }
/** Đổi số đo thành lời. */
export function lookLines(l: Look): Line[] {
  const step = (v: number, a: number, b: number, w: [string, string, string]) => `${v < a ? w[0] : v < b ? w[1] : w[2]}, ${v}%`
  return [
    { name: tr('Độ sáng'), value: step(l.light, 33, 62, [tr('Tối'), tr('Vừa'), tr('Sáng')]), note: l.light < 33 ? tr('Dễ chìm khi người xem bật nền tối.') : l.light >= 62 ? tr('Nổi trên nền tối, dễ lẫn vào nền trắng.') : tr('Dùng được trên cả nền sáng và nền tối.') },
    { name: tr('Tương phản'), value: step(l.contrast, 45, 72, [tr('Thấp'), tr('Vừa'), tr('Cao')]), note: l.contrast < 45 ? tr('Chữ và hình dễ lẫn vào nhau khi ảnh thu nhỏ.') : l.contrast < 72 ? tr('Có vùng sáng và vùng tối nhưng chưa tách hẳn.') : tr('Vùng sáng và vùng tối tách rõ.') },
    { name: tr('Độ rực màu'), value: l.vivid < 20 ? tr('Nhạt') : l.vivid < 50 ? tr('Vừa') : tr('Rực'), note: l.vivid < 20 ? tr('Gần như đen trắng hoặc một tông trầm.') : l.vivid < 50 ? tr('Màu vừa phải, gần với ảnh chụp thường.') : tr('Màu mạnh, nhiều sắc khác nhau.') },
    { name: tr('Chi tiết dồn về'), value: tr(SIDES[l.side]), note: l.side === 'deu' ? tr('Không có phía nào nổi hẳn.') : tr('Phần còn lại thoáng hơn.') },
    { name: tr('Góc dưới bên phải'), value: l.corner ? tr('Có chi tiết') : tr('Trống'), note: l.corner ? tr('YouTube ghi thời lượng ở góc này nên sẽ che mất một phần.') : tr('Ô ghi thời lượng của YouTube không che gì.') },
  ]
}
