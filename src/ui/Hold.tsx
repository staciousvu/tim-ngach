import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react'

/** Đo lại mỗi khi một trong các khung đổi cỡ. Khung đang ẩn thì thôi. */
function useSize(ref: RefObject<HTMLElement | null>, fit: (box: HTMLElement) => void, others: (box: HTMLElement) => (Element | null)[]) {
  useLayoutEffect(() => {
    const box = ref.current!, run = () => { if (box.offsetHeight) fit(box) }, eye = new ResizeObserver(run)
    for (const e of [box, ...others(box)]) if (e) eye.observe(e)
    run(); return () => eye.disconnect()
  }, [])
}
/** Bộ lọc và thanh nút đứng yên ở trên khi cuộn danh sách. Chiếm hơn một phần ba chiều cao thì thôi giữ, để còn chỗ cho danh sách. */
export function Hold({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useSize(ref, box => {
    const on = box.offsetHeight * 3 < box.closest('main')!.clientHeight
    box.toggleAttribute('data-on', on); box.parentElement!.style.setProperty('--hold', on ? `${box.offsetHeight}px` : '0px')
  }, box => [box.closest('main')])
  return <div ref={ref} className="hold">{children}</div>
}
/** Khung bảng. Vừa bề ngang thì tên cột đứng yên khi cuộn trang; hẹp quá thì khung tự cuộn ngang và tên cột đi theo bảng. */
export function Sheet({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useSize(ref, box => { box.toggleAttribute('data-fit', box.querySelector('table')!.offsetWidth <= box.clientWidth) }, box => [box.querySelector('table')])
  return <div ref={ref} className="scroll">{children}</div>
}
