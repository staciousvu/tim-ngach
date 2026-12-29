import { useEffect, useState } from 'react'
import { sortRows, type SortKey } from '../core/filters.ts'
import { countryName } from '../core/places.ts'
import type { Channel, Query, ScanResult, Video } from '../core/types.ts'
import { Results } from './Results.tsx'
import { type Boot, call, date, dateTime, fmt, Link, useApp } from './lib.tsx'

export function Compare({ result }: { result: { data: ScanResult; query: Query | null } | null }) {
  const app = useApp(), [sort, setSort] = useState<SortKey>('views')
  const list = [...new Set(result?.data.rows.map(r => r.country) ?? [])]
  return <><header className="head"><h1>So nước</h1><p>Đặt kết quả của lần quét gần nhất cạnh nhau. Bạn tự nhận xét nước nào còn chỗ chen chân.</p></header>
    {list.length < 2 ? <div className="empty"><p>Cần kết quả từ ít nhất hai nước. Vào Tìm ngách, chọn thêm nước rồi quét.</p><button className="primary" onClick={() => app.go('tim')}>Mở Tìm ngách</button></div> : <>
      <div className="bar"><label className="inline">Xếp theo<select value={sort} onChange={e => setSort(e.target.value as SortKey)}><option value="views">View</option><option value="subs">Sub</option><option value="published">Ngày đăng</option><option value="created">Ngày tạo kênh</option></select></label><p className="source-note">Nước là nơi tìm thấy video, không phải nơi ở của người xem.</p></div>
      <div className="columns">{list.map(c => <section key={c}><h2>{countryName(c)}</h2>{result!.query && <p className="muted">Từ khóa: {result!.query.terms[c]}</p>}
        <ol>{sortRows(result!.data.rows.filter(r => r.country === c), sort).slice(0, 25).map(r => <li key={r.video.id}>
          <Link href={`https://www.youtube.com/watch?v=${r.video.id}`} className="title">{r.video.title}</Link>
          <button className="chan" onClick={() => app.openChannel(r.video.channelId)}>{r.video.channelTitle}</button>
          <dl><div><dt>View</dt><dd>{fmt(r.video.views)}</dd></div><div><dt>Sub</dt><dd>{r.channel ? fmt(r.channel.subs) : ''}</dd></div><div><dt>Đăng</dt><dd>{date(r.video.publishedAt)}</dd></div><div><dt>Tạo kênh</dt><dd>{date(r.channel?.createdAt)}</dd></div></dl>
          <button onClick={() => app.save({ kind: 'video', ref: r.video.id, title: r.video.title }, result!.query)}>Lưu</button></li>)}</ol></section>)}</div></>}</>
}

