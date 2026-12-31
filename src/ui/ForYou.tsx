import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { type ChannelRow, channelsOf, sortChannels, sortRows } from '../core/filters.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { monthsAgo } from '../core/prefs.ts'
import type { Trend } from '../core/trends.ts'
import type { ForYouPrefs, ScanResult } from '../core/types.ts'
import { suggestions } from '../core/words.ts'
import { CategoryPicker, catName } from './CategoryPicker.tsx'
import { Channels, type ChannelView } from './Channels.tsx'
import { Go, SaveKey, useKeys } from './Keywords.tsx'
import { call, date, dateTime, Flag, fmt, Icon, Link, useApp, Nation } from './lib.tsx'
import { type Fetch, FetchEnd, tell } from './More.tsx'
import { Results, rowActions, VideoCard } from './Results.tsx'
import { Menu } from './Menu.tsx'
import { TranslateTopics } from './Translate.tsx'
import { tr } from '../core/lang.ts'

type Part<T> = { data?: T; error?: string; busy: boolean }
type View = 'tong' | 'tukhoa' | 'video' | 'kenh'
const TITLE: Record<View, string> = { tong: 'Dành cho bạn', tukhoa: 'Từ khóa đang lên', video: 'Video đang nhiều view', kenh: 'Kênh mới nhiều view' }
const HOUR = 3_600_000, MAX = 4
export function ForYou({ on }: { on: boolean }) {
  const app = useApp(), [prefs, setPrefs] = useState<ForYouPrefs | null>(null), [view, setView] = useState<View>('tong'), [choosing, setChoosing] = useState(false), [adding, setAdding] = useState(false)
  const [trends, setTrends] = useState<Part<Trend[]>>({ busy: true }), [scan, setScan] = useState<Part<ScanResult>>({ busy: true }), [seq, setSeq] = useState(0)
  const [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['totalViews', true] }), last = useRef<{ key: string; at: number } | null>(null), { months } = app.boot.prefs.fresh, turn = useRef(0), force = useRef(false)
  const keys = useKeys(on)
  useEffect(() => { void app.run(async () => setPrefs(await call('forYouPrefs'))) }, [])
  /** Dữ liệu mẫu có chữ theo ngôn ngữ của app nên đổi ngôn ngữ thì phải đọc lại; số thật thì không. */
  const about = (p: ForYouPrefs) => JSON.stringify(p) + (app.boot.sample ? app.boot.prefs.lang : '')
  async function load(p: ForYouPrefs, fresh = false) {
    const t = ++turn.current, mine = () => t === turn.current, key = about(p), same = last.current?.key === key
    last.current = { key, at: Date.now() }
    const part = async <T,>(set: (f: (o: Part<T>) => Part<T>) => void, get: () => Promise<T>, done?: () => void) => {
      set(o => ({ data: same ? o.data : undefined, busy: true }))
      try { const data = await get(); if (mine()) { set(() => ({ data, busy: false })); done?.() } }
      catch (e) { if (mine()) { set(o => ({ data: o.data, error: (e as Error).message, busy: false })); last.current = null } }
    }
    await Promise.all([part<Trend[]>(setTrends, async () => p.country === ANY ? [] : call('trends', p.country, fresh)), part<ScanResult>(setScan, () => call('trending', p, fresh), () => setSeq(s => s + 1))])
  }
  /** Thêm trang kết quả tiếp theo vào danh sách đang xem. Đổi nước hay thể loại giữa chừng thì bỏ kết quả này, nó vẫn nằm trong máy. */
  async function more(what: 'video' | 'kenh') {
    const t = turn.current, was = scan.data!; setAdding(true)
    await app.run(async () => {
      const data = await call<ScanResult>('trendingMore', prefs); if (t !== turn.current) return
      setScan({ data, busy: false }); what === 'kenh' ? tell(app, channelsOf(was.rows).length, channelsOf(data.rows).length, data, what) : tell(app, was.rows.length, data.rows.length, data)
    })
    setAdding(false)
  }
  // Mở trang là có sẵn. Quay lại trang trong vòng một giờ thì giữ nguyên những gì đang xem.
  useEffect(() => { if (on && prefs && (force.current || last.current?.key !== about(prefs) || Date.now() - last.current.at > HOUR)) void load(prefs, force.current); force.current = false }, [on, prefs])
  const change = (p: ForYouPrefs) => { setPrefs(p); void app.run(() => call('setForYouPrefs', p)) }
  /** Bỏ chọn thể loại và lấy số mới. Chọn lại thể loại sau đó cũng lấy số mới, nên không mất cách cập nhật từng thể loại. */
  const renew = () => { if (prefs!.topics.length) { force.current = true; change({ ...prefs!, topics: [] }) } else void load(prefs!, true) }
  const open = (v: View) => { if (v === 'kenh') setCv({ f: { after: monthsAgo(months) }, sort: ['totalViews', true] }); setView(v); document.querySelector('main')?.scrollTo(0, 0) }

  const rows = scan.data?.rows ?? [], top = useMemo(() => sortRows(rows, 'views').slice(0, 8), [scan.data]), channels = useMemo(() => channelsOf(rows), [scan.data])
  const fresh = useMemo(() => sortChannels(channels.filter(c => c.channel.createdAt.slice(0, 10) >= monthsAgo(months)), 'totalViews'), [channels, months])
  const tags = useMemo(() => suggestions(rows).filter(s => s.from === 'the').slice(0, 60), [scan.data])
  if (!prefs) return null
  const names = prefs.topics.map(catName), every = !names.length, anywhere = prefs.country === ANY, place = countryName(prefs.country), busy = trends.busy || scan.busy
  const trendTable = (list: Trend[], news: boolean) => <div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th className="r">{tr('Lượt tìm trên Google')}</th><th className="r">{tr('Bắt đầu lên')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
    <tbody>{list.map(t => <tr key={t.text}><td>{t.text}{news && t.news[0] && <span className="why">{t.news[0].title}{t.news[0].source && ` (${t.news[0].source})`}</span>}</td><td className="r strong">{t.traffic}</td><td className="r">{t.at ? dateTime(t.at) : ''}</td><td><div className="rowacts"><Go text={t.text} country={prefs.country} /><SaveKey text={t.text} country={prefs.country} add={keys.add} isSaved={keys.isSaved} /></div></td></tr>)}</tbody></table></div>
  const part = (v: Exclude<View, 'tong'>, p: Part<unknown>, note: string, has: boolean, body: ReactNode, none: ReactNode) => <section className="part" aria-label={tr(TITLE[v])} aria-busy={p.busy}>
    <div className="part-head"><h2>{tr(TITLE[v])}</h2><p className="source-note">{note}</p>{(has || (v === 'kenh' && channels.length > 0)) && <button className="soft" aria-label={tr`Xem tất cả: ${tr(TITLE[v])}`} onClick={() => open(v)}>{tr('Xem tất cả')}<Icon n="right" /></button>}</div>
    {p.error && <p className="warn">{p.error}</p>}{has ? body : p.busy ? <p className="empty">{tr('Đang lấy dữ liệu…')}</p> : !p.error && <div className="empty">{none}</div>}</section>
  const ytNote = `${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}${scan.data?.fetchedAt ? tr`, lấy lúc ${dateTime(scan.data.fetchedAt)}` : ''}.`
  const gNote = app.boot.sample ? tr('Số thật từ Google Trends, không phải từ YouTube.') : tr('Số từ Google Trends, không phải từ YouTube.')
  const fetch = (what: 'video' | 'kenh', note: string): Fetch => ({ what, more: !!scan.data?.more, busy: scan.busy, adding, run: () => void more(what), note }), pages = names.length > 1 ? tr('cho mỗi thể loại') : ''
  const missed = scan.data?.failed[0] && <p className="warn">{tr`Chưa lấy đủ: ${scan.data.failed[0].message}`}</p>
  return <>
    <header className="head">{view !== 'tong' && <button className="back" onClick={() => open('tong')}><Icon n="back" />{tr('Quay lại')}</button>}<h1>{tr(TITLE[view])}</h1><p>{view === 'tong' ? tr('Xu hướng mới, không cần tìm. Nước và thể loại để trống cũng được.') : place}</p>{view === 'tong' && <div className="acts"><button title={tr('Trả lời vài câu để được gợi ý chủ đề')} onClick={app.spark}><Icon n="ytuong" />{tr('Chưa biết làm gì')}</button></div>}</header>
    {view === 'tong' && <><div className="bar pick"><label className="inline">{tr('Nước')}<Flag c={prefs.country} /><select value={prefs.country} onChange={e => change({ ...prefs, country: e.target.value })}><option value={ANY}>{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select></label>
        <label className="inline">{tr('Đăng trong')}<select value={prefs.days} onChange={e => change({ ...prefs, days: +e.target.value })}><option value={7}>{tr('7 ngày')}</option><option value={30}>{tr('30 ngày')}</option></select></label>
        <button onClick={() => setChoosing(true)}><Icon n="filter" />{tr`Thể loại: ${every ? tr('Chưa chọn') : names.length > 2 ? tr`${names.slice(0, 2).join('; ')} và ${names.length - 2} thể loại nữa` : names.join('; ')}`}</button><span className="grow" />
        <button disabled={busy} title={every ? tr('Lấy số mới') : tr('Bỏ chọn thể loại và lấy số mới')} onClick={renew}><Icon n="refresh" />{busy ? tr('Đang lấy…') : tr('Làm mới')}</button></div>
      <TranslateTopics ids={prefs.topics} countries={[prefs.country]} onDone={() => void load(prefs)} />
      {part('tukhoa', trends, gNote, !!trends.data?.length, trendTable(trends.data?.slice(0, 5) ?? [], false), <p>{anywhere ? tr('Google Trends chỉ có số theo từng nước. Chọn một nước để xem từ khóa.') : tr`Google Trends chưa có từ khóa nào cho ${place}.`}</p>)}
      {part('video', scan, tr`Video trên 4 phút đăng trong ${prefs.days} ngày qua, ${every ? tr('thuộc mọi thể loại') : tr('theo thể loại bạn chọn')}. ${ytNote}`, top.length > 0,
        <ul className="cards">{top.map(r => <VideoCard key={r.video.id} r={r} rows={top} buttons={<div className="rowacts"><button onClick={() => app.save({ kind: 'video', ref: r.video.id, title: r.video.title })}><Icon n="save" />{tr('Lưu')}</button><Menu label={tr`Thao tác khác với ${r.video.title}`} items={rowActions(app, r, false, top)} /></div>} />)}</ul>, <p>{tr('Chưa có video nào. Chọn 30 ngày, đổi thể loại hoặc đổi nước.')}</p>)}
      {part('kenh', scan, tr`Kênh tạo trong ${months} tháng qua, tìm thấy qua các video ${every ? tr('nhiều view') : tr('cùng thể loại')}.`, fresh.length > 0,
        <ul className="chcards">{fresh.slice(0, 6).map(c => <ChannelCard key={c.channel.id} c={c} />)}</ul>, <p>{tr`Chưa thấy kênh nào tạo trong ${months} tháng qua. Bấm Xem tất cả để xem mọi kênh, hoặc chọn 30 ngày.`}</p>)}</>}
    {view === 'tukhoa' && <><p className="source-note outside"><b>{gNote}</b> {tr('Đây là từ được tìm trên Google nói chung, thường theo tin tức trong ngày.')}</p>
      {trends.data?.length ? trendTable(trends.data, true) : <p className="empty">{trends.busy ? tr('Đang lấy dữ liệu…') : trends.error ?? tr('Chưa có từ khóa nào.')}</p>}
      <p className="after"><Link href={`https://trends.google.com/trending?geo=${prefs.country}`}>{tr('Xem danh sách đầy đủ trên Google Trends')}</Link></p>
      {tags.length > 0 && <section className="part"><div className="part-head"><h2>{tr('Thẻ của video đang nhiều view')}</h2><p className="source-note">{tr`${app.boot.sample ? tr('Chữ mẫu, không phải từ YouTube.') : tr('Chữ lấy từ thẻ video trên YouTube.')} Bấm để đưa vào ô tìm.`}</p></div><div className="chips">{tags.map(t => <button key={t.text} onClick={() => app.fillSearch(t.text, prefs.country)}>{t.text}</button>)}</div></section>}</>}
    {view === 'video' && <><p className="source-note">{every ? tr('Mọi thể loại') : tr`Thể loại: ${names.join('; ')}`}. {ytNote}</p>{missed}<Results key={seq} rows={rows} gridFirst fetch={fetch('video', tr`Lấy trang kết quả tiếp theo từ YouTube${pages && ` ${pages}`}. Bộ lọc giữ nguyên.`)} /></>}
    {view === 'kenh' && <><p className="source-note">{tr`Đang lọc kênh tạo trong ${months} tháng qua. Bấm Bỏ lọc để xem mọi kênh. ${ytNote}`}</p>{missed}<Channels list={channels} view={cv} setView={setCv} fetch={fetch('kenh', '')} />{channels.length > 0 && <FetchEnd f={fetch('kenh', tr('Lấy thêm video nhiều view từ YouTube, rồi ghi thêm các kênh có trong đó. Bộ lọc giữ nguyên.'))} />}</>}
    {choosing && <CategoryPicker now={prefs.topics} max={MAX} none={tr`Chưa chọn thể loại nào, tối đa ${MAX}. Bấm Áp dụng để xem mọi thể loại.`} onClose={() => setChoosing(false)} onPick={topics => { setChoosing(false); force.current = true; change({ ...prefs, topics }) }} />}
  </>
}
function ChannelCard({ c: { channel: c } }: { c: ChannelRow }) {
  const app = useApp()
  return <li>{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button className="title asbtn" onClick={() => app.openChannel(c.id)} title={tr('Soi kênh này')}>{c.title}</button>
    <p>{tr`${c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`}, ${fmt(c.totalViews)} view`}</p><p>{tr`Tạo ngày ${date(c.createdAt)}`}</p></div><button onClick={() => app.save({ kind: 'channel', ref: c.id, title: c.title })} aria-label={tr`Lưu kênh ${c.title}`} className="soft"><Icon n="save" />{tr('Lưu')}</button></li>
}
