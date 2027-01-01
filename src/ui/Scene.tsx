import { useEffect, useRef, useState } from 'react'
import { amount, type Level, LEVELS, type Live, type Scene, type SceneKind, SCENES, sceneOf } from '../core/scene.ts'
import { useVisible } from './lib.tsx'
import { moving } from './motion.ts'
import { tr } from '../core/lang.ts'

/** Một hạt. z: gần hay xa (0.4 tới 1), a: góc xoay, s: số riêng của hạt để mỗi hạt đung đưa một kiểu, t: đã sống bao nhiêu giây. */
interface Bit { x: number; y: number; z: number; a: number; s: number; t: number; c: string }
type Pen = CanvasRenderingContext2D
const TAU = Math.PI * 2, rand = (a: number, b: number) => a + Math.random() * (b - a), one = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]!
/** Màu của từng cảnh: nền sáng, nền tối. Nền sáng cần màu đậm hơn thì mới thấy. */
const INK: Record<Live, [string[], string[]]> = {
  tuyet: [['#6ea8d8', '#8dbbe0', '#5f9bcf'], ['#ffffff', '#dfeefb', '#c9def2']], noel: [['#6ea8d8', '#8dbbe0', '#5f9bcf'], ['#ffffff', '#dfeefb', '#c9def2']], mua: [['#5f93c4', '#7aa7d1'], ['#9cc4ea', '#7fadd8']],
  hoadao: [['#f19ab8', '#f5b3c9', '#ea86aa'], ['#f6b6cb', '#eb93b1', '#fbd3e0']], tet: [['#f0b400', '#f5c22b', '#ef8fae', '#d93a3a'], ['#ffd257', '#f9c22e', '#f6a9c2', '#e0524f']], la: [['#d9822b', '#c4572e', '#dba52f', '#a8642f'], ['#e39a4a', '#d0694a', '#e6bd55', '#b77c4b']],
  phaohoa: [['#e0457b', '#e38a00', '#2f86d6', '#8a55d7', '#1f9d68'], ['#ff7aa8', '#ffc24d', '#6bb8ff', '#b996ff', '#63dba6']], sao: [['#e0a11b', '#7c8fd6', '#a98be0'], ['#ffffff', '#ffe9a8', '#bcd3ff']], domdom: [['#c9a100', '#9dae12'], ['#e9f56b', '#ffe27a']], bong: [['#5aa9dd', '#b48be0', '#4cb9a6'], ['#9ad6ff', '#d3b8ff', '#9fe9d9']],
}
const fresh = (k: Live, w: number, h: number, ink: string[], first: boolean): Bit => ({ x: rand(-.05, 1.05) * w, y: first || k === 'sao' || k === 'domdom' ? Math.random() * h : k === 'phaohoa' ? 0 : k === 'bong' ? h + 30 : rand(-60, -10), z: rand(.4, 1), a: rand(0, TAU), s: rand(0, 1000), t: k === 'phaohoa' ? -rand(0, 2.2) : 0, c: one(ink) })

