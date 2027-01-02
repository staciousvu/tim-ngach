import { useEffect, useState } from 'react'
import { type Band, type Early, MARKS, type Recent } from '../core/channel.ts'
import { fmt, Icon, Num } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Mở tab Video với đúng các video này. */
export type Show = (name: string, ids: string[]) => void
export const agoText = (iso: string, now = Date.now()) => { const d = Math.floor((now - Date.parse(iso)) / 86_400_000); return d < 1 ? tr('trong 24 giờ qua') : tr`${d} ngày trước` }
export const bandText = (b: Pick<Band, 'from' | 'to'>) => b.to === null ? tr`Trên ${b.from} phút` : tr`${b.from} đến ${b.to} phút`
export const ageText = (m: number) => m < 1 ? tr('Chưa đầy 1 tháng') : m < 24 ? tr`${m} tháng` : tr`${Math.floor(m / 12)} năm`
export const earlyText = (e: Early) => e.video ? tr`${ageText(e.months!)}, video thứ ${fmt(e.nth!)}` : e.why === 'dai' ? tr('Chưa rõ, kênh quá nhiều video') : tr('Chưa video nào chạm')
export const recentText = (r: Recent) => r.before ? tr`${r.now.hit}/${r.now.of}, trước đó ${r.before.hit}/${r.before.of}` : `${r.now.hit}/${r.now.of}`

/** Mốc view: kéo theo nấc tròn, hoặc gõ số bất kỳ. set chạy khi đã dừng tay. */
export function MarkDial({ mark, set }: { mark: number; set(m: number): void }) {
  const [m, setM] = useState(mark); useEffect(() => setM(mark), [mark]); useEffect(() => { if (m === mark) return; const t = setTimeout(() => set(m), 250); return () => clearTimeout(t) }, [m])
  return <div className="markdial"><label>{tr('Mốc view')}<Num aria-label={tr('Mốc view')} value={m} onChange={v => { if (v) setM(v) }} /></label><input type="range" min={0} max={MARKS.length - 1} step={1} aria-label={tr('Kéo để đổi mốc view')} aria-valuetext={tr`${fmt(m)} view`} value={Math.max(0, MARKS.findLastIndex(x => x <= m))} onChange={e => setM(MARKS[Number(e.target.value)]!)} /></div>
}
/** Dòng nhắc đang xem một nhóm video, bấm để xem lại tất cả. */
export const Narrow = ({ name, n, clear }: { name: string; n: number; clear(): void }) => <p className="narrow"><Icon n="filter" /><span>{tr`Đang xem ${fmt(n)} video: ${name}`}</span><button type="button" className="ghost" onClick={clear}><Icon n="clear" />{tr('Xem tất cả')}</button></p>
