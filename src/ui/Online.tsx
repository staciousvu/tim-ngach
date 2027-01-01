import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { queueFacts, type Sign, signs } from '../core/health.ts'
import { AI_NAME } from '../core/prefs.ts'
import { Icon, type IconName, useAi, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Máy có đang nối mạng không, theo Windows. Đổi lúc app đang mở thì báo một câu. */
function useOnline() {
  const { toast } = useApp(), [on, setOn] = useState(navigator.onLine), say = useRef(toast); say.current = toast
  useEffect(() => {
    const look = () => { setOn(navigator.onLine); say.current(navigator.onLine ? tr('Đã có mạng lại.') : tr('Mất mạng. Phần đã lưu vẫn xem được, còn quét và AI phải đợi có mạng.')) }
    window.addEventListener('online', look); window.addEventListener('offline', look); return () => { window.removeEventListener('online', look); window.removeEventListener('offline', look) }
  }, [])
  return on
}
const ICON: Record<Sign['k'], IconName> = { mang: 'nuoc', youtube: 'play', ai: 'ai', hangcho: 'hangcho', ban: 'capnhat' }
/** Nút Online trên thanh tiêu đề. Bấm vào mở bảng tình trạng, mỗi dòng dẫn tới đúng chỗ để xem hoặc sửa. */
export function Online() {
  const { boot, queue, update, go, askUpdate } = useApp(), ai = useAi(), on = useOnline(), box = useRef<HTMLDivElement>(null), word = on ? 'Online' : tr('Mất mạng')
  const list = signs({ online: on, sample: boot.sample, ai: AI_NAME[ai.want], model: ai.model.name, ready: !!ai.who, rest: boot.down[ai.model.id]?.why ?? null, ...queueFacts(queue), version: boot.version, update })
  const open: Partial<Record<Sign['k'], () => void>> = { youtube: () => go('caidat', 'key', 'youtube'), ai: () => go('caidat', 'key', ai.want), hangcho: () => go('hangcho'), ban: () => update?.state === 'ready' ? askUpdate() : go('caidat', 'gioithieu') }
  const inside = (s: Sign) => <><Icon n={ICON[s.k]} /><span><b>{s.name}</b><small>{s.note}</small></span><i data-tone={s.tone} /></>
  return <><button type="button" className="live" data-on={on || undefined} popoverTarget="tinh-trang" aria-label={tr`Tình trạng app: ${word}`} title={tr('Xem tình trạng app')} style={{ anchorName: '--live' } as CSSProperties}><i />{word}</button>
    <div ref={box} id="tinh-trang" popover="auto" className="menu signs" role="dialog" aria-label={tr('Tình trạng app')}><h2>{tr('Tình trạng app')}</h2>
      <ul>{list.map(s => <li key={s.k}>{open[s.k] ? <button type="button" onClick={() => { box.current?.hidePopover(); open[s.k]!() }}>{inside(s)}</button> : <p>{inside(s)}</p>}</li>)}</ul></div></>
}
