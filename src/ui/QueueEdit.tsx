import { useState } from 'react'
import { EVERY, nextAt, nameOf, type Patch } from '../core/lineup.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import type { Duration, Order, QueueItem } from '../core/types.ts'
import { Dialog, Flag, Icon } from './lib.tsx'
import { everyText } from './QueueAdd.tsx'
import { tr } from '../core/lang.ts'

export type Change = Patch & { group?: string | null; every?: number | null; after?: number | null }
/** Sửa một hay nhiều mục cùng lúc. Ô nào để Giữ nguyên thì mục đó giữ lựa chọn riêng của nó. */
export function QueueEdit({ items, groups, onSave, onClose }: { items: QueueItem[]; groups: string[]; onSave(c: Change): void; onClose(): void }) {
  const one = items.length === 1 ? items[0]! : null, [terms, setTerms] = useState<Record<string, string>>(one?.query.terms ?? {}), [where, setWhere] = useState<'' | 'moi' | 'chon'>(''), [countries, setCountries] = useState<string[]>([]), [days, setDays] = useState(''), [long, setLong] = useState(''), [order, setOrder] = useState(''), [every, setEvery] = useState(''), [when, setWhen] = useState(''), [group, setGroup] = useState<string | null>(null)
  const same = items.every(i => i.group === items[0]!.group) ? items[0]!.group ?? '' : '', typed = one && JSON.stringify(terms) !== JSON.stringify(one.query.terms), blank = Object.values(terms).some(t => !t.trim())
  const rescan = !!typed || !!where || !!days || !!long || !!order, any = rescan || !!every || !!when || group !== null, ok = any && !(one && blank) && !(where === 'chon' && !countries.length)
  const keep = <option value="">{tr('Giữ nguyên')}</option>
  // Vừa sửa chữ vừa đổi nước thì chữ mới đi theo nước còn lại, nước mới lấy chữ đầu tiên.
  const save = () => {
    const to = where === 'moi' ? [ANY] : where === 'chon' ? countries : null, first = Object.values(terms)[0] ?? ''
    onSave({ ...(one && (typed || to) ? { terms: to ? Object.fromEntries(to.map(c => [c, terms[c] ?? first])) : terms } : to && { countries: where === 'moi' ? [] : countries }), ...(days && { days: +days }), ...(long && { durations: long.split(',') as Duration[] }), ...(order && { order: order as Order }), ...(every && { every: +every || null }), ...(when && { after: when === 'ngay' ? null : nextAt(when as 'toi' | 'sang', Date.now()) }), ...(group !== null && { group: group.trim() || null }) })
  }
  return <Dialog title={one ? tr('Sửa mục này') : tr`Sửa ${items.length} mục`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (ok) save() }}>
    {one ? <div className="q-terms">{Object.entries(terms).map(([c, t]) => <label key={c} className="block"><span><Flag c={c} /> {countryName(c)}</span><input value={t} maxLength={200} onChange={e => setTerms({ ...terms, [c]: e.target.value })} /></label>)}</div> : <p className="muted">{items.slice(0, 6).map(i => nameOf(i.query)).join(', ')}{items.length > 6 && tr` và ${items.length - 6} mục nữa`}</p>}
    <div className="q-fields">
      <label className="block">{tr('Nước')}<select value={where} onChange={e => setWhere(e.target.value as typeof where)}>{keep}<option value="moi">{tr('Mọi nước')}</option><option value="chon">{tr('Chọn nước…')}</option></select></label>
      <label className="block">{tr('Đăng trong')}<select value={days} onChange={e => setDays(e.target.value)}>{keep}{DAYS.map(([d, t]) => <option key={d} value={d}>{tr(t)}</option>)}</select></label>
      <label className="block">{tr('Độ dài')}<select value={long} onChange={e => setLong(e.target.value)}>{keep}<option value="medium,long">{tr('Cả hai')}</option><option value="medium">{tr('4 đến 20 phút')}</option><option value="long">{tr('Trên 20 phút')}</option></select></label>
      <label className="block">{tr('Ưu tiên lấy')}<select value={order} onChange={e => setOrder(e.target.value)}>{keep}<option value="viewCount">{tr('Nhiều view')}</option><option value="relevance">{tr('Sát từ khóa')}</option><option value="date">{tr('Mới đăng')}</option></select></label>
      <label className="block">{tr('Quét lặp lại')}<select value={every} onChange={e => setEvery(e.target.value)}>{keep}<option value="0">{tr('Không lặp')}</option>{EVERY.map(n => <option key={n} value={n}>{everyText(n)}</option>)}</select></label>
      <label className="block">{tr('Khi nào quét')}<select value={when} onChange={e => setWhen(e.target.value)}>{keep}<option value="ngay">{tr('Ngay khi tới lượt')}</option><option value="toi">{tr('Tối, lúc 21:00')}</option><option value="sang">{tr('Sáng, lúc 7:00')}</option></select></label>
      <label className="block">{tr('Nhóm')}<input list="q-groups2" value={group ?? same} maxLength={60} placeholder={tr('Không có nhóm')} onChange={e => setGroup(e.target.value)} /><datalist id="q-groups2">{groups.map(g => <option key={g} value={g} />)}</datalist></label></div>
    {where === 'chon' && <div className="picker">{COUNTRIES.map(c => <label key={c.code}><input type="checkbox" checked={countries.includes(c.code)} onChange={() => setCountries(l => l.includes(c.code) ? l.filter(x => x !== c.code) : [...l, c.code])} /><Flag c={c.code} />{countryName(c.code)}</label>)}</div>}
    <div className="acts"><p className="muted">{rescan ? tr('Đổi cách quét thì app quét lại các mục này.') : any ? tr('Kết quả đang có vẫn giữ nguyên.') : ''}</p><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!ok}><Icon n="save" />{rescan ? tr('Lưu và quét lại') : tr('Lưu')}</button></div></form></Dialog>
}
