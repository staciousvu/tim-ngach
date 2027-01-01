import { useState } from 'react'
import type { UpdateStatus } from '../core/update.ts'
import { call, dateTime, Dialog, fmt, Icon, Link, useApp } from './lib.tsx'
import { Row, Toggle } from './Row.tsx'
import { lang, tr } from '../core/lang.ts'
import { trx } from './trx.ts'

const RELEASES = 'https://github.com/staciousvu/tim-ngach/releases/latest'
/** Nút trong menu, chỉ hiện khi bản mới đã tải xong. */
export function UpdateButton({ slim }: { slim: boolean }) {
  const { update: u, askUpdate } = useApp(), text = tr`Cập nhật lên bản ${u?.version ?? ''}`
  return u?.state === 'ready' ? <li><button className="primary rise" aria-label={text} title={slim ? text : undefined} onClick={askUpdate}><Icon n="capnhat" /><span className="t">{tr('Cập nhật')}</span><span className="t ver">{u.version}</span></button></li> : null
}
export function UpdateDialog({ u, onClose }: { u: UpdateStatus; onClose(): void }) {
  const app = useApp(), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); const ok = await app.run(() => call<boolean>('updateInstall')); if (ok) return; setBusy(false); onClose(); if (ok === false) app.toast(tr('Chưa cập nhật được. Mở Cài đặt, phần Giới thiệu để tải lại.'), true) }
  return <Dialog title={tr`Cập nhật lên bản ${u.version}`} onClose={() => { if (!busy) onClose() }}>
    {u.news.length > 0 && <div className="news" tabIndex={0} role="region" aria-label={tr('Có gì mới')}>{u.news.map(n => <section key={n.version}><h3>{u.news.length > 1 ? tr`Có gì mới ở bản ${n.version}` : tr('Có gì mới')}</h3><ul>{(lang() === 'en' && n.en.length ? n.en : n.lines).map(l => <li key={l}>{l}</li>)}</ul></section>)}</div>}
    <p>{tr('App sẽ đóng, cài bản mới rồi tự mở lại, thường mất khoảng nửa phút. Nếu Windows hỏi có cho phép app này thay đổi máy không, bấm Có (Yes).')}</p>
    <p className="muted">{tr('Ngách, từ khóa, ý tưởng và API key của bạn giữ nguyên. Danh sách chờ đang quét dở sẽ chạy tiếp.')}</p>
    <div className="acts"><button disabled={busy} onClick={onClose}><Icon n="gio" />{tr('Để sau')}</button><button className="primary" disabled={busy} onClick={go}><Icon n="capnhat" />{busy ? tr('Đang đóng app…') : tr('Cập nhật ngay')}</button></div></Dialog>
}
/** Mục Phiên bản trong Cài đặt. */
export function Version({ auto, setAuto }: { auto: boolean; setAuto(v: boolean): void }) {
  const app = useApp(), u = app.update, v = app.boot.version; if (!u) return null
  const busy = u.state === 'checking' || u.state === 'loading', check = () => void app.run(() => call('updateCheck'))
  const say = { off: tr('Đây là bản chạy thử nên không tự cập nhật.'), idle: tr('Chưa kiểm tra bản mới.'), checking: tr('Đang kiểm tra bản mới…'), none: tr`Chưa có bản nào mới hơn.${u.at ? tr` Kiểm tra lúc ${dateTime(u.at)}.` : ''}`, loading: tr`Đang tải bản ${u.version}: ${fmt(u.percent)}%. Bạn cứ dùng app bình thường.`, ready: tr`Bản ${u.version} đã tải xong.`, error: u.error ?? '' }[u.state]
  return <section><h3>{tr('Phiên bản')}</h3>
    <Row icon="info" title={tr`Bạn đang dùng bản ${v}.`} note={<span className={u.state === 'error' ? 'wrong' : undefined} role="status">{say}</span>} below={u.state === 'loading' ? <progress max={100} value={u.percent} aria-label={tr('Đang tải bản mới')} /> : u.state === 'error' && <p className="muted">{trx`Nếu vẫn không được, bạn có thể tải file cài từ ${<Link href={RELEASES}>{tr('trang phát hành trên GitHub')}</Link>}.`}</p>}>
      {u.state === 'off' ? null : u.state === 'ready' ? <button className="primary" onClick={app.askUpdate}><Icon n="capnhat" />{tr`Cập nhật lên bản ${u.version}`}</button> : <button disabled={busy} onClick={check}><Icon n="refresh" />{u.state === 'error' ? tr('Thử lại') : tr('Kiểm tra bản mới')}</button>}</Row>
    {u.state !== 'off' && <Toggle icon="capnhat" title={tr('Tự kiểm tra và tải bản mới')} note={tr('App hỏi GitHub vài giờ một lần. Tải xong thì hiện nút Cập nhật trong menu, app chỉ đóng để cài khi bạn bấm.')} on={auto} set={setAuto} />}</section>
}
