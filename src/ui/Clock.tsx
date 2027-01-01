import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { Boot } from './lib.tsx'
import { call, Flag, Icon, useApp, useVisible } from './lib.tsx'
import { apart, type Clock as Choice, clockAt, ZONES } from '../core/zone.ts'
import { tr } from '../core/lang.ts'

/** Giờ hiện tại, nhảy đúng lúc đồng hồ máy sang giây mới. Cửa sổ ẩn thì nghỉ. */
function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { if (!on) return; let t = 0; const tick = () => { const n = Date.now(); setNow(n); t = window.setTimeout(tick, 1000 - n % 1000 + 5) }; tick(); return () => clearTimeout(t) }, [on])
  return now
}
const Hands = ({ zone, now, h12 }: { zone: string; now: number; h12: boolean }) => { const c = clockAt(zone, now, h12); return <><b>{c.time}</b><span className="sec">:{c.sec}</span>{c.half && <small>{c.half}</small>}</> }
/** Đồng hồ trên thanh tiêu đề. Bấm vào xem giờ nhiều nơi cùng lúc, chọn nơi nào thì thanh tiêu đề hiện giờ nơi đó. */
export function Clock() {
  const app = useApp(), c = app.boot.prefs.clock, now = useNow(useVisible()), box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), at = ZONES.find(z => z.id === c.zone)
  useEffect(() => { const e = box.current!, f = (v: Event) => { const on = (v as ToggleEvent).newState === 'open'; setOpen(on); if (on) requestAnimationFrame(() => e.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })) }; e.addEventListener('toggle', f); return () => e.removeEventListener('toggle', f) }, [])
  const pick = (zone: string) => { const clock: Choice = { ...c, zone }; app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, clock } }); void app.run(() => call<Boot>('setPrefs', { clock })).then(b => { if (!b) app.reload() }); box.current?.hidePopover() }
  const row = (id: string, flag: string, name: string, note: string) => { const night = clockAt(id, now).night; return <li key={id}><button type="button" aria-pressed={c.zone === id} onClick={() => pick(id)}>{flag ? <Flag c={flag} /> : <Icon n={id ? 'nuoc' : 'maytinh'} />}<span><b>{name}</b><small>{note}</small></span>
    <em title={night ? tr('Đang là ban đêm') : tr('Đang là ban ngày')}><Icon n={night ? 'yen' : 'nang'} /></em><span className="at"><span className="hands"><Hands zone={id} now={now} h12={c.h12} /></span>{id && <small>{apart(id, now)}</small>}</span></button></li> }
  return <><button type="button" className="live clock" popoverTarget="gio-the-gioi" title={at ? tr`Giờ ${at.name}. Bấm để đổi múi giờ.` : tr('Giờ trên máy. Bấm để đổi múi giờ.')} style={{ anchorName: '--clock' } as CSSProperties}>{at?.c ? <Flag c={at.c} /> : <Icon n={at ? 'nuoc' : 'gio'} />}<span className="hands"><Hands zone={c.zone} now={now} h12={c.h12} /></span></button>
    <div ref={box} id="gio-the-gioi" popover="auto" className="menu signs zones" role="dialog" aria-label={tr('Giờ thế giới')}><h2>{tr('Giờ thế giới')}</h2>
      {open && <><ul>{row('', '', tr('Giờ trên máy'), tr('Theo giờ Windows của bạn'))}{ZONES.map(z => row(z.id, z.c, z.name === 'Hà Nội' ? tr('Hà Nội') : z.name, tr(z.at)))}</ul>
        <div className="foot"><button type="button" onClick={() => { box.current?.hidePopover(); app.go('caidat', 'chung') }}><Icon n="caidat" />{tr('Cài đặt đồng hồ')}</button></div></>}</div></>
}
