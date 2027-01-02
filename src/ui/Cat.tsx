import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { gaze } from '../core/cat.ts'
import type { Live } from '../core/scene.ts'
import { useApp, useVisible } from './lib.tsx'
import { moving } from './motion.ts'

/** Để yên chừng này thì mèo ngủ. */
const NAP = 45_000
/** Thân, tai và đuôi. Vẽ hai lượt: lượt dưới là viền trắng để nền tối vẫn thấy, lượt trên là lông đen. */
const Shape = () => <><g className="whip"><g className="swing"><path className="brush" d="M425 462C505 470 540 400 505 335" /></g></g>
  <path d="M57 150L90 110L205 125L330 130L350 200L352 268C415 305 455 385 455 468Q455 485 438 485L74 485Q57 485 57 468Z" />
  <path className="ear-l" d="M57 40Q57 25 70 25Q76 26 80 30L205 125L150 200L57 200Z" /><path className="ear-r" d="M205 125L422 29Q434 25 440 36Q442 42 439 50L352 268L300 290L220 230Z" /></>
/** Mắt: tròng trắng, con ngươi, mí trên khép hờ như trong logo, và vạch cong khi ngủ. */
const Eye = ({ x, at }: { x: number; at: number }) => <><circle cx={x} cy={230} r={54} className="white" /><circle cx={at} cy={230} r={25} className="pupil" /><rect x={x - 57} y={124} width={114} height={106} className="lid" /><path className="smile" d={`M${x - 42} 238Q${x} 282 ${x + 42} 238`} /></>
/** Mèo đội mũ Noel, che dù khi mưa và cài hoa mai dịp Tết, theo nền động đang bật. */
const WEAR: Partial<Record<Live, ReactNode>> = {
  noel: <g className="wear"><path d="M128 118C150 10 250 -60 352 -22C306 2 296 50 300 104Z" fill="#d93a3a" /><circle cx={356} cy={-16} r={27} fill="#fff" /><rect x={108} y={92} width={212} height={44} rx={22} fill="#fff" transform="rotate(-4 214 114)" /></g>,
  mua: <g className="wear"><path d="M250 -10V128" stroke="#8a5a2b" strokeWidth={16} strokeLinecap="round" /><path d="M0 0Q20 -190 250 -200Q480 -190 500 0Q458 -38 417 0Q375 -38 333 0Q292 -38 250 0Q208 -38 167 0Q125 -38 83 0Q42 -38 0 0Z" fill="#2f86d6" /><path d="M167 0Q175 -150 250 -200Q325 -150 333 0Q292 -38 250 0Q208 -38 167 0Z" fill="#6bb8ff" /></g>,
  tet: <g className="wear" transform="translate(226 112)">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={0} cy={-34} r={30} fill="#f9c22e" transform={`rotate(${a})`} />)}<circle r={18} fill="#c4572e" /></g>,
}
/** Mũ lưỡi trai có cờ của nước đang xem ở trang So nước. */
const Cap = ({ code }: { code: string }) => <g className="wear"><path d="M118 112C116 8 178 -30 238 -30C300 -30 350 14 346 116Z" fill="#fff" stroke="#c9ced4" strokeWidth={6} /><path d="M120 92C70 92 26 108 8 134Q4 146 20 146C92 132 220 128 346 130V98C270 86 180 84 120 92Z" fill="#24507f" /><image href={`flags/${code.toLowerCase()}.svg`} x={186} y={2} width={104} height={70} preserveAspectRatio="xMidYMid meet" /></g>
/** Mèo của logo, biết thở, chớp mắt, vẫy tai, quẫy đuôi và nhìn theo chuột. open: khung hỗ trợ đang mở nên mèo ngước lên nhìn. Chuyển động đang tắt thì nó ngồi yên. */
export function Cat({ open, wear, hat }: { open: boolean; wear?: Live | null; /** Mã nước trên mũ, đội mũ thì cất đồ của nền động. */ hat?: string }) {
  const ref = useRef<SVGSVGElement>(null), app = useApp(), seen = useVisible()
  useEffect(() => { if (seen && moving()) return live(ref.current!, open) }, [open, seen, app.boot.prefs.motion])
  return <svg ref={ref} className="kitty" viewBox="0 0 560 486" aria-hidden="true"><g className="breath"><g className="rim"><Shape /></g><g className="fur"><Shape /></g><Eye x={130} at={148} /><Eye x={271} at={288} />{hat ? <Cap code={hat} /> : wear && WEAR[wear]}</g><path className="zed" d="M462 130H498L462 176H498" /></svg>
}
/** Cho mèo sống tới khi gọi hàm trả về. Chỉ đổi tên lớp, phần cử động nằm trong style.css. */
function live(e: SVGSVGElement, open: boolean): () => void {
  const timers = new Set<number>(), any = (a: number, b: number) => a + Math.random() * (b - a)
  const later = (ms: number, f: () => void) => { const t = window.setTimeout(() => { timers.delete(t); f() }, ms); timers.add(t); return t }
  const act = (name: string, ms: number) => { e.classList.add(name); later(ms, () => e.classList.remove(name)) }
  /** napping: việc này làm lúc ngủ hay lúc thức. */
  const often = (a: number, b: number, f: () => void, napping = false) => { later(any(a, b), () => { if (moving() && !e.classList.contains('away') && e.classList.contains('nap') === napping) f(); often(a, b, f, napping) }) }
  const look = (x: number, y: number) => { e.style.setProperty('--px', `${x}px`); e.style.setProperty('--py', `${y}px`) }
  let nap = 0, near = false, frame = 0, x = 0, y = 0
  const sleep = (ms: number, name: string) => { clearTimeout(nap); timers.delete(nap); nap = later(ms, () => { if (moving()) e.classList.add('nap', name) }) }
  const wake = () => { e.classList.remove('nap', 'away'); clearTimeout(nap); timers.delete(nap); if (!open) sleep(NAP, 'nap') }
  const away = () => sleep(2000, 'away') // đang dùng app khác: ngủ yên, không tốn máy
  const calm = () => { near = false; e.classList.toggle('awake', open); if (open) look(-20, -18); else look(0, 0) }
  const turn = () => {
    frame = 0; if (!moving()) { calm(); return wake() } // Windows vừa tắt hiệu ứng: mở mắt rồi ngồi yên
    const r = e.getBoundingClientRect(), g = gaze(x - r.left - r.width * .36, y - r.top - r.height * .47)
    if (g) { near = true; wake(); e.classList.add('awake'); look(g.x, g.y) } else if (near) calm()
  }
  const move = (v: PointerEvent) => { x = v.clientX; y = v.clientY; frame ||= requestAnimationFrame(turn) }, gone = () => { if (near) calm() }
  often(2600, 6000, () => { act('blink', 130); if (Math.random() < .25) later(280, () => act('blink', 130)) })
  often(4000, 9000, () => act(Math.random() < .5 ? 'twitch-l' : 'twitch-r', 340)); often(5000, 11_000, () => act('flick', 700)); often(4000, 9000, () => act('snore', 3000), true)
  calm(); wake(); if (open) act('hop', 420)
  window.addEventListener('blur', away); window.addEventListener('focus', wake); window.addEventListener('pointermove', move); document.documentElement.addEventListener('pointerleave', gone)
  return () => { timers.forEach(clearTimeout); cancelAnimationFrame(frame); window.removeEventListener('blur', away); window.removeEventListener('focus', wake); window.removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', gone); e.classList.remove('nap', 'away', 'snore', 'awake', 'blink', 'twitch-l', 'twitch-r', 'flick', 'hop'); look(0, 0) }
}
