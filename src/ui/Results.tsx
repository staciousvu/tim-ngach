import { useMemo, useState } from 'react'
import { applyFilter, sortRows, type Filter, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import type { Query, Row } from '../core/types.ts'
import { date, dur, fmt, Link, Num, call, useApp } from './lib.tsx'

const COLS: [SortKey, string][] = [['views', 'View'], ['subs', 'Sub'], ['videoCount', 'Số video'], ['published', 'Ngày đăng'], ['created', 'Tạo kênh'], ['duration', 'Độ dài']]
export function Results({ rows, query, hideCountry }: { rows: Row[]; query?: Query | null; hideCountry?: boolean }) {
  const app = useApp()
  const cols = hideCountry ? COLS.filter(([k]) => !['subs', 'videoCount', 'created'].includes(k)) : COLS
  const [f, setF] = useState<Filter>({}), [sort, setSort] = useState<[SortKey, boolean]>(['views', true]), [max, setMax] = useState(100)
  const shown = useMemo(() => sortRows(applyFilter(rows, f), ...sort), [rows, f, sort])
  const countries = [...new Set(rows.map(r => r.country))]
  const set = (p: Filter) => { setF({ ...f, ...p }); setMax(100) }
  const active = Object.values(f).some(v => v != null && v !== '')
  const newbie = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); set({ maxSubs: 10_000, minViews: 50_000, channelAfter: d.toISOString().slice(0, 10) }) }
  return <section className="results">
    <div className="filters" role="group" aria-label="Bộ lọc">
      <label>View từ<Num value={f.minViews ?? null} onChange={v => set({ minViews: v })} placeholder="0" /></label>
      {!hideCountry && <><label>Sub từ<Num value={f.minSubs ?? null} onChange={v => set({ minSubs: v })} placeholder="0" /></label>
      <label>Sub đến<Num value={f.maxSubs ?? null} onChange={v => set({ maxSubs: v })} placeholder="Không giới hạn" /></label>
      <label>Số video đến<Num value={f.maxVideos ?? null} onChange={v => set({ maxVideos: v })} placeholder="Không giới hạn" /></label>
      <label>Kênh tạo từ<input type="date" value={f.channelAfter ?? ''} onChange={e => set({ channelAfter: e.target.value })} /></label></>}
      <label>Đăng từ<input type="date" value={f.publishedAfter ?? ''} onChange={e => set({ publishedAfter: e.target.value })} /></label>
      {countries.length > 1 && <label>Nước<select value={f.country ?? ''} onChange={e => set({ country: e.target.value })}><option value="">Tất cả</option>{countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>}
      <label className="grow">Chữ trong tiêu đề<input value={f.text ?? ''} onChange={e => set({ text: e.target.value })} /></label>
    </div>
    <div className="bar">
      <p aria-live="polite">Hiện {fmt(shown.length)} trong {fmt(rows.length)} video</p>
      {!hideCountry && <button onClick={newbie} title="Sub đến 10.000, view từ 50.000, kênh tạo trong 12 tháng qua">Kênh mới, nhỏ, view cao</button>}
      {active && <button onClick={() => { setF({}); setMax(100) }}>Bỏ lọc</button>}
      <span className="grow" />
      <button disabled={!shown.length} onClick={() => app.run(async () => { const p = await call<string | null>('exportRows', shown); if (p) app.toast('Đã lưu file Excel.') })}>Xuất Excel</button>
    </div>
    {shown.length ? <div className="scroll"><table><thead><tr><th>Video</th>{!hideCountry && <th>Nước</th>}
      {cols.map(([k, t]) => <th key={k} className="r" aria-sort={sort[0] === k ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setSort([k, sort[0] === k ? !sort[1] : true])}>{t}<i>{sort[0] === k ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}
      <th><span className="sr">Thao tác</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(r => <tr key={r.country + r.video.id}>
        <td><div className="vid">{r.video.thumb ? <img src={r.video.thumb} alt="" loading="lazy" /> : <span className="noimg" />}
          <div><Link href={`https://www.youtube.com/watch?v=${r.video.id}`} className="title">{r.video.title}</Link>
            <button className="chan" onClick={() => app.openChannel(r.video.channelId)} title="Soi kênh này">{r.video.channelTitle}</button></div></div></td>
        {!hideCountry && <td>{countryName(r.country)}</td>}
        <td className="r strong">{fmt(r.video.views)}</td>{!hideCountry && <><td className="r">{r.channel ? fmt(r.channel.subs) : ''}</td><td className="r">{r.channel ? fmt(r.channel.videoCount) : ''}</td></>}
        <td className="r">{date(r.video.publishedAt)}</td>{!hideCountry && <td className="r">{date(r.channel?.createdAt)}</td>}<td className="r">{dur(r.video.durationSec)}</td>
        <td><button onClick={() => app.save({ kind: 'video', ref: r.video.id, title: r.video.title }, query)}>Lưu</button></td></tr>)}</tbody></table>
      {shown.length > max && <button className="more" onClick={() => setMax(max + 200)}>Hiện thêm {fmt(Math.min(200, shown.length - max))} video</button>}</div>
      : <p className="empty">{rows.length ? 'Không có video nào khớp bộ lọc. Nới bớt điều kiện hoặc bấm Bỏ lọc.' : 'YouTube không trả về video nào. Thử từ khóa rộng hơn hoặc khoảng ngày dài hơn.'}</p>}
  </section>
}
