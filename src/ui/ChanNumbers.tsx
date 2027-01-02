import { useEffect, useState } from 'react'
import { type Band, bands, bestBand, type Early, early, MARKS, type Recent, recent, tally } from '../core/channel.ts'
import type { Channel, Row, Video } from '../core/types.ts'
import { date, fmt, Icon, Num, useApp } from './lib.tsx'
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
/** Bốn con số để biết kênh có đáng học theo không. Tất cả là đếm video so với mốc người dùng đặt. */
export function Tiles({ c, list, whole, mark, setMark, show }: { c: Channel; list: Video[]; whole: boolean; mark: number; setMark(m: number): void; show: Show }) {
  const app = useApp(), t = tally(list, mark), e = early(c, list, mark, whole), r = recent(list, mark), b = bands(list, mark), best = bestBand(b), most = Math.max(1, ...b.map(x => x.of)), old = [...list].reverse().slice(-60), hit = new Set(t.hits), row = (video: Video): Row => ({ country: '', video, channel: c })
  return <section className="ktiles" aria-label={tr('Kết luận nhanh')}>
    <article><h3>{tr('Video chạm mốc')}</h3><button type="button" className="kbig" disabled={!t.hit} title={tr('Xem các video này')} onClick={() => show(tr`Từ ${fmt(mark)} view`, t.hits)}>{fmt(t.hit)}<small>{tr`trên ${fmt(t.of)} video dài`}</small></button>
      <div className="kstrip" role="img" aria-label={tr`${t.hit} trong ${t.of} video chạm mốc, từ cũ tới mới`}>{old.map(v => <i key={v.id} data-hit={hit.has(v.id) || undefined} title={tr`${date(v.publishedAt)}, ${fmt(v.views)} view: ${v.title}`} />)}</div><div className="kends" aria-hidden="true"><span>{tr('cũ')}</span><span>{tr('mới')}</span></div><MarkDial mark={mark} set={setMark} /></article>
    <article><h3>{tr('Lúc đầu mất bao lâu')}</h3><b className="kbig">{e.video ? ageText(e.months!) : e.why === 'dai' ? tr('Chưa rõ') : tr('Chưa có')}{e.video && <small>{tr`từ lúc tạo kênh, video thứ ${fmt(e.nth!)}`}</small>}</b>
      {e.video ? <><p>{tr`Video đầu tiên chạm mốc, đăng ngày ${date(e.video.publishedAt)}:`}</p><button type="button" className="text" onClick={() => app.cover(row(e.video!))}>{e.video.title}</button></> : <p>{e.why === 'dai' ? tr`Kênh có ${fmt(c.videoCount)} video. App chỉ đọc ${fmt(200)} video gần nhất nên không thấy những video đầu.` : tr('Chưa video nào chạm mốc này. Kéo mốc xuống để xem.')}</p>}</article>
    <article><h3>{tr`${r.now.of} video mới nhất`}</h3><button type="button" className="kbig" title={tr('Xem các video này')} onClick={() => show(tr`${r.now.of} video mới nhất`, r.now.ids)}>{`${r.now.hit}/${r.now.of}`}<small>{r.before ? tr`chạm mốc, ${r.before.of} video trước đó: ${r.before.hit}/${r.before.of}` : tr('chạm mốc')}</small></button>
      <p>{tr`Đăng từ ${date(r.from)} đến ${date(r.until)}.`} {r.before ? tr('Video mới có ít thời gian gom view hơn, nên kém một chút là thường.') : tr('Kênh chưa đủ video để so với nhóm trước.')}</p></article>
    <article><h3>{tr('Độ dài hay chạm mốc')}</h3><b className="kbig">{best ? bandText(best) : tr('Chưa có')}{best && <small>{tr('có nhiều video chạm mốc nhất')}</small>}</b><ul className="kbands">{b.map(x => <li key={x.from}><button type="button" disabled={!x.of} title={tr('Xem các video này')} onClick={() => show(bandText(x), x.ids)}><span>{bandText(x)}</span><i aria-hidden="true"><s style={{ width: `${x.of / most * 100}%` }}><u style={{ width: `${x.of ? x.hit / x.of * 100 : 0}%` }} /></s></i><b>{`${x.hit}/${x.of}`}</b></button></li>)}</ul></article>
  </section>
}
/** Dòng nhắc đang xem một nhóm video, bấm để xem lại tất cả. */
export const Narrow = ({ name, n, clear }: { name: string; n: number; clear(): void }) => <p className="narrow"><Icon n="filter" /><span>{tr`Đang xem ${fmt(n)} video: ${name}`}</span><button type="button" className="ghost" onClick={clear}><Icon n="clear" />{tr('Xem tất cả')}</button></p>
