import { useEffect, useRef, useState } from 'react'
import { locked, type Now, type Why } from '../core/choice.ts'
import { BRUSH } from '../core/draw.ts'
import { DEFAULT_MODEL, type Model, modelOf, MODELS } from '../core/models.ts'
import { type Ai, AI_NAME, AIS } from '../core/prefs.ts'
import { type Boot, call, dateTime, Icon, money, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Vì sao một model chưa chọn được, nói để người dùng biết phải làm gì. */
export function whyText(why: Why, ai: Ai, until?: number): string {
  return why === 've' ? tr`${AI_NAME[ai]} không tạo được ảnh.` : why === 'chianh' ? tr('Tạo ảnh chỉ nhận tệp ảnh.') : why === 'key' ? tr`Chưa có key ${AI_NAME[ai]}.` : why === 'tep' ? tr('Không đọc được tệp đang đính kèm.') : why === 'ngay' ? until ? tr`Hết lượt hôm nay. Dùng lại từ ${dateTime(until)}.` : tr('Hết lượt hôm nay.') : why === 'phut' ? tr('Hỏi quá nhanh, đang nghỉ khoảng một phút.') : why === 'tien' ? tr('Hết tiền hoặc chưa bật thanh toán.') : why === 'model' ? tr('Key của bạn chưa dùng được model này.') : tr`Key ${AI_NAME[ai]} bị từ chối.`
}
const READS: Record<Ai, string> = { gemini: 'Đọc được ảnh, PDF, Word, Excel, PowerPoint và tệp chữ.', chatgpt: 'Đọc được ảnh, PDF, Word, Excel, PowerPoint và tệp chữ.', claude: 'Đọc được ảnh, PDF và tệp chữ. Không đọc được Word, Excel, PowerPoint.' }

/** again: nút Trả lời lại. Model chọn ở đó chỉ dùng cho câu này, Cài đặt giữ nguyên.
 * Nút chọn model ngay cạnh ô nhắn tin. Model nào chưa dùng được thì mờ đi, không bấm được và ghi rõ vì sao. Đổi ở đây là đổi cho cả app, như trong Cài đặt. */
export function Brain({ now, off, again }: { now: Now; off?: boolean; again?(ai: Ai, model: string): void }) {
  const app = useApp(), { ai, models } = app.boot.prefs, mine = modelOf(ai, models[ai]), btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), closed = useRef(0), [busy, setBusy] = useState(false)
  const stuck = AIS.some(a => MODELS[a].some(m => { const w = locked(now, a, m.id); return w && w !== 'key' && w !== 'tep' }))
  useEffect(() => {
    const b = box.current, at = btn.current?.getBoundingClientRect(); if (!open || !b || !at) return
    const up = at.top > innerHeight / 2; b.toggleAttribute('data-up', up); b.showPopover(); b.style.left = `${Math.max(8, Math.min(at.left, innerWidth - b.offsetWidth - 8))}px`; b.style.maxHeight = `${(up ? at.top : innerHeight - at.bottom) - 52}px`; b.style[up ? 'bottom' : 'top'] = `${up ? innerHeight - at.top + 4 : at.bottom + 4}px`
    b.querySelector<HTMLElement>(again ? 'button:not(:disabled)' : '[aria-checked=true]:not(:disabled), [role=menuitemradio]:not(:disabled), button')?.focus()
    const hide = () => setOpen(false); window.addEventListener('resize', hide); return () => { window.removeEventListener('resize', hide); if (b.matches(':popover-open')) b.hidePopover() }
  }, [open])
  const move = (e: React.KeyboardEvent) => {
    const l = [...box.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLButtonElement), to = { ArrowDown: (i + 1) % l.length, ArrowUp: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); l[to]?.focus() } else if (e.key === 'Tab') setOpen(false)
  }
  const take = async (a: Ai, m: Model) => { setOpen(false); btn.current?.focus(); if (again) return again(a, m.id); if (a === ai && m.id === mine.id) return; setBusy(true); const b = await app.run(() => call<Boot>('setPrefs', { ai: a, models: { ...models, [a]: m.id } })); setBusy(false); if (b) app.setBoot(b) }
  const group = (a: Ai) => <div key={a} role="group" aria-label={AI_NAME[a]}><p><b>{AI_NAME[a]}</b><small>{tr(READS[a])}</small>{!now.has[a] && <button type="button" role="menuitem" onClick={() => { setOpen(false); app.go('caidat', 'key', a) }}><Icon n="chiakhoa" />{tr('Thêm key')}</button>}</p>
    {MODELS[a].filter(m => !again || a !== ai || m.id !== mine.id).map(m => { const why = locked(now, a, m.id), on = a === ai && m.id === mine.id; return <button type="button" key={m.id} role={again ? 'menuitem' : 'menuitemradio'} aria-checked={again ? undefined : on} disabled={!!why} onClick={() => void take(a, m)}><Icon n={why ? 'lock' : on ? 'check' : 'ai'} /><span><span>{m.name}{m.id === DEFAULT_MODEL[a] && !why && <em>{tr('Nên dùng')}</em>}</span><small>{why ? whyText(why, a, now.down[m.id]?.until) : now.draw ? tr`Tạo ảnh bằng ${BRUSH[a]!.name}, khoảng ${money(BRUSH[a]!.usd)} một ảnh.` : tr(m.note)}</small></span></button> })}</div>
  const why = locked(now, ai, mine.id), flip = () => { if (open || Date.now() - closed.current > 200) setOpen(!open) }
  return <>{again ? <button ref={btn} type="button" className="tool" disabled={off} aria-haspopup="menu" aria-expanded={open} aria-label={tr('Trả lời lại')} title={tr('Trả lời lại')} onClick={flip}><Icon n="refresh" /></button>
    : <button ref={btn} type="button" className="brain-btn" disabled={off || busy} aria-haspopup="menu" aria-expanded={open} aria-label={tr`Model đang trả lời: ${mine.name}. Bấm để đổi.`} title={tr('Đổi AI hoặc model')} onClick={flip}><Icon n={why ? 'lock' : 'ai'} /><span>{mine.name}</span><Icon n="up" /></button>}
    {open && <div ref={box} popover="auto" role="menu" className="menu brain" aria-label={again ? tr('Trả lời lại bằng') : tr('Chọn AI trả lời')} onKeyDown={move} onToggle={e => { if ((e.nativeEvent as ToggleEvent).newState === 'closed') { closed.current = Date.now(); setOpen(false) } }}>
      {again && <div role="group" aria-label={tr('Trả lời lại')}><button type="button" role="menuitem" className="same" disabled={!!why} onClick={() => { setOpen(false); again(ai, mine.id) }}><Icon n={why ? 'lock' : 'refresh'} /><span><span>{tr`Trả lời lại, vẫn dùng ${mine.name}`}</span><small>{why ? whyText(why, ai, now.down[mine.id]?.until) : tr('Bản cũ vẫn được giữ để bạn so.')}</small></span></button></div>}
      {[ai, ...AIS.filter(a => a !== ai)].filter(a => !again || a !== ai || MODELS[a].length > 1).map(group)}<footer><small>{again ? tr('Model chọn ở đây chỉ trả lời câu này. Cài đặt của bạn giữ nguyên.') : tr('Đổi ở đây thì cả app dùng model đó, giống như đổi trong Cài đặt.')}</small>{stuck && <button type="button" role="menuitem" onClick={() => { setOpen(false); void app.run(async () => { app.setBoot(await call('wake')); app.toast(tr('Các model bị khóa đã mở lại. Hỏi thử một câu để xem dùng được chưa.')) }) }}><Icon n="refresh" />{tr('Cho thử lại')}</button>}</footer></div>}</>
}
