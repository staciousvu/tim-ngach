import { useEffect, useRef, useState } from 'react'
import { Icon, type IconName } from './lib.tsx'
import { moving } from './motion.ts'
import { tr } from '../core/lang.ts'

export type Action = { icon: IconName; text: string; run(): void; /** Lời giải thích ngắn đứng sau tên. */ note?: string }
/** Nút ba chấm. Bảng lệnh nằm trên mọi lớp khác nên không bị khung bảng cắt mất. icon: nút có hình và chữ riêng thay cho ba chấm, chữ lấy từ label. bare: chỉ có hình, rê chuột thì hiện tên. start: bảng mở thẳng mép trái của nút, cho nút nằm bên trái. */
export function Menu({ label, items, icon, off, bare, start }: { label: string; items: Action[]; icon?: IconName; off?: boolean; bare?: boolean; start?: boolean }) {
  const btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), closed = useRef(0)
  const [kept, setKept] = useState(false), shown = useRef(items); if (open) shown.current = items // giữ bảng cũ thêm một chút để nó kịp mờ đi
  useEffect(() => {
    const b = box.current; if (!open || !b || !btn.current) return
    const r = btn.current.getBoundingClientRect(), below = r.bottom + 4
    b.toggleAttribute('data-up', below + items.length * 36 + 10 > innerHeight - 8); b.showPopover()
    b.style.left = `${Math.max(8, Math.min(start ? r.left : r.right - b.offsetWidth, innerWidth - b.offsetWidth - 8))}px`
    b.style.top = `${below + b.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - b.offsetHeight - 4) : below}px`
    b.querySelector('button')?.focus()
    const main = btn.current.closest('main, .dlg'), hide = () => setOpen(false), away = () => { if (Math.abs(btn.current!.getBoundingClientRect().top - r.top) > 4) hide() } // báo cuộn của khung hình trước tới muộn thì nút vẫn đứng yên, không đóng
    main?.addEventListener('scroll', away); window.addEventListener('resize', hide)
    return () => { main?.removeEventListener('scroll', away); window.removeEventListener('resize', hide); if (b.matches(':popover-open')) b.hidePopover() }
  }, [open])
  useEffect(() => { if (open || !kept) return; const t = setTimeout(() => setKept(false), moving() ? 120 : 0); return () => clearTimeout(t) }, [open, kept])
  const move = (e: React.KeyboardEvent) => {
    const l = [...box.current!.querySelectorAll('button')], i = l.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: (i + 1) % l.length, ArrowUp: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); l[to]!.focus() } else if (e.key === 'Tab') setOpen(false)
  }
  return <><button ref={btn} type="button" className={bare ? 'tool' : icon ? 'opens' : 'dots'} aria-label={label} title={icon ? label : tr('Thêm thao tác')} disabled={off} aria-haspopup="menu" aria-expanded={open} onClick={() => { if (open || Date.now() - closed.current > 200) { setOpen(!open); setKept(true) } }}><Icon n={icon ?? 'more'} />{icon && !bare && <span>{label}</span>}</button>
    {kept && <div ref={box} popover="auto" role="menu" className="menu" aria-hidden={!open || undefined} onKeyDown={move} onToggle={e => { if (open && (e.nativeEvent as ToggleEvent).newState === 'closed') { closed.current = Date.now(); setOpen(false) } }}>
      {shown.current.map(a => <button type="button" key={a.text} role="menuitem" onClick={() => { setOpen(false); btn.current?.focus(); a.run() }}><Icon n={a.icon} />{a.text}{a.note && <small>{a.note}</small>}</button>)}</div>}</>
}
