import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

/** Nhanh lúc đầu, êm lúc cuối. Trùng với --ease trong style.css. */
const EASE = 'cubic-bezier(.2,0,0,1)', LEAVE = 160
/** App có đang được phép chuyển động không. Style tắt mọi hiệu ứng bằng cùng dấu này. */
export const moving = () => !document.documentElement.hasAttribute('data-still')
/** Nối công tắc trong Cài đặt với giao diện. Windows tắt hiệu ứng thì app cũng tắt, kể cả khi đổi lúc app đang mở. */
export function useMotion(on: boolean) {
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), set = () => { document.documentElement.toggleAttribute('data-still', !on || calm.matches) }
    set(); calm.addEventListener('change', set); return () => calm.removeEventListener('change', set)
  }, [on])
}
/** Vạch xanh trượt từ mục vừa rời sang mục vừa chọn. Bấm tiếp giữa chừng thì trượt tiếp từ chỗ vạch đang đứng. */
export function useSlide(box: RefObject<HTMLElement | null>, mark: string, key: unknown) {
  const was = useRef<{ at: HTMLElement; by: number; run?: Animation } | null>(null)
  useLayoutEffect(() => {
    const at = box.current?.querySelector<HTMLElement>(mark), old = was.current; if (!at || at === old?.at) return
    const rest = old?.run?.playState === 'running' ? old.by * (1 - (old.run.effect!.getComputedTiming().progress ?? 1)) : 0, by = old?.at.isConnected ? old.at.offsetTop + rest - at.offsetTop : 0
    was.current = { at, by, run: by && moving() ? at.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 280, easing: EASE, pseudoElement: '::before' }) : undefined }
  }, [key])
}
/** Mở hộp thoại, và khi React gỡ hộp đi thì cho nó mờ dần. focus: đặt con trỏ vào chính hộp thay vì nút đầu tiên. */
export function useModal(ref: RefObject<HTMLDialogElement | null>, focus = false) {
  useEffect(() => { ref.current?.showModal(); if (focus) ref.current?.focus() }, [])
  useLayoutEffect(() => { const d = ref.current; return () => { if (d?.open) leave(d) } }, [])
}
/** Hộp được đóng thật ngay, nên phía sau bấm được liền và con trỏ về nút vừa bấm. Phần mờ dần chỉ là hình còn lại, không nhận chuột hay bàn phím. */
function leave(d: HTMLDialogElement) {
  const look = getComputedStyle(d), from = { opacity: look.opacity, translate: look.translate, scale: look.scale }, dim = getComputedStyle(d, '::backdrop').opacity, still = !moving()
  for (const a of d.getAnimations()) a.cancel()
  const { left, top, width, height } = d.getBoundingClientRect(), rolled = [...d.querySelectorAll('*')].filter(e => e.scrollTop || e.scrollLeft).map(e => [e, e.scrollLeft, e.scrollTop] as const)
  d.close(); if (still) return
  // Chờ React gỡ xong rồi mới đưa hình của hộp trở lại, vẫn trước khi màn hình vẽ lại.
  queueMicrotask(() => {
    const box = document.createElement('div'), shade = document.createElement('i'), full = d.classList.contains('viewer')
    box.className = 'leaving'; box.inert = true; box.ariaHidden = 'true'; box.popover = 'manual'
    d.querySelectorAll('iframe').forEach(f => f.remove()) // trình phát đã dừng, không để nó tải lại
    d.setAttribute('open', ''); Object.assign(d.style, { position: 'fixed', inset: `${top}px auto auto ${left}px`, width: `${width}px`, height: `${height}px`, maxWidth: 'none', maxHeight: 'none', margin: '0' })
    box.append(...(full ? [] : [shade]), d); document.body.append(box); box.showPopover(); for (const [e, x, y] of rolled) e.scrollTo(x, y)
    const how = { duration: LEAVE, easing: 'ease-in', fill: 'forwards' } as const
    shade.animate([{ opacity: dim }, { opacity: 0 }], how); d.animate([from, full ? { opacity: 0 } : { opacity: 0, translate: '0 8px', scale: '.97' }], how); setTimeout(() => box.remove(), LEAVE)
  })
}
