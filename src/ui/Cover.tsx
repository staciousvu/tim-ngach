import { type PointerEvent, type ReactNode, type WheelEvent, useEffect, useRef, useState } from 'react'
import { look, type Look, lookLines } from '../core/cover.ts'
import type { Row, Video } from '../core/types.ts'
import { call, dur, fmt, Icon, type IconName, places, useApp } from './lib.tsx'

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
/** Ảnh bìa trong danh sách. Bấm vào ảnh thì mở video, rê chuột thì hiện thêm nút xem ảnh lớn. rows: danh sách đang hiện, để xem ảnh trước và ảnh sau. */
export function Shot({ r, rows }: { r: Row; rows?: Row[] }) {
  const app = useApp(), v = r.video, play = () => void call('openLink', watch(v.id))
  return <div className="shot"><a href={watch(v.id)} aria-label={`Mở trên YouTube: ${v.title}`} onClick={e => { e.preventDefault(); play() }}>{v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg">Chưa có ảnh</span>}</a>
    {v.thumb && <div className="over"><button aria-label={`Xem ảnh bìa: ${v.title}`} onClick={() => app.cover(r, rows)}><Icon n="anh" />Xem ảnh</button><button tabIndex={-1} onClick={play}><Icon n="open" />Mở video</button></div>}</div>
}
/** Ảnh nhỏ, không đủ chỗ cho hai nút: bấm vào là xem ảnh lớn. */
export function Peek({ r, rows, similar }: { r: Row; rows?: Row[]; similar?(v: Video): void }) {
  const app = useApp(), v = r.video
  return v.thumb ? <button className="mini" aria-label={`Xem ảnh bìa: ${v.title}`} title="Xem ảnh bìa" onClick={() => app.cover(r, rows, similar)}><img src={v.thumb} alt="" loading="lazy" /><Icon n="phongto" /></button> : <span className="mini"><span className="noimg" /></span>
}

export interface Showing { rows: Row[]; at: number; similar?(v: Video): void }
const STEPS = [1, 1.5, 2, 3, 4]
/** Đọc điểm ảnh ngay trong app, lấy đúng phần 16:9 người xem thấy. */
async function measure(src: string): Promise<Look> {
  const i = new Image(), c = document.createElement('canvas'); i.src = src; await i.decode(); c.width = 320; c.height = 180
  const w = Math.min(i.naturalWidth, i.naturalHeight * 16 / 9), h = w * 9 / 16, g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(i, (i.naturalWidth - w) / 2, (i.naturalHeight - h) / 2, w, h, 0, 0, 320, 180); return look(g.getImageData(0, 0, 320, 180).data, 320, 180)
}
/** Ảnh bìa lớn nổi trên nền tối, thanh nút ở dưới. */
export function Viewer({ show, onClose }: { show: Showing; onClose(): void }) {
  const app = useApp(), ref = useRef<HTMLDialogElement>(null), image = useRef<HTMLImageElement>(null), hold = useRef<{ x: number; y: number } | null>(null)
  const [at, setAt] = useState(show.at), r = show.rows[at]!, v = r.video, [pic, setPic] = useState<{ id: string; src: string } | null>(null), [size, setSize] = useState(''), [error, setError] = useState(''), [again, setAgain] = useState(0)
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0 }), [read, setRead] = useState(false), [small, setSmall] = useState(false), [facts, setFacts] = useState<{ id: string; look: Look } | null>(null), [note, setNote] = useState<{ text: string; bad?: boolean; folder?: boolean } | null>(null), [busy, setBusy] = useState(false)
  const src = pic?.id === v.id ? pic.src : '', found = facts?.id === v.id ? facts.look : null
  useEffect(() => { ref.current?.showModal(); ref.current?.focus() }, [])
  useEffect(() => { let on = true; setError(''); call<string>('cover', v.id).then(s => { if (on) setPic({ id: v.id, src: s }) }, e => { if (on) setError((e as Error).message) }); return () => { on = false } }, [v.id, again])
  useEffect(() => { if (!read || !src || found) return; let on = true; measure(src).then(l => { if (on) setFacts({ id: v.id, look: l }) }, () => { if (on) setError('Không đọc được ảnh này để phân tích.') }); return () => { on = false } }, [read, src])
  const leave = () => { ref.current?.close(); onClose() } // đóng trước để con trỏ về đúng nút vừa bấm
  const turn = (d: number) => { const n = at + d; if (n < 0 || n >= show.rows.length) return; setAt(n); setZoom({ k: 1, x: 0, y: 0 }); setSize(''); setNote(null) }
  /** Giữ ảnh không trôi ra khỏi khung. */
  const fit = (k: number, x: number, y: number) => { const e = image.current, a = (k - 1) / 2 * (e?.clientWidth ?? 0), b = (k - 1) / 2 * (e?.clientHeight ?? 0); return { k, x: Math.max(-a, Math.min(a, x)), y: Math.max(-b, Math.min(b, y)) } }
  const scale = (k: number, px = 0, py = 0) => setZoom(z => fit(k, px - (px - z.x) * k / z.k, py - (py - z.y) * k / z.k)), step = (d: number, px?: number, py?: number) => { const k = STEPS[STEPS.indexOf(zoom.k) + d]; if (k) scale(k, px, py) }
  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const b = image.current!.parentElement!.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2] }
  const wheel = (e: WheelEvent) => { if (!small && Math.abs(e.deltaY) > 2) step(e.deltaY < 0 ? 1 : -1, ...spot(e)) }
  const drag = (e: PointerEvent) => { if (hold.current) { const { x, y } = hold.current; setZoom(z => fit(z.k, e.clientX - x, e.clientY - y)) } }
  const doIt = async (f: () => Promise<{ text: string; folder?: boolean } | null>) => { setBusy(true); try { setNote(await f()) } catch (e) { setNote({ text: (e as Error).message, bad: true }) } setBusy(false) }
  const save = () => doIt(async () => ({ text: `Đã tải vào Ảnh\\Tìm Ngách: ${await call<string>('coverSave', v.id)}`, folder: true }))
  const copy = () => doIt(async () => { await call('coverCopy', v.id); return { text: 'Đã sao chép ảnh. Bấm Ctrl+V để dán vào Canva, Photoshop hoặc tin nhắn.' } })
  // Nút không dùng được thì chỉ mờ đi chứ không khóa hẳn: khóa nút đang chọn làm con trỏ rơi mất và phím mũi tên ngừng chạy.
  const tool = (n: IconName, text: string, run: () => void, o: { on?: boolean; off?: boolean; word?: boolean } = {}) => <button className={o.word ? 'word' : undefined} aria-label={text} data-tip={o.word ? undefined : text} aria-pressed={o.on} aria-disabled={o.off} onClick={() => { if (!o.off) run() }}><Icon n={n} />{o.word && text}</button>
  const face = (cls: string, text: string): ReactNode => <figure className={cls}><span className="pic"><img src={src || v.thumb} alt="" /><i>{dur(v.durationSec)}</i></span><figcaption>{text}</figcaption></figure>
  return <dialog ref={ref} className="viewer" tabIndex={-1} aria-label={`Ảnh bìa: ${v.title}`} onCancel={e => { e.preventDefault(); leave() }} onMouseDown={e => { if (e.target === ref.current || (e.target as HTMLElement).dataset.close) leave() }}
    onKeyDown={e => { const f = { ArrowLeft: () => turn(-1), ArrowRight: () => turn(1), '+': () => step(1), '=': () => step(1), '-': () => step(-1) }[e.key]; if (f && !e.ctrlKey) { e.preventDefault(); f() } }}>
    <div className="stage" data-close="1"><button className="round shut" aria-label="Đóng" title="Đóng (Esc)" onClick={leave}><Icon n="clear" /></button>
      {show.rows.length > 1 && <><button className="round prev" aria-label="Ảnh trước" title="Ảnh trước (phím ←)" aria-disabled={at === 0} onClick={() => turn(-1)}><Icon n="left" /></button><button className="round next" aria-label="Ảnh sau" title="Ảnh sau (phím →)" aria-disabled={at === show.rows.length - 1} onClick={() => turn(1)}><Icon n="right" /></button></>}
      {small ? <div className="faces" data-close="1">{face('to', 'Trang chủ trên điện thoại')}{face('be', 'Danh sách gợi ý')}</div>
        : <div className="frame" data-close="1" onWheel={wheel}><div className="sheet" data-zoomed={zoom.k > 1 || undefined}><img ref={image} key={v.id} src={src || v.thumb} alt={`Ảnh bìa của video ${v.title}`} draggable={false} style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.k})` }}
          onLoad={e => { if (src) setSize(`${fmt(e.currentTarget.naturalWidth).replace('.', '')} × ${e.currentTarget.naturalHeight}`) }} onDoubleClick={e => scale(zoom.k > 1 ? 1 : 2, ...spot(e))}
          onPointerDown={e => { if (zoom.k > 1 && e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); hold.current = { x: e.clientX - zoom.x, y: e.clientY - zoom.y } } }} onPointerMove={drag} onPointerUp={() => { hold.current = null }} onPointerCancel={() => { hold.current = null }} /></div></div>}
      {read && <aside aria-label="Phân tích ảnh" aria-busy={!found}><h2>Phân tích ảnh</h2>{found ? <>
        <ul className="tones" aria-label="Màu chính">{found.colors.map((c, i) => <li key={i}><i style={{ background: `rgb(${c.r}, ${c.g}, ${c.b})` }} />{c.name}<b>{c.share}%</b></li>)}</ul>
        <dl>{lookLines(found).map(l => <div key={l.name}><dt>{l.name}</dt><dd>{l.value}</dd><dd className="muted">{l.note}</dd></div>)}</dl>
        <p className="muted">App đo từ điểm ảnh của tấm này. Đây không phải điểm chấm và không đoán lượt xem.</p></> : <p className="muted">{error ? 'Cần tải được ảnh lớn thì mới phân tích được.' : 'Đang đọc ảnh…'}</p>}</aside>}</div>
    <div className="cap"><p className="name">{v.title}</p><p>{v.channelTitle}, {fmt(v.views)} view{size && `. Cỡ ảnh ${size}`}{show.rows.length > 1 && `. Ảnh ${fmt(at + 1)} trong ${fmt(show.rows.length)}`}</p></div>
    <div className="kit" role="toolbar" aria-label="Thao tác với ảnh">
      {tool('phantich', 'Phân tích', () => setRead(!read), { on: read, word: true })}{tool('capnhat', 'Tải ảnh', () => void save(), { word: true, off: busy })}{tool('open', 'Mở video', () => void call('openLink', watch(v.id)), { word: true })}<hr />
      {tool('chep', 'Sao chép ảnh', () => void copy(), { off: busy })}{tool('dienthoai', 'Xem cỡ điện thoại', () => { setSmall(!small); setZoom({ k: 1, x: 0, y: 0 }) }, { on: small })}{tool('thunho', 'Thu nhỏ', () => step(-1), { off: small || zoom.k === STEPS[0] })}{tool('phongto', 'Phóng to', () => step(1), { off: small || zoom.k === STEPS.at(-1) })}<hr />
      {tool('tim', 'Tìm video tương tự', () => { leave(); show.similar ? show.similar(v) : app.similar(v, places(r)[0] ?? '') })}</div>
    <div className={`said${note?.bad || error ? ' bad' : ''}`} role={note?.bad || error ? 'alert' : 'status'}>{note ? <p>{note.text}{note.folder && <button className="text" onClick={() => void doIt(async () => { await call('coverShow'); return null })}>Mở thư mục</button>}</p>
      : error && <p>{error} Đang hiện ảnh nhỏ. <button className="text" onClick={() => setAgain(again + 1)}>Thử lại</button></p>}</div></dialog>
}
