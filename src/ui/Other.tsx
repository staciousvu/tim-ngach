import { useEffect, useState } from 'react'
import { sortRows, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import type { Channel, Query, ScanResult, Video } from '../core/types.ts'
import { SaveButton, Watched } from './Marks.tsx'
import { ChannelCard } from './Channels.tsx'
import type { Peeks } from './Jump.tsx'
import { Results } from './Results.tsx'
import { usual, Waiting } from './Waiting.tsx'
import { call, date, dateTime, Flag, fmt, Icon, Link, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

export function Compare({ result }: { result: { data: ScanResult; query: Query | null } | null }) {
  const app = useApp(), [sort, setSort] = useState<SortKey>('views')
  const list = [...new Set(result?.data.rows.map(r => r.country) ?? [])]
  return <><header className="head"><h1>{tr('So nước')}</h1><p>{tr('Đặt kết quả của lần quét gần nhất cạnh nhau. Bạn tự nhận xét nước nào còn chỗ chen chân.')}</p></header>
    {list.length < 2 ? <div className="empty"><p>{tr('Cần kết quả từ ít nhất hai nước. Vào Tìm ngách, chọn thêm nước rồi quét.')}</p><button className="primary" onClick={() => app.go('tim')}><Icon n="tim" />{tr('Mở Tìm ngách')}</button></div> : <>
      <div className="bar"><label className="inline">{tr('Xếp theo')}<select value={sort} onChange={e => setSort(e.target.value as SortKey)}><option value="views">{tr('View')}</option><option value="subs">{tr('Sub')}</option><option value="published">{tr('Ngày đăng')}</option><option value="created">{tr('Ngày tạo kênh')}</option></select></label><p className="source-note">{tr('Nước là nơi tìm thấy video, không phải nơi ở của người xem.')}</p></div>
      <div className="columns">{list.map(c => <section key={c}><h2 className="where"><Flag c={c} />{countryName(c)}</h2>{result!.query && <p className="muted">{tr`Từ khóa: ${result!.query.terms[c]}`}</p>}
        <ol>{sortRows(result!.data.rows.filter(r => r.country === c), sort).slice(0, 25).map(r => <li key={r.video.id} className={app.seen.has(r.video.id) ? 'seen' : undefined}>
          <Link href={`https://www.youtube.com/watch?v=${r.video.id}`} className="title">{r.video.title}</Link>
          <button className="chan" onClick={() => app.openChannel(r.video.channelId)}>{r.video.channelTitle}</button>
          <dl><div><dt>{tr('View')}</dt><dd>{fmt(r.video.views)}</dd></div><div><dt>{tr('Sub')}</dt><dd>{r.channel ? fmt(r.channel.subs) : ''}</dd></div><div><dt>{tr('Đăng')}</dt><dd>{date(r.video.publishedAt)}</dd></div><div><dt>{tr('Tạo kênh')}</dt><dd>{date(r.channel?.createdAt)}</dd></div></dl>
          <div className="rowacts"><Watched id={r.video.id} /><SaveButton kind="video" id={r.video.id} title={r.video.title} q={result!.query} className="soft" /></div></li>)}</ol></section>)}</div></>}</>
}

/** Chưa soi kênh nào thì hiện kênh vừa soi và kênh theo dõi, để bấm một cái là mở. */
export function ChannelPage({ target, on }: { target: { id: string; seq: number } | null; on: boolean }) {
  const app = useApp(), [link, setLink] = useState(''), [busy, setBusy] = useState(false), [hide, setHide] = useState(true)
  const [d, setD] = useState<{ channel: Channel; videos: Video[]; seq: number } | null>(null), [near, setNear] = useState<Peeks | null>(null)
  async function load(l: string) { setBusy(true); await app.run(async () => { const p = await call<{ channel: Channel; videos: Video[] }>('profile', l); setD(o => ({ ...p, seq: (o?.seq ?? 0) + 1 })) }); setBusy(false); app.reload() }
  useEffect(() => { if (target) { setLink(''); setD(null); void load(target.id) } }, [target])
  const list = () => app.run(async () => setNear(await call('peeks')))
  useEffect(() => { if (on && !d && !busy) void list() }, [on, d, busy, app.follows, app.changed])
  const c = d?.channel, vids = d?.videos.filter(v => !hide || v.durationSec > 180) ?? []
  return <><header className="head"><h1>{tr('Soi kênh')}</h1><p>{tr('Xem các video dài gần nhất để tự nhận ra lịch đăng, kiểu tiêu đề và video nổi trội.')}</p>{d && <div className="acts"><button onClick={() => { setD(null); setLink('') }}><Icon n="lichsu" />{tr('Kênh vừa soi')}</button></div>}</header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (link.trim() && !busy) void load(link) }}><input aria-label={tr('Link kênh')} value={link} onChange={e => setLink(e.target.value)} placeholder={tr('Dán link kênh hoặc link một video của kênh')} /><button className="primary" disabled={!link.trim() || busy}><Icon n="kenh" />{busy ? tr('Đang đọc…') : tr('Soi kênh')}</button></form>
    {busy && !d && <Waiting text={tr('Đang đọc kênh…')} look={usual()} />}
    {!d && !busy && near && <>{near.peeks.length + near.follows.length === 0 ? <div className="empty"><p>{tr('Dán link kênh ở trên, hoặc bấm vào tên kênh ở bất kỳ danh sách nào.')}</p><p>{tr('Kênh bạn soi sẽ hiện ở đây để mở lại cho nhanh.')}</p></div> : <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}, từ lần gần nhất app đọc kênh đó. Bấm vào tên kênh để lấy số mới.`}</p>}
      {near.peeks.length > 0 && <section className="part" aria-label={tr('Kênh vừa soi')}><div className="part-head"><h2>{tr('Kênh vừa soi')}</h2></div><ul className="chcards">{near.peeks.map(x => <ChannelCard key={x.id} c={x} onDrop={() => void app.run(() => call('dropPeek', x.id)).then(list)} />)}</ul></section>}
      {near.follows.length > 0 && <section className="part" aria-label={tr('Kênh theo dõi')}><div className="part-head"><h2>{tr('Kênh theo dõi')}</h2><span className="grow" /><button className="soft" onClick={() => app.go('theodoi')}>{tr('Mở Kênh theo dõi')}<Icon n="right" /></button></div><ul className="chcards">{near.follows.slice(0, 12).map(x => <ChannelCard key={x.id} c={x} />)}</ul></section>}</>}
    {c && <><section className="profile">{c.thumb && <img src={c.thumb} alt="" />}<div><h2><Link href={`https://www.youtube.com/channel/${c.id}`}>{c.title}</Link></h2><p className="muted">{c.handle}</p></div>
      <dl><div><dt>{tr('Sub')}</dt><dd>{fmt(c.subs)}</dd></div><div><dt>{tr('Tổng view')}</dt><dd>{fmt(c.totalViews)}</dd></div><div><dt>{tr('Số video')}</dt><dd>{fmt(c.videoCount)}</dd></div><div><dt>{tr('Tạo kênh')}</dt><dd>{date(c.createdAt)}</dd></div></dl>
      <SaveButton kind="channel" id={c.id} title={c.title} text={tr('Lưu kênh')} className="soft" /><button className="soft" aria-pressed={app.follows.includes(c.id)} onClick={() => app.follow(c.id, c.title)}><Icon n={app.follows.includes(c.id) ? 'check' : 'theodoi'} />{app.follows.includes(c.id) ? tr('Đang theo dõi') : tr('Theo dõi kênh')}</button></section>
      <div className="bar"><label className="inline"><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} />{tr('Ẩn video từ 3 phút trở xuống')}</label><p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu') : tr('Số liệu từ YouTube')}, lấy lúc ${dateTime(c.fetchedAt)}.`}</p></div>
      <Results key={d!.seq} hideCountry rows={vids.map(video => ({ country: '', video, channel: c }))} /></>}</>
}
