import { type ReactNode, useState } from 'react'
import { sortRows, type SortKey } from '../core/filters.ts'
import { room } from '../core/lands.ts'
import { countryName } from '../core/places.ts'
import type { Query, Row } from '../core/types.ts'
import { dateTime, Flag, Icon, Nation, useApp } from './lib.tsx'
import { SaveButton } from './Marks.tsx'
import { Menu } from './Menu.tsx'
import { rowActions, VideoCard } from './Results.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

/** Video của một nước. rows rỗng và at là null thì chưa quét. */
export interface Part { country: string; word: string; rows: Row[]; query: Query | null; at: number | null }
type Who = 'het' | 'nho' | 'moi'
const STEP = 4
/** Hai nước đặt cạnh nhau, cùng một bộ lọc để so cho công bằng. Chỉ lọc và xếp theo số gốc của YouTube. */
export function Duel({ title, parts, pair, choose, all, note, busy, scan, children }: { title: string; parts: Part[]; pair: [string, string]; choose(at: 0 | 1, country: string): void; /** Các nước chọn được. */ all: string[]; note?: string; busy?: string; /** Không có thì chỉ xem kết quả sẵn có. */ scan?(countries: string[]): void; children?: ReactNode }) {
  const app = useApp(), [who, setWho] = useState<Who>('het'), [sort, setSort] = useState<SortKey>('views'), [max, setMax] = useState(STEP), now = Date.now()
  const two = pair.map(c => parts.find(p => p.country === c)), todo = pair.filter((c, i) => two[i]?.at == null), some = two.some(p => p?.at != null)
  const view = (i: 0 | 1) => {
    const c = pair[i], p = two[i], r = p && room(p.rows, c, now), rows = !p || !r ? [] : sortRows(who === 'nho' ? r.small : who === 'moi' ? r.young : p.rows, sort)
    return <section key={i} aria-label={countryName(c)}><header><label><Flag c={c} /><span className="sr">{i ? tr('Nước thứ hai') : tr('Nước thứ nhất')}</span><select value={c} onChange={e => choose(i, e.target.value)}>{all.filter(x => x !== pair[1 - i]).map(x => <Nation key={x} c={x} />)}</select></label>{p?.word && <p title={tr('Từ khóa đã quét')}><Icon n="tim" />{p.word}</p>}{p?.at && <small>{tr`Quét lúc ${dateTime(p.at)}`}</small>}</header>
      {busy && p?.at == null ? <Waiting text={busy} look="doi" /> : p?.at == null ? <div className="empty"><p>{tr`Chưa quét ${countryName(c)} cho chủ đề này.`}</p>{scan && <button type="button" onClick={() => scan([c])}><Icon n="tim" />{tr`Quét ${countryName(c)}`}</button>}</div>
        : !rows.length ? <div className="empty"><p>{!p.rows.length ? tr('Không tìm thấy video nào. Thử đổi từ khóa trong thẻ nước.') : who === 'nho' ? tr('Không có kênh dưới 10.000 sub nào trong kết quả này.') : tr('Không có kênh nào tạo chưa tới một năm trong kết quả này.')}</p></div>
          : <><p className="muted">{tr`${rows.length} trong ${p.rows.length} video`}</p><ul className="cards">{rows.slice(0, max).map(v => <VideoCard key={v.video.id} r={v} rows={rows} noCountry buttons={<div className="rowacts"><SaveButton kind="video" id={v.video.id} title={v.video.title} q={p.query} className="soft" /><Menu label={tr`Thao tác khác với ${v.video.title}`} items={rowActions(app, v, false, rows)} /></div>} />)}</ul>{rows.length > max && <button type="button" onClick={() => setMax(max + STEP * 2)}><Icon n="down" />{tr`Xem thêm ${Math.min(STEP * 2, rows.length - max)} video`}</button>}</>}</section>
  }
  return <section className="duel" aria-label={title}><div className="part-head"><h2>{title}</h2>{children}{scan && todo.length === 2 && <button type="button" className="primary" disabled={!!busy} onClick={() => scan(todo)}><Icon n="tim" />{tr('Quét hai nước này')}</button>}</div>{note && <p className="source-note">{note}</p>}
    {some && <div className="bar"><div className="tabs" role="group" aria-label={tr('Lọc kênh')}>{([['het', tr('Mọi kênh')], ['nho', tr('Dưới 10.000 sub')], ['moi', tr('Kênh tạo chưa tới một năm')]] as [Who, string][]).map(([k, t]) => <button key={k} type="button" aria-pressed={who === k} onClick={() => { setWho(k); setMax(STEP) }}>{t}</button>)}</div><label className="inline">{tr('Xếp theo')}<select value={sort} onChange={e => setSort(e.target.value as SortKey)}><option value="views">{tr('View')}</option><option value="subs">{tr('Sub')}</option><option value="published">{tr('Ngày đăng')}</option><option value="created">{tr('Ngày tạo kênh')}</option></select></label></div>}
    <div className="sides">{view(0)}{view(1)}</div></section>
}
