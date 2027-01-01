import { fold } from './filters.ts'
import { type Bit, type Block, blocks, flat } from './rich.ts'

/** Một mục trong câu trả lời, sẵn sàng thành một ý tưởng video. */
export interface Piece { title: string; notes: string }
const QUOTED = /^["“«]([^"”»]+)["”»]/, NUMBER = /^\s*(?:\d{1,3}[.)]|[a-zA-Z]+ \d{1,3}[:.])\s*/, lead = (s: string) => s.replace(/^[\s:.,–—-]+/, '').trim(), bare = (s: string) => s.replace(NUMBER, '').replace(QUOTED, '$1').replace(/[\s:.]+$/, '').trim()
/** Tách tên và phần giải thích của một dòng: chữ đậm hoặc chữ trong ngoặc kép là tên, không có thì cắt ở dấu hai chấm hay gạch ngang. */
function head(bits: Bit[]): Piece {
  const [a, ...rest] = bits; if (a && typeof a !== 'string' && 'bold' in a) return { title: bare(flat(a.bold)), notes: lead(flat(rest)) }
  const s = flat(bits).trim().replace(NUMBER, ''), q = QUOTED.exec(s); if (q) return { title: q[1]!.trim(), notes: lead(s.slice(q[0].length)) }
  const m = /^(.{3,120}?)(?::\s|\s[–—-]\s)(.+)$/s.exec(s); return m ? { title: m[1]!.trim(), notes: m[2]!.trim() } : { title: s.length > 200 ? `${s.slice(0, 199)}…` : s, notes: s.length > 200 ? s : '' }
}
const plain = (b: Block): string => b.kind === 'code' ? b.text : b.kind === 'table' ? b.rows.map(r => r.map(flat).join(' | ')).join('\n') : 'items' in b ? b.items.map(x => `${x.deep ? '  ' : ''}- ${flat(x.bits)}`).join('\n') : flat(b.bits)
/** Dòng mở đầu một phần: tiêu đề, hoặc đoạn bắt đầu bằng chữ đậm có đánh số. */
const opens = (b: Block): Piece | null => b.kind === 'h' ? { title: bare(flat(b.bits)), notes: '' } : b.kind === 'p' && b.bits[0] && typeof b.bits[0] !== 'string' && 'bold' in b.bits[0] && NUMBER.test(flat(b.bits[0].bold)) ? head(b.bits) : null
const numbered = (b: Block) => 'bits' in b && NUMBER.test(flat(b.bits))
/** Các mục trong câu trả lời, mỗi mục thành một ý tưởng. Không đủ hai mục thì trả về rỗng, khi đó cả câu trả lời là một ý tưởng. */
export function pieces(text: string): Piece[] {
  const all = blocks(text), lists = (kind: 'ol' | 'ul') => all.flatMap(b => b.kind === kind ? b.items.reduce<Piece[]>((l, x) => { const last = l.at(-1); if (x.deep && last) last.notes += `${last.notes && '\n'}- ${flat(x.bits)}`; else l.push(head(x.bits)); return l }, []) : [])
  const parts = (only: (b: Block) => boolean) => { const out: { title: string; body: string[] }[] = []; for (const b of all) { const h = only(b) ? opens(b) : null; if (h) out.push({ title: h.title, body: h.notes ? [h.notes] : [] }); else if (b.kind === 'h') out.push({ title: '', body: [] }); else out.at(-1)?.body.push(plain(b)) } return out.map((p): Piece => ({ title: p.title, notes: p.body.join('\n\n') })) }
  for (const l of [parts(b => !!opens(b) && numbered(b)), lists('ol'), parts(b => b.kind === 'h'), lists('ul')]) { const good = l.filter(p => p.title); if (good.length > 1) return good.slice(0, 30) }
  return []
}
/** Cụm từ đáng đem đi quét: chữ đậm, chữ trong ngoặc kép, chữ trong dấu mã, và đầu mỗi mục. Chỉ để người dùng chọn, app không tự quét. */
export function phrases(text: string): string[] {
  const out: string[] = [], seen = new Set<string>(), put = (s: string) => { const t = s.replace(NUMBER, '').replace(/^["“«]|["”»]$/g, '').replace(/[\s:.,;!?]+$/, '').trim(), k = fold(t); if (t.length > 2 && t.length <= 60 && t.split(/\s+/).length <= 6 && !/[\n:]/.test(t) && !seen.has(k)) { seen.add(k); out.push(t) } }
  const walk = (l: Bit[]) => { for (const b of l) if (typeof b === 'string') for (const m of b.matchAll(/["“«]([^"”»\n]+)["”»]/g)) put(m[1]!); else if ('bold' in b) put(flat(b.bold)); else if ('code' in b) put(b.code) }
  for (const b of blocks(text)) { if (b.kind === 'code') { const l = b.text.split('\n').filter(x => x.trim()); if (l.length > 1) l.forEach(put) } else if (b.kind === 'table') b.rows.forEach(r => r.forEach(walk)); else if ('items' in b) for (const x of b.items) { walk(x.bits); put(head(x.bits).title) } else walk(b.bits) }
  return out.slice(0, 16)
}
