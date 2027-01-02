import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { applyFilter, channelsOf, sortRows, type Filter, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import { hits } from '../core/similar.ts'
import type { Query, Row } from '../core/types.ts'
import { Channels, type ChannelView } from './Channels.tsx'
import { Peek, Shot } from './Cover.tsx'
import { type AppCtx, call, Country, date, Dialog, dur, fmt, Icon, type IconName, Link, New, Num, places, useApp, Nation } from './lib.tsx'
import { freshText, monthsAgo } from '../core/prefs.ts'
import { Hold, Sheet } from './Hold.tsx'
import { SaveButton, Watched } from './Marks.tsx'
import { type Action, Menu } from './Menu.tsx'
import { type Fetch, FetchButton, FetchEnd } from './More.tsx'
import { Batch, Tick, TickAll, type Ticked, usePicks } from './Pick.tsx'
import { Titles } from './Titles.tsx'
import { Said } from './Verdict.tsx'
import { tr, trs } from '../core/lang.ts'

const COLS: [SortKey, string][] = [['views', 'View'], ['subs', 'Sub'], ['videoCount', 'Số video'], ['published', 'Ngày đăng'], ['created', 'Tạo kênh'], ['duration', 'Độ dài']]
const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
type Saved = { name: string; filter: Filter }
export const followAction = (app: AppCtx, id: string, title: string): Action => ({ icon: 'theodoi', text: app.follows.includes(id) ? tr('Bỏ theo dõi kênh này') : tr('Theo dõi kênh này'), run: () => app.follow(id, title) })
export const rowActions = (app: AppCtx, r: Row, hideCountry = false, rows?: Row[]): Action[] => [
  { icon: 'tim', text: tr('Tìm video tương tự'), run: () => app.similar(r.video, places(r)[0] ?? '') },
  { icon: 'binhluan', text: tr('Đọc bình luận'), run: () => app.comments(r.video) },
  { icon: 'kichban', text: tr('Lấy kịch bản'), run: () => app.script(r.video) },
  { icon: 'play', text: tr('Xem video'), run: () => app.cover(r, rows, { film: true }) },
  ...(r.video.thumb ? [{ icon: 'anh', text: tr('Xem ảnh bìa'), run: () => app.cover(r, rows) } as Action] : []),
  { icon: 'ytuong', text: tr('Lưu thành ý tưởng'), run: () => app.idea(r.video) },
  ...(hideCountry ? [] : [{ icon: 'kenh', text: tr('Soi kênh này'), run: () => app.openChannel(r.video.channelId) } as Action, followAction(app, r.video.channelId, r.video.channelTitle)]),
  { icon: 'open', text: tr('Mở trên YouTube'), run: () => app.web(watch(r.video.id)) },
  ...(app.seen.has(r.video.id) ? [{ icon: 'lichsu', text: tr('Bỏ dấu đã xem'), run: () => app.see(r.video.id, false) } as Action] : [])]
/** Dấu trên một hàng hay một thẻ: đã xem, đang được chọn. */
const look = (app: AppCtx, r: Row, on = false) => [app.seen.has(r.video.id) && 'seen', on && 'on'].filter(Boolean).join(' ') || undefined
/** Tiêu đề, tô chữ trùng với các cụm đang tìm. */
function Title({ text, near }: { text: string; near?: string[] }) {
  if (!near?.length) return text
  let at = 0; return <>{hits(text, near).map(([a, b]) => { const before = text.slice(at, a); at = b; return <Fragment key={a}>{before}<b className="hit">{text.slice(a, b)}</b></Fragment> })}{text.slice(at)}</>
}
/** tick: ô chọn, ở danh sách cho chọn nhiều video. on: đang được chọn. */
export function VideoCard({ r, rows, hideCountry, noCountry, spotted, near, buttons, tick, on, note }: { r: Row; rows?: Row[]; /** Một dòng nói vì sao video này có mặt ở đây. */ note?: ReactNode; hideCountry?: boolean; /** Cả danh sách cùng một nước thì thẻ không nhắc lại. */ noCountry?: boolean; spotted?: boolean; near?: string[]; buttons: ReactNode; tick?: ReactNode; on?: boolean }) {
  const app = useApp()
  return <li className={look(app, r, on)}>
        <Shot r={r} rows={rows} />{tick}
        <Link href={watch(r.video.id)} className="title">{r.fresh && <New />}<Title text={r.video.title} near={near} /></Link>{note}
        {!hideCountry && <div className="who">{r.channel?.thumb ? <img src={r.channel.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<div><button className="chan" onClick={() => app.openChannel(r.video.channelId)} title={tr`Soi kênh ${r.video.channelTitle}`}>{r.video.channelTitle}</button>{r.channel && <p>{r.channel.subs == null ? tr('Ẩn số sub') : tr`${fmt(r.channel.subs)} sub`}</p>}</div><Said id={r.video.channelId} /></div>}
        <div className="facts"><span className="strong"><Icon n="mat" />{tr`${fmt(r.video.views)} view`}</span><span title={tr('Độ dài')}><Icon n="gio" /><span className="sr">{tr('Độ dài')} </span>{dur(r.video.durationSec)}</span><span title={tr('Ngày đăng')}><Icon n="lich" /><span className="sr">{tr('Đăng ngày')} </span>{date(r.video.publishedAt)}</span>{r.from && <span title={tr('Từ khóa')}><Icon n="tukhoa" /><span className="sr">{tr('Từ khóa')} </span>{r.from.join(', ')}</span>}{spotted && r.spottedAt && <span>{tr`Thấy ngày ${date(r.spottedAt)}`}</span>}</div>
        <footer>{!hideCountry && !noCountry && <Country list={places(r).filter(Boolean)} max={1} />}{buttons}</footer></li>
}
/** hideCountry: danh sách của một kênh. noCountry: nhiều kênh nhưng không gắn với nước nào. near: các cụm chữ đang tìm, rows xếp sẵn theo thứ tự sát chủ đề. */
export function Results({ rows, query, hideCountry, noCountry = hideCountry || rows.every(r => !places(r).some(Boolean)), videoOnly = hideCountry, gridFirst, sortBy = 'views', small, near, fetch, folded, more, bulk }: { /** Mở trang thì hàng lọc theo số luôn gập lại. */ folded?: boolean; /** Việc riêng của trang này, đứng đầu menu ba chấm. */ more?(r: Row): Action[]; /** Nút riêng khi đã chọn nhiều video. */ bulk?: { icon: IconName; text: string; run(ids: string[]): void }; /** Lọc sẵn kênh mới, nhỏ, view cao. */ small?: boolean; rows: Row[]; query?: Query | null; hideCountry?: boolean; noCountry?: boolean; videoOnly?: boolean; gridFirst?: boolean; sortBy?: SortKey; near?: string[]; fetch?: Fetch }) {
  const app = useApp()
  const mixed = rows.some(r => r.from) // bảng gộp nhiều từ khóa
  const cols = hideCountry ? COLS.filter(([k]) => !['subs', 'videoCount', 'created'].includes(k)) : COLS
  const mark = app.boot.prefs.fresh, young = () => ({ maxSubs: mark.subs, minViews: mark.views, channelAfter: monthsAgo(mark.months) }), [f, setF] = useState<Filter>(small ? young : {}), [sort, setSort] = useState<[SortKey | 'gan', boolean]>([near ? 'gan' : sortBy, true]), [max, setMax] = useState(100)
  const [tab, setTab] = useState<'video' | 'kenh'>('video'), [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['subs', true] })
  const [grid, setGrid] = useState(localStorage.grid ? localStorage.grid === '1' : !!gridFirst), [wide, setWide] = useState(!folded && localStorage.loc === '1'), [side, setSide] = useState(false)
  const [saved, setSaved] = useState<Saved[]>([]), [picked, setPicked] = useState(''), [naming, setNaming] = useState(false), had = useRef(rows.length)
  const shown = useMemo(() => { const l = applyFilter(rows, f, hideCountry); return sort[0] === 'gan' ? l : sortRows(l, sort[0], sort[1]) }, [rows, f, sort]), channels = useMemo(() => channelsOf(rows), [rows])
  const ticks: Ticked = useState<ReadonlySet<string>>(new Set()), channelTicks: Ticked = useState<ReadonlySet<string>>(new Set()), idsOf = (l: Row[]) => l.map(r => r.video.id)
  const picks = usePicks('video', useMemo(() => idsOf(shown), [shown]), useMemo(() => idsOf(rows), [rows]), ticks), tick = (r: Row) => <Tick p={picks} id={r.video.id} name={r.video.title} />
  const mine = picks.on.length ? shown.filter(r => picks.has(r.video.id)) : [], heads = [...new Map(mine.map(r => [r.video.id, { id: r.video.id, title: r.video.title }])).values()]
  const countries = useMemo(() => [...new Set(rows.flatMap(places))].filter(Boolean), [rows])
  // Nhiều trang cùng giữ bộ lọc riêng; lưu hay xóa ở trang này thì trang khác cũng thấy.
  useEffect(() => { if (hideCountry) return; const get = () => void app.run(async () => setSaved(await call('filters'))); get(); window.addEventListener('boloc', get); return () => window.removeEventListener('boloc', get) }, [])
  // Vừa lấy thêm thì hiện luôn phần mới, không bắt bấm thêm lần nữa.
  useEffect(() => { const n = rows.length - had.current; had.current = rows.length; if (fetch && n > 0) setMax(m => m + n) }, [rows])
  const told = () => window.dispatchEvent(new Event('boloc'))
  const put = (n: Filter, name = '') => { setF(n); setPicked(name); setMax(100) }
  const set = (p: Filter) => put({ ...f, ...p })
  const active = Object.entries(f).some(([k, v]) => k !== 'exact' && v != null && v !== '')
  /** Số điều kiện đang bật, không tính ô chữ và nước vì hai ô đó luôn hiện. */
  const extra = Object.entries(f).filter(([k, v]) => !['exact', 'text', 'country'].includes(k) && v != null && v !== '').length, fold = () => { if (!folded) localStorage.loc = wide ? '0' : '1'; setWide(!wide) }
  const newbie = () => set(young())
  const show = (g: boolean) => { localStorage.grid = g ? '1' : '0'; setGrid(g); setSide(false) }
  const excel = (l: Row[]) => app.run(async () => { const p = await call<string | null>('exportRows', l); if (p) app.toast(tr('Đã lưu file Excel.')) })
  const actions = (r: Row) => [...(more?.(r) ?? []), ...rowActions(app, r, hideCountry, shown)]
  const buttons = (r: Row) => <div className="rowacts"><SaveButton kind="video" id={r.video.id} title={r.video.title} q={query} /><Menu label={tr`Thao tác khác với ${r.video.title}`} items={actions(r)} /></div>
  return <section className="results">
    {!videoOnly && <div className="tabs" role="group" aria-label={tr('Loại kết quả')}><button aria-pressed={tab === 'video'} onClick={() => setTab('video')}>{trs('Video')}</button><button aria-pressed={tab === 'kenh'} onClick={() => setTab('kenh')}>{trs('Kênh')}</button></div>}
    {tab === 'kenh' ? <Channels list={channels} view={cv} setView={setCv} fetch={fetch} ticks={channelTicks} /> : <>
    <Hold><div className="bar sift" role="group" aria-label={tr('Bộ lọc')}>
      <label className="seekin"><Icon n="tim" /><input data-find aria-label={hideCountry ? tr('Chữ trong tiêu đề') : tr('Chữ trong tiêu đề hoặc tên kênh')} placeholder={`${hideCountry ? tr('Chữ trong tiêu đề') : tr('Chữ trong tiêu đề hoặc tên kênh')} (Ctrl+F)`} value={f.text ?? ''} onChange={e => set({ text: e.target.value })} /></label>
      {countries.length > 1 && <label className="inline">{tr('Nước')}<select value={f.country ?? ''} onChange={e => set({ country: e.target.value })}><option value="">{tr('Tất cả')}</option>{countries.map(c => <Nation key={c} c={c} />)}</select></label>}
      <button aria-expanded={wide} onClick={fold}><Icon n="filter" />{extra ? tr`Bộ lọc (${extra} đang bật)` : tr('Bộ lọc')}<Icon n={wide ? 'up' : 'down'} /></button>
      {!hideCountry && <button onClick={newbie} title={tr`${freshText(mark, true)}. Đổi các mốc này trong Cài đặt, mục Tìm kiếm.`}><Icon n="kenh" />{tr('Kênh mới, nhỏ, view cao')}</button>}
      {!hideCountry && saved.length > 0 && <select aria-label={tr('Bộ lọc đã lưu')} value={picked} onChange={e => { const s = saved.find(x => x.name === e.target.value); if (s) put(s.filter, s.name) }}><option value="" disabled>{tr('Bộ lọc đã lưu')}</option>{saved.map(s => <option key={s.name}>{s.name}</option>)}</select>}
      {picked && <button onClick={() => app.run(async () => { setSaved(await call('deleteFilter', picked)); setPicked(''); told() })}><Icon n="del" />{tr('Xóa bộ lọc này')}</button>}
      {!hideCountry && active && !picked && <button onClick={() => setNaming(true)}><Icon n="save" />{tr('Lưu bộ lọc')}</button>}
      {active && <button className="ghost" onClick={() => put({})}><Icon n="clear" />{tr('Bỏ lọc')}</button>}
    </div>
    {wide && <div className="filters sifted" role="group" aria-label={tr('Bộ lọc theo số liệu')}>
      <label>{tr('View từ')}<Num value={f.minViews ?? null} onChange={v => set({ minViews: v })} placeholder="0" /></label>
      <label>{tr('View đến')}<Num value={f.maxViews ?? null} onChange={v => set({ maxViews: v })} placeholder={tr('Không giới hạn')} /></label>
      {!hideCountry && <><label>{tr('Sub từ')}<Num value={f.minSubs ?? null} onChange={v => set({ minSubs: v })} placeholder="0" /></label>
      <label>{tr('Sub đến')}<Num value={f.maxSubs ?? null} onChange={v => set({ maxSubs: v })} placeholder={tr('Không giới hạn')} /></label>
      <label>{tr('Số video đến')}<Num value={f.maxVideos ?? null} onChange={v => set({ maxVideos: v })} placeholder={tr('Không giới hạn')} /></label>
      <label>{tr('Kênh tạo từ')}<input type="date" value={f.channelAfter ?? ''} onChange={e => set({ channelAfter: e.target.value })} /></label></>}
      <label>{tr('Đăng từ')}<input type="date" value={f.publishedAfter ?? ''} onChange={e => set({ publishedAfter: e.target.value })} /></label>
      <label>{tr('Dài từ (phút)')}<Num value={f.minMinutes ?? null} onChange={v => set({ minMinutes: v })} placeholder="0" /></label>
      <label>{tr('Dài đến (phút)')}<Num value={f.maxMinutes ?? null} onChange={v => set({ maxMinutes: v })} placeholder={tr('Không giới hạn')} /></label>
      <label className="check" title={tr('Các chữ phải liền nhau, đúng thứ tự và đúng dấu')}><input type="checkbox" checked={!!f.exact} onChange={e => set({ exact: e.target.checked })} />{tr('Đúng cụm từ')}</label>
    </div>}
    <div className="bar">
      <p aria-live="polite">{tr`Hiện ${fmt(shown.length)} trong ${fmt(rows.length)} video`}</p>{fetch && <FetchButton f={fetch} />}<span className="grow" />
      {(grid || side || near) && <><label className="inline">{tr('Xếp theo')}<select value={sort[0]} onChange={e => setSort([e.target.value as SortKey | 'gan', true])}>{near && <option value="gan">{tr('Sát chủ đề nhất')}</option>}{cols.map(([k, t]) => <option key={k} value={k}>{tr(t)}</option>)}</select></label>
        {sort[0] !== 'gan' && <button aria-label={sort[1] ? tr('Đang xếp giảm dần, bấm để đổi') : tr('Đang xếp tăng dần, bấm để đổi')} title={sort[1] ? tr('Giảm dần') : tr('Tăng dần')} onClick={() => setSort([sort[0], !sort[1]])}><Icon n={sort[1] ? 'down' : 'up'} /></button>}</>}
      <button aria-pressed={side} disabled={!shown.length && !side} onClick={() => setSide(!side)}><Icon n="anh" />{tr('So ảnh, tiêu đề')}</button>
      <div className="switch" role="group" aria-label={tr('Cách xem')}><button aria-label={tr('Dạng bảng')} title={tr('Dạng bảng')} aria-pressed={!grid && !side} onClick={() => show(false)}><Icon n="list" /></button><button aria-label={tr('Dạng lưới')} title={tr('Dạng lưới')} aria-pressed={grid && !side} onClick={() => show(true)}><Icon n="grid" /></button></div>
      <button disabled={!shown.length} onClick={() => excel(shown)}><Icon n="out" />{tr('Xuất Excel')}</button>
    </div></Hold>
    {!shown.length ? <p className="empty">{rows.length ? tr('Không có video nào khớp bộ lọc. Nới bớt điều kiện hoặc bấm Bỏ lọc.') : tr('YouTube không trả về video nào. Thử từ khóa rộng hơn hoặc khoảng ngày dài hơn.')}</p>
      : side ? <Titles rows={shown} buttons={r => <Menu label={tr`Thao tác khác với ${r.video.title}`} items={actions(r)} />} />
      : grid ? <ul className="cards">{shown.slice(0, max).map(r => <VideoCard key={r.country + r.video.id} r={r} rows={shown} hideCountry={hideCountry} noCountry={noCountry} near={near} buttons={buttons(r)} tick={tick(r)} on={picks.has(r.video.id)} />)}</ul>
      : <Sheet><table><thead><tr><th><div className="vid"><TickAll p={picks} />Video</div></th>{!noCountry && <th>{tr('Nước')}</th>}{mixed && <th>{tr('Từ khóa')}</th>}
      {cols.map(([k, t]) => <th key={k} className="r" aria-sort={sort[0] === k ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setSort([k, sort[0] === k ? !sort[1] : true])}>{tr(t)}<i>{sort[0] === k ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}
      <th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(r => <tr key={r.country + r.video.id} className={look(app, r, picks.has(r.video.id))}>
        <td><div className="vid">{tick(r)}<Peek r={r} rows={shown} />
          <div><Link href={watch(r.video.id)} className="title">{r.fresh && <New />}<Title text={r.video.title} near={near} /></Link>
            <button className="chan" onClick={() => app.openChannel(r.video.channelId)} title={tr('Soi kênh này')}>{r.video.channelTitle}</button>{!hideCountry && <Said id={r.video.channelId} />}<Watched id={r.video.id} /></div></div></td>
        {!noCountry && <td><Country list={places(r).filter(Boolean)} /></td>}{mixed && <td className="from-key" title={r.from?.join(', ')}>{r.from && (r.from.length > 2 ? <>{r.from[0]}{tr` và ${r.from.length - 1} từ nữa`}</> : r.from.join(', '))}</td>}
        <td className="r strong">{fmt(r.video.views)}</td>{!hideCountry && <><td className="r">{r.channel ? fmt(r.channel.subs) : ''}</td><td className="r">{r.channel ? fmt(r.channel.videoCount) : ''}</td></>}
        <td className="r">{date(r.video.publishedAt)}</td>{!hideCountry && <td className="r">{date(r.channel?.createdAt)}</td>}<td className="r">{dur(r.video.durationSec)}</td>
        <td>{buttons(r)}</td></tr>)}</tbody></table></Sheet>}
    {!side && shown.length > max && <button className="more" onClick={() => setMax(max + 200)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(200, shown.length - max))} video`}</button>}</>}
    {fetch && (rows.length > 0 || fetch.more) && <FetchEnd f={fetch} />}
    {tab === 'video' && !side && <Batch p={picks}>{bulk && <button onClick={() => { bulk.run(heads.map(v => v.id)); picks.done() }}><Icon n={bulk.icon} />{bulk.text}</button>}<button onClick={() => app.save(heads.map(v => ({ kind: 'video', ref: v.id, title: v.title })), query, picks.done)}><Icon n="save" />{tr('Lưu vào ngách')}</button>
      <button onClick={() => app.idea(heads, picks.done)}><Icon n="ytuong" />{tr('Lưu thành ý tưởng')}</button><button onClick={() => excel(mine)}><Icon n="out" />{tr('Xuất Excel')}</button></Batch>}
    {naming && <NameFilter taken={saved.map(s => s.name)} onClose={() => setNaming(false)} onSave={name => app.run(async () => { const l = await call<Saved[]>('saveFilter', name, f); setSaved(l); told(); setPicked(name.trim().replace(/\s+/g, ' ')); setNaming(false); app.toast(tr('Đã lưu bộ lọc.')) })} />}
  </section>
}

function NameFilter({ taken, onClose, onSave }: { taken: string[]; onClose(): void; onSave(name: string): void }) {
  const [name, setName] = useState(''), dup = taken.includes(name.trim().replace(/\s+/g, ' '))
  return <Dialog title={tr('Lưu bộ lọc')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim()) onSave(name) }}>
    <label className="block">{tr('Tên bộ lọc')}<input autoFocus value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder={tr('Ví dụ: Kênh nhỏ, video dài')} /></label>
    <p className="muted">{dup ? tr('Đã có bộ lọc tên này. Lưu sẽ thay bộ lọc cũ.') : tr('App lưu mọi điều kiện đang đặt, trừ nước. Ngày được nhớ theo khoảng cách tới hôm nay, nên "12 tháng qua" luôn là 12 tháng gần nhất.')}</p>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!name.trim()}><Icon n="save" />{dup ? tr('Thay bộ lọc cũ') : tr('Lưu')}</button></div></form></Dialog>
}
