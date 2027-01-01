import { type ReactNode, useState } from 'react'
import type { Inside, Parts } from '../core/gift.ts'
import { CHECKLIST } from '../core/review.ts'
import type { Idea, Niche, NicheItem } from '../core/types.ts'
import { call, date, Dialog, fmt, Icon, useApp } from './lib.tsx'
import { Toggle } from './Row.tsx'
import { tr } from '../core/lang.ts'

/** Nơi tải app, để người nhận chưa có app biết chỗ tải. */
const HOME = 'https://github.com/staciousvu/tim-ngach/releases/latest'
/** Gửi một ngách: chọn phần đem theo, lưu ra file, rồi người dùng tự gửi file đó. */
export function SendNiche({ n, items, ideas, onClose }: { n: Niche; items: NicheItem[]; ideas: Idea[]; onClose(): void }) {
  const app = useApp(), me = app.boot.prefs.me.name.trim(), rated = Object.keys(n.ratings).length, { sample } = app.boot, noted = !!(n.notes.trim() || n.ideas.trim()), more = noted || rated > 0 || ideas.length > 0 || (items.length > 0 && !sample) || !!me, [p, setP] = useState<Parts>({ notes: true, ratings: true, ideas: true, items: true, by: true }), [file, setFile] = useState(''), [copied, setCopied] = useState(false)
  const flip = (k: keyof Parts) => (on: boolean) => setP({ ...p, [k]: on })
  const copy = () => app.run(async () => { await navigator.clipboard.writeText(tr`Mình gửi bạn ngách "${n.name}". Mở app Creator Manager, vào Ngách đã lưu, bấm Mở ngách được gửi rồi chọn file này. Chưa có app thì tải ở ${HOME}`); setCopied(true) })
  if (file) return <Dialog title={tr('Đã lưu file, giờ gửi cho bạn của bạn')} onClose={onClose}><p>{tr`File tên là "${file}". Kéo file này vào khung chat hoặc đính kèm vào email.`}</p><p className="muted">{tr('Người nhận mở app, vào Ngách đã lưu và bấm Mở ngách được gửi.')}</p>
    <div className="acts"><button onClick={onClose}><Icon n="check" />{tr('Xong')}</button><button onClick={copy}><Icon n={copied ? 'check' : 'chep'} />{copied ? tr('Đã sao chép') : tr('Sao chép lời nhắn')}</button><button className="primary" onClick={() => app.run(() => call('giftShow'))}><Icon n="folder" />{tr('Mở thư mục')}</button></div></Dialog>
  return <Dialog title={tr`Gửi ngách "${n.name}"`} onClose={onClose}><p>{tr('App ghi ngách ra một file để bạn gửi cho người khác. Tên ngách, nhãn và lần quét đã lưu luôn có trong file.')}{more && tr(' Chọn thêm phần đem theo:')}</p>
    <div className="parts">{noted && <Toggle icon="sua" title={tr('Ghi chú')} note={tr('Có nội dung riêng tư thì tắt đi.')} on={p.notes} set={flip('notes')} />}
      {rated > 0 && <Toggle icon="khoa" title={tr('Điểm bạn tự chấm')} note={tr`Đã chấm ${rated}/${CHECKLIST.length} mục`} on={p.ratings} set={flip('ratings')} />}
      {ideas.length > 0 && <Toggle icon="ytuong" title={tr('Ý tưởng video')} note={tr`${fmt(ideas.length)} ý tưởng, gồm tên và ghi chú. Kịch bản đang viết không gửi kèm.`} on={p.ideas} set={flip('ideas')} />}
      {items.length > 0 && !sample && <Toggle icon="phim" title={tr('Kênh và video mẫu')} note={tr`${fmt(items.length)} mẫu. Chỉ gửi link, app của người nhận tự lấy số mới.`} on={p.items} set={flip('items')} />}
      {me && <Toggle icon="toi" title={tr('Tên của bạn')} note={tr`Người nhận thấy tên "${me}".`} on={p.by} set={flip('by')} />}</div>
    {sample && items.length > 0 && <p className="note">{tr('Bạn đang dùng dữ liệu mẫu nên kênh và video mẫu không gửi kèm được.')}</p>}
    <p className="muted">{tr('Không bao giờ có trong file: API key, số liệu YouTube, phần tính thử thu nhập và góp ý của AI.')}</p>
    <div className="acts"><button onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" onClick={() => app.run(async () => { const f = await call<string | null>('giftSend', n.id, p); if (f) setFile(f) })}><Icon n="save" />{tr('Lưu file để gửi')}</button></div></Dialog>
}
/** Mở ngách được gửi: chọn file, xem trước, rồi thêm. box: hộp xem trước, đặt ở đâu trong trang cũng được. added: việc làm khi vừa thêm xong. */
export function useGift(added: (id: number) => unknown): { receive(): void; box: ReactNode } {
  const app = useApp(), [g, setG] = useState<Inside | null>(null)
  const receive = () => void app.run(async () => { const x = await call<Inside | null>('giftPick'); if (x) setG(x) })
  const accept = () => app.run(async () => { const r = await call<{ id: number; name: string; undo: number }>('giftPut'); await added(r.id); app.undo(tr`Đã thêm ngách "${r.name}".`, r.undo, tr('Đã bỏ ngách vừa thêm.')) }).then(() => setG(null))
  return { receive, box: g && <OpenNiche g={g} onClose={() => setG(null)} onAdd={() => void accept()} /> }
}
/** Xem trước một ngách được gửi rồi mới thêm. */
function OpenNiche({ g, onClose, onAdd }: { g: Inside; onClose(): void; onAdd(): void }) {
  const app = useApp(), { sample } = app.boot, [busy, setBusy] = useState(false)
  const has = [g.scan && tr('lần quét đã lưu'), g.videos > 0 && tr`${fmt(g.videos)} video mẫu`, g.channels > 0 && tr`${fmt(g.channels)} kênh mẫu`, g.ideas > 0 && tr`${fmt(g.ideas)} ý tưởng`, g.notes && tr('ghi chú'), g.ratings > 0 && tr`điểm tự chấm ${g.ratings}/${CHECKLIST.length} mục`].filter(Boolean)
  return <Dialog title={tr`Thêm ngách "${g.name}"?`} onClose={onClose}><p className="muted">{g.by ? g.at ? tr`${g.by} gửi, lưu ngày ${date(g.at)}.` : tr`${g.by} gửi.` : g.at ? tr`File lưu ngày ${date(g.at)}.` : ''}</p>
    <p>{has.length ? tr`Trong file có: ${has.join(', ')}.` : tr('Trong file chỉ có tên ngách và nhãn.')}</p>{g.ratings > 0 && <p className="muted">{tr('Điểm là của người gửi, bạn sửa lại theo ý mình được.')}</p>}
    {sample && <p className="note">{tr('Bạn đang dùng dữ liệu mẫu. Ngách thêm lúc này sẽ không chuyển sang bản thật, nên hãy thêm key YouTube trước rồi mở lại file.')}</p>}
    <p className="muted">{tr('Thêm thành một ngách mới, các ngách đang có giữ nguyên.')}</p>
    <div className="acts"><button onClick={onClose}><Icon n="clear" />{tr('Không thêm')}</button>{sample && <button onClick={() => { onClose(); app.go('caidat', 'key', 'youtube') }}><Icon n="chiakhoa" />{tr('Thêm key YouTube')}</button>}<button className={sample ? undefined : 'primary'} disabled={busy} onClick={() => { setBusy(true); onAdd() }}><Icon n="add" />{tr('Thêm ngách')}</button></div></Dialog>
}
