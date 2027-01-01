import { useEffect, useRef, useState } from 'react'
import { cap, scale } from '../core/lasting.ts'
import { monthNames, monthText } from '../core/wiki.ts'
import { fmt } from './lib.tsx'
import { dayText, lang, locale, tr } from '../core/lang.ts'

const short = (v: number) => v.toLocaleString(locale(), { notation: 'compact', maximumFractionDigits: 1 })
/** tone: tên biến màu trong style.css. look: soft là đường phụ mờ hơn, guess là nét đứt, bold là đường chính. quiet: không ghi trong bảng nhỏ lúc rê chuột. */
export interface Line { name: string; values: (number | null)[]; tone: string; look?: 'soft' | 'guess' | 'bold'; quiet?: boolean }
export interface Mark { at: number; open(): void }
/** Một điểm trên trục ngang: tháng 'YYYY-MM', ngày 'YYYY-MM-DD', hoặc tháng trong năm '1' đến '12'. */
export const pointText = (x: string) => x.length === 10 ? dayText(x) : x.length === 7 ? monthText(x) : lang() === 'vi' ? `tháng ${x}` : monthNames([+x])
/** Nhãn trục ngang: thưa vừa đủ để không đè lên nhau. */
function axis(xs: string[], room: number): [number, string][] {
  const n = xs.length; if (!n) return []
  if (xs[0]!.length < 7) return xs.map((x, i) => [i, lang() === 'vi' ? x : monthNames([+x]).slice(0, 3)])
  const day = xs[0]!.length === 10, per = room / Math.max(1, n - 1)
  if (day && n <= 120) { const k = [7, 14, 28].find(k => k * per >= 56) ?? 56; return xs.flatMap((x, i): [number, string][] => i % k === 0 ? [[i, `${+x.slice(8)}/${+x.slice(5, 7)}`]] : []) }
  const k = [1, 2, 3, 6, 12, 24, 36, 60].find(k => k * per * (day ? 30 : 1) >= 52) ?? 120
  return xs.flatMap((x, i): [number, string][] => { const m = +x.slice(0, 4) * 12 + +x.slice(5, 7) - 1; return m % k === 0 && (!day || x.endsWith('-01')) ? [[i, k >= 12 || m % 12 === 0 ? x.slice(0, 4) : `${m % 12 + 1}/${x.slice(0, 4)}`]] : [] })
}
/**
 * Biểu đồ đường dùng chung: một trục đứng, một hoặc nhiều đường. Rê chuột hoặc dùng phím mũi tên để xem từng điểm.
 * band: khoảng dao động của phần ước đoán. marks: các đỉnh bấm được. text: cách ghi một số.
 */
