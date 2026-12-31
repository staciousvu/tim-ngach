import { AppError } from './types.ts'
import { locale, tr } from './lang.ts'

/** Bảng số liệu người dùng nhập từ công cụ khác. Giữ nguyên cột và giá trị trong file, không trộn với số của YouTube. */
export type Source = 'vidiq' | 'trends' | 'khac'
export const SOURCES: Record<Source, string> = { vidiq: 'vidIQ', trends: 'Google Trends', khac: 'File bạn nhập' }
export interface Table { columns: string[]; rows: string[][]; keyword: number | null }
export interface Imported extends Table { id: number; name: string; source: Source; at: number }

const MAX_ROWS = 20_000, MAX_COLS = 40
const KEYWORD = /^(keywords?|key ?phrase|quer(y|ies)|search ?(terms?|quer(y|ies))|terms?|từ khóa|từ khoá|cụm từ( tìm kiếm)?|truy vấn)$/iu

export function decode(bytes: Uint8Array): string {
  const kind = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  try { return new TextDecoder(kind, { fatal: true }).decode(bytes) }
  catch { throw new AppError('input', tr('Không đọc được chữ trong file này. Mở file bằng Excel, chọn lưu dạng "CSV UTF-8" rồi nhập lại.')) }
}
function cells(text: string, sep: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cur = '', quoted = false
  const endRow = () => { row.push(cur.trim()); out.push(row); row = []; cur = '' }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) { if (c !== '"') cur += c; else if (text[i + 1] === '"') { cur += '"'; i++ } else quoted = false }
    else if (c === '"' && !cur.trim()) { quoted = true; cur = '' }
    else if (c === sep) { row.push(cur.trim()); cur = '' }
    else if (c === '\n') endRow()
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) endRow()
  return out
}
function separator(text: string): string {
  const lines = text.split('\n', 60).filter(l => l.trim())
  for (const s of ['\t', ';']) if (lines.filter(l => l.includes(s)).length * 2 > lines.length) return s
  return ','
}
export function parseCsv(text: string): Table {
  if (text.includes('\0') || text.startsWith('PK')) throw new AppError('input', tr('Đây không phải file CSV. Nếu là file Excel, hãy lưu lại dạng "CSV UTF-8" rồi nhập.'))
  const all = cells(text.replace(/^\uFEFF/, ''), separator(text))
  const empty = (r: string[]) => r.every(c => !c)
  const blocks: string[][][] = [[]]
  for (const r of all) if (empty(r)) { if (blocks.at(-1)!.length) blocks.push([]) } else blocks.at(-1)!.push(r)
  const real = blocks.filter(b => b.length)
  let columns: string[] = [], rows: string[][] = []
  if (real.flat().every(r => r.length === 1)) { // danh sách từ khóa, mỗi dòng một từ
    columns = [tr('Từ khóa')]; rows = real.flat(); if (rows[0] && KEYWORD.test(rows[0][0]!)) rows = rows.slice(1)
  } else for (const b of real) {
    const first = b[0]!, rest = b.slice(1)
    if (first.length === 1) { // Google Trends: tên nhóm rồi tới các dòng không có tiêu đề cột
      if (!rest.length) continue
      if (!columns.length) columns = [tr('Nhóm'), tr('Từ khóa'), tr('Giá trị')]
      rows.push(...rest.map(r => [first[0]!, ...r]))
    } else if (!columns.length) { columns = first; rows.push(...rest) }
    else rows.push(...(first.join('\0') === columns.join('\0') ? rest : b))
  }
  const width = Math.max(columns.length, rows.reduce((m, r) => Math.max(m, r.length), 0))
  if (!rows.length) throw new AppError('input', tr('File này không có dòng dữ liệu nào.'))
  if (rows.length > MAX_ROWS || width > MAX_COLS) throw new AppError('input', tr`File quá lớn. App nhận tối đa ${MAX_ROWS.toLocaleString(locale())} dòng và ${MAX_COLS} cột.`)
  columns = Array.from({ length: width }, (_, i) => columns[i] || tr`Cột ${i + 1}`)
  const k = columns.findIndex(c => KEYWORD.test(c))
  return { columns, rows: rows.map(r => Array.from({ length: width }, (_, i) => r[i] ?? '')), keyword: k < 0 ? null : k }
}
export function guessSource(name: string, text: string): Source {
  if (/vid ?iq/i.test(name)) return 'vidiq'
  if (/^\uFEFF?(category|danh mục|thể loại)\s*:/i.test(text) || /multitimeline|relatedqueries|relatedentities|geomap/i.test(name)) return 'trends'
  return 'khac'
}
/** Chỉ dùng để xếp thứ tự. Ô hiển thị luôn là chữ gốc trong file. */
export function cellNumber(s: string): number | null {
  const m = /^[+<>~]?\s*(-?[\d.,\s]+?)\s*([KMB]?)\s*%?$/i.exec(s.trim()); if (!m) return null
  let t = m[1]!.replace(/\s/g, '')
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '')
  else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(t) || /^-?\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  else t = t.replace(',', '.')
  const n = Number(t); return t && Number.isFinite(n) ? n * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]!.toUpperCase()] ?? 1) : null
}
/** Ô không phải số luôn nằm cuối, trừ khi cả cột là chữ. */
export function sortTable(rows: string[][], col: number, desc: boolean): string[][] {
  const v = rows.map(r => ({ r, s: r[col] ?? '', n: cellNumber(r[col] ?? '') })), dir = desc ? -1 : 1
  if (v.every(x => x.n === null)) return v.sort((a, b) => a.s.localeCompare(b.s, 'vi') * dir).map(x => x.r)
  return v.sort((a, b) => a.n === null || b.n === null ? (a.n === b.n ? 0 : a.n === null ? 1 : -1) : (a.n - b.n) * dir).map(x => x.r)
}
