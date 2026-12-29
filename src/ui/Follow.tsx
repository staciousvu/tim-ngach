import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChannelRow } from '../core/filters.ts'
import type { Feed } from '../core/types.ts'
import { Channels, type ChannelView } from './Channels.tsx'
import { call, dateTime, fmt, Icon, useApp, useVisible } from './lib.tsx'
import { Results } from './Results.tsx'

const DAY = 86_400_000
export function Follow({ on }: { on: boolean }) {
  const app = useApp(), [feed, setFeed] = useState<Feed | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [link, setLink] = useState(''), [adding, setAdding] = useState(false)
  const [tab, setTab] = useState<'video' | 'kenh'>('video'), [days, setDays] = useState(30), [only, setOnly] = useState(false), seen = useVisible(), [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['subs', true] }), turn = useRef(0)
  const ids = app.follows, key = ids.join(), last = useRef<{ key: string; at: number; changed: number } | null>(null)
  async function load(fresh = false) {
    // Tải lại ngầm thì không đổi gì trên trang, để menu đang mở không bị đóng.
    const t = ++turn.current, quiet = !fresh && last.current?.key === key; last.current = { key, at: Date.now(), changed: app.changed }; if (!quiet) setBusy(true); setError('')
    try { const f = await call<Feed>('feed', fresh, true); if (t === turn.current) setFeed(f); app.readUnseen() } catch (e) { if (t === turn.current) { setError((e as Error).message); last.current = null } }
    if (t === turn.current) setBusy(false)
  }
  useEffect(() => { if (on && seen && ids.length && (last.current?.key !== key || last.current.changed !== app.changed || Date.now() - last.current.at > DAY / 24)) void load() }, [on, seen, key, app.changed])
  const mine = new Set(ids), since = new Date(Date.now() - days * DAY).toISOString()
  const all = useMemo(() => feed?.rows.filter(r => mine.has(r.video.channelId)) ?? [], [feed, key]), news = all.filter(r => r.fresh).length, pick = only && news > 0
  const rows = useMemo(() => all.filter(r => pick ? r.fresh : r.video.publishedAt >= since), [all, days, pick])
  const list = useMemo<ChannelRow[]>(() => feed?.channels.filter(c => mine.has(c.id)).map(channel => ({ channel, countries: [] })) ?? [], [feed, key]), gone = feed?.gone.filter(i => mine.has(i)) ?? []
  const add = () => { setAdding(true); void app.run(async () => { const r = await call<{ title: string; had: boolean; follows: string[] }>('followLink', link); app.setFollows(r.follows); setLink(''); app.toast(r.had ? `Bạn đang theo dõi ${r.title} rồi.` : `Đã theo dõi ${r.title}.`) }).then(() => setAdding(false)) }
  return <><header className="head"><h1>Kênh theo dõi</h1><p>Video dài mới của các kênh bạn chọn. Không dùng lượt tìm.</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (link.trim() && !adding) add() }}><input aria-label="Link kênh cần theo dõi" value={link} onChange={e => setLink(e.target.value)} placeholder="Dán link kênh hoặc link một video của kênh" /><button className="primary" disabled={!link.trim() || adding}><Icon n="add" />{adding ? 'Đang thêm…' : 'Theo dõi'}</button></form>
    {!ids.length ? <div className="empty"><p>Bạn chưa theo dõi kênh nào.</p><p>Dán link ở trên, hoặc bấm dấu ba chấm cạnh một video hay kênh rồi chọn Theo dõi kênh này.</p><button onClick={() => app.go('kho')}>Tìm kênh trong kho</button></div> : <>
      <div className="tabs" role="group" aria-label="Phần xem"><button aria-pressed={tab === 'video'} onClick={() => setTab('video')}>Video</button><button aria-pressed={tab === 'kenh'} onClick={() => setTab('kenh')}>Kênh đang theo dõi ({fmt(ids.length)})</button></div>
      <div className="bar pick">{tab === 'video' && feed && <button aria-pressed={pick} disabled={!news} onClick={() => setOnly(!pick)}><Icon n="theodoi" />{news ? `Chỉ xem ${fmt(news)} video mới` : 'Chưa có video mới'}</button>}
        {tab === 'video' && !pick && <label className="inline">Đăng trong<select value={days} onChange={e => setDays(+e.target.value)}><option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option><option value={3650}>Mọi lúc</option></select></label>}
        <span className="grow" /><button disabled={busy} onClick={() => void load(true)}><Icon n="refresh" />{busy ? 'Đang lấy…' : 'Cập nhật'}</button></div>
      <p className="source-note">{app.boot.sample ? 'Số liệu mẫu, không phải từ YouTube' : 'Số liệu từ YouTube'}{feed?.fetchedAt ? `, lấy lúc ${dateTime(feed.fetchedAt)}` : ''}. App đọc tối đa 200 video gần nhất của mỗi kênh.{!!feed && ` Mới: thấy sau ${feed.since ? `lần xem trước, ${dateTime(feed.since)}` : 'khi bạn theo dõi kênh'}.`}</p>
      {(error || feed?.error) && <p className="warn">{error || `Chưa cập nhật xong: ${feed!.error}`}</p>}
      {gone.length > 0 && <p className="warn">{fmt(gone.length)} kênh không còn trên YouTube. <button className="text" onClick={() => app.run(async () => { let l = ids; for (const i of gone) l = await call<string[]>('follow', i, false); app.setFollows(l) })}>Bỏ theo dõi các kênh này</button></p>}
      {!feed ? !error && <p className="empty">Đang lấy dữ liệu…</p> : tab === 'kenh' ? <Channels list={list} view={cv} setView={setCv} />
        : rows.length ? <Results rows={rows} noCountry videoOnly sortBy="published" /> : <p className="empty">{busy ? 'Đang lấy dữ liệu…' : 'Các kênh này chưa đăng video dài nào trong khoảng ngày đã chọn. Chọn khoảng dài hơn.'}</p>}</>}</>
}
