import { type PointerEvent, type ReactNode, type WheelEvent, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { look, type Look, lookLines } from '../core/cover.ts'
import { isVideoId } from '../core/player.ts'
import type { Row, Video } from '../core/types.ts'
import { Comments } from './Comments.tsx'
import { Dub } from './Dub.tsx'
import { call, dur, fmt, Icon, type IconName, places, useApp, type ViewOptions } from './lib.tsx'
import { Watched } from './Marks.tsx'
import { useModal } from './motion.ts'
import { type Fault, Player, type Remote } from './Player.tsx'
import { ScriptPanel } from './Script.tsx'
import { tr } from '../core/lang.ts'

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
/** Ảnh bìa trong danh sách. Bấm vào ảnh thì mở video ở trình duyệt, rê chuột thì hiện nút xem ảnh lớn và nút xem video trong app. rows: danh sách đang hiện, để xem ảnh trước và ảnh sau. */
export function Shot({ r, rows }: { r: Row; rows?: Row[] }) {
  const app = useApp(), v = r.video, play = () => app.web(watch(v.id))
  return <div className="shot"><a href={watch(v.id)} aria-label={tr`Mở trên YouTube: ${v.title}`} onClick={e => { e.preventDefault(); play() }}>{v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg">{tr('Chưa có ảnh')}</span>}</a><Watched id={v.id} />
    {v.thumb && <div className="over"><button aria-label={tr`Xem ảnh bìa: ${v.title}`} onClick={() => app.cover(r, rows)}><Icon n="anh" />{tr('Xem ảnh')}</button><button aria-label={tr`Xem video: ${v.title}`} onClick={() => app.cover(r, rows, { film: true })}><Icon n="play" />{tr('Xem video')}</button></div>}</div>
}
/** Ảnh nhỏ, không đủ chỗ cho hai nút: bấm vào là xem ảnh lớn. */
export function Peek({ r, rows, similar }: { r: Row; rows?: Row[]; similar?(v: Video): void }) {
  const app = useApp(), v = r.video
  return v.thumb ? <button className="mini" aria-label={tr`Xem ảnh bìa: ${v.title}`} title={tr('Xem ảnh bìa')} onClick={() => app.cover(r, rows, { similar })}><img src={v.thumb} alt="" loading="lazy" /><Icon n="phongto" /></button> : <span className="mini"><span className="noimg" /></span>
}

/** Xem lớn một ảnh bất kỳ trên nền tối, dùng chung khung với ảnh bìa. ratio: khổ ảnh. tools: các nút ở thanh dưới. */
export function Enlarge({ src, ratio, title, tools, note, onClose }: { src: string; ratio: string; title: string; tools: ReactNode; note: ReactNode; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null), [w, h] = ratio.split('/').map(Number) as [number, number]; useModal(ref, true)
  return <dialog ref={ref} className="viewer" tabIndex={-1} aria-label={title} onCancel={e => { if (e.target === ref.current) { e.preventDefault(); onClose() } }} onMouseDown={e => { if (e.target === ref.current || (e.target as HTMLElement).dataset.close) onClose() }}>
    <div className="stage" data-close="1"><button type="button" className="round shut" aria-label={tr('Đóng')} title={tr('Đóng (Esc)')} onClick={onClose}><Icon n="clear" /></button>
      <div className="frame" data-close="1"><div className="sheet" style={{ aspectRatio: ratio, width: `min(1280px, calc(100cqw - 112px), ${100 * w / h}cqh)` }}><img src={src} alt={title} draggable={false} /></div></div></div>
    <div className="cap"><p className="name">{title}</p></div><div className="kit plain" role="toolbar" aria-label={tr('Thao tác với ảnh')}>{tools}</div><div className="said">{note}</div></dialog>
}
export interface Showing extends ViewOptions { rows: Row[]; at: number }
const STEPS = [1, 1.5, 2, 3, 4]
/** Đọc điểm ảnh ngay trong app, lấy đúng phần 16:9 người xem thấy. */
async function measure(src: string): Promise<Look> {
  const i = new Image(), c = document.createElement('canvas'); i.src = src; await i.decode(); c.width = 320; c.height = 180
  const w = Math.min(i.naturalWidth, i.naturalHeight * 16 / 9), h = w * 9 / 16, g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(i, (i.naturalWidth - w) / 2, (i.naturalHeight - h) / 2, w, h, 0, 0, 320, 180); return look(g.getImageData(0, 0, 320, 180).data, 320, 180)
}
/** Ảnh bìa lớn hoặc video nổi trên nền tối, thanh nút ở dưới. Không để nút nào đè lên trình phát. */
export function Viewer({ show, onClose }: { show: Showing; onClose(): void }) {
  const app = useApp(), ref = useRef<HTMLDialogElement>(null), image = useRef<HTMLImageElement>(null), hold = useRef<{ x: number; y: number } | null>(null)
  const [at, setAt] = useState(show.at), r = show.rows[at]!, v = r.video, [pic, setPic] = useState<{ id: string; src: string } | null>(null), [size, setSize] = useState(''), [error, setError] = useState(''), [again, setAgain] = useState(0)
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0 }), [read, setRead] = useState(false), [small, setSmall] = useState(false), [facts, setFacts] = useState<{ id: string; look: Look } | null>(null), [note, setNote] = useState<{ text: string; bad?: boolean; folder?: boolean } | null>(null), [busy, setBusy] = useState(false)
  const [film, setFilm] = useState(!!show.film), [side, setSide] = useState<'kichban' | 'binhluan' | 'tieng' | null>(null), [hear, setHear] = useState(false), [broad, setBroad] = useState(false), [veiled, veil] = useState(false), [fault, setFault] = useState<Fault | null>(null), [round, setRound] = useState(0), remote = useRef<Remote>(null), from = useRef(show.from ?? 0), tick = useRef<((s: number, state: number, rate: number) => void) | null>(null), rolls = useRef<(() => void) | null>(null), space = useRef<(() => void) | null>(null)
  const src = pic?.id === v.id ? pic.src : '', found = facts?.id === v.id ? facts.look : null
  useModal(ref, true)
  useEffect(() => { window.api.onLeavePlayer(() => leave()); return () => window.api.onLeavePlayer(() => {}) }, [])
  useEffect(() => { if (film) app.see(v.id) }, [v.id, film]) // xem ngay trong app cũng là đã xem
  useEffect(() => { if (film) return; let on = true; setError(''); call<string>('cover', v.id).then(s => { if (on) setPic({ id: v.id, src: s }) }, e => { if (on) setError((e as Error).message) }); return () => { on = false } }, [v.id, again, film])
  useEffect(() => { if (!read || !src || found) return; let on = true; measure(src).then(l => { if (on) setFacts({ id: v.id, look: l }) }, () => { if (on) setError(tr('Không đọc được ảnh này để phân tích.')) }); return () => { on = false } }, [read, src])
  const leave = () => flushSync(onClose) // đóng xong hẳn rồi mới làm việc tiếp theo, để con trỏ đã về đúng nút vừa bấm
  const back = () => broad ? setBroad(false) : leave() // đang mở rộng kịch bản thì thu gọn trước, chưa đóng cả khung
  const turn = (d: number) => { const n = at + d; if (n < 0 || n >= show.rows.length) return; setAt(n); setBroad(false); setHear(false); setZoom({ k: 1, x: 0, y: 0 }); setSize(''); setNote(null); from.current = 0; setFault(null) }
  const seek = useCallback((s: number) => { setBroad(false); remote.current?.seek(s) }, []), still = useCallback(() => remote.current?.pause(), []), open = (s: 'kichban' | 'binhluan' | 'tieng') => { setBroad(false); setHear(false); setSide(side === s ? null : s) }
  const mode = (on: boolean) => { if (on !== film) { setFilm(on); setNote(null); setFault(null); setBroad(false) } } // from giữ giây đang xem, nên quay lại video là xem tiếp
  /** Giữ ảnh không trôi ra khỏi khung. */
  const fit = (k: number, x: number, y: number) => { const e = image.current, a = (k - 1) / 2 * (e?.clientWidth ?? 0), b = (k - 1) / 2 * (e?.clientHeight ?? 0); return { k, x: Math.max(-a, Math.min(a, x)), y: Math.max(-b, Math.min(b, y)) } }
  const scale = (k: number, px = 0, py = 0) => setZoom(z => fit(k, px - (px - z.x) * k / z.k, py - (py - z.y) * k / z.k)), step = (d: number, px?: number, py?: number) => { const k = STEPS[STEPS.indexOf(zoom.k) + d]; if (k) scale(k, px, py) }
  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const b = image.current!.parentElement!.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2] }
  const wheel = (e: WheelEvent) => { if (!small && Math.abs(e.deltaY) > 2) step(e.deltaY < 0 ? 1 : -1, ...spot(e)) }
  const drag = (e: PointerEvent) => { if (hold.current) { const { x, y } = hold.current; setZoom(z => fit(z.k, e.clientX - x, e.clientY - y)) } }
  const doIt = async (f: () => Promise<{ text: string; folder?: boolean } | null>) => { setBusy(true); try { setNote(await f()) } catch (e) { setNote({ text: (e as Error).message, bad: true }) } setBusy(false) }
  const save = () => doIt(async () => { const f = await call<{ name: string; dir: string | null }>('coverSave', v.id); return { text: f.dir ? tr`Đã tải vào ${f.dir}: ${f.name}` : tr`Đã tải vào Ảnh\\Creator Manager: ${f.name}`, folder: true } })
  const copy = () => doIt(async () => { await call('coverCopy', v.id); return { text: tr('Đã sao chép ảnh. Bấm Ctrl+V để dán vào Canva, Photoshop hoặc tin nhắn.') } })
  // Nút không dùng được thì chỉ mờ đi chứ không khóa hẳn: khóa nút đang chọn làm con trỏ rơi mất và phím mũi tên ngừng chạy.
  const tool = (n: IconName, text: string, run: () => void, o: { on?: boolean; off?: boolean; word?: boolean } = {}) => <button className={o.word ? 'word' : undefined} aria-label={text} data-tip={o.word ? undefined : text} aria-pressed={o.on} aria-disabled={o.off} onClick={() => { if (!o.off) run() }}><Icon n={n} />{o.word && text}</button>
  const face = (cls: string, text: string): ReactNode => <figure className={cls}><span className="pic"><img src={src || v.thumb} alt="" /><i>{dur(v.durationSec)}</i></span><figcaption>{text}</figcaption></figure>
  return <dialog ref={ref} className="viewer" tabIndex={-1} aria-label={`${film ? 'Video' : tr('Ảnh bìa')}: ${v.title}`} onCancel={e => { if (e.target !== ref.current) return; e.preventDefault(); back() }} onMouseDown={e => { if (e.target === ref.current || (e.target as HTMLElement).dataset.close) back() }}
    onKeyDown={e => { if ((e.target as Element).closest('input, textarea, select')) { if (e.key === 'Escape') { e.preventDefault(); ref.current?.focus() } return } // đang gõ: Esc chỉ rời ô chữ
      const keys: Record<string, () => void> = { ArrowLeft: () => turn(-1), ArrowRight: () => turn(1), ...(film ? e.target === ref.current && { ' ': () => space.current ? space.current() : remote.current?.toggle() } : { '+': () => step(1), '=': () => step(1), '-': () => step(-1) }) }, f = keys[e.key]; if (f && !e.ctrlKey) { e.preventDefault(); f() } }}>
    <div className="stage" data-close="1"><button className="round shut" aria-label={tr('Đóng')} title={tr('Đóng (Esc)')} onClick={leave}><Icon n="clear" /></button>
      {show.rows.length > 1 && <><button className="round prev" aria-label={film ? tr('Video trước') : tr('Ảnh trước')} title={film ? tr('Video trước (phím ←)') : tr('Ảnh trước (phím ←)')} aria-disabled={at === 0} onClick={() => turn(-1)}><Icon n="left" /></button><button className="round next" aria-label={film ? tr('Video sau') : tr('Ảnh sau')} title={film ? tr('Video sau (phím →)') : tr('Ảnh sau (phím →)')} aria-disabled={at === show.rows.length - 1} onClick={() => turn(1)}><Icon n="right" /></button></>}
      {film ? <div className={broad ? 'frame away' : veiled ? 'frame veiled' : 'frame'} data-close="1"><div className="sheet film"><Player key={`${v.id}${round}`} id={v.id} title={v.title} from={from.current} hide={broad || veiled} remote={remote} onTime={(s, state, rate) => { from.current = s; tick.current?.(s, state, rate) }} onPlay={() => rolls.current?.()} onFault={setFault} /></div></div> : small ? <div className="faces" data-close="1">{face('to', tr('Trang chủ trên điện thoại'))}{face('be', tr('Danh sách gợi ý'))}</div>
        : <div className="frame" data-close="1" onWheel={wheel}><div className="sheet" data-zoomed={zoom.k > 1 || undefined}><img ref={image} key={v.id} src={src || v.thumb} alt={tr`Ảnh bìa của video ${v.title}`} draggable={false} style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.k})` }}
          onLoad={e => { if (src) setSize(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight}`) }} onDoubleClick={e => scale(zoom.k > 1 ? 1 : 2, ...spot(e))}
          onPointerDown={e => { if (zoom.k > 1 && e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); hold.current = { x: e.clientX - zoom.x, y: e.clientY - zoom.y } } }} onPointerMove={drag} onPointerUp={() => { hold.current = null }} onPointerCancel={() => { hold.current = null }} /></div></div>}
      {film && side === 'kichban' && <ScriptPanel key={v.id} video={v} film={{ start: from.current, tick, rolls, space, deck: remote, still, hear, seek: fault || !isVideoId(v.id) ? null : seek, broad, setBroad, veil }} onOpen={() => app.web(watch(v.id))} onKey={k => { leave(); app.go('caidat', 'key', k) }} onWrite={id => { leave(); app.write(id) }} />}{film && side === 'binhluan' && <Comments key={v.id} video={v} />}{film && side === 'tieng' && <Dub ready={app.boot.hasGemini || app.boot.hasCloud} onListen={() => { setHear(true); setSide('kichban') }} onKey={() => { leave(); app.go('caidat', 'key', 'gemini') }} />}
      {!film && read && <aside aria-label={tr('Phân tích ảnh')} aria-busy={!found}><h2>{tr('Phân tích ảnh')}</h2>{found ? <>
        <ul className="tones" aria-label={tr('Màu chính')}>{found.colors.map((c, i) => <li key={i}><i style={{ background: `rgb(${c.r}, ${c.g}, ${c.b})` }} />{c.name}<b>{c.share}%</b></li>)}</ul>
        <dl>{lookLines(found).map(l => <div key={l.name}><dt>{l.name}</dt><dd>{l.value}</dd><dd className="muted">{l.note}</dd></div>)}</dl>
        <p className="muted">{tr('App đo từ điểm ảnh của tấm này. Đây không phải điểm chấm và không đoán lượt xem.')}</p></> : <p className="muted">{error ? tr('Cần tải được ảnh lớn thì mới phân tích được.') : tr('Đang đọc ảnh…')}</p>}</aside>}</div>
    <div className="cap"><p className="name">{v.title}</p><p>{tr`${v.channelTitle}, ${fmt(v.views)} view`}{!film && size && tr`. Cỡ ảnh ${size}`}{show.rows.length > 1 && (film ? tr`. Video ${fmt(at + 1)} trong ${fmt(show.rows.length)}` : tr`. Ảnh ${fmt(at + 1)} trong ${fmt(show.rows.length)}`)}</p></div>
    <div className="kit" role="toolbar" aria-label={film ? tr('Thao tác với video') : tr('Thao tác với ảnh')}>
      {tool('anh', tr('Ảnh bìa'), () => mode(false), { on: !film, word: true })}{tool('play', 'Video', () => mode(true), { on: film, word: true })}<hr />
      {film ? <>{tool('kichban', tr('Kịch bản'), () => open('kichban'), { on: side === 'kichban', word: true })}{tool('binhluan', tr('Bình luận'), () => open('binhluan'), { on: side === 'binhluan', word: true })}{tool('loa', tr('Lồng tiếng'), () => open('tieng'), { on: side === 'tieng', word: true })}</> : <>{tool('phantich', tr('Phân tích'), () => setRead(!read), { on: read, word: true })}{tool('capnhat', tr('Tải ảnh'), () => void save(), { word: true, off: busy })}
      {tool('chep', tr('Sao chép ảnh'), () => void copy(), { off: busy })}{tool('dienthoai', tr('Xem cỡ điện thoại'), () => { setSmall(!small); setZoom({ k: 1, x: 0, y: 0 }) }, { on: small })}{tool('thunho', tr('Thu nhỏ'), () => step(-1), { off: small || zoom.k === STEPS[0] })}{tool('phongto', tr('Phóng to'), () => step(1), { off: small || zoom.k === STEPS.at(-1) })}</>}<hr />
      {tool('open', tr('Mở ở trình duyệt'), () => app.web(watch(v.id)))}{tool('tim', tr('Tìm video tương tự'), () => { leave(); show.similar ? show.similar(v) : app.similar(v, places(r)[0] ?? '') })}</div>
    <div className={`said${(film ? fault : note?.bad || error) ? ' bad' : ''}`} role={(film ? fault : note?.bad || error) ? 'alert' : 'status'}>{film ? fault && <p>{fault.text}{fault.retry ? <button className="text" onClick={() => { setFault(null); setRound(round + 1) }}>{tr('Thử lại')}</button> : <button className="text" onClick={() => app.web(watch(v.id))}>{tr('Mở ở trình duyệt')}</button>}</p> : note ? <p>{note.text}{note.folder && <button className="text" onClick={() => void doIt(async () => { await call('coverShow'); return null })}>{tr('Mở thư mục')}</button>}</p>
      : error && <p>{tr`${error} Đang hiện ảnh nhỏ.`} <button className="text" onClick={() => setAgain(again + 1)}>{tr('Thử lại')}</button></p>}</div></dialog>
}
