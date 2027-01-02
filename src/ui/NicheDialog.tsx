import { useState } from 'react'
import { COUNTRIES } from '../core/places.ts'
import { call, Dialog, Icon, Nation, Switch, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Biến một cụm hay cả rổ thành ngách đã lưu. Từ đứng đầu là từ dùng để quét ngách. */
export function NicheDialog({ name, words, country, basket, channel, onClose, done }: { /** Kênh làm mẫu, lưu luôn vào ngách. */ channel?: { id: string; title: string }; name: string; words: string[]; country: string; /** Làm từ cả rổ, xong thì rổ trống lại. */ basket?: boolean; onClose(): void; /** Chạy khi vừa tạo và cả khi hoàn tác. */ done?(): void }) {
  const app = useApp(), [text, setText] = useState(name), [where, setWhere] = useState(country), [off, setOff] = useState<ReadonlySet<string>>(new Set()), [scan, setScan] = useState(true), [busy, setBusy] = useState(false), mine = words.filter(w => !off.has(w))
  const save = async () => {
    setBusy(true); const r = await app.run(() => call<{ id: number; queued: number; undo: number }>('nicheFrom', { name: text, words: mine, country: where, scan, basket, channel: channel?.id })); setBusy(false); if (!r) return
    onClose(); done?.(); app.reload(true); app.undo(r.queued ? tr`Đã tạo ngách "${text.trim()}" và xếp ${r.queued} từ vào Danh sách chờ.` : tr`Đã tạo ngách "${text.trim()}".`, r.undo, tr('Đã bỏ ngách vừa tạo.'), done); app.mew(tr('Có ngách mới rồi, giỏi quá!'))
  }
  return <Dialog title={tr('Biến thành ngách')} wide onClose={onClose}><form onSubmit={e => { e.preventDefault(); void save() }}>
    <div className="filters"><label className="grow">{tr('Tên ngách')}<input value={text} maxLength={100} autoFocus placeholder={tr('Ví dụ: Thành phố mất tích')} onChange={e => setText(e.target.value)} /></label><label>{tr('Nước')}<select value={where} onChange={e => setWhere(e.target.value)}><option value="">{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select></label></div>
    <fieldset className="wordpick"><legend>{tr`Từ khóa của ngách (${mine.length} trong ${words.length})`}</legend>{words.map(w => <label key={w}><input type="checkbox" checked={!off.has(w)} onChange={() => setOff(s => { const n = new Set(s); if (!n.delete(w)) n.add(w); return n })} /><span>{w}</span></label>)}</fieldset>
    {channel && <p className="muted">{tr`Kênh ${channel.title} được lưu vào ngách làm mẫu.`}</p>}
    <Switch on={scan} set={setScan}><span>{tr('Quét luôn các từ này')}<small>{tr('Xếp vào Danh sách chờ, xong thì mở Ngách đã lưu để xem.')}</small></span></Switch>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary" disabled={busy || !text.trim() || !mine.length}><Icon n="luu" />{tr('Tạo ngách')}</button></div></form></Dialog>
}
