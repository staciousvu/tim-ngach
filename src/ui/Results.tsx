import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { applyFilter, channelsOf, sortRows, type Filter, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import type { Query, Row, Video } from '../core/types.ts'
import { Channels, type ChannelView } from './Channels.tsx'
import { type AppCtx, call, Country, date, Dialog, dur, fmt, Icon, Link, New, Num, useApp } from './lib.tsx'
import { freshText, monthsAgo } from '../core/prefs.ts'
import { type Action, Menu } from './Menu.tsx'
import { Titles } from './Titles.tsx'

const COLS: [SortKey, string][] = [['views', 'View'], ['subs', 'Sub'], ['videoCount', 'Số video'], ['published', 'Ngày đăng'], ['created', 'Tạo kênh'], ['duration', 'Độ dài']]
const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
type Saved = { name: string; filter: Filter }
export const followAction = (app: AppCtx, id: string, title: string): Action => ({ icon: 'theodoi', text: app.follows.includes(id) ? 'Bỏ theo dõi kênh này' : 'Theo dõi kênh này', run: () => app.follow(id, title) })
const places = (r: Row) => r.countries ?? [r.country]
export const rowActions = (app: AppCtx, r: Row, similar: (r: Row) => void, hideCountry = false): Action[] => [
  { icon: 'tim', text: 'Tìm video tương tự', run: () => similar(r) },
  { icon: 'binhluan', text: 'Đọc bình luận', run: () => app.comments(r.video) },
  { icon: 'ytuong', text: 'Lưu thành ý tưởng', run: () => app.idea(r.video) },
  ...(hideCountry ? [] : [{ icon: 'kenh', text: 'Soi kênh này', run: () => app.openChannel(r.video.channelId) } as Action, followAction(app, r.video.channelId, r.video.channelTitle)]),
  { icon: 'open', text: 'Mở trên YouTube', run: () => void call('openLink', watch(r.video.id)) }]
export function VideoCard({ r, hideCountry, spotted, buttons }: { r: Row; hideCountry?: boolean; spotted?: boolean; buttons: ReactNode }) {
  const app = useApp()
  return <li>
        <a className="shot" href={watch(r.video.id)} aria-label={`Mở trên YouTube: ${r.video.title}`} onClick={e => { e.preventDefault(); void call('openLink', watch(r.video.id)) }}>{r.video.thumb ? <img src={r.video.thumb} alt="" loading="lazy" /> : <span className="noimg">Chưa có ảnh</span>}</a>
        <Link href={watch(r.video.id)} className="title">{r.fresh && <New />}{r.video.title}</Link>
        {!hideCountry && <div className="who">{r.channel?.thumb ? <img src={r.channel.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<div><button className="chan" onClick={() => app.openChannel(r.video.channelId)} title="Soi kênh này">{r.video.channelTitle}</button>{r.channel && <p>{r.channel.subs == null ? 'Ẩn số sub' : `${fmt(r.channel.subs)} sub`}</p>}</div></div>}
        <div className="facts"><span className="strong"><Icon n="kenh" />{fmt(r.video.views)} view</span><span title="Độ dài"><Icon n="hangcho" /><span className="sr">Độ dài </span>{dur(r.video.durationSec)}</span><span title="Ngày đăng"><Icon n="lich" /><span className="sr">Đăng ngày </span>{date(r.video.publishedAt)}</span>{spotted && r.spottedAt && <span>Thấy ngày {date(r.spottedAt)}</span>}</div>
        <footer>{!hideCountry && <Country list={places(r).filter(Boolean)} max={1} />}{buttons}</footer></li>
}
/** hideCountry: danh sách của một kênh. noCountry: nhiều kênh nhưng không gắn với nước nào. */
export function Results({ rows, query, hideCountry, noCountry = hideCountry || rows.every(r => !places(r).some(Boolean)), videoOnly = hideCountry, gridFirst, sortBy = 'views' }: { rows: Row[]; query?: Query | null; hideCountry?: boolean; noCountry?: boolean; videoOnly?: boolean; gridFirst?: boolean; sortBy?: SortKey }) {
  const app = useApp()
  const cols = hideCountry ? COLS.filter(([k]) => !['subs', 'videoCount', 'created'].includes(k)) : COLS
  const [f, setF] = useState<Filter>({}), [sort, setSort] = useState<[SortKey, boolean]>([sortBy, true]), [max, setMax] = useState(100)
  const [tab, setTab] = useState<'video' | 'kenh'>('video'), [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['subs', true] })
  const [grid, setGrid] = useState(localStorage.grid ? localStorage.grid === '1' : !!gridFirst), [wide, setWide] = useState(false), [side, setSide] = useState(false)
  const [saved, setSaved] = useState<Saved[]>([]), [picked, setPicked] = useState(''), [naming, setNaming] = useState(false), [similar, setSimilar] = useState<Row | null>(null)
  const shown = useMemo(() => sortRows(applyFilter(rows, f, hideCountry), ...sort), [rows, f, sort]), channels = useMemo(() => channelsOf(rows), [rows])
  const countries = useMemo(() => [...new Set(rows.flatMap(places))].filter(Boolean), [rows])
  // Nhiều trang cùng giữ bộ lọc riêng; lưu hay xóa ở trang này thì trang khác cũng thấy.
  useEffect(() => { if (hideCountry) return; const get = () => void app.run(async () => setSaved(await call('filters'))); get(); window.addEventListener('boloc', get); return () => window.removeEventListener('boloc', get) }, [])
  const told = () => window.dispatchEvent(new Event('boloc'))
  const put = (n: Filter, name = '') => { setF(n); setPicked(name); setMax(100) }
  const set = (p: Filter) => put({ ...f, ...p })
  const active = Object.entries(f).some(([k, v]) => k !== 'exact' && v != null && v !== '')
  const extra = [f.maxViews, f.minMinutes, f.maxMinutes, hideCountry ? null : f.minSubs, hideCountry ? null : f.maxVideos].filter(v => v != null).length
  const mark = app.boot.prefs.fresh, newbie = () => set({ maxSubs: mark.subs, minViews: mark.views, channelAfter: monthsAgo(mark.months) })
  const look = (g: boolean) => { localStorage.grid = g ? '1' : '0'; setGrid(g); setSide(false) }
  const buttons = (r: Row) => <div className="rowacts"><button onClick={() => app.save({ kind: 'video', ref: r.video.id, title: r.video.title }, query)}><Icon n="save" />Lưu</button><Menu label={`Thao tác khác với ${r.video.title}`} items={rowActions(app, r, setSimilar, hideCountry)} /></div>
  return <section className="results">
    {!videoOnly && <div className="tabs" role="group" aria-label="Loại kết quả"><button aria-pressed={tab === 'video'} onClick={() => setTab('video')}>Video</button><button aria-pressed={tab === 'kenh'} onClick={() => setTab('kenh')}>Kênh</button></div>}
    {tab === 'kenh' ? <Channels list={channels} view={cv} setView={setCv} /> : <>
    <div className="filters" role="group" aria-label="Bộ lọc">
      <label>View từ<Num value={f.minViews ?? null} onChange={v => set({ minViews: v })} placeholder="0" /></label>
      {!hideCountry && <><label>Sub đến<Num value={f.maxSubs ?? null} onChange={v => set({ maxSubs: v })} placeholder="Không giới hạn" /></label>
      <label>Kênh tạo từ<input type="date" value={f.channelAfter ?? ''} onChange={e => set({ channelAfter: e.target.value })} /></label></>}
      <label>Đăng từ<input type="date" value={f.publishedAfter ?? ''} onChange={e => set({ publishedAfter: e.target.value })} /></label>
      {countries.length > 1 && <label>Nước<select value={f.country ?? ''} onChange={e => set({ country: e.target.value })}><option value="">Tất cả</option>{countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>}
      <label className="grow">{hideCountry ? 'Chữ trong tiêu đề' : 'Chữ trong tiêu đề hoặc tên kênh'}<input value={f.text ?? ''} onChange={e => set({ text: e.target.value })} /></label>
      <label className="check" title="Các chữ phải liền nhau, đúng thứ tự và đúng dấu"><input type="checkbox" checked={!!f.exact} onChange={e => set({ exact: e.target.checked })} />Đúng cụm từ</label>
    </div>
    {wide && <div className="filters second" role="group" aria-label="Bộ lọc thêm">
      <label>View đến<Num value={f.maxViews ?? null} onChange={v => set({ maxViews: v })} placeholder="Không giới hạn" /></label>
      {!hideCountry && <><label>Sub từ<Num value={f.minSubs ?? null} onChange={v => set({ minSubs: v })} placeholder="0" /></label>
      <label>Số video đến<Num value={f.maxVideos ?? null} onChange={v => set({ maxVideos: v })} placeholder="Không giới hạn" /></label></>}
      <label>Dài từ (phút)<Num value={f.minMinutes ?? null} onChange={v => set({ minMinutes: v })} placeholder="0" /></label>
      <label>Dài đến (phút)<Num value={f.maxMinutes ?? null} onChange={v => set({ maxMinutes: v })} placeholder="Không giới hạn" /></label>
    </div>}
    <div className="bar tools">
      <button aria-expanded={wide} onClick={() => setWide(!wide)}><Icon n={wide ? 'up' : 'down'} />{wide ? 'Ẩn bớt bộ lọc' : extra ? `Thêm bộ lọc (${extra} đang bật)` : 'Thêm bộ lọc'}</button>
      {!hideCountry && <button onClick={newbie} title={`${freshText(mark, true)}. Đổi các mốc này trong Cài đặt, mục Tìm kiếm.`}><Icon n="filter" />Kênh mới, nhỏ, view cao</button>}
      {!hideCountry && saved.length > 0 && <select aria-label="Bộ lọc đã lưu" value={picked} onChange={e => { const s = saved.find(x => x.name === e.target.value); if (s) put(s.filter, s.name) }}><option value="" disabled>Bộ lọc đã lưu</option>{saved.map(s => <option key={s.name}>{s.name}</option>)}</select>}
      {picked && <button onClick={() => app.run(async () => { setSaved(await call('deleteFilter', picked)); setPicked(''); told() })}><Icon n="del" />Xóa bộ lọc này</button>}
      {!hideCountry && active && !picked && <button onClick={() => setNaming(true)}><Icon n="save" />Lưu bộ lọc</button>}
      {active && <button onClick={() => put({})}><Icon n="clear" />Bỏ lọc</button>}
    </div>
    <div className="bar">
      <p aria-live="polite">Hiện {fmt(shown.length)} trong {fmt(rows.length)} video</p><span className="grow" />
      {(grid || side) && <><label className="inline">Xếp theo<select value={sort[0]} onChange={e => setSort([e.target.value as SortKey, true])}>{cols.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <button aria-label={sort[1] ? 'Đang xếp giảm dần, bấm để đổi' : 'Đang xếp tăng dần, bấm để đổi'} title={sort[1] ? 'Giảm dần' : 'Tăng dần'} onClick={() => setSort([sort[0], !sort[1]])}><Icon n={sort[1] ? 'down' : 'up'} /></button></>}
      <button aria-pressed={side} disabled={!shown.length && !side} onClick={() => setSide(!side)}><Icon n="anh" />So ảnh, tiêu đề</button>
      <div className="switch" role="group" aria-label="Cách xem"><button aria-label="Dạng bảng" title="Dạng bảng" aria-pressed={!grid && !side} onClick={() => look(false)}><Icon n="list" /></button><button aria-label="Dạng lưới" title="Dạng lưới" aria-pressed={grid && !side} onClick={() => look(true)}><Icon n="grid" /></button></div>
      <button disabled={!shown.length} onClick={() => app.run(async () => { const p = await call<string | null>('exportRows', shown); if (p) app.toast('Đã lưu file Excel.') })}><Icon n="out" />Xuất Excel</button>
    </div>
    {!shown.length ? <p className="empty">{rows.length ? 'Không có video nào khớp bộ lọc. Nới bớt điều kiện hoặc bấm Bỏ lọc.' : 'YouTube không trả về video nào. Thử từ khóa rộng hơn hoặc khoảng ngày dài hơn.'}</p>
      : side ? <Titles rows={shown} buttons={r => <Menu label={`Thao tác khác với ${r.video.title}`} items={rowActions(app, r, setSimilar, hideCountry)} />} />
      : grid ? <ul className="cards">{shown.slice(0, max).map(r => <VideoCard key={r.country + r.video.id} r={r} hideCountry={hideCountry} buttons={buttons(r)} />)}</ul>
      : <div className="scroll"><table><thead><tr><th>Video</th>{!noCountry && <th>Nước</th>}
      {cols.map(([k, t]) => <th key={k} className="r" aria-sort={sort[0] === k ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setSort([k, sort[0] === k ? !sort[1] : true])}>{t}<i>{sort[0] === k ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}
      <th><span className="sr">Thao tác</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(r => <tr key={r.country + r.video.id}>
        <td><div className="vid"><span className="mini">{r.video.thumb ? <img src={r.video.thumb} alt="" loading="lazy" /> : <span className="noimg" />}</span>
          <div><Link href={watch(r.video.id)} className="title">{r.fresh && <New />}{r.video.title}</Link>
            <button className="chan" onClick={() => app.openChannel(r.video.channelId)} title="Soi kênh này">{r.video.channelTitle}</button></div></div></td>
        {!noCountry && <td><Country list={places(r).filter(Boolean)} /></td>}
        <td className="r strong">{fmt(r.video.views)}</td>{!hideCountry && <><td className="r">{r.channel ? fmt(r.channel.subs) : ''}</td><td className="r">{r.channel ? fmt(r.channel.videoCount) : ''}</td></>}
        <td className="r">{date(r.video.publishedAt)}</td>{!hideCountry && <td className="r">{date(r.channel?.createdAt)}</td>}<td className="r">{dur(r.video.durationSec)}</td>
        <td>{buttons(r)}</td></tr>)}</tbody></table></div>}
    {!side && shown.length > max && <button className="more" onClick={() => setMax(max + 200)}>Hiện thêm {fmt(Math.min(200, shown.length - max))} video</button>}</>}
    {naming && <NameFilter taken={saved.map(s => s.name)} onClose={() => setNaming(false)} onSave={name => app.run(async () => { const l = await call<Saved[]>('saveFilter', name, f); setSaved(l); told(); setPicked(name.trim().replace(/\s+/g, ' ')); setNaming(false); app.toast('Đã lưu bộ lọc.') })} />}
    {similar && <Similar video={similar.video} country={similar.country} onClose={() => setSimilar(null)} />}
  </section>
}

function NameFilter({ taken, onClose, onSave }: { taken: string[]; onClose(): void; onSave(name: string): void }) {
  const [name, setName] = useState(''), dup = taken.includes(name.trim().replace(/\s+/g, ' '))
  return <Dialog title="Lưu bộ lọc" onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim()) onSave(name) }}>
    <label className="block">Tên bộ lọc<input autoFocus value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Kênh nhỏ, video dài" /></label>
    <p className="muted">{dup ? 'Đã có bộ lọc tên này. Lưu sẽ thay bộ lọc cũ.' : 'App lưu mọi điều kiện đang đặt, trừ nước. Ngày được nhớ theo khoảng cách tới hôm nay, nên "12 tháng qua" luôn là 12 tháng gần nhất.'}</p>
    <div className="acts"><button type="button" onClick={onClose}>Đóng</button><button className="primary" disabled={!name.trim()}>{dup ? 'Thay bộ lọc cũ' : 'Lưu'}</button></div></form></Dialog>
}
/** YouTube không có lệnh tìm video tương tự, nên người dùng chọn chữ để tìm. */
export function Similar({ video, country, onClose }: { video: Video; country: string; onClose(): void }) {
  const app = useApp(), [text, setText] = useState(video.title), tags = [...new Set(video.tags)].slice(0, 20)
  return <Dialog title="Tìm video tương tự" onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (text.trim()) { onClose(); app.fillSearch(text.trim(), country) } }}>
    <label className="block">Từ khóa để tìm<input value={text} onChange={e => setText(e.target.value)} /></label>
    {tags.length > 0 ? <div className="block"><p className="muted">Hoặc chọn một thẻ của video:</p><div className="chips tags">{tags.map(t => <button type="button" key={t} aria-pressed={text === t} onClick={() => setText(t)}>{t}</button>)}</div></div> : <p className="muted">Video này không gắn thẻ. Rút gọn tiêu đề còn vài chữ chính sẽ dễ ra kết quả hơn.</p>}
    <div className="acts"><button type="button" onClick={onClose}>Đóng</button><button className="primary" disabled={!text.trim()}>Đưa vào ô tìm</button></div></form></Dialog>
}
