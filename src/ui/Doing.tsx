import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Mark, spanText, timeLeft } from '../core/clock.ts'
import { Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Đồng hồ lúc chờ AI, chạy từng giây. Chưa có chữ thì đếm đã chờ bao lâu, có chữ rồi thì ước tính còn bao lâu theo tốc độ viết thật. at: đã làm tới đâu, total: cả việc, since: lúc bắt đầu. usual: việc này lần trước mất bao nhiêu giây, cho việc không thấy được tiến độ. */
function Clock({ at, total, since, usual }: { at: number; total: number; since: number; usual?: number }) {
  const marks = useRef<Mark[]>([]), from = useRef(at), [now, setNow] = useState(Date.now), rest = usual ? usual - (now - since) / 1000 : 0, left = timeLeft(marks.current, total, now) ?? (rest > 0 ? rest : null) // lâu hơn lần trước thì đếm đã chờ bao lâu, không đoán nữa
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  useEffect(() => { if (at > (marks.current.at(-1)?.at ?? from.current)) marks.current.push({ ms: Date.now(), at }) }, [at]) // mốc đầu là lúc có chữ đầu tiên, không tính thời gian chờ
  return <span className="clock" role="timer">{left === null ? tr`Đã chờ ${spanText(Math.max(0, now - since) / 1000, true)}` : left < 3 ? tr('Sắp xong') : tr`Còn khoảng ${spanText(left)}`}</span>
}
/** App đang làm gì lúc chờ AI: việc đã xong thì có dấu tích, việc đang làm thì chữ sáng chạy qua, cuối dòng là đồng hồ. Chỉ ghi những bước app biết chắc là đang làm thật. */
export function Doing({ done, now, at, total, since, usual, children }: { done: (string | false)[]; now: string; at: number; total: number; since: number; usual?: number; children?: ReactNode }) {
  return <div className="doing"><div className="did">{done.filter(t => t !== false).map(t => <p key={t}><Icon n="check" />{t}</p>)}<p className="now" role="status" aria-live={at ? 'off' : 'polite'}><i className="spin" aria-hidden="true" /><span>{now}</span></p></div><Clock key={since} at={at} total={total} since={since} usual={usual} />{children}</div>
}
