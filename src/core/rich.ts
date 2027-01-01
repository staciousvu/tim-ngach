import { type Page, PAGE_NAME, PAGES, PART_NAME, type SettingsPart } from './prefs.ts'
import { tr, trs } from './lang.ts'

/** Một mẩu trong câu trả lời của AI. page: nút mở một trang, part: nhóm trong Cài đặt. */
export type Bit = string | { bold: Bit[] } | { code: string } | { page: Page; part?: SettingsPart }
/** deep: mục nằm trong một mục khác. from: số của mục đầu khi danh sách không bắt đầu từ 1. */
export type Block = { kind: 'h' | 'p'; bits: Bit[] } | { kind: 'ul' | 'ol'; items: { deep: boolean; bits: Bit[] }[]; from?: number } | { kind: 'code'; text: string; lang?: string } | { kind: 'table'; rows: Bit[][][] }

const INLINE = /\*\*(.+?)\*\*|`([^`\n]+)`|\[\[([a-z]+)(?::([a-z]+))?\]\]|\[([^\]\n]+)\]\((https?:[^)\s]+)\)|(?<![\w*])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![\w*])/gs
function bits(s: string): Bit[] {
  const out: Bit[] = [], put = (b: Bit) => { const last = out.length - 1; if (typeof b === 'string' && typeof out[last] === 'string') out[last] += b; else if (b !== '') out.push(b) }
  let from = 0
  for (const m of s.matchAll(INLINE)) {
    put(s.slice(from, m.index)); from = m.index + m[0].length; const [, bold, code, page, part, text, link, soft] = m
    if (bold) put({ bold: bits(bold) }); else if (code) put({ code }); else if (link) put(text === link ? link : `${text} (${link})`); else if (soft) put(soft)
    else if (PAGES.includes(page as Page)) put({ page: page as Page, ...(page === 'caidat' && part && Object.hasOwn(PART_NAME, part) && { part: part as SettingsPart }) })
  }
  put(s.slice(from))
  if (typeof out[0] === 'string') out[0] = out[0].trimStart(); const end = out.length - 1; if (typeof out[end] === 'string') out[end] = out[end].trimEnd()
  return out.filter(b => b !== '')
}
/** Dấu đang viết dở ở cuối: dấu đậm thì đóng lại, hàng của bảng thì đợi viết xong, còn lại thì giấu đi, để người dùng không thấy ký hiệu nhấp nháy. */
function finish(s: string): string {
  let t = s.replace(/(^|\n)[ \t]*\|[^\n]*$/, '').replace(/\[\[?[a-z:]*\]?$/, '').replace(/\n[-*#|`\d.]{1,3}\s*$/, ''); const last = t.lastIndexOf('\n') + 1, head = t.slice(0, last); t = t.slice(last)
  if (/^`{1,2}$/.test(t)) return head; if ((t.match(/`/g)?.length ?? 0) % 2) t = t.replace(/`([^`]*)$/, '$1')
  if ((t.match(/\*\*/g)?.length ?? 0) % 2) t = /\*\*\s*$/.test(t) ? t.replace(/\*\*\s*$/, '') : `${t.replace(/\*$/, '')}**`; else t = t.replace(/(?<=^|\s)\*$/, '')
  return head + t
}
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => bits(c.replace(/\\\|/g, '|')))
/** Tách câu trả lời thành các khối để vẽ. Chỉ nhận vài ký hiệu đã dặn AI dùng, chữ nào lạ thì hiện nguyên là chữ. live: AI đang viết dở. */
export function blocks(text: string, live = false): Block[] {
  const out: Block[] = [], lines = text.replace(/\r/g, '').split('\n'), fences = lines.filter(l => /^\s*```/.test(l)).length; let para: string[] = []
  const src = live && fences % 2 === 0 ? finish(text.replace(/\r/g, '')).split('\n') : lines, flush = () => { const b = bits(para.join('\n')); if (b.length) out.push({ kind: 'p', bits: b }); para = [] }
  for (let i = 0; i < src.length; i++) {
    const l = src[i]!, item = /^(\s*)(?:([-*•])|(\d{1,3})[.)])\s+(.*)$/.exec(l), head = /^#{1,6}\s+(.*)$/.exec(l)
    if (/^\s*```/.test(l)) { flush(); const body: string[] = [], lang = /^\s*```\s*([\w+#.-]{1,20})/.exec(l)?.[1]; while (++i < src.length && !/^\s*```/.test(src[i]!)) body.push(src[i]!); if (live && i >= src.length) { while (/^`{0,2}$/.test(body.at(-1) ?? 'x') && body.length > 1) body.pop() } if (body.join('').trim()) out.push({ kind: 'code', text: body.join('\n'), ...(lang && { lang }) }) }
    else if (!l.trim()) flush()
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) flush()
    else if (head) { flush(); const b = bits(head[1]!.replace(/\*\*/g, '')); if (b.length) out.push({ kind: 'h', bits: b }) }
    else if (/^\s*\|.*\|\s*$/.test(l)) { flush(); const rows: Bit[][][] = []; for (; i < src.length && /^\s*\|/.test(src[i]!); i++) if (!/^[\s|:-]+$/.test(src[i]!)) rows.push(cells(src[i]!)); i--; if (rows.length) out.push({ kind: 'table', rows }) }
    else if (item) {
      flush(); const b = bits(item[4]!); if (!b.length) continue
      const last = out.at(-1), deep = item[1]!.length > 1, kind = item[3] ? 'ol' : 'ul'
      if (last && (last.kind === 'ul' || last.kind === 'ol') && (deep || last.kind === kind) && !gone(src, i)) last.items.push({ deep, bits: b }); else { const n = Number(item[3] ?? 1); out.push({ kind, items: [{ deep: false, bits: b }], ...(kind === 'ol' && n !== 1 && { from: n }) }) }
    } else {
      const last = out.at(-1); if (!para.length && /^\s{2,}\S/.test(l) && src[i - 1]?.trim() && last && (last.kind === 'ul' || last.kind === 'ol')) { last.items.at(-1)!.bits.push(...[' ', ...bits(l)]); continue } // dòng viết tiếp của một mục
      para.push(l.trim())
    }
  }
  flush(); return out
}
/** Trước mục này có một đoạn khác loại xen vào, nên nó thuộc danh sách mới. */
const gone = (src: string[], i: number) => { let k = i - 1; while (k >= 0 && !src[k]!.trim()) k--; return k < 0 || !/^\s*([-*•]|\d{1,3}[.)])\s|^\s{2,}\S/.test(src[k]!) }
export const pageText = (p: Page, part?: SettingsPart) => part ? `${trs(PAGE_NAME[p])}, ${tr(PART_NAME[part])}` : trs(PAGE_NAME[p])
export const flat = (l: Bit[]): string => l.map(b => typeof b === 'string' ? b : 'bold' in b ? flat(b.bold) : 'code' in b ? b.code : pageText(b.page, b.part)).join('')
/** Câu trả lời dạng chữ thường, để sao chép hoặc đem vào bài viết. */
export const plainOf = (text: string): string => blocks(text).map(b => b.kind === 'code' ? b.text : b.kind === 'table' ? b.rows.map(r => r.map(flat).join('\t')).join('\n') : 'items' in b ? b.items.map((x, i) => `${x.deep ? '  - ' : b.kind === 'ol' ? `${(b.from ?? 1) + b.items.slice(0, i).filter(y => !y.deep).length}. ` : '- '}${flat(x.bits)}`).join('\n') : flat(b.bits)).join('\n\n')
