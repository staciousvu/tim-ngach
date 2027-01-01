import { EN } from './en.ts'

/** Ngôn ngữ của app. Chữ trong mã luôn viết bằng tiếng Việt; bản tiếng Anh nằm trong en.ts, tra theo đúng câu tiếng Việt. */
export type Lang = 'vi' | 'en'
export const LANG_NAME: Record<Lang, string> = { vi: 'Tiếng Việt', en: 'English' }
let now: Lang = 'vi'
export const lang = () => now
/** Đổi có hiệu lực ngay với mọi câu tra sau đó, nên không gọi tr lúc mới nạp file: hằng số giữ tiếng Việt, tới lúc hiện mới tra. */
export const setLang = (l: Lang) => { now = l }
/** Cách viết số và ngày. Tiếng Anh dùng kiểu ngày trước tháng, để khỏi nhầm với tiếng Việt. */
export const locale = () => now === 'en' ? 'en-GB' : 'vi-VN'
/** Ngày để hiện. Tiếng Anh viết tên tháng bằng chữ, để không ai đọc lẫn ngày với tháng. */
export const dayText = (v: string | number) => new Date(v).toLocaleDateString(locale(), now === 'en' ? { day: 'numeric', month: 'short', year: 'numeric' } : undefined)
/** Giờ và ngày, như 15:02 1/1. */
export const dayTime = (v: number) => new Date(v).toLocaleString(locale(), { day: 'numeric', month: now === 'en' ? 'short' : 'numeric', hour: '2-digit', minute: '2-digit' })
/** Thứ có hai bản viết riêng, như lời dặn cho AI. */
export const pick = <T,>(both: Record<Lang, T>): T => both[now]

/** Điền vào câu. {0} là chỗ điền thứ nhất; {0|video|videos} chọn chữ số ít khi chỗ đó là 1. */
export function fill<T>(text: string, args: readonly T[]): (string | T)[] {
  const out: (string | T)[] = []; let from = 0
  for (const m of text.matchAll(/\{(\d+)(?:\|([^{}|]*)\|([^{}|]*))?\}/g)) {
    if (+m[1]! >= args.length) continue
    out.push(text.slice(from, m.index), m[2] === undefined ? args[+m[1]!]! : String(args[+m[1]!]) === '1' ? m[2] : m[3]!); from = m.index + m[0].length
  }
  out.push(text.slice(from)); return out.filter(x => x !== '')
}
/** Một từ tiếng Việt có hai cách nói trong tiếng Anh. Tên trang, tên thẻ phải dùng số nhiều (Từ khóa: Keywords, còn ô nhập là Keyword); bước làm Kịch bản là Script, còn lời của video là Transcript. */
export const trs = (s: string, sense = 'nhiều') => found(`${s} (${sense})`) ?? tr(s)
/** Câu gốc của một mẫu có chỗ điền, cũng là khóa trong bảng dịch. */
export const keyOf = (s: TemplateStringsArray) => s.reduce((a, x, i) => `${a}{${i - 1}}${x}`)
export const found = (key: string) => now === 'en' && Object.hasOwn(EN, key) ? EN[key]! : null
/** Chữ theo ngôn ngữ đang dùng: tr('Lưu') hoặc tr`Đã lưu ${n} video`. Chưa dịch thì hiện tiếng Việt. */
export function tr(s: string | TemplateStringsArray, ...args: (string | number | null)[]): string {
  if (typeof s === 'string') return found(s) ?? s
  const en = found(keyOf(s)); return en === null ? s.reduce((a, x, i) => a + args[i - 1] + x) : fill(en, args).join('')
}
