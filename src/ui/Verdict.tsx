import { useEffect, useState } from 'react'
import { type Note, type Notes, type Say, SAYS } from '../core/channel.ts'
import { call, Icon, type IconName, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { tr } from '../core/lang.ts'

const ICON: Record<Say, IconName> = { hoc: 'check', xem: 'gio', bo: 'clear' }, ALL = Object.keys(SAYS) as Say[]
type Patch = { mark?: number | null; say?: Say | null; why?: string }
/** Ghi kết luận hoặc mốc view của một kênh. Đổi kết luận thì có nút Hoàn tác. */
export function useVerdict() {
  const app = useApp()
  return async (id: string, title: string, p: Patch) => {
    const r = await app.run(() => call<{ notes: Notes; undo: number }>('chanNote', id, p)); if (!r) return; app.setVerdicts(r.notes)
    if ('say' in p) app.undo(p.say ? tr`Đã ghi "${tr(SAYS[p.say])}" cho ${title}.` : tr`Đã xóa kết luận về ${title}.`, r.undo, tr('Đã lấy lại kết luận cũ.'), () => app.run(async () => app.setVerdicts(await call('chanNotes'))))
  }
}
/** Kết luận của bạn về một kênh, hiện ở mọi chỗ có kênh này. Chưa kết luận thì không hiện gì. */
export function Said({ id }: { id: string }) {
  const n = useApp().verdicts[id]; return n?.say ? <span className="saychip" data-say={n.say} title={n.why || tr('Kết luận của bạn về kênh này')}><Icon n={ICON[n.say]} />{tr(SAYS[n.say])}</span> : null
}
/** Ba lựa chọn và một dòng lý do. */
export function Verdict({ id, title }: { id: string; title: string }) {
  const note: Note | undefined = useApp().verdicts[id], put = useVerdict(), [why, setWhy] = useState(note?.why ?? ''); useEffect(() => setWhy(note?.why ?? ''), [id, note?.why])
  const keep = () => { if (note?.say && why.trim() !== (note.why ?? '')) void put(id, title, { why }) }
  return <div className="verdicts" role="group" aria-label={tr('Kết luận của bạn')}><b>{tr('Kết luận của bạn')}</b><div className="saywhat">{ALL.map(k => <button key={k} type="button" data-say={k} aria-pressed={note?.say === k} onClick={() => void put(id, title, { say: note?.say === k ? null : k, ...(note?.say !== k && { why }) })}><Icon n={ICON[k]} />{tr(SAYS[k])}</button>)}</div>
    {note?.say ? <input aria-label={tr('Lý do')} value={why} maxLength={300} placeholder={tr('Vì sao? Ghi một câu để sau này khỏi soi lại')} onChange={e => setWhy(e.target.value)} onBlur={keep} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /> : <span className="muted">{tr('Chọn một mục, app nhắc lại ở mọi chỗ có kênh này.')}</span>}</div>
}
/** Như trên nhưng gọn trong một nút, cho bảng nhiều kênh. */
export function VerdictMenu({ id, title }: { id: string; title: string }) {
  const say = useApp().verdicts[id]?.say, put = useVerdict()
  return <div className="verdictcell"><Said id={id} /><Menu label={tr`Kết luận về ${title}`} items={[...ALL.filter(k => k !== say).map(k => ({ icon: ICON[k], text: tr(SAYS[k]), run: () => void put(id, title, { say: k }) })), ...(say ? [{ icon: 'del' as const, text: tr('Xóa kết luận'), run: () => void put(id, title, { say: null }) }] : [])]} /></div>
}
