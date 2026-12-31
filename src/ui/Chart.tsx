import { useEffect, useRef, useState } from 'react'
import type { Month } from '../core/wiki.ts'
import { monthText } from '../core/wiki.ts'
import { fmt } from './lib.tsx'
import { locale, tr } from '../core/lang.ts'

const short = (v: number) => v.toLocaleString(locale(), { notation: 'compact', maximumFractionDigits: 1 })
/** Mốc tròn cho trục đứng, luôn bắt đầu từ 0. */
export function scale(max: number, lines: number): number[] {
  const rough = Math.max(max, 1) / lines, p = 10 ** Math.floor(Math.log10(rough)), step = Math.max(1, [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= rough)!)
  return Array.from({ length: Math.ceil(max / step) + 1 || 1 }, (_, i) => i * step)
}
/** Lượt đọc theo tháng. Một đường, một trục; rê chuột hoặc dùng phím mũi tên để xem từng tháng. */
export function Reads({ months, name, small }: { months: Month[]; name: string; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [at, setAt] = useState<number | null>(null)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width))); o.observe(box.current!); return () => o.disconnect() }, [])
  const H = small ? 140 : 264, L = 48, R = 12, T = 12, B = 24, n = months.length, ticks = scale(Math.max(...months.map(m => m[1])), small ? 2 : 4), top = ticks.at(-1)! || 1
  const x = (i: number) => L + i * (w - L - R) / Math.max(1, n - 1), y = (v: number) => T + (H - T - B) * (1 - v / top)
  const years = months.flatMap(([m], i) => m.endsWith('-01') ? [i] : []), gap = years.length > 1 ? x(years[1]!) - x(years[0]!) : 99, every = Math.max(1, Math.ceil(44 / Math.max(1, gap)))
  const near = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / Math.max(1, w - L - R) * (n - 1))))) }
  const key = (e: React.KeyboardEvent) => { const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? n - 2) + 1, Home: 0, End: n - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, to))) } else if (e.key === 'Escape') setAt(null) }
  const cur = at === null ? null : months[at]
  return <div className="chart" ref={box} onPointerMove={near} onPointerLeave={() => setAt(null)}>
    {w > 0 && <svg width={w} height={H} role="img" tabIndex={0} aria-label={tr`Biểu đồ lượt đọc mỗi tháng của ${name}, từ ${monthText(months[0]![0])} đến ${monthText(months.at(-1)![0])}. Dùng phím mũi tên để xem từng tháng.`} onKeyDown={key} onBlur={() => setAt(null)}>
      {ticks.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text></g>)}
      {years.filter((_, k) => k % every === 0).map(i => <text key={i} x={x(i)} y={H - 4} textAnchor={x(i) > w - 28 ? 'end' : 'middle'}>{months[i]![0].slice(0, 4)}</text>)}
      <path className="line" d={months.map(([, v], i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')} />
      {cur && <><line className="cross" x1={x(at!)} x2={x(at!)} y1={T} y2={H - B} /><circle className="dot" cx={x(at!)} cy={y(cur[1])} r={5} /></>}
    </svg>}
    {cur && <div className="tip" role="status" style={{ left: Math.max(0, Math.min(w - 156, x(at!) - 78)) }}><span>{monthText(cur[0])}</span><b>{tr`${fmt(cur[1])} lượt`}</b></div>}
  </div>
}
