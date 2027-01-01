import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { span } from '../core/filters.ts'
import type { ItemKind } from '../core/types.ts'
import { fmt, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Mã các mục đã đánh dấu. Trang giữ, để đổi bảng sang lưới hay đổi thẻ rồi quay lại vẫn còn. */
export type Ticked = [ReadonlySet<string>, (s: ReadonlySet<string>) => void]
export type Picks = ReturnType<typeof usePicks>
/** muc: một mục ở Danh sách chờ. */
type Kind = ItemKind | 'muc'
export const pickedText = (kind: Kind, n: number) => kind === 'muc' ? tr`Đã chọn ${fmt(n)} mục` : kind === 'video' ? tr`Đã chọn ${fmt(n)} video` : tr`Đã chọn ${fmt(n)} kênh`
/** Chọn nhiều mục để làm một việc một lần. list: các mục đang hiện, theo thứ tự; every: cả danh sách.
 *  Việc làm chỉ đụng tới mục đang hiện (on). Mục đã đánh dấu mà bị bộ lọc ẩn (hidden) thì chờ ở đó, bỏ lọc là hiện lại. */
export function usePicks(kind: Kind, list: string[], every: string[], [ticked, put]: Ticked) {
  const last = useRef<string | null>(null), ids = useMemo(() => [...new Set(list)], [list]), on = ids.filter(i => ticked.has(i))
  // Xong việc thì thanh nút, và có khi cả hộp vừa đóng, biến mất cùng lúc. Chờ vẽ lại xong mới trả con trỏ bàn phím về ô vừa bấm; ô đó không còn thì về ô đầu.
  // Tìm lại ô theo mã chứ không giữ ô cũ, vì đổi bộ lọc hay đổi cách xem là các ô được vẽ mới.
  const left = useRef(false)
  useEffect(() => {
    if (!left.current || on.length) return
    left.current = false; if (document.activeElement !== document.body) return
    const l = [...document.querySelectorAll<HTMLElement>('main:not([inert]) .tick input')].filter(e => e.offsetParent); (l.find(e => e.dataset.id === last.current) ?? l[0])?.focus({ preventScroll: true })
  })
  const turn = (l: string[], yes: boolean) => { const n = new Set(ticked); for (const i of l) if (yes) n.add(i); else n.delete(i); put(n) }
  return {
    kind, ids, on, hidden: ticked.size ? new Set(every.filter(i => ticked.has(i))).size - on.length : 0, has: (id: string) => ticked.has(id),
    /** Bấm ô chọn của một mục. run: giữ Shift thì cả dãy từ lần bấm trước tới đây cùng theo. */
    flip: (id: string, yes: boolean, run: boolean) => { turn(run ? span(ids, last.current, id) : [id], yes); last.current = id },
    all: (yes: boolean) => turn(ids, yes),
    /** Xong việc: bỏ dấu các mục đang hiện. */
    done: () => { left.current = true; turn(on, false) },
  }
}
/** Ô chọn của một mục. */
export const Tick = ({ p, id, name }: { p: Picks; id: string; name: string }) => <label className="tick"><input type="checkbox" data-id={id} aria-label={tr`Chọn ${name}`} title={tr('Giữ Shift để chọn cả dãy')} checked={p.has(id)} onMouseDown={e => { if (e.shiftKey) e.preventDefault() }} onChange={e => p.flip(id, e.target.checked, (e.nativeEvent as MouseEvent).shiftKey)} /></label>
/** Ô ở tên cột: chọn hết hoặc bỏ hết các mục đang hiện. */
export function TickAll({ p }: { p: Picks }) {
  const all = p.ids.length > 0 && p.on.length === p.ids.length
  return <label className="tick"><input type="checkbox" aria-label={tr('Chọn tất cả')} title={tr('Chọn tất cả')} checked={all} ref={e => { if (e) e.indeterminate = p.on.length > 0 && !all }} onChange={() => p.all(!all)} /></label>
}
/** Thanh nút nổi ở đáy khi đang chọn. Nằm ở đáy để danh sách không bị đẩy xuống ngay dưới con trỏ. children: các nút việc. */
export function Batch({ p, children }: { p: Picks; children: ReactNode }) {
  if (!p.on.length) return null
  return <div className="batch" role="group" aria-label={tr('Việc cho các mục đã chọn')}><p aria-live="polite"><b>{pickedText(p.kind, p.on.length)}</b>{p.hidden > 0 && <span>{tr`${fmt(p.hidden)} mục nữa đang bị bộ lọc ẩn`}</span>}</p>
    {p.on.length < p.ids.length && <button className="ghost" onClick={() => p.all(true)}><Icon n="check" />{tr`Chọn cả ${fmt(p.ids.length)}`}</button>}<span className="grow" />{children}
    <button className="ghost" onClick={p.done}><Icon n="clear" />{tr('Bỏ chọn')}</button></div>
}
