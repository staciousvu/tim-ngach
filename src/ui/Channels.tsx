import { useEffect, useMemo, useRef, useState } from 'react'
import { applyChannelFilter, sortChannels, type ChannelFilter, type ChannelRow, type ChannelSort } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import { freshText, monthsAgo } from '../core/prefs.ts'
import type { Channel } from '../core/types.ts'
import { call, Country, date, fmt, Icon, Num, useApp, Nation, New } from './lib.tsx'
import { Hold, Sheet } from './Hold.tsx'
import { SaveButton } from './Marks.tsx'
import { Menu } from './Menu.tsx'
import { type Fetch, FetchButton } from './More.tsx'
import { Batch, Tick, TickAll, type Ticked, usePicks } from './Pick.tsx'
import { followAction } from './Results.tsx'
import { Said } from './Verdict.tsx'
import { tr } from '../core/lang.ts'

const COLS: [ChannelSort, string][] = [['subs', 'Sub'], ['totalViews', 'Tổng view'], ['videoCount', 'Số video'], ['createdAt', 'Tạo kênh']]
export interface ChannelView { f: ChannelFilter; sort: [ChannelSort, boolean] }
/** ticks: trang giữ các kênh đã đánh dấu; không đưa vào thì danh sách tự giữ. */
export function Channels({ list, view, setView, fetch, ticks }: { list: ChannelRow[]; view: ChannelView; setView(v: ChannelView): void; fetch?: Fetch; ticks?: Ticked }) {
  const app = useApp(), mark = app.boot.prefs.fresh, { f, sort } = view, [max, setMax] = useState(100), had = useRef(list.length)
  useEffect(() => { const n = list.length - had.current; had.current = list.length; if (fetch && n > 0) setMax(m => m + n) }, [list])
  const shown = useMemo(() => sortChannels(applyChannelFilter(list, f), ...sort), [list, f, sort])
  const own: Ticked = useState<ReadonlySet<string>>(new Set()), idsOf = (l: ChannelRow[]) => l.map(c => c.channel.id), picks = usePicks('channel', useMemo(() => idsOf(shown), [shown]), useMemo(() => idsOf(list), [list]), ticks ?? own), picked = shown.filter(c => picks.has(c.channel.id))
  const excel = (l: ChannelRow[]) => app.run(async () => { if (await call<string | null>('exportChannels', l)) app.toast(tr('Đã lưu file Excel.')) })
  const countries = [...new Set(list.flatMap(c => c.countries))]
  const set = (p: ChannelFilter) => { setView({ f: { ...f, ...p }, sort }); setMax(100) }
  const active = Object.values(f).some(v => v != null && v !== '')
  return <><Hold><div className="filters" role="group" aria-label={tr('Bộ lọc kênh')}>
      <label>{tr('Sub từ')}<Num value={f.minSubs ?? null} onChange={v => set({ minSubs: v })} placeholder="0" /></label>
      <label>{tr('Sub đến')}<Num value={f.maxSubs ?? null} onChange={v => set({ maxSubs: v })} placeholder={tr('Không giới hạn')} /></label>
      <label>{tr('Tổng view từ')}<Num value={f.minViews ?? null} onChange={v => set({ minViews: v })} placeholder="0" /></label>
      <label>{tr('Số video đến')}<Num value={f.maxVideos ?? null} onChange={v => set({ maxVideos: v })} placeholder={tr('Không giới hạn')} /></label>
      <label>{tr('Kênh tạo từ')}<input type="date" value={f.after ?? ''} onChange={e => set({ after: e.target.value })} /></label>
      {countries.length > 1 && <label>{tr('Tìm thấy ở')}<select value={f.country ?? ''} onChange={e => set({ country: e.target.value })}><option value="">{tr('Mọi nước')}</option>{countries.map(c => <Nation key={c} c={c} />)}</select></label>}
      <label className="grow">{tr('Tên kênh')}<input data-find placeholder="Ctrl+F" value={f.text ?? ''} onChange={e => set({ text: e.target.value })} /></label>
    </div>
    <div className="bar"><p aria-live="polite">{tr`Hiện ${fmt(shown.length)} trong ${fmt(list.length)} kênh`}</p>{fetch && <FetchButton f={fetch} />}
      <button onClick={() => set({ maxSubs: mark.subs, after: monthsAgo(mark.months) })} title={tr`${freshText(mark, false)}. Đổi các mốc này trong Cài đặt, mục Tìm kiếm.`}><Icon n="filter" />{tr('Kênh mới, ít sub')}</button>
      {active && <button className="ghost" onClick={() => { setView({ f: {}, sort }); setMax(100) }}><Icon n="clear" />{tr('Bỏ lọc')}</button>}<span className="grow" />
      <button disabled={!shown.length} onClick={() => excel(shown)}><Icon n="out" />{tr('Xuất Excel')}</button></div></Hold>
    {shown.length ? <><Sheet><table><thead><tr><th><div className="vid"><TickAll p={picks} />{tr('Kênh')}</div></th>{countries.length > 0 && <th>{tr('Tìm thấy ở')}</th>}
      {COLS.map(([k, t]) => <th key={k} className="r" aria-sort={sort[0] === k ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setView({ f, sort: [k, sort[0] === k ? !sort[1] : true] })}>{tr(t)}<i>{sort[0] === k ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}
      <th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(({ channel: c, countries: cs }) => <tr key={c.id} className={picks.has(c.id) ? 'on' : undefined}>
        <td><div className="vid"><Tick p={picks} id={c.id} name={c.title} />{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button className="title asbtn" onClick={() => app.openChannel(c.id)} title={tr('Soi kênh này')}>{c.title}</button><span className="handle">{c.handle}</span><Said id={c.id} /></div></div></td>
        {countries.length > 0 && <td><Country list={cs} /></td>}
        <td className="r strong">{fmt(c.subs)}</td><td className="r">{fmt(c.totalViews)}</td><td className="r">{fmt(c.videoCount)}</td><td className="r">{date(c.createdAt)}</td>
        <td><div className="rowacts"><SaveButton kind="channel" id={c.id} title={c.title} />
          <Menu label={tr`Thao tác khác với kênh ${c.title}`} items={[{ icon: 'kenh', text: tr('Soi kênh này'), run: () => app.openChannel(c.id) }, followAction(app, c.id, c.title), { icon: 'open', text: tr('Mở trên YouTube'), run: () => app.web(`https://www.youtube.com/channel/${c.id}`) }]} /></div></td></tr>)}</tbody></table></Sheet>
      {shown.length > max && <button className="more" onClick={() => setMax(max + 200)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(200, shown.length - max))} kênh`}</button>}
      <Batch p={picks}><button onClick={() => app.save(picked.map(({ channel: c }) => ({ kind: 'channel', ref: c.id, title: c.title })), null, picks.done)}><Icon n="save" />{tr('Lưu vào ngách')}</button><button onClick={() => excel(picked)}><Icon n="out" />{tr('Xuất Excel')}</button></Batch></>
      : <p className="empty">{list.length ? tr('Không có kênh nào khớp bộ lọc. Nới bớt điều kiện hoặc bấm Bỏ lọc.') : tr('Chưa có kênh nào trong kết quả này.')}</p>}</>
}
/** Thẻ một kênh, bấm vào tên để soi. onDrop: nút bỏ kênh khỏi danh sách đang xem. */
export function ChannelCard({ c, onDrop, isNew }: { c: Channel; onDrop?(): void; /** Chưa có ở lần xem trước. */ isNew?: boolean }) {
  const app = useApp()
  return <li>{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button className="title asbtn" onClick={() => app.openChannel(c.id)} title={tr('Soi kênh này')}>{isNew && <New />}{c.title}</button>
    <p>{tr`${c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`}, ${fmt(c.totalViews)} view`}</p><p>{tr`Tạo ngày ${date(c.createdAt)}`}</p></div><SaveButton kind="channel" id={c.id} title={c.title} label={tr`Lưu kênh ${c.title}`} className="soft" />
    {onDrop && <button className="quiet" aria-label={tr`Bỏ khỏi danh sách: ${c.title}`} title={tr('Bỏ khỏi danh sách')} onClick={onDrop}><Icon n="clear" /></button>}</li>
}
