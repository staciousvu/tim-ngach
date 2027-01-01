import { dayTime, lang, tr } from './lang.ts'

/** Một lỗi đã hiện ra từ lúc mở app. what: việc đang làm, là tên lệnh trong main.ts. */
export interface Fault { at: number; what: string; message: string; times: number }
/** Tình trạng app lúc báo lỗi. page là tên trang đang mở, size là cỡ cửa sổ, zoom là tỉ lệ phóng to của Windows. */
export interface Scene { version: string; windows: string; page: string; size: string; zoom: number; sample: boolean; ai: string; model: string; hasKey: boolean; faults: Fault[] }
/** Nơi góp ý công khai trên GitHub. */
export const ISSUES = 'https://github.com/staciousvu/tim-ngach/issues'

const cut = (s: string, max: number) => { const c = [...s]; return c.length > max ? c.slice(0, max).join('') + '…' : s }
/** Bỏ tên tài khoản Windows, email và những chuỗi trông như API key. Bản báo lỗi có thể được dán ở nơi công khai. */
export const mask = (s: string): string => s.replace(/([a-z]:[\\/]Users[\\/])[^\\/:*?"<>|\r\n]+/gi, '$1…').replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]').replace(/\b(?=[\w-]*\d)[A-Za-z][\w-]{27,}/g, `[${tr('đã che')}]`)

/** Chỉ nằm trong bộ nhớ, tắt app là hết. */
export class Faults {
  private all: Fault[] = []; private max: number
  constructor(max = 8) { this.max = max }
  note(what: string, message: string, at: number) {
    const m = cut(mask(message), 300), last = this.all.at(-1)
    if (last?.what === what && last.message === m) { last.at = at; last.times++ } else this.all = [...this.all, { at, what, message: m, times: 1 }].slice(-this.max)
  }
  list(): Fault[] { return this.all.map(f => ({ ...f })) }
}
/** Nội dung gửi cho người làm app. Người dùng đọc được hết trước khi gửi. said: điều người dùng tự tả. */
export function report(said: string, s: Scene): string {
  const mine = mask(said.trim())
  return [mine || tr('(chưa tả lỗi)'), '',
    `Creator Manager ${s.version}, Windows ${s.windows}`,
    tr`Trang: ${s.page}. Cửa sổ: ${s.size}, ${s.zoom}%. Ngôn ngữ: ${lang()}.`,
    s.sample ? tr('Đang dùng dữ liệu mẫu.') : tr('Đang dùng key YouTube thật.'),
    s.hasKey ? tr`AI: ${s.ai}, ${s.model}, đã có key.` : tr`AI: ${s.ai}, ${s.model}, chưa có key.`, '',
    ...(s.faults.length ? [tr('Lỗi gần đây:'), ...s.faults.map(f => `- ${dayTime(f.at)}, ${f.what}: ${f.message}${f.times > 1 ? tr` (${f.times} lần)` : ''}`)] : [tr('Chưa có lỗi nào từ lúc mở app.')])].join('\n')
}
/** Trang tạo góp ý trên GitHub, điền sẵn nội dung. Link quá dài thì GitHub từ chối nên phải cắt bớt phần cuối. */
export function issueUrl(said: string, body: string, max = 7000): string {
  const title = cut(mask(said.trim().split('\n')[0]!), 79), make = (b: string) => `${ISSUES}/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(b)}`
  const c = [...body]; let n = c.length; while (n > 0 && make(c.slice(0, n).join('') + (n < c.length ? '…' : '')).length > max) n = Math.floor(n * .9)
  return make(c.slice(0, n).join('') + (n < c.length ? '…' : ''))
}
