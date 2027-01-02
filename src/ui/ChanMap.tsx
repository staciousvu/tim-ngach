import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { MARKS } from '../core/channel.ts'
import { type Fact, type FactKey, mapFrame, snap } from '../core/chanhow.ts'
import type { Channel, Row, Video } from '../core/types.ts'
import { date, dur, fmt, Icon, type IconName, Num, useApp } from './lib.tsx'
import { locale, tr } from '../core/lang.ts'

/** Nhóm video đang sáng trên bản đồ. */
export interface Lit { name: string; ids: string[] }
const ICON: Record<FactKey, IconName> = { loat: 'list', dodai: 'gio', tieude: 'cochu', lich: 'lich', dau: 'co', gan: 'moi' }
/** Các điều rút ra về cách kênh làm. Bấm một dòng thì đúng các video đó sáng lên trên bản đồ. */
export const FactList = ({ list, lit, light }: { list: Fact[]; lit: Lit | null; light(f: Fact | null): void }) => <ul className="ktold">{list.map(f => { const on = lit?.name === f.say; return <li key={f.key}><button type="button" aria-pressed={on} disabled={!f.ids.length} title={f.ids.length ? tr('Bấm để thấy các video này trên bản đồ') : undefined} onClick={() => light(on ? null : f)}><Icon n={ICON[f.key]} /><span><b>{f.say}</b><small>{f.more}</small></span></button></li> })}</ul>

