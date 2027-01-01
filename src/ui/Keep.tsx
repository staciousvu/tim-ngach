import { useEffect, useMemo, useState } from 'react'
import { titleOf, type Turn } from '../core/assistant.ts'
import { phrases, pieces } from '../core/pieces.ts'
import { plainOf } from '../core/rich.ts'
import type { Niche } from '../core/types.ts'
import { call, Dialog, Icon, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { tr } from '../core/lang.ts'

type What = 'ytuong' | 'ghichu' | 'tukhoa'
/** Lưu câu trả lời vào đúng chỗ trong app, để không phải chép tay. */
export function Keep({ c }: { c: Turn }) {
  const [what, setWhat] = useState<What | null>(null), close = () => setWhat(null)
  return <><Menu bare icon="save" label={tr('Lưu câu trả lời vào app')} items={[{ icon: 'ytuong', text: tr('Lưu thành ý tưởng video'), run: () => setWhat('ytuong') }, { icon: 'luu', text: tr('Thêm vào ghi chú của ngách'), run: () => setWhat('ghichu') }, { icon: 'tim', text: tr('Đưa cụm từ sang Tìm ngách'), run: () => setWhat('tukhoa') }]} />
    {what === 'ytuong' && <ToIdeas c={c} onClose={close} />}{what === 'ghichu' && <ToNote c={c} onClose={close} />}{what === 'tukhoa' && <ToSearch c={c} onClose={close} />}</>
}
/** Các ngách đang có, và ngách mà câu hỏi này nói tới để chọn sẵn. */
function useNiches(c: Turn) {
  const app = useApp(), [list, setList] = useState<Niche[] | null>(null), [pick, setPick] = useState('')
  useEffect(() => { void app.run(async () => { const l = await call<Niche[]>('niches'), told = c.refs?.find(r => r.kind === 'ngach')?.id, read = c.read?.filter(r => r.kind === 'ngach').map(r => r.title) ?? []; setList(l); setPick(String(l.find(n => n.id === told)?.id ?? (read.length === 1 ? l.find(n => n.name === read[0])?.id : undefined) ?? '')) }) }, [])
  return { list, pick, setPick }
}
function ToIdeas({ c, onClose }: { c: Turn; onClose(): void }) {
  const app = useApp(), { list, pick, setPick } = useNiches(c), found = useMemo(() => pieces(c.say), [c.say]), many = found.length > 0
  const [rows, setRows] = useState(() => (many ? found : [{ title: titleOf(c.ask).replace(/^@/, ''), notes: plainOf(c.say) }]).map(p => ({ ...p, on: true }))), bend = (i: number, p: Partial<typeof rows[number]>) => setRows(l => l.map((r, n) => n === i ? { ...r, ...p } : r)), chosen = rows.filter(r => r.on && r.title.trim())
  const ok = () => app.run(async () => {
    const { ids, undo } = await call<{ ids: number[]; undo: number }>('addIdeas', chosen.map(({ title, notes }) => ({ title, notes })), pick ? +pick : null); onClose(); app.reload(true)
    if (!ids.length) app.toast(tr('Các ý tưởng này đã có trong Ý tưởng video.')); else app.undo(ids.length === 1 && chosen.length === 1 ? tr`Đã lưu ý tưởng "${chosen[0]!.title.trim()}".` : tr`Đã lưu ${ids.length} ý tưởng vào Ý tưởng video.`, undo, tr('Đã bỏ các ý tưởng vừa lưu.'))
  })
  return <Dialog title={tr('Lưu thành ý tưởng')} wide onClose={onClose}><form className="tokeep" onSubmit={e => { e.preventDefault(); if (chosen.length) void ok() }}><p className="muted">{many ? tr`App tách câu trả lời thành ${rows.length} ý. Bỏ dấu những ý bạn không cần, sửa tên nếu muốn.` : tr('Cả câu trả lời được lưu vào phần ghi chú của ý tưởng.')}</p>
    {many ? <ul className="pieces">{rows.map((r, i) => <li key={i}><input type="checkbox" checked={r.on} aria-label={tr`Lưu ý ${i + 1}`} onChange={e => bend(i, { on: e.target.checked })} /><div><input value={r.title} maxLength={200} aria-label={tr`Tên ý ${i + 1}`} disabled={!r.on} onChange={e => bend(i, { title: e.target.value })} />{r.notes && <small>{r.notes}</small>}</div></li>)}</ul>
      : <><label className="block">{tr('Tên ý tưởng')}<input autoFocus value={rows[0]!.title} maxLength={200} onChange={e => bend(0, { title: e.target.value })} /></label><label className="block">{tr('Dàn ý và ghi chú')}<textarea rows={7} value={rows[0]!.notes} onChange={e => bend(0, { notes: e.target.value })} /></label></>}
    <label className="block">{tr('Ngách')}<select value={pick} onChange={e => setPick(e.target.value)}><option value="">{tr('Chưa gắn ngách')}</option>{list?.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!chosen.length}><Icon n="save" />{chosen.length > 1 ? tr`Lưu ${chosen.length} ý tưởng` : tr('Lưu ý tưởng')}</button></div></form></Dialog>
}
function ToNote({ c, onClose }: { c: Turn; onClose(): void }) {
  const app = useApp(), { list, pick, setPick } = useNiches(c), [name, setName] = useState(''), [text, setText] = useState(() => plainOf(c.say)), make = pick === 'moi' || list?.length === 0, ready = !!text.trim() && (make ? !!name.trim() : !!pick)
  const ok = () => app.run(async () => { const n = make ? await call<Niche>('createNiche', name) : list!.find(x => x.id === +pick)!, undo = await call<number>('addNote', n.id, text); onClose(); app.reload(true); app.undo(tr`Đã thêm vào ghi chú của "${n.name}".`, undo, tr`Đã bỏ phần vừa thêm khỏi "${n.name}".`) })
  return <Dialog title={tr('Thêm vào ghi chú của ngách')} wide onClose={onClose}>{list && <form onSubmit={e => { e.preventDefault(); if (ready) void ok() }}>
    {list.length > 0 && <label className="block">{tr('Ngách')}<select autoFocus value={pick} onChange={e => setPick(e.target.value)}><option value="" disabled>{tr('Chọn ngách')}</option>{list.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="moi">{tr('Ngách mới')}</option></select></label>}
    {make && <label className="block">{tr('Tên ngách mới')}<input autoFocus value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>}
    <label className="block">{tr('Nội dung, nối vào cuối ghi chú đang có')}<textarea rows={9} value={text} onChange={e => setText(e.target.value)} /></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!ready}><Icon n="save" />{tr('Thêm vào ghi chú')}</button></div></form>}</Dialog>
}
function ToSearch({ c, onClose }: { c: Turn; onClose(): void }) {
  const app = useApp(), found = useMemo(() => phrases(c.say), [c.say]), [term, setTerm] = useState(found[0] ?? '')
  return <Dialog title={tr('Đưa cụm từ sang Tìm ngách')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (term.trim()) { onClose(); app.fillSearch(term.trim(), '') } }}><p className="muted">{found.length ? tr('Chọn một cụm trong câu trả lời, hoặc tự gõ. App điền sẵn, bạn xem lại nước và ngày rồi mới quét.') : tr('Gõ hoặc dán cụm từ bạn muốn quét. App điền sẵn, bạn xem lại nước và ngày rồi mới quét.')}</p>
    {found.length > 0 && <div className="chips" role="group" aria-label={tr('Cụm từ trong câu trả lời')}>{found.map(t => <button key={t} type="button" aria-pressed={t === term} onClick={() => setTerm(t)}>{t}</button>)}</div>}
    <label className="block">{tr('Cụm từ')}<input autoFocus value={term} maxLength={100} onChange={e => setTerm(e.target.value)} /></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!term.trim()}><Icon n="tim" />{tr('Mở Tìm ngách')}</button></div></form></Dialog>
}
