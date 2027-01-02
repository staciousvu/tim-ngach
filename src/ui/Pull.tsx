import { useEffect, useRef, useState } from 'react'
import { AI_NAME } from '../core/prefs.ts'
import type { Script } from '../core/script.ts'
import type { Video } from '../core/types.ts'
import { Doing } from './Doing.tsx'
import { call, Icon, useAi, useApp } from './lib.tsx'
import { Swap } from './Swap.tsx'
import { tr } from '../core/lang.ts'

/** Lấy đủ kịch bản của vài video trước khi hỏi AI, từng video một để thấy đang làm tới đâu. AI không nhận link YouTube thì chỉ ra video nào còn thiếu. */
export function usePull() {
  const app = useApp(), { want } = useAi(), [prep, setPrep] = useState<{ at: number; title: string; since: number } | null>(null), [lack, setLack] = useState<Video[]>([]), [bad, setBad] = useState(''), turn = useRef(0)
  useEffect(() => () => { turn.current++ }, [])
  /** Trả về true khi mọi video đã có kịch bản. */
  const get = async (videos: Video[]): Promise<boolean> => {
    const t = ++turn.current, mine = () => t === turn.current, none: Video[] = []; setBad(''); setLack([])
    try {
      for (const [i, v] of videos.entries()) { setPrep({ at: i, title: v.title, since: Date.now() }); let s = await call<Script | null>('script', v.id); if (!s && want !== 'gemini') { none.push(v); continue } while (mine() && (!s || (s.until !== undefined && want === 'gemini' && app.boot.hasGemini))) s = await call<Script>('pullScript', v.id); if (!mine()) return false }
      if (!mine()) return false; setPrep(null); setLack(none); return !none.length
    } catch (e) { if (mine()) { setPrep(null); setBad((e as Error).message) } return false }
  }
  return { prep, lack, bad, get, clear: () => { turn.current++; setPrep(null); setBad(''); setLack([]) } }
}
/** label: tên nút để người dùng biết bấm lại nút nào sau khi dán xong kịch bản. */
export function PullState({ p, videos, label, again }: { p: ReturnType<typeof usePull>; videos: Video[]; label: string; again(): void }) {
  const app = useApp(), { want } = useAi()
  return <>{p.prep && <Doing done={videos.slice(0, p.prep.at).map(v => tr`Đã có kịch bản: ${v.title}`)} now={tr`Đang lấy kịch bản ${p.prep.at + 1}/${videos.length}: ${p.prep.title}`} at={0} total={1} since={p.prep.since} />}
    {p.bad && <p className="warn" role="alert">{p.bad}<button type="button" onClick={again}><Icon n="refresh" />{tr('Thử lại')}</button><Swap error={p.bad} link again={again} /></p>}
    {p.lack.length > 0 && <div className="note"><p>{tr`Máy chưa có kịch bản của ${p.lack.length} video, và ${AI_NAME[want]} không nhận link YouTube. Mở từng video, dán kịch bản vào rồi bấm ${label}.`}</p><div className="klack">{p.lack.map(v => <button key={v.id} type="button" onClick={() => app.script(v)}><Icon n="kichban" />{v.title}</button>)}</div></div>}</>
}
