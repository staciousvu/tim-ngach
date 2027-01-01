import { Fragment, memo } from 'react'
import type { Lit } from '../core/find.ts'
import { gap, type Line, meant, type Paragraph, wording } from '../core/script.ts'
import { dur, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** goc: bản gốc. dich: bản dịch, câu chưa dịch thì để trống. tron: bản dịch, câu chưa dịch thì giữ bản gốc. */
export type Side = 'goc' | 'dich' | 'tron'
/** Bản dịch của câu sang tiếng to, khi nó khác bản gốc. */
export const other = (l: Line, to: string) => { const m = meant(l, to); return m && m !== wording(l) ? m : '' }
export const read = (l: Line, side: Side, to: string) => side === 'goc' ? wording(l) : meant(l, to) ?? (side === 'tron' ? wording(l) : '')
/** s: giây của câu, n: số thứ tự của câu. */
type Seek = ((s: number, n: number) => void) | null
/** lit: mọi chỗ khớp với ô tìm. hot: chỗ đang đứng, -1 là không nằm trong câu này. */
interface Hunted { lit: Map<string, Lit[]>; hot: number }
function Marked({ text, marks, hot }: { text: string; marks: Lit[] | undefined; hot: number }) {
  if (!marks) return text
  return <>{marks.map((m, i) => <Fragment key={m.hit}>{text.slice(marks[i - 1]?.to ?? 0, m.from)}<mark className={m.hit === hot ? 'here' : undefined}>{text.slice(m.from, m.to)}</mark></Fragment>)}{text.slice(marks.at(-1)!.to)}</>
}
/** Kịch bản dài có thể hơn hai nghìn câu, nên câu nào đổi thì chỉ vẽ lại câu đó. vi: đang hiện bản dịch. to: tiếng của bản dịch. tip: Gemini đang viết tới đây. */
export const Say = memo(function Say({ l, n, on, vi, to, tip, seek, lit, hot }: { l: Line; n: number; on: boolean; vi: boolean; to: string; tip: boolean; seek: Seek } & Hunted) {
  const said = vi && other(l, to), body = <>{l.head ? null : <b>{dur(l.at)}</b>}<span className={tip ? 'typing' : undefined}><Marked text={wording(l)} marks={lit.get(`0:${n}`)} hot={hot} />{said && <i lang={to} dir="auto"><Marked text={said} marks={lit.get(`1:${n}`)} hot={hot} /></i>}</span></>
  return <li data-n={n} className={l.head ? 'part' : undefined} aria-current={on || undefined}>{l.head || !seek ? <div>{body}</div> : <button onClick={() => seek(l.at, n)}>{body}</button>}</li>
})
/** Một đoạn văn. Bấm vào câu nào thì video nhảy tới câu đó; đang bôi đen để sao chép thì không nhảy. on: câu đang nói, tính trong đoạn này. span: mấy câu liền nhau đang được đọc. hear: đang nghe giọng AI, bấm vào câu nào thì đọc từ câu đó. k: bản thứ mấy khi hai bản nằm cạnh nhau. */
export const Block = memo(function Block({ p, on, span = 1, hear = false, side, to, k = 0, tip, seek, lit, hot }: { p: Paragraph; on: number; span?: number; hear?: boolean; side: Side; to: string; k?: number; tip: boolean; seek: Seek } & Hunted) {
  const words = p.lines.map(l => read(l, side, to)), go = (l: Line, n: number, e: Element) => { if (seek && getSelection()?.isCollapsed !== false) { seek(l.at, n); e.closest('dialog')?.focus() } }, say = (i: number) => <Marked text={words[i]!} marks={lit.get(`${k}:${p.from + i}`)} hot={hot} /> // trả con trỏ về khung xem để phím cách vẫn là dừng và phát
  if (p.head) return <h3 data-n={p.from} aria-current={on === 0 || undefined}>{say(0)}</h3>
  return <p dir="auto" className={tip ? 'typing' : undefined}>{p.lines.map((l, i) => words[i] && <Fragment key={i}>{i > 0 && gap(words[i - 1]!, words[i]!)}<span data-n={p.from + i} aria-current={on >= 0 && i >= on && i < on + span || undefined} {...(seek && { role: 'button', tabIndex: 0, title: hear ? tr('Đọc từ câu này') : tr`Xem từ ${dur(l.at)}`, onClick: e => go(l, p.from + i, e.currentTarget), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seek(l.at, p.from + i) } } })}>{say(i)}</span></Fragment>)}</p>
})
/** Ô tìm chữ trong kịch bản. Enter tới chỗ sau, Shift+Enter về chỗ trước, Esc xóa chữ đang tìm. at: đang đứng ở chỗ thứ mấy. */
export function Hunt({ q, set, at, all, step }: { q: string; set(q: string): void; at: number; all: number; step(d: number): void }) {
  return <div className={q ? 'hunt on' : 'hunt'}><Icon n="tim" /><input data-find aria-label={tr('Tìm trong kịch bản')} title={tr('Tìm trong kịch bản (Ctrl+F)')} placeholder={tr('Tìm trong kịch bản')} value={q} maxLength={200} onChange={e => set(e.target.value)}
    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1) } else if (e.key === 'Escape' && q) { e.preventDefault(); e.stopPropagation(); set('') } }} />
    {q.trim() && <><span className="count" role="status">{all ? `${at + 1}/${all}` : tr('Không thấy')}</span><button className="dots" aria-label={tr('Chỗ trước')} title={tr('Chỗ trước (Shift+Enter)')} disabled={!all} onClick={() => step(-1)}><Icon n="up" /></button><button className="dots" aria-label={tr('Chỗ sau')} title={tr('Chỗ sau (Enter)')} disabled={!all} onClick={() => step(1)}><Icon n="down" /></button></>}</div>
}
