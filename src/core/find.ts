import { fold } from './filters.ts'
import { gap } from './script.ts'

/** Mọi chỗ có cụm q trong text, dạng [từ, tới). Gõ không dấu thì khớp cả chữ có dấu, gõ có dấu thì phải đúng dấu. Không phân biệt hoa thường; khoảng trắng dài hay xuống dòng đều tính là một dấu cách. */
export function spots(text: string, q: string): [number, number][] {
  const want = q.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(), loose = fold(want) === want, out: [number, number][] = []; if (!want) return out
  let bare = ''; const from: number[] = [] // from[k]: ký tự thứ k của bare nằm ở đâu trong text
  for (let i = 0; i < text.length;) {
    const c = String.fromCodePoint(text.codePointAt(i)!), t = /\s/.test(c) ? bare.endsWith(' ') ? '' : ' ' : loose ? fold(c) : c.toLowerCase()
    for (let k = 0; k < t.length; k++) from.push(i); bare += t; i += c.length
  }
  for (let k = bare.indexOf(want); k >= 0; k = bare.indexOf(want, k + want.length)) out.push([from[k]!, from[k + want.length] ?? text.length])
  return out
}

/** Một mẩu chữ cần tô sáng trong một câu. hit: chỗ khớp thứ mấy trong cả bài. */
export interface Lit { from: number; to: number; hit: number }
/** Tìm trong cả bài. sides: các bản đang hiện cạnh nhau (gốc, dịch), mỗi bản là chữ của từng câu. Các câu được nối lại rồi mới tìm, nên cụm từ vắt qua hai câu vẫn thấy.
 * hits: câu mà mỗi chỗ khớp bắt đầu, theo thứ tự đọc. marks: mẩu cần tô của từng câu, khóa là "bản:câu". */
export function hunt(sides: string[][], q: string): { hits: number[]; marks: Map<string, Lit[]> } {
  const all: { n: number; k: number; bits: { n: number; from: number; to: number }[] }[] = [], marks = new Map<string, Lit[]>()
  for (const [k, lines] of sides.entries()) {
    let text = ''; const at: [n: number, start: number][] = []
    for (const [n, t] of lines.entries()) if (t) { if (text) text += gap(text, t); at.push([n, text.length]); text += t }
    let i = 0
    for (const [a, b] of spots(text, q)) {
      while (i + 1 < at.length && at[i + 1]![1] <= a) i++
      const bits = []; for (let j = i; j < at.length && at[j]![1] < b; j++) { const [n, start] = at[j]!, from = Math.max(0, a - start), to = Math.min(lines[n]!.length, b - start); if (to > from) bits.push({ n, from, to }) }
      if (bits.length) all.push({ n: bits[0]!.n, k, bits })
    }
  }
  all.sort((a, b) => a.n - b.n || a.k - b.k)
  for (const [hit, { k, bits }] of all.entries()) for (const { n, from, to } of bits) { const key = `${k}:${n}`; marks.set(key, [...marks.get(key) ?? [], { from, to, hit }]) }
  return { hits: all.map(h => h.n), marks }
}
