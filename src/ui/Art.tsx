import { useState } from 'react'
import type { Version } from '../core/assistant.ts'
import { RATIO, type Shape } from '../core/draw.ts'
import { Enlarge } from './Cover.tsx'
import { call, Icon, money } from './lib.tsx'
import { useShot } from './Papers.tsx'
import { tr } from '../core/lang.ts'

/** Ảnh ngang được rộng hơn, để tấm nào cũng cao vừa một màn hình nhỏ. */
const WIDE: Record<Shape, number> = { ngang: 560, vuong: 400, doc: 300 }
const frame = (shape: Shape) => ({ aspectRatio: RATIO[shape], width: `min(100%, ${WIDE[shape]}px)` })
/** Chỗ trống đúng khổ ảnh trong lúc chờ AI vẽ, để vẽ xong không có gì nhảy vị trí. */
export const Canvas = ({ shape }: { shape: Shape }) => <div className="canvas" style={frame(shape)} aria-hidden="true"><Icon n="anh" /></div>
/** Ảnh AI đã vẽ: bấm để xem lớn, tải về, sao chép, hoặc lấy làm ảnh gốc để sửa tiếp. */
export function Picture({ art, shape, ask, edit }: { art: NonNullable<Version['art']>; shape: Shape; ask: string; edit(): void }) {
  const src = useShot(art.id, 'anh'), [big, setBig] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState<{ text: string; bad?: boolean; folder?: boolean } | null>(null)
  if (art.id === undefined) return <p className="muted">{tr('Ảnh này không nằm trong bản sao lưu nên không còn nữa.')}</p>
  const doIt = async (f: () => Promise<typeof note>) => { setBusy(true); try { setNote(await f()) } catch (e) { setNote({ text: (e as Error).message, bad: true }) } setBusy(false) }
  const save = () => void doIt(async () => { const f = await call<{ name: string; dir: string | null }>('artSave', art.id); return { text: f.dir ? tr`Đã tải vào ${f.dir}: ${f.name}` : tr`Đã tải vào Ảnh\\Creator Manager: ${f.name}`, folder: true } })
  const copy = () => void doIt(async () => { await call('artCopy', art.id); return { text: tr('Đã sao chép ảnh. Bấm Ctrl+V để dán vào Canva, Photoshop hoặc tin nhắn.') } })
  const acts = <><button type="button" disabled={busy} onClick={save}><Icon n="capnhat" />{tr('Tải ảnh')}</button><button type="button" disabled={busy} onClick={copy}><Icon n="chep" />{tr('Sao chép ảnh')}</button><button type="button" onClick={() => { setBig(false); edit() }}><Icon n="sua" />{tr('Sửa ảnh này')}</button></>
  const told = note && <p className={note.bad ? 'wrong' : 'muted'} role={note.bad ? 'alert' : 'status'}>{note.text}{note.folder && <> <button type="button" className="text" onClick={() => void doIt(async () => { await call('coverShow'); return null })}>{tr('Mở thư mục')}</button></>}</p>
  return <div className="art">{src ? <button type="button" className="canvas" style={frame(shape)} aria-label={tr`Xem lớn ảnh: ${ask}`} title={tr('Bấm để xem lớn')} onClick={() => { setNote(null); setBig(true) }}><img src={src} alt={ask} /></button> : <Canvas shape={shape} />}
    <div className="art-acts">{acts}<small className="muted">{tr`Tấm này hết khoảng ${money(art.usd)}.`}</small></div>{!big && told}
    {big && src && <Enlarge src={src} ratio={RATIO[shape]} title={ask} tools={acts} note={told} onClose={() => setBig(false)} />}</div>
}
