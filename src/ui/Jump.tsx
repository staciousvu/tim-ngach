import { useEffect, useRef, useState } from 'react'
import { byName } from '../core/filters.ts'
import type { Channel, Idea, Niche } from '../core/types.ts'
import { call, Icon, type IconName, NAV, PARTS, useApp } from './lib.tsx'
import { useModal } from './motion.ts'
import { tr, trs } from '../core/lang.ts'

type Spot = { key: string; icon: IconName; text: string; kind: string; run(): void }
/** Kênh vừa soi và kênh theo dõi, bằng số đang có trong máy. */
export type Peeks = { peeks: Channel[]; follows: Channel[] }
/** Hộp Đi nhanh (Ctrl+K): gõ vài chữ là tới trang, nhóm cài đặt, ngách, ý tưởng hoặc kênh. Trang đã bỏ khỏi menu vẫn tìm được ở đây. */
export function Jump({ onClose }: { onClose(): void }) {
  const app = useApp(), ref = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null), [text, setText] = useState(''), [at, setAt] = useState(0), [mine, setMine] = useState<Spot[]>([])
  useModal(ref)
  useEffect(() => { void app.run(async () => {
    const [niches, ideas, c] = await Promise.all([call<Niche[]>('niches'), call<Idea[]>('ideas'), call<Peeks>('peeks')])
    setMine([...niches.map((n): Spot => ({ key: 'n' + n.id, icon: 'luu', text: n.name, kind: tr('Ngách'), run: () => app.openNiche(n.id) })), ...ideas.map((i): Spot => ({ key: 'i' + i.id, icon: 'ytuong', text: i.title, kind: tr('Ý tưởng'), run: () => app.openIdea(i.id) })),
      ...[...new Map([...c.peeks, ...c.follows].map(x => [x.id, x])).values()].map((x): Spot => ({ key: 'c' + x.id, icon: 'kenh', text: x.title, kind: tr('Kênh'), run: () => app.openChannel(x.id) }))])
  }) }, [])
  const q = text.trim(), pages = NAV.flatMap(g => g.items).map(([p, vn]): Spot => ({ key: p, icon: p, text: trs(vn), kind: tr('Trang'), run: () => app.go(p) })), parts = PARTS.map(([k, vn, icon]): Spot => ({ key: 'p' + k, icon, text: tr(vn), kind: tr('Cài đặt'), run: () => app.go('caidat', k) }))
  const found = q ? [...byName([...pages, ...parts, ...mine], q).slice(0, 40), { key: 'tim:', icon: 'tim', text: tr`Đưa "${q}" vào ô tìm`, kind: tr('Tìm ngách'), run: () => app.fillSearch(q, '') } satisfies Spot] : pages
  const pick = (s: Spot | undefined) => { if (s) { onClose(); s.run() } }, move = (to: number) => { setAt(to); list.current?.children[to]?.scrollIntoView({ block: 'nearest' }) }
  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return // đang gõ dở một chữ có dấu
    if (e.key === 'Enter') { e.preventDefault(); pick(found[at]) } else if (e.key === 'ArrowDown') { e.preventDefault(); move((at + 1) % found.length) } else if (e.key === 'ArrowUp') { e.preventDefault(); move((at - 1 + found.length) % found.length) }
  }
  return <dialog ref={ref} className="jump" aria-label={tr('Đi nhanh')} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }}><div>
    <label><Icon n="tim" /><input autoFocus role="combobox" aria-expanded aria-controls="jump" aria-autocomplete="list" aria-activedescendant={`jump-${at}`} aria-label={tr('Đi nhanh')} value={text} maxLength={200} onChange={e => { setText(e.target.value); setAt(0); list.current?.scrollTo(0, 0) }} onKeyDown={key} placeholder={tr('Gõ tên trang, ngách, ý tưởng hoặc kênh')} /><kbd>Esc</kbd></label>
    <ul ref={list} id="jump" role="listbox" aria-label={tr('Kết quả')}>{found.map((s, i) => <li key={s.key} id={`jump-${i}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => pick(s)}><Icon n={s.icon} /><span>{s.text}</span>{q && <small>{s.kind}</small>}</li>)}</ul></div></dialog>
}
/** Phím tắt của cả app. Ctrl+K mở hay đóng hộp Đi nhanh, Ctrl+F tới ô lọc theo chữ của trang hoặc hộp đang mở. none: trang này không có ô lọc. */
export function useKeyboard(jump: (f: (on: boolean) => boolean) => void, none: () => void) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || !['KeyK', 'KeyF'].includes(e.code)) return
      e.preventDefault(); if (e.repeat) return
      const box = [...document.querySelectorAll('dialog:modal')].at(-1)
      if (e.code === 'KeyK') { if (!box || box.classList.contains('jump')) jump(on => !on); return }
      const field = [...(box ?? document.querySelector('main:not([inert])'))?.querySelectorAll<HTMLInputElement>('[data-find]') ?? []].find(x => x.checkVisibility())
      if (field) { field.focus(); field.select() } else if (!box) none()
    }
    window.addEventListener('keydown', down); return () => window.removeEventListener('keydown', down)
  }, [])
}
