import { useEffect, useState } from 'react'
import { sortRows, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import type { Channel, Query, ScanResult, Video } from '../core/types.ts'
import { Results } from './Results.tsx'
import { call, date, dateTime, Flag, fmt, Icon, Link, useApp } from './lib.tsx'

export function Compare({ result }: { result: { data: ScanResult; query: Query | null } | null }) {
  const app = useApp(), [sort, setSort] = useState<SortKey>('views')
  const list = [...new Set(result?.data.rows.map(r => r.country) ?? [])]
  return <><header className="head"><h1>So nước</h1><p>Đặt kết quả của lần quét gần nhất cạnh nhau. Bạn tự nhận xét nước nào còn chỗ chen chân.</p></header>
    {list.length < 2 ? <div className="empty"><p>Cần kết quả từ ít nhất hai nước. Vào Tìm ngách, chọn thêm nước rồi quét.</p><button className="primary" onClick={() => app.go('tim')}>Mở Tìm ngách</button></div> : <>
      <div className="bar"><label className="inline">Xếp theo<select value={sort} onChange={e => setSort(e.target.value as SortKey)}><option value="views">View</option><option value="subs">Sub</option><option value="published">Ngày đăng</option><option value="created">Ngày tạo kênh</option></select></label><p className="source-note">Nước là nơi tìm thấy video, không phải nơi ở của người xem.</p></div>
      <div className="columns">{list.map(c => <section key={c}><h2 className="where"><Flag c={c} />{countryName(c)}</h2>{result!.query && <p className="muted">Từ khóa: {result!.query.terms[c]}</p>}
        <ol>{sortRows(result!.data.rows.filter(r => r.country === c), sort).slice(0, 25).map(r => <li key={r.video.id}>
          <Link href={`https://www.youtube.com/watch?v=${r.video.id}`} className="title">{r.video.title}</Link>
          <button className="chan" onClick={() => app.openChannel(r.video.channelId)}>{r.video.channelTitle}</button>
          <dl><div><dt>View</dt><dd>{fmt(r.video.views)}</dd></div><div><dt>Sub</dt><dd>{r.channel ? fmt(r.channel.subs) : ''}</dd></div><div><dt>Đăng</dt><dd>{date(r.video.publishedAt)}</dd></div><div><dt>Tạo kênh</dt><dd>{date(r.channel?.createdAt)}</dd></div></dl>
          <button onClick={() => app.save({ kind: 'video', ref: r.video.id, title: r.video.title }, result!.query)} className="soft"><Icon n="save" />Lưu</button></li>)}</ol></section>)}</div></>}</>
}

export function ChannelPage({ target }: { target: { id: string; seq: number } | null }) {
  const app = useApp(), [link, setLink] = useState(''), [busy, setBusy] = useState(false), [hide, setHide] = useState(true)
  const [d, setD] = useState<{ channel: Channel; videos: Video[]; seq: number } | null>(null)
  async function load(l: string) { setBusy(true); await app.run(async () => { const p = await call<{ channel: Channel; videos: Video[] }>('profile', l); setD(o => ({ ...p, seq: (o?.seq ?? 0) + 1 })) }); setBusy(false); app.reload() }
  useEffect(() => { if (target) { setLink(''); setD(null); void load(target.id) } }, [target])
  const c = d?.channel, vids = d?.videos.filter(v => !hide || v.durationSec > 180) ?? []
  return <><header className="head"><h1>Soi kênh</h1><p>Xem các video dài gần nhất để tự nhận ra lịch đăng, kiểu tiêu đề và video nổi trội.</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (link.trim() && !busy) void load(link) }}><input aria-label="Link kênh" value={link} onChange={e => setLink(e.target.value)} placeholder="Dán link kênh hoặc link một video của kênh" /><button className="primary" disabled={!link.trim() || busy}><Icon n="kenh" />{busy ? 'Đang đọc…' : 'Soi kênh'}</button></form>
    {busy && !d && <p className="empty">Đang đọc kênh…</p>}
    {c && <><section className="profile">{c.thumb && <img src={c.thumb} alt="" />}<div><h2><Link href={`https://www.youtube.com/channel/${c.id}`}>{c.title}</Link></h2><p className="muted">{c.handle}</p></div>
      <dl><div><dt>Sub</dt><dd>{fmt(c.subs)}</dd></div><div><dt>Tổng view</dt><dd>{fmt(c.totalViews)}</dd></div><div><dt>Số video</dt><dd>{fmt(c.videoCount)}</dd></div><div><dt>Tạo kênh</dt><dd>{date(c.createdAt)}</dd></div></dl>
      <button onClick={() => app.save({ kind: 'channel', ref: c.id, title: c.title })} className="soft"><Icon n="save" />Lưu kênh</button><button className="soft" aria-pressed={app.follows.includes(c.id)} onClick={() => app.follow(c.id, c.title)}><Icon n={app.follows.includes(c.id) ? 'check' : 'theodoi'} />{app.follows.includes(c.id) ? 'Đang theo dõi' : 'Theo dõi kênh'}</button></section>
      <div className="bar"><label className="inline"><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} />Ẩn video từ 3 phút trở xuống</label><p className="source-note">{app.boot.sample ? 'Số liệu mẫu' : 'Số liệu từ YouTube'}, lấy lúc {dateTime(c.fetchedAt)}.</p></div>
      <Results key={d!.seq} hideCountry rows={vids.map(video => ({ country: '', video, channel: c }))} /></>}</>
}

export function Locked() {
  return <><header className="head"><h1>Chấm điểm tự động</h1><p>Phần này đang khóa.</p></header><article className="prose">
    <p>Chính sách API của YouTube không cho app tự tạo chỉ số mới từ dữ liệu của họ. Vì vậy app không tính view mỗi ngày, điểm bùng nổ, khả năng bật kiếm tiền hay doanh thu từ số của YouTube.</p>
    <p>Từ ngày 1/6/2026, bên đã qua kiểm duyệt có thể xin phép tạo chỉ số riêng cho mục đích phân tích. Google có thể không duyệt app cá nhân.</p>
    <h2>Nếu bạn muốn xin phép</h2><ol><li>Đọc phần chỉ số tự tạo và lưu dữ liệu trong chính sách.</li><li>Gửi đơn kiểm duyệt và mô tả đúng cách bạn dùng app.</li><li>Khi được duyệt, phần chấm điểm mới được thiết kế theo đúng phạm vi Google cho phép.</li></ol>
    <p><Link href="https://developers.google.com/youtube/terms/developer-policies">Đọc chính sách dành cho nhà phát triển</Link></p>
    <p><Link href="https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits">Xem cách gửi đơn kiểm duyệt</Link></p>
    <p>Trong lúc chờ, bạn chấm tay bằng checklist trong từng ngách đã lưu.</p></article></>
}