export function Graph({ name, xs, lines, band, marks = [], small, text = v => tr`${fmt(Math.round(v))} lượt` }: { name: string; xs: string[]; lines: Line[]; band?: { low: number | null; high: number | null }[]; marks?: Mark[]; small?: boolean; text?(v: number): string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [at, setAt] = useState<number | null>(null)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width))); o.observe(box.current!); return () => o.disconnect() }, [])
  const H = small ? 180 : 296, L = 48, R = 12, T = 12, B = 24, n = xs.length, high = Math.max(1, ...lines.flatMap(l => l.values.map(v => v ?? 0)), ...(band ?? []).map(b => b.high ?? 0)), ticks = scale(high, small ? 3 : 4), top = ticks.at(-1)! || 1
  const x = (i: number) => L + i * (w - L - R) / Math.max(1, n - 1), y = (v: number) => T + (H - T - B) * (1 - v / top)
  const path = (v: (number | null)[]) => { let pen = false; return v.map((p, i) => { if (p === null) { pen = false; return '' } const s = `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`; pen = true; return s }).join('') }
  const near = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / Math.max(1, w - L - R) * (n - 1))))) }
  const key = (e: React.KeyboardEvent) => { const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? n - 2) + 1, Home: 0, End: n - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, to))) } else if (e.key === 'Escape') setAt(null) }
  const cur = at !== null && at < n ? at : null, rows = cur === null ? [] : lines.filter(l => !l.quiet && l.values[cur] != null), span = band && cur !== null && band[cur]?.low != null ? band[cur]! : null, W = rows.length > 1 || span ? 272 : 156
  const area = band?.flatMap((b, i) => b.low === null || b.high === null ? [] : [[i, b.low, b.high] as const]) ?? []
  return <div className="chart" ref={box} onPointerMove={near} onPointerLeave={() => setAt(null)}>
    {w > 0 && n > 0 && <svg width={w} height={H} role="img" tabIndex={0} aria-label={tr`Biểu đồ ${name}, từ ${pointText(xs[0]!)} đến ${pointText(xs.at(-1)!)}. Dùng phím mũi tên để xem từng điểm.`} onKeyDown={key} onBlur={() => setAt(null)}>
      {ticks.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text></g>)}
      {axis(xs, w - L - R).map(([i, s]) => <text key={i} x={x(i)} y={H - 4} textAnchor={x(i) > w - 28 ? 'end' : 'middle'}>{s}</text>)}
      {area.length > 1 && <path className="band" d={`${area.map(([i, , h], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(h).toFixed(1)}`).join('')}${area.toReversed().map(([i, l]) => `L${x(i).toFixed(1)} ${y(l).toFixed(1)}`).join('')}Z`} />}
      {lines.map(l => <path key={l.name} className="line" data-look={l.look} style={{ stroke: `var(${l.tone})` }} d={path(l.values)} />)}
      {cur !== null && <line className="cross" x1={x(cur)} x2={x(cur)} y1={T} y2={H - B} />}
      {marks.map(m => { const v = lines[0]!.values[m.at]; return v == null ? null : <g key={m.at} className="peak" aria-hidden="true" onClick={m.open}><circle cx={x(m.at)} cy={y(v)} r={14} /><circle cx={x(m.at)} cy={y(v)} r={6} /></g> })}
      {cur !== null && rows.map(l => <circle key={l.name} className="dot" style={{ fill: `var(${l.tone})` }} cx={x(cur)} cy={y(l.values[cur]!)} r={rows.length > 1 ? 4 : 5} />)}
    </svg>}
    {cur !== null && rows.length > 0 && <div className="tip" role="status" data-many={W > 156 || undefined} style={{ width: W, left: Math.max(0, Math.min(w - W, rows.length > 1 || span ? x(cur) + (x(cur) > w / 2 ? -W - 16 : 16) : x(cur) - W / 2)) }}><span>{cap(pointText(xs[cur]!))}</span>
      {rows.length > 1 || span ? <>{rows.map(l => <p key={l.name}><i data-look={l.look} style={{ background: `var(${l.tone})` }} /><span>{l.name}</span><b>{text(l.values[cur]!)}</b></p>)}{span && <p><i className="band" /><span>{tr('Khoảng dao động')}</span><b>{short(span.low!)} – {short(span.high!)}</b></p>}</> : <b>{text(rows[0]!.values[cur]!)}</b>}</div>}
  </div>
}
/** Chú thích màu, đặt ngay trên biểu đồ. */
export const Legend = ({ lines, band }: { lines: Line[]; band?: boolean }) => <ul className="legend">{lines.filter(l => l.name).map(l => <li key={l.name}><i data-look={l.look} style={{ background: `var(${l.tone})` }} />{l.name}</li>)}{band && <li><i className="band" />{tr('Khoảng dao động')}</li>}</ul>
/** Đường nhỏ trong bảng, chỉ để thấy hình dáng. Số đầy đủ nằm ở các cột bên cạnh. */
export function Spark({ values }: { values: number[] }) {
  const W = 96, H = 28, top = Math.max(1, ...values); return <svg className="sparkline" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><path d={values.map((v, i) => `${i ? 'L' : 'M'}${(2 + i * (W - 4) / Math.max(1, values.length - 1)).toFixed(1)} ${(H - 2 - v / top * (H - 4)).toFixed(1)}`).join('')} /></svg>
}
