import { useLayoutEffect, useRef, useState } from 'react'
import { Cat } from './Cat.tsx'
import { useHat } from './landstore.ts'
import { useApp } from './lib.tsx'
import { moving } from './motion.ts'

/** Những chỗ mèo đã chạy tới từ lúc mở app. Mỗi chỗ chỉ chạy một lần. */
const ran = new Set<string>()
/** Mèo chạy từ góc tới chỗ đáng xem nhất, ngồi một lúc rồi về chỗ cũ. Chỗ đó ở ngoài màn hình thì đợi người dùng cuộn tới. */
export function Perch({ id }: { id: string }) {
  const app = useApp(), hat = useHat(), ref = useRef<HTMLSpanElement>(null), [on, setOn] = useState(() => app.boot.prefs.cat && moving() && !ran.has(id))
  useLayoutEffect(() => {
    const e = ref.current, pal = document.querySelector<HTMLElement>('.pal'); if (!on || !e || !pal) return; let timer = 0, run: Animation | null = null, live = true
    const far = () => { const p = pal.getBoundingClientRect(), r = e.getBoundingClientRect(); return `translate(${p.left - r.left}px,${p.top - r.top}px) scale(${p.width / (r.width || 1)})` }, end = () => { pal.removeAttribute('data-away'); if (live) setOn(false) }
    const see = new IntersectionObserver(l => { if (!l[0]?.isIntersecting) return; see.disconnect(); ran.add(id); const from = far(); pal.dataset.away = ''; e.style.visibility = 'visible'
      run = e.animate([{ transform: from }, { transform: 'translate(-8px,-18px)', offset: .82 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.3,.1,.3,1)' })
      timer = window.setTimeout(() => { run = e.animate([{ transform: 'none' }, { transform: far() }], { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }); run.finished.then(end, () => {}) }, 9000) }, { threshold: .9 })
    see.observe(e); return () => { live = false; see.disconnect(); clearTimeout(timer); run?.cancel(); pal.removeAttribute('data-away') }
  }, [on])
  return on ? <span className="perch" ref={ref} aria-hidden="true"><Cat open={false} hat={hat} /></span> : null
}
