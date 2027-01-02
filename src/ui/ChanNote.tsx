import { useState } from 'react'
import type { Notes } from '../core/channel.ts'
import type { Channel } from '../core/types.ts'
import { call, Dialog, Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Ghi mốc view hoặc lý do theo dõi của một kênh. */
export function useNote() {
  const app = useApp()
  return async (id: string, p: { mark?: number; why?: string }) => { const n = await app.run(() => call<Notes>('chanNote', id, p)); if (n) app.setNotes(n); return !!n }
}
/** Một câu vì sao theo dõi kênh này, để sau này nhìn lại khỏi phải soi lần nữa. */
export function WhyDialog({ c, onClose }: { c: Channel; onClose(): void }) {
  const had = useApp().notes[c.id]?.why ?? '', put = useNote(), [why, setWhy] = useState(had)
  return <Dialog title={tr`Vì sao theo dõi ${c.title}`} onClose={onClose}><form onSubmit={async e => { e.preventDefault(); if (await put(c.id, { why })) onClose() }}><label className="block">{tr('Lý do')}<input autoFocus value={why} maxLength={300} placeholder={tr('Ví dụ: kể chậm mà cuốn, học cách mở đầu')} onChange={e => setWhy(e.target.value)} /></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary" disabled={why.trim() === had}><Icon n="save" />{tr('Lưu')}</button></div></form></Dialog>
}
