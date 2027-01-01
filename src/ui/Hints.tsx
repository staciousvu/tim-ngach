import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { enough, type Found, type Hint, hints, type Known, lead, pool } from '../core/hints.ts'
import type { Title } from '../core/wiki.ts'
import { call, Icon, type IconName } from './lib.tsx'
import { tr } from '../core/lang.ts'

const ICON: Record<Hint['from'], IconName> = { tim: 'lichsu', luu: 'save', the: 'tukhoa', wiki: 'nuoc' }
const from = (h: Hint) => h.from === 'tim' ? tr('Đã tìm') : h.from === 'luu' ? tr('Đã lưu') : h.from === 'the' ? tr('Thẻ video') : h.about ? `Wikipedia: ${h.about}` : 'Wikipedia'
/** Ô gõ từ khóa, gõ tới đâu gợi ý tới đó. Chọn một gợi ý chỉ điền chữ, chưa quét, để còn chọn nước và ngày. Thiếu gợi ý thì vẫn gõ bình thường nên không báo lỗi. */
export function HintInput({ label, value, onChange, country, box, placeholder }: { label: string; value: string; onChange(v: string): void; country: string; box: RefObject<HTMLInputElement | null>; placeholder: string }) {
  const [known, setKnown] = useState<ReturnType<typeof pool>>([]), [found, setFound] = useState<Found | null>(null), [open, setOpen] = useState(false), [at, setAt] = useState(-1), list = useRef<HTMLUListElement>(null)
  const shown = useMemo(() => open ? hints(known, found, value) : [], [open, known, found, value]), on = shown.length > 0
  const load = () => void call<Known>('known').then(k => setKnown(pool(k)), () => {}) // đọc lại mỗi lần vào ô, vì vừa quét xong là có thêm thẻ
  useEffect(() => {
    if (!open || !enough(value)) return
    let mine = true; const t = setTimeout(() => void call<Title[]>('titles', value, country).then(l => { if (mine) setFound({ for: value, list: l }) }, () => {}), 180)
    return () => { mine = false; clearTimeout(t) }
  }, [open, value, country])
  const close = () => { setOpen(false); setAt(-1) }, show = () => { setOpen(true); setAt(-1) }, pick = (h: Hint) => { onChange(h.text); close() }
  const move = (by: number) => { const n = shown.length + 1, to = (at + 1 + by + n) % n - 1; setAt(to); list.current?.children[Math.max(0, to)]?.scrollIntoView({ block: 'nearest' }) } // -1 là chữ đang gõ
  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return // đang gõ dở một chữ có dấu
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (on) move(e.key === 'ArrowDown' ? 1 : -1); else show() }
    else if (e.key === 'Enter') { if (on && shown[at]) { e.preventDefault(); pick(shown[at]) } else close() }
    else if (e.key === 'Escape' && on) { e.preventDefault(); e.stopPropagation(); close() }
  }
  return <div className="term"><label>{label}<input ref={box} role="combobox" autoComplete="off" spellCheck={false} aria-expanded={on} aria-controls="goi-y" aria-autocomplete="list" aria-activedescendant={on && at >= 0 ? `goi-y-${at}` : undefined} value={value} placeholder={placeholder} onFocus={load} onClick={show} onBlur={close} onChange={e => { onChange(e.target.value); show() }} onKeyDown={key} /></label>
    {on && <div className="hints" onMouseDown={e => e.preventDefault()}><ul ref={list} id="goi-y" role="listbox" aria-label={tr('Gợi ý từ khóa')}>{shown.map((h, i) => { const n = lead(h.text, value); return <li key={h.from + h.text} id={`goi-y-${i}`} role="option" aria-selected={i === at} onMouseMove={() => { if (at !== i) setAt(i) }} onClick={() => pick(h)}><Icon n={ICON[h.from]} /><span>{h.text.slice(0, n)}<b>{h.text.slice(n)}</b></span><small>{from(h)}</small></li> })}</ul><p aria-hidden="true">{at >= 0 ? tr('Enter để chọn từ này, Esc để đóng') : tr('Enter để quét, mũi tên để chọn gợi ý, Esc để đóng')}</p></div>}</div>
}
