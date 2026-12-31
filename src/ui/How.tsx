import { useEffect, useRef, useState } from 'react'
import type { Script } from '../core/script.ts'
import type { Telling } from '../core/telling.ts'
import { call, callLive, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

const secs = (at: string) => at.split(':').reduce((a, x) => a * 60 + Number(x), 0)
/** Cách một video kể chuyện. busy: AI còn đang viết. seek: bấm mốc phút thì video nhảy tới đó. */
export function How({ t, busy, seek }: { t: Telling; busy?: boolean; seek?: ((s: number) => void) | null }) {
  const end = !busy ? '' : t.learn.length ? 'learn' : t.hooks.length ? 'hooks' : t.parts.length ? 'parts' : 'open', tip = (k: string, l: unknown[], i: number) => k === end && i === l.length - 1 ? 'typing' : undefined
  return <div className="how">{t.open && <><h4>{tr('Mở đầu')}</h4><p className={tip('open', [0], 0)}>{t.open}</p></>}
    {t.parts.length > 0 && <><h4>{tr('Các phần')}</h4><ol>{t.parts.map((p, i, l) => <li key={i} className={tip('parts', l, i)}><b>{p.name}</b>{p.does && `: ${p.does}`}</li>)}</ol></>}
    {t.hooks.length > 0 && <><h4>{tr('Chỗ giữ người xem')}</h4><ul>{t.hooks.map((h, i, l) => <li key={i} className={tip('hooks', l, i)}>{h.at && (seek ? <button className="text" onClick={() => seek(secs(h.at))}>{h.at}</button> : <b>{h.at}</b>)}{h.at && ' '}{h.how}</li>)}</ul></>}
    {t.learn.length > 0 && <><h4>{tr('Áp dụng cho video của bạn')}</h4><ul>{t.learn.map((s, i, l) => <li key={i} className={tip('learn', l, i)}>{s}</li>)}</ul></>}</div>
}
/** Phân tích cách kể của một video. Chưa có kịch bản trong máy thì nhờ Gemini lấy trước. busy: lay là đang lấy lời nói, doc là đang phân tích. */
export function useHow(video: string, had: Telling | null | undefined, done?: (t: Telling) => void) {
  const app = useApp(), [busy, setBusy] = useState<'' | 'lay' | 'doc'>(''), [part, setPart] = useState<Telling | null>(null), [error, setError] = useState(''), turn = useRef(0)
  useEffect(() => { setBusy(''); setPart(null); setError(''); return () => { turn.current++ } }, [video])
  async function run(again = false) {
    const t = ++turn.current, mine = () => t === turn.current; setError(''); setPart(null); setBusy('lay')
    try {
      let s = await call<Script | null>('script', video); while (mine() && (!s || (s.until !== undefined && app.boot.hasGemini))) s = await call<Script>('pullScript', video)
      if (!mine()) return; setBusy('doc'); const got = await callLive<Telling, Telling>(`cachke:${video}`, x => { if (mine()) setPart(x) }, 'readTelling', video, again); if (mine()) done?.(got)
    } catch (e) { if (mine()) setError((e as Error).message) }
    if (mine()) { setBusy(''); setPart(null) }
  }
  return { busy, error, run, shown: part ?? had ?? null }
}
