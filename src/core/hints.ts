import { fold, NO_SPACES } from './filters.ts'
import { LANGS, type Title, wikiLang } from './wiki.ts'
import { VI } from './words.ts'

/** Gợi ý khi gõ ở ô Từ khóa. YouTube không cho app lấy gợi ý của ô tìm, nên app ghép từ bốn chỗ: từ đã tìm, từ đã lưu, thẻ của video trong kho, tên bài Wikipedia. Chỉ xếp theo chữ, không đếm và không chấm điểm. */
export interface Hint { text: string; from: 'tim' | 'luu' | 'the' | 'wiki'; about?: string }
/** Câu trả lời của Wikipedia, và chữ đã dùng để hỏi. */
export interface Found { for: string; list: Title[] }
export interface Known { recent: string[]; saved: string[]; tags: string[] }
type Entry = Hint & { key: string }

export const MAX = 10
const OWN = 7, LONGEST = 60, EACH = { tim: 3, luu: 3, the: OWN }
const tidy = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()
/** Dạng dùng để so: bỏ dấu, bỏ hoa thường, dấu câu thành khoảng trắng. */
const keyOf = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Gom các cụm có sẵn trong máy, mỗi cụm một lần. Làm sẵn một lượt để lúc gõ chỉ còn việc so chữ. */
export function pool(k: Known): Entry[] {
  const seen = new Set<string>(), out: Entry[] = []
  const add = (l: string[], from: Hint['from']) => { for (const s of l) { const text = tidy(s), key = keyOf(text); if (key && text.length <= LONGEST && !seen.has(key)) { seen.add(key); out.push({ text, from, key }) } } }
  add(k.recent, 'tim'); add(k.saved, 'luu'); add(k.tags, 'the'); return out
}
/** Hỏi Wikipedia bằng tiếng nào: gõ tiếng Việt thì tiếng Việt, còn lại theo nước đang chọn. */
export const hintLang = (text: string, country: string) => { const l = VI.test(text.normalize('NFC')) ? 'vi' : wikiLang(country); return LANGS.includes(l) ? l : 'en' }
/** Số ký tự đầu của gợi ý trùng với chữ đã gõ, để tô đậm phần được thêm vào. */
export function lead(text: string, typed: string): number { const t = tidy(typed); return t && fold(text.slice(0, t.length)) === fold(t) ? t.length : 0 }

/** Đã gõ đủ để gợi ý: hai ký tự, riêng chữ Hán, chữ Nhật, chữ Thái thì một. */
export const enough = (typed: string) => keyOf(typed).length >= (NO_SPACES.test(typed) ? 1 : 2)

export function hints(known: Entry[], found: Found | null, typed: string): Hint[] {
  const t = keyOf(typed), wide = NO_SPACES.test(typed); if (!enough(typed)) return []
  const words = t.split(' '), fits = (k: string) => k !== t && words.every(w => wide ? k.includes(w) : (' ' + k).includes(' ' + w)), rank = (k: string) => k.startsWith(t) ? 0 : 1
  const mine = known.filter(e => fits(e.key)).sort((a, b) => rank(a.key) - rank(b.key)), of = (from: keyof typeof EACH) => mine.filter(e => e.from === from)
  const own = [...of('tim').slice(0, EACH.tim), ...of('luu').slice(0, EACH.luu), ...of('the').sort((a, b) => rank(a.key) - rank(b.key) || a.text.length - b.text.length).slice(0, EACH.the)].slice(0, OWN)
  const out: Hint[] = own.map(({ text, from }) => ({ text, from })), seen = new Set([t, ...own.map(e => e.key)])
  // Phần trong ngoặc chỉ để Wikipedia phân biệt các bài trùng tên, không ai gõ vào ô tìm.
  const plain = (s: string) => tidy(s.replace(/\s*\([^)]*\)/g, ' ')), add = (text: string, about: string) => { const key = keyOf(text); if (!key || seen.has(key) || out.length >= MAX) return; seen.add(key); out.push({ text, from: 'wiki', ...(about && !/Wikimedia|referred to by the same term/i.test(about) && { about }) }) }
  for (const x of found?.list ?? []) { const text = [x.title, x.was ?? ''].map(plain).find(s => fits(keyOf(s))); if (text) add(text, x.about) }
  if (!out.length && found && keyOf(found.for) === t) for (const x of found.list.slice(0, 3)) add(plain(x.title), x.about) // gõ sai chính tả
  return out
}
