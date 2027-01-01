import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Row } from '../core/types.ts'
import { Shot } from './Cover.tsx'
import { Country, date, dur, fmt, Icon, Link, New, places, useApp } from './lib.tsx'
import { SaveButton } from './Marks.tsx'
import { Menu } from './Menu.tsx'
import { moving } from './motion.ts'
import { rowActions } from './Results.tsx'
import { tr } from '../core/lang.ts'

/** Một hàng thẻ kéo ngang. Còn thẻ ở phía nào thì phía đó có nút, mỗi lần bấm đi gần hết một màn. */
export function Reel({ label, children }: { label: string; children: ReactNode }) {
  const box = useRef<HTMLUListElement>(null), [side, setSide] = useState({ left: false, right: false })
  useEffect(() => {
    const e = box.current!, look = () => { const left = e.scrollLeft > 8, right = e.scrollLeft + e.clientWidth < e.scrollWidth - 8; setSide(s => s.left === left && s.right === right ? s : { left, right }) }, eye = new ResizeObserver(look), kids = new MutationObserver(look)
    eye.observe(e); kids.observe(e, { childList: true }); e.addEventListener('scroll', look, { passive: true }); look(); return () => { eye.disconnect(); kids.disconnect(); e.removeEventListener('scroll', look) }
  }, [])
  const go = (way: number) => box.current!.scrollBy({ left: way * box.current!.clientWidth * .85, behavior: moving() ? 'smooth' : 'auto' })
  return <div className="reel">{side.left && <button type="button" className="reelgo back" aria-label={tr`Xem phần trước: ${label}`} onClick={() => go(-1)}><Icon n="left" /></button>}<ul ref={box} className="cards">{children}</ul>{side.right && <button type="button" className="reelgo" aria-label={tr`Xem phần sau: ${label}`} onClick={() => go(1)}><Icon n="right" /></button>}</div>
}
/** Thẻ video trong hàng kéo ngang. Rê chuột hay chuyển phím tới thì phần dưới đổi thành số liệu và các nút, thẻ không đổi cỡ. */
export function QuickCard({ r, rows }: { r: Row; rows: Row[] }) {
  const app = useApp(), v = r.video, c = r.channel, where = places(r).filter(Boolean)
  return <li className={app.seen.has(v.id) ? 'seen' : undefined}><Shot r={r} rows={rows} /><Link href={`https://www.youtube.com/watch?v=${v.id}`} className="title">{r.fresh && <New />}{v.title}</Link>
    <div className="low"><div className="calm"><div className="who">{c?.thumb ? <img src={c.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<div><button className="chan" title={tr`Soi kênh ${v.channelTitle}`} onClick={() => app.openChannel(v.channelId)}>{v.channelTitle}</button><p>{tr`${fmt(v.views)} view`}, {dur(v.durationSec)}</p></div></div></div>
      <div className="quick"><div className="facts">{c && <span title={tr('Sub')}><Icon n="nguoi" />{c.subs == null ? tr('Ẩn') : fmt(c.subs)}</span>}<span title={tr('Ngày đăng')}><Icon n="lich" />{date(v.publishedAt)}</span>{where.length > 0 && <Country list={where} max={1} />}</div>
        <div className="rowacts"><SaveButton kind="video" id={v.id} title={v.title} /><button type="button" className="only" aria-label={tr`Lấy kịch bản: ${v.title}`} title={tr('Lấy kịch bản')} onClick={() => app.script(v)}><Icon n="kichban" /></button><button type="button" className="only" aria-label={tr`Tìm video tương tự: ${v.title}`} title={tr('Tìm video tương tự')} onClick={() => app.similar(v, where[0] ?? '')}><Icon n="tim" /></button><Menu label={tr`Thao tác khác với ${v.title}`} items={rowActions(app, r, false, rows)} /></div></div></div></li>
}
