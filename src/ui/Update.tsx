import { useState } from 'react'
import type { UpdateStatus } from '../core/update.ts'
import { call, dateTime, Dialog, fmt, Icon, Link, useApp } from './lib.tsx'

const RELEASES = 'https://github.com/staciousvu/tim-ngach/releases/latest'
/** Nút trong menu, chỉ hiện khi bản mới đã tải xong. */
export function UpdateButton({ slim }: { slim: boolean }) {
  const { update: u, askUpdate } = useApp(), text = `Cập nhật lên bản ${u?.version}`
  return u?.state === 'ready' ? <li><button className="primary rise" aria-label={text} title={slim ? text : undefined} onClick={askUpdate}><Icon n="capnhat" /><span className="t">Cập nhật</span><span className="t ver">{u.version}</span></button></li> : null
}
export function UpdateDialog({ u, onClose }: { u: UpdateStatus; onClose(): void }) {
  const app = useApp(), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); const ok = await app.run(() => call<boolean>('updateInstall')); if (ok) return; setBusy(false); onClose(); if (ok === false) app.toast('Chưa cập nhật được. Mở Cài đặt, phần Phiên bản để tải lại.', true) }
  return <Dialog title={`Cập nhật lên bản ${u.version}`} onClose={() => { if (!busy) onClose() }}>
    {u.news.length > 0 && <div className="news" tabIndex={0} role="region" aria-label="Có gì mới">{u.news.map(n => <section key={n.version}><h3>{u.news.length > 1 ? `Có gì mới ở bản ${n.version}` : 'Có gì mới'}</h3><ul>{n.lines.map(l => <li key={l}>{l}</li>)}</ul></section>)}</div>}
    <p>App sẽ đóng, cài bản mới rồi tự mở lại, thường mất khoảng nửa phút. Nếu Windows hỏi có cho phép app này thay đổi máy không, bấm Có (Yes).</p>
    <p className="muted">Ngách, từ khóa, ý tưởng và API key của bạn giữ nguyên. Danh sách chờ đang quét dở sẽ chạy tiếp.</p>
    <div className="acts"><button disabled={busy} onClick={onClose}>Để sau</button><button className="primary" disabled={busy} onClick={go}>{busy ? 'Đang đóng app…' : 'Cập nhật ngay'}</button></div></Dialog>
}
/** Mục Phiên bản trong Cài đặt. */
export function Version({ auto, setAuto }: { auto: boolean; setAuto(v: boolean): void }) {
  const app = useApp(), u = app.update, v = app.boot.version; if (!u) return null
  const busy = u.state === 'checking' || u.state === 'loading', check = () => void app.run(() => call('updateCheck'))
  const say = { off: 'Đây là bản chạy thử nên không tự cập nhật.', idle: 'Chưa kiểm tra bản mới.', checking: 'Đang kiểm tra bản mới…', none: `Chưa có bản nào mới hơn.${u.at ? ` Kiểm tra lúc ${dateTime(u.at)}.` : ''}`, loading: `Đang tải bản ${u.version}: ${fmt(u.percent)}%. Bạn cứ dùng app bình thường.`, ready: `Bản ${u.version} đã tải xong.`, error: u.error ?? '' }[u.state]
  return <section><h2>Phiên bản</h2><p>Bạn đang dùng bản {v}.</p>
    <p className={u.state === 'error' ? 'warn' : 'muted'} role="status">{say}</p>{u.state === 'loading' && <progress max={100} value={u.percent} aria-label="Đang tải bản mới" />}
    {u.state !== 'off' && <><div className="acts">{u.state === 'ready' ? <button className="primary" onClick={app.askUpdate}><Icon n="capnhat" />Cập nhật lên bản {u.version}</button> : <button className="soft" disabled={busy} onClick={check}><Icon n="refresh" />{u.state === 'error' ? 'Thử lại' : 'Kiểm tra bản mới'}</button>}</div>
      {u.state === 'error' && <p className="muted">Nếu vẫn không được, bạn có thể tải file cài từ <Link href={RELEASES}>trang phát hành trên GitHub</Link>.</p>}
      <label className="inline"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} />Tự kiểm tra và tải bản mới</label>
      <p className="muted">App hỏi GitHub vài giờ một lần. Tải xong thì hiện nút Cập nhật trong menu, app chỉ đóng để cài khi bạn bấm.</p></>}</section>
}
