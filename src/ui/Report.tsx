import { useEffect, useState } from 'react'
import { issueUrl } from '../core/report.ts'
import { call, Dialog, Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Hộp Báo lỗi: người dùng tả, app kèm tình trạng máy, và người dùng tự gửi. App không có máy chủ nên không tự gửi được. page: tên trang đang mở. */
export function ReportDialog({ page, onClose }: { page: string; onClose(): void }) {
  const app = useApp(), [said, setSaid] = useState(''), [text, setText] = useState(''), [copied, setCopied] = useState('')
  useEffect(() => { let live = true; setCopied(''); void app.run(async () => { const t = await call<string>('report', said, { page, size: `${innerWidth}×${innerHeight}`, zoom: Math.round(devicePixelRatio * 100) }); if (live) setText(t) }); return () => { live = false } }, [said])
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied(tr('Đã sao chép. Dán vào tin nhắn gửi cho người làm app.')), () => setCopied(tr('Không sao chép được. Bấm vào app rồi thử lại.')))
  return <Dialog title={tr('Báo lỗi hoặc góp ý')} onClose={onClose}>
    <label className="block">{tr('Chuyện gì xảy ra? Bạn đang làm gì lúc đó?')}<textarea autoFocus rows={4} maxLength={5000} value={said} onChange={e => setSaid(e.target.value)} placeholder={tr('Ví dụ: bấm Quét xong thì đứng yên, không hiện kết quả.')} /></label>
    <details className="sending"><summary>{tr('Xem nội dung sẽ gửi')}</summary><pre>{text}</pre></details>
    <p className="muted">{tr('App kèm số bản, trang đang mở và các lỗi gần đây để dễ tìm ra chỗ hỏng. Tên tài khoản Windows, email và API key được che đi, nhưng bạn nên đọc lại trước khi gửi.')}</p>
    <p className="muted">{tr('App không tự gửi đi đâu. Sao chép rồi nhắn cho người đã chia sẻ app cho bạn, hoặc đăng lên GitHub. GitHub là trang công khai và cần tài khoản.')}</p>
    <p className="done" aria-live="polite">{copied}</p>
    <div className="acts"><button onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button disabled={!said.trim()} onClick={() => app.web(issueUrl(said, text))}><Icon n="open" />{tr('Đăng lên GitHub')}</button><button className="primary" disabled={!said.trim()} onClick={copy}><Icon n="chep" />{tr('Sao chép')}</button></div></Dialog>
}
