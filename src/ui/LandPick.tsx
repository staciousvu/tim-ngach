import { useEffect, useState } from 'react'
import type { Deep } from '../core/landai.ts'
import { groupOf, type Land } from '../core/lands.ts'
import { countryName } from '../core/places.ts'
import type { Niche } from '../core/types.ts'
import { call, Dialog, Flag, Icon, Nation, Switch, useApp } from './lib.tsx'
import type { LandState } from './landstore.ts'
import { tr } from '../core/lang.ts'

/** Hộp chốt nước: ghi lý do, chọn nước dự phòng và những việc app làm luôn. Mọi thứ hoàn tác được một lần. */
export function LandPick({ s, word, land, deep, spare, often, onClose, done }: { s: LandState; word: string; land: Land | null; deep: Deep | null; /** Nước đứng sau nước này. */ spare: string; often: string[]; onClose(): void; done(): void }) {
  const app = useApp(), place = countryName(s.country), [niches, setNiches] = useState<Niche[]>([]), [niche, setNiche] = useState(''), [name, setName] = useState(`${s.text || s.topic!.title} (${place})`), [why, setWhy] = useState(deep ? [deep.line, ...deep.pros.map(p => p.text)].filter(Boolean).join('\n') : '')
  const [backup, setBackup] = useState(spare), [watch, setWatch] = useState(!!land), [ideas, setIdeas] = useState(!!deep?.tries.length), [scan, setScan] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => { void call<Niche[]>('niches').then(setNiches, () => {}) }, [])
  const save = async () => {
    setBusy(true); const r = await app.run(() => call<{ id: number; name: string; undo: number }>('landPick', { topic: s.topic, lang: s.lang, title: land?.title ?? '', country: s.country, word, niche: niche ? Number(niche) : null, name, why, backup, watch, tries: ideas ? deep?.tries ?? [] : [], scan })); setBusy(false); if (!r?.id) return
    onClose(); done(); app.reload(true); app.undo(tr`Đã chốt ${place}, lý do nằm trong ngách "${r.name}".`, r.undo, tr('Đã bỏ nước vừa chốt.'), done); app.mew(tr`Cắm cờ ở ${place} rồi nhé!`)
  }
  return <Dialog title={tr`Chốt ${place}`} wide onClose={onClose}><form onSubmit={e => { e.preventDefault(); void save() }}>
    <p className="settling"><Flag c={s.country} /><b>{word}</b><span className="muted">{tr`cho chủ đề "${s.topic!.title}"`}</span></p>
    <div className="filters"><label className="grow">{tr('Lưu vào')}<select value={niche} onChange={e => setNiche(e.target.value)}><option value="">{tr('Ngách mới')}</option>{niches.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>{!niche && <label className="grow">{tr('Tên ngách')}<input value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label>}</div>
    <label>{tr('Vì sao chọn nước này')}<textarea rows={4} autoFocus value={why} maxLength={2000} placeholder={tr('Ví dụ: đang lên, còn hai tháng mới tới mùa')} onChange={e => setWhy(e.target.value)} /><small className="muted">{tr('App ghi kèm số của Wikipedia, Google Trends và Ngân hàng Thế giới lúc này, để sau xem lại.')}</small></label>
    <div className="filters"><label className="grow">{tr('Nước dự phòng')}<select value={backup} onChange={e => setBackup(e.target.value)}><option value="">{tr('Chưa cần')}</option>{[...new Set(s.list.flatMap(t => groupOf(t.lang, often)))].filter(c => c !== s.country).map(c => <Nation key={c} c={c} />)}</select></label></div>
    <div className="switches">{land && <Switch on={watch} set={setWatch}><span>{tr('Báo khi tình hình đổi')}<small>{tr('Mỗi tháng app đọc số mới, chủ đề đổi chiều thì báo bạn.')}</small></span></Switch>}
      {!!deep?.tries.length && <Switch on={ideas} set={setIdeas}><span>{tr('Lưu ba video làm thử')}<small>{tr('Nằm trong Ý tưởng video, gắn với ngách này.')}</small></span></Switch>}
      <Switch on={scan} set={setScan}><span>{tr('Quét luôn từ khóa này')}<small>{tr('Xếp vào Danh sách chờ, xong thì mở Ngách đã lưu để xem.')}</small></span></Switch></div>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary" disabled={busy || !niche && !name.trim()}><Icon n="co" />{tr`Chốt ${place}`}</button></div></form></Dialog>
}
