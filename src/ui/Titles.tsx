import { type ReactNode, useMemo, useState } from 'react'
import type { Row } from '../core/types.ts'
import { find, phrases, STYLES, type Style } from '../core/words.ts'
import { call, fmt, Link, New, useApp } from './lib.tsx'

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
/** Xếp ảnh và tiêu đề cạnh nhau để tự nhận ra kiểu lặp lại. App chỉ lọc, không đếm hay chấm điểm. */
export function Titles({ rows, buttons }: { rows: Row[]; buttons(r: Row): ReactNode }) {
  const app = useApp(), [word, setWord] = useState(''), [style, setStyle] = useState<Style | ''>(''), [size, setSize] = useState('vua'), [bare, setBare] = useState(false), [max, setMax] = useState(60)
  const list = useMemo(() => [...new Map(rows.map(r => [r.video.id, r])).values()], [rows]), common = useMemo(() => phrases(list), [list]), on = common.includes(word) ? word : ''
  const shown = list.filter(r => (!style || STYLES[style].test(r.video.title)) && (!on || find(r.video.title, on)))
  return <>
    <div className="filters"><label>Kiểu tiêu đề<select value={style} onChange={e => { setStyle(e.target.value as Style | ''); setMax(60) }}><option value="">Tất cả</option>{(Object.keys(STYLES) as Style[]).map(k => <option key={k} value={k}>{STYLES[k].label}</option>)}</select></label>
      <label>Cỡ ảnh<select value={size} onChange={e => setSize(e.target.value)}><option value="nho">Nhỏ</option><option value="vua">Vừa</option><option value="lon">Lớn</option></select></label>
      <label className="check"><input type="checkbox" checked={bare} onChange={e => setBare(e.target.checked)} />Chỉ xem ảnh</label></div>
    {common.length > 0 && <div className="block repeat" role="group" aria-label="Cụm chữ lặp lại"><p className="muted">Cụm chữ có ở nhiều tiêu đề. Bấm để chỉ xem các video dùng cụm đó.</p><div className="chips">{common.map(t => <button key={t} aria-pressed={on === t} onClick={() => { setWord(on === t ? '' : t); setMax(60) }}>{t}</button>)}</div></div>}
    <div className="bar"><p aria-live="polite">{(on || style) && `Còn ${fmt(shown.length)} video khớp kiểu tiêu đề`}</p></div>
    {shown.length ? <ul className={`wall ${size}`}>{shown.slice(0, max).map(r => { const v = r.video, at = on ? find(v.title, on) : null; return <li key={v.id}>
      <a className="shot" href={watch(v.id)} aria-label={`Mở trên YouTube: ${v.title}`} onClick={e => { e.preventDefault(); void call('openLink', watch(v.id)) }}>{v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg">Chưa có ảnh</span>}</a>
      {!bare && <><Link href={watch(v.id)} className="title">{r.fresh && <New />}{at ? <>{v.title.slice(0, at[0])}<b className="hit">{v.title.slice(...at)}</b>{v.title.slice(at[1])}</> : v.title}</Link>
        <footer><div><button className="chan" onClick={() => app.openChannel(v.channelId)} title="Soi kênh này">{v.channelTitle}</button><span>{fmt(v.views)} view</span></div>{buttons(r)}</footer></>}</li> })}</ul>
      : <p className="empty">Không có video nào khớp. Chọn kiểu tiêu đề khác hoặc bấm lại cụm chữ để bỏ.</p>}
    {shown.length > max && <button className="more" onClick={() => setMax(max + 120)}>Hiện thêm {fmt(Math.min(120, shown.length - max))} video</button>}</>
}
