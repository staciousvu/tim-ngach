import { useEffect, useRef, useState } from 'react'
import { Icon, type IconName } from './lib.tsx'

export type Action = { icon: IconName; text: string; run(): void }
/** Nút ba chấm. Bảng lệnh nằm trên mọi lớp khác nên không bị khung bảng cắt mất. */
export function Menu({ label, items }: { label: string; items: Action[] }) {
  const btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), closed = useRef(0)
  useEffect(() => {
    const b = box.current; if (!open || !b || !btn.current) return
    b.showPopover()
    const r = btn.current.getBoundingClientRect(), below = r.bottom + 4
    b.style.left = `${Math.max(8, Math.min(r.right - b.offsetWidth, innerWidth - b.offsetWidth - 8))}px`
    b.style.top = `${below + b.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - b.offsetHeight - 4) : below}px`
    b.querySelector('button')?.focus()
    const main = btn.current.closest('main, .dlg'), hide = () => setOpen(false)
    main?.addEventListener('scroll', hide); window.addEventListener('resize', hide)
    return () => { main?.removeEventListener('scroll', hide); window.removeEventListener('resize', hide) }
  }, [open])
  const move = (e: React.KeyboardEvent) => {
    const l = [...box.current!.querySelectorAll('button')], i = l.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: (i + 1) % l.length, ArrowUp: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); l[to]!.focus() } else if (e.key === 'Tab') setOpen(false)
  }
  return <><button ref={btn} className="dots" aria-label={label} title="Thêm thao tác" aria-haspopup="menu" aria-expanded={open} onClick={() => { if (open || Date.now() - closed.current > 200) setOpen(!open) }}><Icon n="more" /></button>
    {open && <div ref={box} popover="auto" role="menu" className="menu" onKeyDown={move} onToggle={e => { if ((e.nativeEvent as ToggleEvent).newState === 'closed') { closed.current = Date.now(); setOpen(false) } }}>
      {items.map(a => <button key={a.text} role="menuitem" onClick={() => { setOpen(false); btn.current?.focus(); a.run() }}><Icon n={a.icon} />{a.text}</button>)}</div>}</>
}