const short = (v: number) => v.toLocaleString(locale(), { notation: 'compact', maximumFractionDigits: 1 }), H = 288, L = 48, R = 12, T = 16, B = 24, KNOB = 112
/** Nhãn trục ngang: kênh mới vài tháng thì ghi ngày, lâu hơn thì ghi đầu tháng hoặc đầu năm, thưa vừa đủ để không đè nhau. */
function months(from: number, until: number, room: number): [number, string][] {
  const day = 86_400_000; if (until - from < 120 * day) { const k = [1, 2, 7, 14, 28].find(k => room / ((until - from) / day) * k >= 60) ?? 28, out: [number, string][] = []; for (const d = new Date(new Date(from).setHours(24, 0, 0, 0)); d.getTime() <= until; d.setDate(d.getDate() + k)) out.push([d.getTime(), `${d.getDate()}/${d.getMonth() + 1}`]); return out }
  const a = new Date(from), all = (until - from) / 2_629_800_000, k = [1, 2, 3, 6, 12, 24, 36, 60].find(k => room / all * k >= 60) ?? 120, out: [number, string][] = []
  for (let i = a.getFullYear() * 12 + a.getMonth(); ; i++) { const t = new Date(Math.floor(i / 12), i % 12, 1).getTime(); if (t > until) return out; if (t >= from && i % k === 0) out.push([t, i % 12 === 0 ? String(i / 12) : `${i % 12 + 1}/${Math.floor(i / 12)}`]) }
}
/** Mỗi chấm là một video: ngang là ngày đăng, dọc là số view. Kéo đường kẻ ngang để đổi mốc. m: mốc đang kéo. set: đang kéo tới đâu, settle: đã thả tay. */
export function ChanMap({ c, list, mark, m, set, settle, lit, clear, show }: { c: Channel; list: Video[]; mark: number; m: number; set(m: number): void; settle(m: number): void; lit: Lit | null; clear(): void; show(name: string, ids: string[]): void }) {
  const app = useApp(), box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [hot, setHot] = useState<string | null>(null), [drag, setDrag] = useState(false)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width))); o.observe(box.current!); return () => o.disconnect() }, [])
  // Thả tay rồi mới lưu, và chỉ lưu một lần. Thả tay mà máy không báo thì lần rê chuột kế tiếp cũng biết.
  useEffect(() => { if (drag || m === mark) return; const t = setTimeout(() => settle(m), 250); return () => clearTimeout(t) }, [m, drag, mark])
  const f = useMemo(() => mapFrame(list, mark), [list, mark]), y = (v: number) => T + (H - T - B) * (1 - Math.log10(Math.min(f.high, Math.max(f.low, v)) / f.low) / Math.log10(f.high / f.low)), x = (t: number) => L + (t - f.from) / (f.until - f.from) * (w - L - R)
  const dots = useMemo(() => w ? list.map(v => ({ v, x: x(Date.parse(v.publishedAt)), y: y(v.views ?? 0) })).sort((a, b) => a.x - b.x) : [], [list, f, w]), names = useMemo(() => months(f.from, f.until, Math.max(1, w - L - R)), [f, w]), on = useMemo(() => lit && new Set(lit.ids), [lit]), hits = list.filter(v => (v.views ?? 0) >= m), rows = useMemo(() => dots.map((d): Row => ({ country: '', video: d.v, channel: c })), [dots, c])
  const r = list.length > 300 ? 3 : 4, now = dots.find(d => d.v.id === hot) ?? null, open = (id: string) => { const i = rows.findIndex(r => r.video.id === id); if (i >= 0) app.cover(rows[i]!, rows) }
  const near = (e: PointerEvent): string | null => { const b = box.current!.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let best = 24 ** 2, id: string | null = null; for (const d of dots) { const q = (d.x - px) ** 2 + (d.y - py) ** 2 + (on && !on.has(d.v.id) ? 64 : 0); if (q < best) { best = q; id = d.v.id } } return id }
  const pull = (e: PointerEvent) => { const at = e.clientY - box.current!.getBoundingClientRect().top; set(Math.min(f.high, Math.max(f.low, snap(f.low * (f.high / f.low) ** ((H - B - at) / (H - T - B)))))) }
  const keys = (e: KeyboardEvent) => { const i = dots.findIndex(d => d.v.id === hot), to = { ArrowLeft: i < 0 ? dots.length - 1 : i - 1, ArrowRight: i + 1, Home: 0, End: dots.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); setHot(dots[Math.max(0, Math.min(dots.length - 1, to))]?.v.id ?? null) } else if (e.key === 'Enter' && hot) { e.preventDefault(); open(hot) } else if (e.key === 'Escape') setHot(null) }
  const nudge = (e: KeyboardEvent) => { const to = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? MARKS.find(k => k > m) : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? MARKS.findLast(k => k < m) : undefined; if (e.key.startsWith('Arrow')) { e.preventDefault(); e.stopPropagation(); if (to) set(to) } }
  return <div className="kmap"><div className="kmaphead"><h4><b>{fmt(hits.length)}</b> {tr`trên ${fmt(list.length)} video dài chạm mốc`}</h4><label>{tr('Mốc view')}<Num aria-label={tr('Mốc view')} value={m} onChange={v => { if (v) set(v) }} /></label></div>
    <div className="kplot" ref={box} onPointerMove={e => { if (!drag) setHot(near(e)) }} onPointerLeave={() => setHot(null)} onClick={e => { if ((e.target as Element).closest('[role=slider]')) return; const id = near(e as unknown as PointerEvent); if (id) open(id) }}>
      {w > 0 && <svg width={w} height={H} role="group" tabIndex={0} aria-label={tr`Bản đồ ${fmt(list.length)} video, từ ${date(new Date(f.from).toISOString())}. Phím trái phải để xem từng video, Enter để mở.`} onKeyDown={keys} onBlur={() => setHot(null)} data-hot={!!now || undefined}>
        {f.ticks.map(t => <g key={t}><line className="kgrid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text></g>)}
        {names.map(([t, s]) => <text key={t} x={x(t)} y={H - 4} textAnchor={x(t) > w - 32 ? 'end' : 'middle'}>{s}</text>)}
        {dots.map(d => <circle key={d.v.id} cx={d.x} cy={d.y} r={on?.has(d.v.id) ? r + 1 : r} data-hit={(d.v.views ?? 0) >= m || undefined} data-dim={on ? !on.has(d.v.id) || undefined : undefined} />)}
        {now && <circle className="hot" cx={now.x} cy={now.y} r={r + 4} />}
        <g className="kpull" role="slider" tabIndex={0} data-on={drag || undefined} aria-label={tr('Kéo để đổi mốc view')} aria-orientation="vertical" aria-valuemin={MARKS[0]} aria-valuemax={MARKS.at(-1)} aria-valuenow={m} aria-valuetext={tr`${fmt(m)} view`} onKeyDown={nudge}
          onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true }); setHot(null); setDrag(true); pull(e) }} onPointerMove={e => { if (!drag) return; if (e.buttons & 1) pull(e); else setDrag(false) }} onPointerUp={() => setDrag(false)} onLostPointerCapture={() => setDrag(false)}>
          <rect className="area" x={L} y={y(m) - 8} width={Math.max(0, w - L - R)} height={16} /><line x1={L} x2={w - R} y1={y(m)} y2={y(m)} /><rect className="knob" x={w - R - KNOB} y={y(m) - 12} width={KNOB} height={24} rx={12} /><text x={w - R - KNOB / 2} y={y(m) + 4} textAnchor="middle">{tr`Mốc ${short(m)} view`}</text></g></svg>}
      {now && <div className="kpeek" role="status" style={{ left: Math.max(0, Math.min(w - 224, now.x - 112)), ...(now.y > H / 2 ? { bottom: H - now.y + 16 } : { top: now.y + 16 }) }}>{now.v.thumb ? <img src={now.v.thumb} alt="" /> : <span className="noimg" />}<b>{now.v.title}</b><span>{tr`${fmt(now.v.views)} view, ${dur(now.v.durationSec)}`}</span><span>{date(now.v.publishedAt)}</span></div>}</div>
    {lit ? <p className="klit" role="status"><Icon n="filter" /><span>{tr`Đang sáng ${fmt(lit.ids.length)} video: ${lit.name}`}</span><button type="button" className="text" onClick={() => show(lit.name, lit.ids)}>{tr('Xem danh sách')}</button><button type="button" className="text" onClick={clear}>{tr('Bỏ sáng')}</button></p>
      : <ul className="klegend"><li><i className="khit" />{tr('Chạm mốc')}</li><li><i className="kmiss" />{tr('Chưa chạm')}</li><li>{tr('Kéo đường kẻ để đổi mốc, rê vào chấm để xem video')}</li>{hits.length > 0 && <li><button type="button" className="text" onClick={() => show(tr`Từ ${fmt(m)} view`, hits.map(v => v.id))}>{tr`Xem ${fmt(hits.length)} video chạm mốc`}</button></li>}</ul>}</div>
}
