import { useEffect, useRef } from 'react'
import { Banter, type Mood, moodOf, timeMood } from '../core/banter.ts'
import { listen } from './lib.tsx'

const MIN = 60_000
/** Để yên chừng này thì mèo hỏi bạn đi đâu. Làm liền chừng kia thì mèo nhắc nghỉ mắt. */
const AWAY = 5 * MIN, LONG = 50 * MIN
/** Cho con mèo nói vui theo việc người dùng vừa làm. tell: hiện câu lên, stay là giữ tới khi người dùng quay lại. Trả về hàm để nơi khác nhờ mèo nói một câu. */
export function useBanter(on: boolean, name: string, tell: (m: string | null, stay?: boolean) => void) {
  const put = useRef(tell), who = useRef(name), cat = useRef<Banter | null>(null); put.current = tell; who.current = name
  /** Hộp thoại đang mở thì che mất mèo, còn đang xem video thì không nên xen vào. */
  const busy = () => !!document.querySelector('dialog[open],main iframe'), say = (m: Mood, must = false, stay = false) => { const t = cat.current?.say(m, Date.now(), { must, name: who.current }); if (t) put.current(t, stay) }
  useEffect(() => {
    if (!on) return
    cat.current = new Banter(); let seen = Date.now(), since = seen, away = false, spot = ''; const wait = new Set<number>(), soon = (ms: number, f: () => void) => { const t = window.setTimeout(() => { wait.delete(t); if (!busy()) f() }, ms); wait.add(t) }
    const here = (e: Event) => { if (e.type === 'pointermove') { const { clientX: x, clientY: y } = e as PointerEvent, old = spot; spot = `${x},${y}`; if (old === spot) return } // trang tự đổi dưới con trỏ cũng báo di chuột, lúc đó không có ai cả
      const now = Date.now(); if (away || now - seen >= AWAY) { since = now; if (away) { away = false; put.current(null); soon(400, () => say('ve', true)) } } seen = now }
    const beat = setInterval(() => { const now = Date.now(); if (away || busy()) return
      if (now - seen >= AWAY) { away = true; say('vang', true, true) } else if (now - since >= LONG) { since = now; say('lau', true) } else if (Math.random() < .03) say(timeMood(new Date().getHours()) === 'khuya' ? 'khuya' : 'ranh') }, 20_000)
    const hear = listen((act, args, got) => { const m = moodOf(act, args, got); if (m) soon(1200, () => say(m)) }) // đợi hộp thoại vừa bấm đóng xong
    soon(2500, () => say(timeMood(new Date().getHours()), true)); const acts = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const; for (const a of acts) window.addEventListener(a, here, { passive: true })
    return () => { clearInterval(beat); hear(); wait.forEach(clearTimeout); for (const a of acts) window.removeEventListener(a, here); cat.current = null; put.current(null) }
  }, [on])
  return say
}
