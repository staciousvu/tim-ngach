import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Chat, type Point, times } from '../core/digest.ts'
import { call, callLive, dur, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Ý chính của một video, rút từ kịch bản đã có trong máy. Việc hỏi AI sống theo hộp Kịch bản, không theo thẻ, nên chuyển thẻ giữa chừng vẫn chạy tiếp. part: phần AI đang viết dở. */
export function usePoints(video: string) {
  const [had, setHad] = useState<Point[] | null>(null), [part, setPart] = useState<Point[] | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), live = useRef(true), since = useRef(0), turn = useRef(0)
  useEffect(() => { live.current = true; call<Point[] | null>('points', video).then(l => { if (live.current) setHad(o => o ?? l) }, () => {}); return () => { live.current = false } }, [video])
  async function run(again = false) {
    const t = ++turn.current, mine = () => live.current && t === turn.current; since.current = Date.now(); setBusy(true); setError(''); setPart(null)
    try { const l = await callLive<Point[], Point[]>(`ychinh:${video}`, x => { if (mine()) setPart(x) }, 'readPoints', video, again); if (mine()) setHad(l) } catch (e) { if (mine()) setError((e as Error).message) }
    if (mine()) { setBusy(false); setPart(null) }
  }
  return { had, part, shown: part ?? had, busy, error, since: since.current, run, clear: () => { turn.current++; setHad(null); setPart(null); setBusy(false); setError('') } }
}
/** Hỏi AI về kịch bản. now: câu đang hỏi, còn đó khi bị lỗi để hỏi lại được. */
export function useChats(video: string) {
  const [list, setList] = useState<Chat[]>([]), [now, setNow] = useState<Chat | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), live = useRef(true), since = useRef(0), turn = useRef(0)
  useEffect(() => { live.current = true; call<Chat[]>('chats', video).then(l => { if (live.current) setList(l) }, () => {}); return () => { live.current = false } }, [video])
  async function ask(q: string) {
    const t = ++turn.current, mine = () => live.current && t === turn.current; since.current = Date.now(); setBusy(true); setError(''); setNow({ ask: q, say: '' })
    try { const l = await callLive<Chat[], string>(`hoi:${video}`, say => { if (mine()) setNow({ ask: q, say }) }, 'askScript', video, q); if (mine()) { setList(l); setNow(null) } } catch (e) { if (mine()) { setNow({ ask: q, say: '' }); setError((e as Error).message) } }
    if (mine()) setBusy(false)
  }
  return { list, now, busy, error, since: since.current, ask, clear: () => { turn.current++; setList([]); setNow(null); setBusy(false); setError('') } }
}
/** seek: bấm vào ý thì tới đoạn nói về ý đó. */
export const Points = ({ list, busy, seek }: { list: Point[]; busy: boolean; seek(s: number): void }) => <ul className="lines points">{list.map((p, i) => <li key={i}>{p.at === null ? <div><b /><span>{p.say}</span></div> : <button title={tr`Tới đoạn ${dur(p.at)}`} onClick={() => seek(p.at!)}><b>{dur(p.at)}</b><span className={busy && i === list.length - 1 ? 'typing' : undefined}>{p.say}</span></button>}</li>)}</ul>
/** Các câu đã hỏi, mới nhất ở dưới cùng. Mốc phút trong câu trả lời bấm được. children: lời báo lỗi, hoặc câu hỏi gợi ý khi chưa hỏi gì. */
export function Chats({ list, now, seconds, seek, children }: { list: Chat[]; now: Chat | null; seconds: number; seek(s: number): void; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), tail = useRef(true), all = now ? [...list, now] : list
  useEffect(() => { const e = box.current; if (e && tail.current) e.scrollTop = e.scrollHeight }, [list, now, children])
  useEffect(() => { tail.current = true }, [now?.ask]) // vừa hỏi câu mới thì luôn đi theo câu trả lời
  return <div className="lines chat" ref={box} onScroll={() => { const e = box.current; if (e) tail.current = e.scrollHeight - e.scrollTop - e.clientHeight < 48 }}>
    {all.map((c, i) => <div key={i}><h4><Icon n="binhluan" />{c.ask}</h4>{c.say && <p className={c === now ? 'typing' : undefined}>{times(c.say, seconds).map((t, k) => typeof t === 'string' ? t : <button key={k} className="text" title={tr`Tới đoạn ${t.text}`} onClick={() => seek(t.at)}>{t.text}</button>)}</p>}</div>)}{children}</div>
}
