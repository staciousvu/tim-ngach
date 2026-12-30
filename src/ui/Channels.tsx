import { useEffect, useMemo, useRef, useState } from 'react'
import { applyChannelFilter, sortChannels, type ChannelFilter, type ChannelRow, type ChannelSort } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import { freshText, monthsAgo } from '../core/prefs.ts'
import { call, Country, date, fmt, Icon, Num, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { type Fetch, FetchButton } from './More.tsx'
import { followAction } from './Results.tsx'

const COLS: [ChannelSort, string][] = [['subs', 'Sub'], ['totalViews', 'Tổng view'], ['videoCount', 'Số video'], ['createdAt', 'Tạo kênh']]
export interface ChannelView { f: ChannelFilter; sort: [ChannelSort, boolean] }
export function Channels({ list, view, setView, fetch }: { list: ChannelRow[]; view: ChannelView; setView(v: ChannelView): void; fetch?: Fetch }) {
  const app = useApp(), mark = app.boot.prefs.fresh, { f, sort } = view, [max, setMax] = useState(100), had = useRef(list.length)
  useEffect(() => { const n = list.length - had.current; had.current = list.length; if (fetch && n > 0) setMax(m => m + n) }, [list])
  const shown = useMemo(() => sortChannels(applyChannelFilter(list, f), ...sort), [list, f, sort])
  const countries = [...new Set(list.flatMap(c => c.countries))]
  const set = (p: ChannelFilter) => { setView({ f: { ...f, ...p }, sort }); setMax(100) }
  const active = Object.values(f).some(v => v != null && v !== '')
  return <><div className="filters" role="group" aria-label="Bộ lọc kênh">
      <label>Sub từ<Num value={f.minSubs ?? null} onChange={v => set({ minSubs: v })} placeholder="0" /></label>
      <label>Sub đến<Num value={f.maxSubs ?? null} onChange={v => set({ maxSubs: v })} placeholder="Không giới hạn" /></label>
      <label>Tổng view từ<Num value={f.minViews ?? null} onChange={v => set({ minViews: v })} placeholder="0" /></label>
      <label>Số video đến<Num value={f.maxVideos ?? null} onChange={v => set({ maxVideos: v })} placeholder="Không giới hạn" /></label>
      <label>Kênh tạo từ<input type="date" value={f.after ?? ''} onChange={e => set({ after: e.target.value })} /></label>
      {countries.length > 1 && <label>Tìm thấy ở<select value={f.country ?? ''} onChange={e => set({ country: e.target.value })}><option value="">Mọi nước</option>{countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>}
      <label className="grow">Tên kênh<input value={f.text ?? ''} onChange={e => set({ text: e.target.value })} /></label>
    </div>
    <div className="bar"><p aria-live="polite">Hiện {fmt(shown.length)} trong {fmt(list.length)} kênh</p>{fetch && <FetchButton f={fetch} />}
      <button onClick={() => set({ maxSubs: mark.subs, after: monthsAgo(mark.months) })} title={`${freshText(mark, false)}. Đổi các mốc này trong Cài đặt, mục Tìm kiếm.`}><Icon n="filter" />Kênh mới, ít sub</button>
      {active && <button onClick={() => { setView({ f: {}, sort }); setMax(100) }}><Icon n="clear" />Bỏ lọc</button>}<span className="grow" />
      <button disabled={!shown.length} onClick={() => app.run(async () => { if (await call<string | null>('exportChannels', shown)) app.toast('Đã lưu file Excel.') })}><Icon n="out" />Xuất Excel</button></div>
    {shown.length ? <div className="scroll"><table><thead><tr><th>Kênh</th>{countries.length > 0 && <th>Tìm thấy ở</th>}
      {COLS.map(([k, t]) => <th key={k} className="r" aria-sort={sort[0] === k ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setView({ f, sort: [k, sort[0] === k ? !sort[1] : true] })}>{t}<i>{sort[0] === k ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}
      <th><span className="sr">Thao tác</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(({ channel: c, countries: cs }) => <tr key={c.id}>
        <td><div className="vid">{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button className="title asbtn" onClick={() => app.openChannel(c.id)} title="Soi kênh này">{c.title}</button><span className="handle">{c.handle}</span></div></div></td>
        {countries.length > 0 && <td><Country list={cs} /></td>}
        <td className="r strong">{fmt(c.subs)}</td><td className="r">{fmt(c.totalViews)}</td><td className="r">{fmt(c.videoCount)}</td><td className="r">{date(c.createdAt)}</td>
        <td><div className="rowacts"><button onClick={() => app.save({ kind: 'channel', ref: c.id, title: c.title })}><Icon n="save" />Lưu</button>
          <Menu label={`Thao tác khác với kênh ${c.title}`} items={[{ icon: 'kenh', text: 'Soi kênh này', run: () => app.openChannel(c.id) }, followAction(app, c.id, c.title), { icon: 'open', text: 'Mở trên YouTube', run: () => void call('openLink', `https://www.youtube.com/channel/${c.id}`) }]} /></div></td></tr>)}</tbody></table>
      {shown.length > max && <button className="more" onClick={() => setMax(max + 200)}>Hiện thêm {fmt(Math.min(200, shown.length - max))} kênh</button>}</div>
      : <p className="empty">{list.length ? 'Không có kênh nào khớp bộ lọc. Nới bớt điều kiện hoặc bấm Bỏ lọc.' : 'Chưa có kênh nào trong kết quả này.'}</p>}</>
}
