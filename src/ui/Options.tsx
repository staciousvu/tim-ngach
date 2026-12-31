import { type ReactNode, useState } from 'react'
import { COUNTRIES, countryName } from '../core/places.ts'
import { DAYS, type ScanOptions } from '../core/prefs.ts'
import type { Order } from '../core/types.ts'
import { Flag, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

export type { ScanOptions }
/** Nước, khoảng ngày, độ dài và cách ưu tiên. Dùng chung cho Tìm ngách và Danh sách chờ. */
export function Options({ v, set, children }: { v: ScanOptions; set(p: Partial<ScanOptions>): void; children?: ReactNode }) {
  const [picking, setPicking] = useState(false), { countries, days, durations, order } = v
  const toggle = (c: string) => set({ countries: countries.includes(c) ? countries.filter(x => x !== c) : [...countries, c] })
  return <><div className="opts">
      <div className="field"><span>{tr('Nước')}</span><div className="chips">{!countries.length && <span className="any">{tr('Mọi nước')}</span>}{countries.map(c => <button type="button" key={c} onClick={() => toggle(c)} className="flagged" aria-label={tr`Bỏ ${countryName(c)}`}><Flag c={c} />{countryName(c)} ×</button>)}<button type="button" className="add" aria-expanded={picking} onClick={() => setPicking(!picking)}>{!picking && <Icon n="add" />}{picking ? tr('Xong') : countries.length ? tr('Thêm nước') : tr('Chọn nước')}</button></div></div>
      <label className="field">{tr('Đăng trong')}<select value={days} onChange={e => set({ days: +e.target.value })}>{DAYS.map(([d, t]) => <option key={d} value={d}>{tr(t)}</option>)}</select></label>
      <div className="field"><span>{tr('Độ dài')}</span><div className="checks">{([['medium', tr('4 đến 20 phút')], ['long', tr('Trên 20 phút')]] as const).map(([d, t]) => <label key={d}><input type="checkbox" checked={durations.includes(d)} onChange={() => set({ durations: durations.includes(d) ? durations.filter(x => x !== d) : [...durations, d] })} />{t}</label>)}</div></div>
      <label className="field">{tr('Ưu tiên lấy')}<select value={order} onChange={e => set({ order: e.target.value as Order })}><option value="viewCount">{tr('Nhiều view')}</option><option value="relevance">{tr('Sát từ khóa')}</option><option value="date">{tr('Mới đăng')}</option></select></label>
      {children}
    </div>
    {picking && <div className="picker">{COUNTRIES.map(c => <label key={c.code}><input type="checkbox" checked={countries.includes(c.code)} onChange={() => toggle(c.code)} /><Flag c={c.code} />{countryName(c.code)}</label>)}</div>}</>
}
