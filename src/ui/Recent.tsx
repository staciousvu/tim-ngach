import { ANY } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import type { Query, Recent } from '../core/types.ts'
import { Country, dateTime, Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Từ khóa của một lần tìm, mỗi từ một lần. */
export const wordsOf = (q: Query) => [...new Set(Object.values(q.terms).map(t => t.trim()).filter(Boolean))].join(', ')
/** Nước, khoảng ngày và độ dài của một lần tìm. Lấy cả hai độ dài là chuyện thường nên không nhắc. */
export function AskFacts({ q, max }: { q: Query; max: number }) {
  const list = Object.keys(q.terms).filter(c => c !== ANY && q.terms[c]!.trim()), days = DAYS.find(([n]) => n === q.days)
  return <>{list.length ? <Country list={list} max={max} /> : <span>{tr('Mọi nước')}</span>}<span>{days ? tr(days[1]) : ''}</span>{q.durations.length === 1 && <span>{q.durations[0] === 'long' ? tr('Trên 20 phút') : tr('4 đến 20 phút')}</span>}</>
}
/** Các lần tìm gần nhất. Bấm một lần là có lại từ khóa, nước, khoảng ngày và kết quả. */
export function Recents({ list, onDrop }: { list: Recent[]; onDrop(q: Query): void }) {
  const app = useApp()
  return <section className="recents" aria-label={tr('Tìm gần đây')}><h2><Icon n="lichsu" />{tr('Tìm gần đây')}</h2><ul>{list.map(({ query: q, at }) => { const text = wordsOf(q); return <li key={JSON.stringify(q)}>
    <button title={tr`${text}. Tìm lúc ${dateTime(at)}.`} onClick={() => app.openQuery(q, true)}><b>{text}</b><span><AskFacts q={q} max={1} /></span></button>
    <button className="quiet" aria-label={tr`Bỏ khỏi Tìm gần đây: ${text}`} title={tr('Bỏ khỏi danh sách')} onClick={() => onDrop(q)}><Icon n="clear" /></button></li> })}</ul></section>
}