export function ChannelPage({ target }: { target: { id: string; seq: number } | null }) {
  const app = useApp(), [link, setLink] = useState(''), [busy, setBusy] = useState(false), [hide, setHide] = useState(true)
  const [d, setD] = useState<{ channel: Channel; videos: Video[]; seq: number } | null>(null)
  async function load(l: string) { setBusy(true); await app.run(async () => { const p = await call<{ channel: Channel; videos: Video[] }>('profile', l); setD(o => ({ ...p, seq: (o?.seq ?? 0) + 1 })) }); setBusy(false); app.reload() }
  useEffect(() => { if (target) { setLink(''); setD(null); void load(target.id) } }, [target])
  const c = d?.channel, vids = d?.videos.filter(v => !hide || v.durationSec > 180) ?? []
  return <><header className="head"><h1>Soi kênh</h1><p>Xem tối đa 50 video gần nhất để tự nhận ra lịch đăng, kiểu tiêu đề và video nổi trội.</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (link.trim() && !busy) void load(link) }}><input aria-label="Link kênh" value={link} onChange={e => setLink(e.target.value)} placeholder="Dán link kênh hoặc link một video của kênh" /><button className="primary" disabled={!link.trim() || busy}>{busy ? 'Đang đọc…' : 'Soi kênh'}</button></form>
    {busy && !d && <p className="empty">Đang đọc kênh…</p>}
    {c && <><section className="profile">{c.thumb && <img src={c.thumb} alt="" />}<div><h2><Link href={`https://www.youtube.com/channel/${c.id}`}>{c.title}</Link></h2><p className="muted">{c.handle}</p></div>
      <dl><div><dt>Sub</dt><dd>{fmt(c.subs)}</dd></div><div><dt>Tổng view</dt><dd>{fmt(c.totalViews)}</dd></div><div><dt>Số video</dt><dd>{fmt(c.videoCount)}</dd></div><div><dt>Tạo kênh</dt><dd>{date(c.createdAt)}</dd></div></dl>
      <button onClick={() => app.save({ kind: 'channel', ref: c.id, title: c.title })}>Lưu kênh</button></section>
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

function KeyBox({ kind, has }: { kind: 'youtube' | 'claude'; has: boolean }) {
  const app = useApp(), [v, setV] = useState(''), [busy, setBusy] = useState(false)
  const act = async (f: () => Promise<Boot>, msg: string) => { setBusy(true); const b = await app.run(f); setBusy(false); if (b) { setV(''); app.setBoot(b); app.toast(msg) } }
  return has ? <p className="keyed"><span>Đã lưu key, mã hóa trên máy này.</span><button disabled={busy} onClick={() => act(() => call('clearKey', kind), 'Đã xóa key.')}>Xóa key</button></p>
    : <form className="join" onSubmit={e => { e.preventDefault(); if (v.trim()) void act(() => call('setKey', kind, v), 'Đã lưu key.') }}><input type="password" autoComplete="off" aria-label={kind === 'youtube' ? 'API key YouTube' : 'API key Claude'} value={v} onChange={e => setV(e.target.value)} placeholder="Dán API key vào đây" /><button className="primary" disabled={!v.trim() || busy}>{busy ? 'Đang kiểm tra…' : 'Lưu key'}</button></form>
}
export function Settings({ theme, setTheme }: { theme: string; setTheme(t: string): void }) {
  const app = useApp(), b = app.boot, q = b.quota
  return <><header className="head"><h1>Cài đặt</h1></header><div className="settings">
    <section><h2>API key YouTube</h2><p>{b.sample ? 'App đang chạy bằng dữ liệu mẫu. Thêm key miễn phí để quét YouTube thật. Ngách lưu trong bản mẫu không chuyển sang bản thật.' : 'App đang quét YouTube thật. Nếu xóa key, ngách của bạn vẫn còn và hiện lại khi thêm key.'}</p><KeyBox kind="youtube" has={!b.sample} />
      <details open={b.sample}><summary>Cách lấy key</summary><ol>
        <li>Mở <Link href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Link>, đăng nhập và tạo một dự án mới.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube Data API v3</Link>, chọn đúng dự án rồi bấm Enable.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/credentials">Credentials</Link>, bấm Create credentials, chọn API key.</li>
        <li>Nên giới hạn key chỉ dùng cho YouTube Data API v3, rồi dán key vào ô trên.</li></ol></details></section>
    <section><h2>Hạn mức hôm nay</h2><dl className="quota"><div><dt>Lượt tìm đã dùng</dt><dd>{fmt(q.searches)}/{fmt(q.searchLimit)}</dd></div><div><dt>Đơn vị đọc dữ liệu đã dùng</dt><dd>{fmt(q.units)}/{fmt(q.unitLimit)}</dd></div><div><dt>Đặt lại lúc</dt><dd>{dateTime(q.resetsAt)}</dd></div></dl><p className="muted">App chỉ đếm lượt do app dùng, tính theo hạn mức mặc định của YouTube.</p></section>
    <section><h2>Theo dõi hằng ngày</h2><label className="inline"><input type="checkbox" checked={b.background} onChange={e => { const on = e.target.checked; void app.run(async () => app.setBoot(await call('setBackground', on))) }} />Khởi động cùng Windows và chạy nền</label><p className="muted">Khi bật, đóng cửa sổ thì app thu về khay hệ thống. Khi tắt, app vẫn cập nhật mỗi ngày một lần lúc bạn mở app.</p></section>
    <section><h2>Góp ý từ Claude</h2><p>Không bắt buộc. App chỉ gửi ghi chú, ý tưởng, nhãn và điểm bạn tự nhập, sau khi cho bạn xem trước. Anthropic tính phí theo lượt dùng; model {b.aiModel} giá $4 mỗi triệu token gửi đi và $20 mỗi triệu token trả về (giá tháng 12/2026), và cần lưu dữ liệu 30 ngày phía Anthropic.</p><KeyBox kind="claude" has={b.hasClaude} />{!b.hasClaude && <p><Link href="https://platform.claude.com/settings/keys">Tạo key trong Claude Console</Link></p>}</section>
    <section><h2>Giao diện</h2><div className="tabs" role="group" aria-label="Giao diện">{[['auto', 'Theo Windows'], ['light', 'Sáng'], ['dark', 'Tối']].map(([k, t]) => <button key={k} aria-pressed={theme === k} onClick={() => setTheme(k!)}>{t}</button>)}</div></section>
    <section><h2>Dữ liệu và quyền riêng tư</h2><p>App dùng YouTube API Services. Khi dùng app, bạn đồng ý với <Link href="https://www.youtube.com/t/terms">Điều khoản dịch vụ của YouTube</Link>; Google xử lý dữ liệu theo <Link href="https://policies.google.com/privacy">Chính sách quyền riêng tư của Google</Link>.</p><p>Key, ghi chú và kết quả nằm trên máy này. Từ khóa được gửi tới YouTube khi bạn quét. App không thu thập thông tin nào khác. Số liệu YouTube tự xóa sau 30 ngày nếu không được cập nhật.</p><p className="muted">Phiên bản {b.version}. App không thuộc YouTube hay Google.</p></section>
  </div></>
}