/** Hạt đi thêm dt giây. Trả về false khi hạt đã ra khỏi cửa sổ. */
function go(k: Live, b: Bit, dt: number, now: number, w: number, h: number): boolean {
  b.t += dt; const sway = Math.sin(now * .8 + b.s)
  if (k === 'mua') { const v = (560 + 380 * b.z) * dt; b.y += v; b.x -= v * .16 } else if (k === 'bong') { b.y -= (18 + 26 * b.z) * dt; b.x += sway * 12 * dt; return b.y > -40 } else if (k === 'domdom') { b.x += Math.cos(now * .5 + b.s) * 16 * dt; b.y += Math.sin(now * .37 + b.s * 2) * 14 * dt; return true }
  else if (k === 'phaohoa') return b.t < 1.9
  else if (k !== 'sao') { const slow = k === 'tuyet' || k === 'noel' ? 1 : .9; b.y += (16 + 34 * b.z) * slow * dt; b.x += (sway * 16 - (slow < 1 ? 9 : 0)) * dt; b.a += (slow < 1 ? .5 + .5 * sway : 0) * dt * 1.6 }
  return b.y < h + 30 && b.x > -60
}
const petal = (p: Pen, r: number) => { p.beginPath(); p.moveTo(0, r); p.bezierCurveTo(r * 1.1, r * .3, r * .7, -r, 0, -r * .7); p.bezierCurveTo(-r * .7, -r, -r * 1.1, r * .3, 0, r); p.fill() }
const DRAW: Record<Live, (p: Pen, b: Bit, now: number, h: number) => void> = {
  tuyet: (p, b) => { p.globalAlpha = .45 + .55 * b.z; p.beginPath(); p.arc(0, 0, 1 + 3 * b.z, 0, TAU); p.fill() },
  noel: (p, b) => DRAW.tuyet(p, b, 0, 0),
  mua: (p, b) => { p.globalAlpha = .3 + .5 * b.z; p.lineWidth = .8 + .8 * b.z; const l = 9 + 13 * b.z; p.beginPath(); p.moveTo(0, 0); p.lineTo(l * .16, -l); p.stroke() },
  hoadao: (p, b, now) => { p.globalAlpha = .45 + .5 * b.z; p.rotate(b.a); p.scale(1, .55 + .45 * Math.abs(Math.sin(now * .9 + b.s))); petal(p, 4 + 4 * b.z) },
  la: (p, b, now) => { p.globalAlpha = .45 + .5 * b.z; p.rotate(b.a); p.scale(.5 + .5 * Math.abs(Math.cos(now * .7 + b.s)), 1); const r = 6 + 6 * b.z; p.beginPath(); p.moveTo(0, -r); p.quadraticCurveTo(r * .95, -r * .1, 0, r); p.quadraticCurveTo(-r * .95, -r * .1, 0, -r); p.fill(); p.lineWidth = 1; p.beginPath(); p.moveTo(0, -r * .4); p.lineTo(0, r * 1.4); p.stroke() },
  tet: (p, b, now) => { p.globalAlpha = .5 + .5 * b.z; p.rotate(b.a * .6); const r = 3 + 2.6 * b.z
    if (b.c === '#d93a3a' || b.c === '#e0524f') { p.scale(.7 + .3 * Math.abs(Math.cos(now * .6 + b.s)), 1); p.beginPath(); p.roundRect(-r * 1.3, -r * 1.9, r * 2.6, r * 3.8, 2); p.fill(); p.fillStyle = '#ffd257'; p.beginPath(); p.arc(0, -r * .3, r * .6, 0, TAU); p.fill(); return } // bao lì xì
    for (let i = 0; i < 5; i++) { p.rotate(TAU / 5); p.beginPath(); p.arc(0, -r, r * .8, 0, TAU); p.fill() } p.fillStyle = '#c4572e'; p.beginPath(); p.arc(0, 0, r * .5, 0, TAU); p.fill() },
  phaohoa: (p, b) => { if (b.t < 0) return; const r = (46 + 62 * b.z) * (1 - Math.exp(-2.6 * b.t)), n = 22, fade = Math.max(0, 1 - b.t / 1.9); p.globalAlpha = fade * .95; p.lineWidth = 1.8; p.lineCap = 'round'
    for (let i = 0; i < n; i++) { const a = b.a + i * TAU / n, q = i % 2 ? r : r * .62, x = Math.cos(a) * q, y = Math.sin(a) * q + 16 * b.t * b.t; p.beginPath(); p.moveTo(x * .8, y * .8); p.lineTo(x, y); p.stroke() } },
  sao: (p, b, now) => { p.globalAlpha = (.3 + .7 * b.z) * (.35 + .65 * Math.abs(Math.sin(now * (.35 + .5 * b.z) + b.s))); const r = 1.6 + 3.6 * b.z * b.z; p.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .34 : r, a = i * TAU / 8; p.lineTo(Math.cos(a) * q, Math.sin(a) * q) } p.fill() },
  domdom: (p, b, now) => { const glow = Math.max(0, Math.sin(now * .9 + b.s)), r = 6 + 9 * b.z, g = p.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, b.c); g.addColorStop(.25, b.c + 'aa'); g.addColorStop(1, b.c + '00'); p.globalAlpha = .15 + .85 * glow; p.fillStyle = g; p.beginPath(); p.arc(0, 0, r, 0, TAU); p.fill() },
  bong: (p, b) => { const r = 6 + 15 * b.z; p.globalAlpha = .3 + .4 * b.z; p.lineWidth = 1.4; p.beginPath(); p.arc(0, 0, r, 0, TAU); p.stroke(); p.globalAlpha *= .2; p.fill(); p.globalAlpha = .55; p.lineWidth = 1.8; p.beginPath(); p.arc(0, 0, r * .68, Math.PI * 1.1, Math.PI * 1.45); p.stroke() },
}
const BULBS = ['#e5484d', '#f5b400', '#30a46c', '#3b8eea', '#d65cc0']
/** Dây đèn Noel vắt ngang mép trên, mỗi lúc sáng một nhóm bóng. Lâu lâu xe tuần lộc bay qua. */
function noel(p: Pen, now: number, w: number, h: number, small: boolean, dark: boolean) {
  const gap = small ? 20 : 34, sag = small ? 4 : 7; p.globalAlpha = .55; p.lineWidth = 1; p.strokeStyle = dark ? '#7f9a86' : '#4f7a5c'; p.beginPath(); for (let x = 0; x <= w + 4; x += 4) p.lineTo(x, sag * (1 - Math.cos(x / gap / 4 * TAU)) / 2 + 1); p.stroke()
  for (let i = 0, x = gap / 2; x < w; i++, x += gap) { const y = sag * (1 - Math.cos(x / gap / 4 * TAU)) / 2 + (small ? 3 : 5), on = .35 + .65 * Math.max(0, Math.sin(now * 2 + i * 2.1)); p.fillStyle = BULBS[i % BULBS.length]!; p.globalAlpha = on; p.beginPath(); p.ellipse(x, y, small ? 2 : 3, small ? 2.8 : 4, 0, 0, TAU); p.fill(); p.globalAlpha = on * .25; p.beginPath(); p.arc(x, y, small ? 5 : 8, 0, TAU); p.fill() }
  const loop = small ? 9 : 46, t = now % loop, way = small ? 7 : 20; if (t < way) { const f = t / way; p.globalAlpha = .9; p.font = `${small ? 12 : 26}px "Segoe UI Emoji"`; p.fillText('🦌🦌🛷🎅', w - f * (w + (small ? 70 : 150)), h * (small ? .62 : .24) - Math.sin(f * Math.PI) * h * .1) }
}
/** Sao băng, chừng mười giây một lần. */
function meteor(p: Pen, now: number, w: number, h: number, dark: boolean) {
  const n = Math.floor(now / 10), t = now % 10; if (t > .9) return
  const x = w * (.35 + .6 * ((n * .618) % 1)) - t * w * .3, y = h * (.05 + .3 * ((n * .381) % 1)) + t * h * .22, g = p.createLinearGradient(x, y, x + 90, y - 66), c = dark ? '#ffffff' : '#e0a11b'; g.addColorStop(0, c); g.addColorStop(1, c + '00'); p.globalAlpha = Math.sin(t / .9 * Math.PI); p.strokeStyle = g; p.lineWidth = 2; p.beginPath(); p.moveTo(x, y); p.lineTo(x + 90, y - 66); p.stroke()
}
/** Vẽ một cảnh vào khung cho tới khi gọi stop. Chừng 30 hình một giây là đủ êm mà máy vẫn nhẹ. */
function play(cv: HTMLCanvasElement, kind: Live, level: Level, dark: boolean, small = false) {
  const p = cv.getContext('2d')!, ink = INK[kind][dark ? 1 : 0]; let w = 0, h = 0, bits: Bit[] = [], now = rand(0, 5), last = 0, frame = 0
  const size = () => { const r = Math.min(devicePixelRatio, 2), a = w, b = h; w = cv.clientWidth; h = cv.clientHeight; cv.width = w * r; cv.height = h * r; p.setTransform(r, 0, 0, r, 0, 0)
    const n = small ? (kind === 'phaohoa' ? 2 : kind === 'bong' || kind === 'tet' || kind === 'domdom' ? 7 : 14) : amount(kind, level, w, h); for (const x of bits) { x.x *= w / (a || w); x.y *= h / (b || h) } bits.length = Math.min(bits.length, n); while (bits.length < n) bits.push(birth(true)) }
  const birth = (first: boolean) => { const b = fresh(kind, w, h, ink, first); if (kind === 'phaohoa') { b.x = rand(small ? .28 : .08, small ? .72 : .92) * w; b.y = rand(small ? .4 : .1, .55) * h; if (small) b.z = -.35 } else if (small) { b.z *= .75; if (!first) b.y = kind === 'bong' ? h + 14 : -10 } return b }
  const draw = () => { p.clearRect(0, 0, w, h); for (const b of bits) { p.save(); p.translate(b.x, b.y); p.fillStyle = p.strokeStyle = b.c; DRAW[kind](p, b, now, h); p.restore() } p.save(); if (kind === 'noel') noel(p, now, w, h, small, dark); if (kind === 'sao' && !small) meteor(p, now, w, h, dark); p.restore() }
  const step = (dt: number) => { now += dt; bits = bits.map(b => go(kind, b, dt, now, w, h) ? b : birth(false)) }
  const loop = (t: number) => { frame = requestAnimationFrame(loop); if (t - last < 30) return; step(Math.min(.1, (t - last) / 1000)); last = t; draw() }
  size(); if (small && kind === 'phaohoa') bits.forEach((b, i) => { b.t = .4 + i * .5 }); if (small && kind === 'domdom') for (const b of bits) b.s = rand(.2, 2.8) - now * .9; draw() // ô xem trước đứng yên vẫn phải ra hình của cảnh
  return { run: (on: boolean) => { cancelAnimationFrame(frame); if (on) { last = performance.now(); frame = requestAnimationFrame(loop) } }, size: () => { size(); draw() }, stop: () => cancelAnimationFrame(frame) }
}
/** App đang hiện màu tối không. */
function useDark() {
  const [on, set] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return on
}
/** Cảnh đang hiện, hoặc null khi tắt hay khi app không được phép chuyển động. Theo mùa thì xem lại mỗi giờ để sang ngày mới là đổi. */
export function useScene(s: Scene, motion: boolean): Live | null {
  const [, beat] = useState(0); useEffect(() => { const t = setInterval(() => beat(n => n + 1), 3600_000); return () => clearInterval(t) }, [])
  const [calm, set] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches); useEffect(() => { const m = matchMedia('(prefers-reduced-motion: reduce)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return motion && !calm ? sceneOf(s.kind, new Date()) : null
}
/** Nền động nằm sau mọi thứ trong app, không nhận chuột. Sang app khác thì đứng lại cho máy nhẹ. */
export function Backdrop({ kind, level }: { kind: Live; level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null), dark = useDark(), seen = useVisible()
  useEffect(() => { document.documentElement.dataset.scene = kind; return () => { delete document.documentElement.dataset.scene } }, [kind])
  useEffect(() => { if (!seen) return; const g = play(ref.current!, kind, level, dark), on = () => g.run(true), off = () => g.run(false); if (document.hasFocus()) on()
    window.addEventListener('focus', on); window.addEventListener('blur', off); window.addEventListener('resize', g.size); return () => { g.stop(); window.removeEventListener('focus', on); window.removeEventListener('blur', off); window.removeEventListener('resize', g.size) } }, [kind, level, dark, seen])
  return <canvas ref={ref} className="scene" aria-hidden="true" />
}
/** Ô xem trước một cảnh, đưa chuột vào thì chạy thử. */
function Peep({ kind, name, on, pick }: { kind: SceneKind; name: string; on: boolean; pick(): void }) {
  const ref = useRef<HTMLCanvasElement>(null), game = useRef<ReturnType<typeof play> | null>(null), dark = useDark(), live = sceneOf(kind, new Date())
  useEffect(() => { if (!live) return; const g = game.current = play(ref.current!, live, 'vua', dark, true); return () => { g.stop(); game.current = null } }, [live, dark])
  const run = (v: boolean) => () => game.current?.run(v && moving())
  return <button type="button" aria-pressed={on} onClick={pick} onPointerEnter={run(true)} onPointerLeave={run(false)} onFocus={run(true)} onBlur={run(false)}>{live ? <canvas ref={ref} aria-hidden="true" /> : <i />}<span>{name}</span></button>
}
export function ScenePicker({ scene, set }: { scene: Scene; set(s: Scene): void }) {
  return <div className="scenes"><div role="group" aria-label={tr('Cảnh nền')}>{(Object.keys(SCENES) as SceneKind[]).map(k => <Peep key={k} kind={k} name={tr(SCENES[k])} on={scene.kind === k} pick={() => set({ ...scene, kind: k })} />)}</div></div>
}
export const LevelPick = ({ scene, set }: { scene: Scene; set(s: Scene): void }) => <select aria-label={tr('Dày hay thưa')} value={scene.level} disabled={scene.kind === 'tat'} onChange={e => set({ ...scene, level: e.target.value as Level })}>{(Object.keys(LEVELS) as Level[]).map(k => <option key={k} value={k}>{tr(LEVELS[k])}</option>)}</select>
