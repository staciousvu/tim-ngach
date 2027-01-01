import { type DragEvent, type ReactNode, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fold, type Held, pickable } from '../core/hunt.ts'
import { call, Dialog, Flag, Icon, useApp } from './lib.tsx'
import { moving } from './motion.ts'
import { NicheDialog } from './NicheDialog.tsx'
import { tr } from '../core/lang.ts'

// Rổ từ khóa của mèo. Nằm ngoài các trang nên đi trang nào cũng còn nguyên, main giữ một bản trong máy.
let held: Held[] = []
const heard = new Set<() => void>(), set = (l: Held[]) => { held = l; heard.forEach(f => f()) }, DRAG = 'application/x-tu-khoa'
/** Cho mèo ở góc làm một động tác đã có trong style.css. */
export function nudgeCat(act: 'hop' | 'flick', ms: number) { const c = document.querySelector('.pal .kitty'); if (!c || !moving()) return; c.classList.remove(act); requestAnimationFrame(() => c.classList.add(act)); setTimeout(() => c.classList.remove(act), ms) }
/** Chữ bay từ chỗ vừa bấm vào rổ, chưa có rổ thì bay tới con mèo. Chỉ là hình, từ đã vào rổ từ trước. */
function toss(text: string, from: DOMRect, i: number) {
  const to = (document.querySelector('.bag') ?? document.querySelector('.pal'))?.getBoundingClientRect(); if (!to || !moving()) return
  const e = document.createElement('span'), dx = to.left + to.width / 2 - from.left, dy = to.top + to.height / 2 - from.top; e.className = 'tossed'; e.textContent = text; e.ariaHidden = 'true'; e.popover = 'manual'; Object.assign(e.style, { left: `${from.left}px`, top: `${from.top}px` }); document.body.append(e); e.showPopover()
  const run = e.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px,${dy * .5 - 64}px) rotate(-6deg)`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: .3 }], { duration: 560, delay: i * 70, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' })
  run.finished.then(() => nudgeCat('hop', 420), () => {}).finally(() => e.remove())
}
export function useBasket() {
  const app = useApp(), [, draw] = useReducer((n: number) => n + 1, 0); useEffect(() => { heard.add(draw); return () => { heard.delete(draw) } }, [])
  const has = (text: string) => { const k = fold(text); return held.some(h => fold(h.text) === k) }, read = () => app.run(async () => set(await call('basket')))
  const save = (l: Held[]) => { set(l); return app.run(async () => { const r = await call<{ list: Held[]; undo: number }>('setBasket', l); set(r.list); return r }) }
  return { list: held, has, read,
    add(l: Held[], from?: Element | DOMRect | null) {
      const fresh = l.filter((h, i) => h.text.trim() && !has(h.text) && l.findIndex(x => fold(x.text) === fold(h.text)) === i); if (!fresh.length) return app.mew(tr('Từ này nằm trong rổ rồi.'))
      const at = from instanceof Element ? from.getBoundingClientRect() : from; if (at) fresh.slice(0, 6).forEach((h, i) => toss(h.text, at, i)); void save([...held, ...fresh]); app.mew(fresh.length === 1 ? tr`Bắt được "${fresh[0]!.text}"!` : tr`Bắt được ${fresh.length} từ!`)
    },
    drop: (text: string) => void save(held.filter(h => fold(h.text) !== fold(text))),
    async empty() { const r = await save([]); if (r) app.undo(tr('Đã đổ hết rổ.'), r.undo, tr('Đã lấy lại rổ.'), read) },
    /** quet: đưa cả rổ vào Danh sách chờ. cat: cất cả rổ vào Của bạn. */
    async act(what: 'quet' | 'cat') {
      const r = await app.run(() => call<{ added: number; undo: number }>('basketDo', what)); if (!r) return; set([]); app.reload(true)
      app.undo(what === 'quet' ? r.added ? tr`Đã đưa ${r.added} từ vào Danh sách chờ.` : tr('Các từ này đã nằm trong Danh sách chờ rồi.') : r.added ? tr`Đã cất ${r.added} từ vào Của bạn.` : tr('Các từ này đã có trong Của bạn rồi.'), r.undo, tr('Đã lấy lại rổ.'), read)
    } }
}
/** Cho kéo một hay nhiều từ tới rổ. */
export const give = (e: DragEvent, l: Held[]) => { e.dataTransfer.setData(DRAG, JSON.stringify(l)); e.dataTransfer.setData('text/plain', l.map(h => h.text).join('\n')); e.dataTransfer.effectAllowed = 'copy' }
/** Nhận từ được kéo tới, kể cả chữ bôi đen kéo từ chỗ khác trong app. */
function useCatch() {
  const b = useBasket(), [over, setOver] = useState(false)
  return { 'data-over': over || undefined, onDragOver: (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setOver(true) }, onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) },
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); const own = e.dataTransfer.getData(DRAG); let l: Held[] = []; try { l = own ? JSON.parse(own) : e.dataTransfer.getData('text/plain').split('\n').map(t => ({ text: pickable(t), country: '' })) } catch { /* kéo thứ khác vào thì bỏ qua */ } l = l.filter(h => h.text); if (l.length) { b.add(l); nudgeCat('hop', 420) } } }
}
/** Một từ khóa bấm được: bấm là vào rổ, bấm lại là bỏ ra. look: nút nhỏ bên cạnh để xem kỹ từ đó. */
export function Word({ h, vi, look, off }: { h: Held; vi?: string; look?(): void; off?: boolean }) {
  const b = useBasket(), on = b.has(h.text)
  return <span className="kwchip" data-in={on || undefined}><button type="button" aria-pressed={on} disabled={off} draggable title={on ? tr('Bỏ ra khỏi rổ') : tr('Bỏ vào rổ')} onDragStart={e => give(e, [h])} onClick={e => on ? b.drop(h.text) : b.add([h], e.currentTarget)}><Icon n={on ? 'check' : 'add'} /><span>{h.text}{vi && <small>{vi}</small>}</span></button>
    {look && <button type="button" disabled={off} aria-label={tr`Xem kỹ ${h.text}`} title={tr('Xem kỹ')} onClick={look}><Icon n="right" /></button>}</span>
}
/** Những từ đang nằm trong rổ và việc làm được với cả rổ. */
function Inside({ leave, children }: { leave?(): void; children?: ReactNode }) {
  const b = useBasket(), [naming, setNaming] = useState(false), n = b.list.length, set = b.list[0]?.set ?? '', same = b.list.every(h => h.set === set) ? set : ''
  return <>{n > 0 ? <ul className="inbag">{b.list.map(h => <li key={h.text}>{h.country && <Flag c={h.country} />}<span>{h.text}</span><button type="button" aria-label={tr`Bỏ ${h.text} ra khỏi rổ`} title={tr('Bỏ ra khỏi rổ')} onClick={() => b.drop(h.text)}><Icon n="clear" /></button></li>)}</ul> : <p className="soft-text">{tr('Rổ đang trống. Bấm vào một từ, hoặc kéo từ thả vào đây.')}</p>}
    {n > 0 && <div className="bagacts"><button type="button" className="primary" title={tr('Đưa cả rổ vào Danh sách chờ, app quét lần lượt')} onClick={() => { leave?.(); void b.act('quet') }}><Icon n="hangcho" />{tr('Quét cả rổ')}</button><button type="button" title={tr('Cất vào tab Của bạn để dùng sau')} onClick={() => { leave?.(); void b.act('cat') }}><Icon n="save" />{tr('Lưu lại')}</button><button type="button" onClick={() => setNaming(true)}><Icon n="luu" />{tr('Thành ngách')}</button><button type="button" className="only ghost" aria-label={tr('Đổ hết rổ')} title={tr('Đổ hết rổ')} onClick={() => { leave?.(); void b.empty() }}><Icon n="del" /></button>{children}</div>}
    {naming && <NicheDialog name={same} words={b.list.map(h => h.text)} country={b.list.find(h => h.country)?.country ?? ''} basket onClose={() => setNaming(false)} done={() => { leave?.(); void b.read() }} />}</>
}
/** Rổ trải ra ở đáy trang Từ khóa, mèo ngồi ngay bên cạnh. */
export function BasketBar() {
  const b = useBasket(), drop = useCatch()
  return <section className="basket" data-empty={!b.list.length || undefined} aria-label={tr('Rổ từ khóa')} {...drop}><span className="bag"><Icon n="ro" />{b.list.length > 0 && <b>{b.list.length}</b>}</span><Inside /></section>
}
/** Ở các trang khác rổ thu nhỏ lại, nằm trên đầu mèo. Rổ trống thì không hiện. */
function BasketPill() {
  const b = useBasket(), drop = useCatch(), [open, setOpen] = useState(false), n = b.list.length
  return <>{n > 0 && <button type="button" className="bag small" aria-label={tr`Rổ từ khóa, ${n} từ`} title={tr`Rổ từ khóa, ${n} từ`} {...drop} onClick={() => setOpen(true)}><Icon n="ro" /><b>{n}</b></button>}
    {open && <Dialog title={tr('Rổ từ khóa')} wide onClose={() => setOpen(false)}><Inside leave={() => setOpen(false)} /><div className="acts"><button type="button" onClick={() => setOpen(false)}><Icon n="clear" />{tr('Đóng')}</button></div></Dialog>}</>
}
/** Bôi đen chữ ở bất cứ trang nào thì có nút bỏ chữ đó vào rổ. Ô nhập một dòng thì không, vì ở đó có thể là key. */
function PickTip() {
  const b = useBasket(), ref = useRef<HTMLButtonElement>(null), [at, setAt] = useState<{ text: string; x: number; y: number; host: Element } | null>(null)
  useEffect(() => {
    const look = (e: PointerEvent | KeyboardEvent) => {
      if (e.target instanceof Node && ref.current?.contains(e.target)) return
      const el = document.activeElement, field = el instanceof HTMLTextAreaElement && el.selectionStart !== el.selectionEnd ? el : null, s = getSelection(); if (!field && (!s?.rangeCount || s.isCollapsed || el instanceof HTMLInputElement)) return setAt(null)
      const text = pickable(field ? field.value.slice(field.selectionStart, field.selectionEnd) : s!.toString()), near = field ?? s!.anchorNode?.parentElement; if (!text || !near || near.closest('.pal,.bag,.basket')) return setAt(null)
      const r = field ? field.getBoundingClientRect() : s!.getRangeAt(0).getBoundingClientRect(), [x, y] = field && e instanceof PointerEvent ? [e.clientX, e.clientY - 8] : [r.left + r.width / 2, r.top]
      setAt({ text, x: Math.max(80, Math.min(innerWidth - 80, x)), y: y < 48 ? r.bottom + 44 : y, host: near.closest('dialog[open]') ?? document.body })
    }
    const up = (e: PointerEvent) => void setTimeout(look, 0, e), key = (e: KeyboardEvent) => { if (e.key === 'Escape') setAt(null); else if (e.shiftKey || e.key === 'Shift') look(e) }, hide = () => setAt(null), down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) hide() }
    document.addEventListener('pointerup', up); document.addEventListener('keyup', key); document.addEventListener('pointerdown', down); document.addEventListener('scroll', hide, true); window.addEventListener('blur', hide)
    return () => { document.removeEventListener('pointerup', up); document.removeEventListener('keyup', key); document.removeEventListener('pointerdown', down); document.removeEventListener('scroll', hide, true); window.removeEventListener('blur', hide) }
  }, [])
  useLayoutEffect(() => { if (at) ref.current?.showPopover() }, [at])
  return at && createPortal(<button ref={ref} type="button" className="picktip" popover="manual" style={{ left: at.x, top: at.y }} title={at.text} onPointerDown={e => e.preventDefault()} onClick={e => { b.add([{ text: at.text, country: '' }], e.currentTarget.getBoundingClientRect()); getSelection()?.removeAllRanges(); setAt(null) }}><Icon n="ro" />{tr('Bỏ vào rổ')}</button>, at.host)
}
/** Phần của rổ có mặt ở mọi trang. full: trang đang mở đã có rổ lớn. */
export function BasketHome({ full }: { full: boolean }) {
  const b = useBasket(), app = useApp(); useEffect(() => { void b.read() }, [app.boot.sample])
  return <>{!full && <BasketPill />}<PickTip /></>
}
