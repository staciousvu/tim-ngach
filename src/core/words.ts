import { matcher } from './filters.ts'
import type { Row } from './types.ts'

/** Gợi ý từ khóa chỉ là chữ có sẵn trong thẻ và tiêu đề. Không đếm, không chấm điểm. */
export interface Suggestion { text: string; from: 'the' | 'tieude'; country: string }
/** set: tên bộ mà người dùng hoặc AI đã xếp từ này vào. */
export interface Keyword { id: number; text: string; country: string; at: number; set?: string }

export const START = /^(how|what|why|when|where|who|which|is|are|can|does|do|did|should|will|wie|was|warum|wann|wo|wer|welche[rs]?|comment|pourquoi|quand|où|qui|quel(le)?s?|qu'est-ce|cómo|qué|por qué|cuándo|dónde|quién|cuál|como|o que|por que|quando|onde|quem|qual|vì sao|tại sao|làm sao|làm thế nào|khi nào|ở đâu)(?![\p{L}\p{N}])/iu
const INSIDE = /[?？]|(?<!\p{L})(là gì|vì sao|tại sao|thế nào|như nào|làm sao|bao nhiêu|bao lâu)(?!\p{L})|なぜ|とは|どう(?!ぶつ)|何が|何を|왜|어떻게|무엇/iu
export const clean = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()
export const isQuestion = (s: string) => { const t = clean(s); return INSIDE.test(t) || START.test(t.replace(/^[^\p{L}]+/u, '')) }
export const seg = new Intl.Segmenter(undefined, { granularity: 'word' })
export const wordCount = (s: string) => [...seg.segment(s)].filter(x => x.isWordLike).length

export function suggestions(rows: Row[]): Suggestion[] {
  const seen = new Set<string>(), tags: Suggestion[] = [], titles: Suggestion[] = []
  const add = (to: Suggestion[], text: string, from: Suggestion['from'], country: string) => {
    const t = clean(text), k = t.toLowerCase()
    if (t && !seen.has(k)) { seen.add(k); to.push({ text: t, from, country }) }
  }
  for (const r of rows) for (const t of r.video.tags) add(tags, t, 'the', r.country)
  for (const r of rows) add(titles, r.video.title, 'tieude', r.country)
  return [...tags, ...titles]
}

/** Cụm dài như người xem hay gõ: thẻ từ ba chữ trở lên và tiêu đề dạng câu hỏi. Có word thì chỉ lấy cụm chứa từ đó. */
export const longPhrases = (rows: Row[], word: string): Suggestion[] => { const has = matcher(word); return suggestions(rows).filter(s => s.text.length <= 100 && (s.from === 'the' || isQuestion(s.text)) && wordCount(s.text) >= 3 && has(s.text)) }

export type Style = 'so' | 'hoi' | 'hoa' | 'ngoac'
export const STYLES: Record<Style, { label: string; test(s: string): boolean }> = {
  so: { label: 'Có con số', test: s => /\p{Nd}/u.test(s) }, hoi: { label: 'Câu hỏi', test: isQuestion },
  hoa: { label: 'Có chữ VIẾT HOA', test: s => /(?<![\p{L}\p{N}])\p{Lu}{3,}(?![\p{L}\p{N}])/u.test(s) }, ngoac: { label: 'Có ngoặc hoặc gạch đứng', test: s => /[()[\]{}（）【】「」『』|｜]/.test(s) } }
export const LINK = new Set('a an the of in on at to for from by with and or but is are was were be been this that these those it its his her their your my our you we they he she i as not no so if than then how what why when who which will can do does did has have had all about into over most der die das den dem des ein eine einen und oder ist sind war mit von zu im am für auf wie warum was nicht le la les un une des du de et ou est sont dans sur pour par avec que qui en au aux ce cette el los las una unos y o es son del al con por para como se su sus lo que os as um uma e ou é são do da dos das no na nos nas em com não và của là các những một cho với trong này đó thì mà ở có được bị về từ đã sẽ đang'.split(' '))
export const VI = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u
/** Các cụm 1 đến 6 chữ liền nhau trong tiêu đề, kèm vị trí. Dấu câu cắt cụm. */
export function parts(title: string): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>(), low = title.toLowerCase(), s = low.length === title.length ? low : title, vi = VI.test(title)
  const w = [...seg.segment(s)].filter(x => x.isWordLike).map(x => [x.index, x.index + x.segment.length, x.segment] as const)
  for (let i = 0; i < w.length; i++) for (let j = i; j < w.length && j < i + 6; j++) {
    if (j > i && /\S/.test(s.slice(w[j - 1]![1], w[j]![0]))) break
    const t = s.slice(w[i]![0], w[j]![1]).replace(/\s+/g, ' '), wide = WIDE.test(t)
    if (LINK.has(w[i]![2]) || LINK.has(w[j]![2]) || !/\p{L}/u.test(t)) continue
    if (j === i && (vi || t.length < (wide ? 2 : 4) || (t !== 'なぜ' && /^\p{Script=Hiragana}{1,3}$/u.test(t)))) continue
    if (!out.has(t)) out.set(t, [w[i]![0], w[j]![1]])
  }
  return out
}
export const find = (title: string, phrase: string): [number, number] | null => parts(title).get(phrase) ?? null
/** Cụm chữ có ở ít nhất ba tiêu đề của ít nhất hai kênh (least), để người dùng bấm lọc. Chỉ trả về chữ, không trả về số. */
export function phrases(rows: Row[], max = 20, least = 2): string[] {
  const seen = new Map<string, { ids: Set<string>; channels: Set<string> }>()
  for (const r of rows) for (const t of parts(r.video.title).keys()) { const x = seen.get(t) ?? { ids: new Set(), channels: new Set() }; x.ids.add(r.video.id); x.channels.add(r.video.channelId); seen.set(t, x) }
  const good = [...seen].filter(([, x]) => x.ids.size >= 3 && x.channels.size >= least).sort((a, b) => b[1].ids.size - a[1].ids.size || b[0].length - a[0].length), out: string[] = []
  // Bỏ cụm mà gần hết video của nó đã nằm trong một cụm chồng chữ được chọn trước đó, hoặc trong một cụm dài hơn có đúng những video ấy.
  const kept: [string, Set<string>][] = [], words = (t: string) => new Set([...seg.segment(t)].filter(x => x.isWordLike).map(x => x.segment))
  const twin = new Map<string, string>(); for (const [t, x] of good) { const k = [...x.ids].sort().join(); if ((twin.get(k)?.length ?? 0) < t.length) twin.set(k, t) }
  for (const [t, x] of good) {
    if (twin.get([...x.ids].sort().join()) !== t) continue
    const mine = words(t)
    if (kept.some(([u, ids]) => [...words(u)].some(w => mine.has(w)) && [...x.ids].filter(i => ids.has(i)).length >= x.ids.size * 0.8)) continue
    kept.push([t, x.ids]); out.push(t); if (out.length >= max) break
  }
  return out
}
