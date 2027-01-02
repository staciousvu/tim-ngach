import { Fragment, useEffect, useRef, useState } from 'react'
import type { Script } from '../core/script.ts'
import type { Telling } from '../core/telling.ts'
import { AI_NAME } from '../core/prefs.ts'
import { call, callLive, useAi, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

const secs = (at: string) => at.split(':').reduce((a, x) => a * 60 + Number(x), 0)
/** Cách một video kể chuyện. busy: AI còn đang viết. seek: bấm mốc phút thì video nhảy tới đó. */
export function How({ t, busy, seek }: { t: Telling; busy?: boolean; seek?: ((s: number) => void) | null }) {
  const end = !busy ? '' : t.learn.length ? 'learn' : t.slow?.length ? 'slow' : t.hooks.length ? 'hooks' : t.parts.length ? 'parts' : 'open', tip = (k: string, l: unknown[], i: number) => k === end && i === l.length - 1 ? 'typing' : undefined
  return <div className="how">{t.open && <><h4>{tr('Mở đầu')}</h4><p className={tip('open', [0], 0)}>{t.open}</p></>}
    {t.parts.length > 0 && <><h4>{tr('Các phần')}</h4><ol>{t.parts.map((p, i, l) => <li key={i} className={tip('parts', l, i)}><b>{p.name}</b>{p.does && `: ${p.does}`}</li>)}</ol></>}
    {([['hooks', tr('Chỗ giữ người xem'), t.hooks], ['slow', tr('Chỗ dài dòng, nên tránh'), t.slow ?? []]] as const).map(([k, title, list]) => list.length > 0 && <Fragment key={k}><h4>{title}</h4><ul>{list.map((h, i, l) => <li key={i} className={tip(k, l, i)}>{h.at && (seek ? <button className="text" onClick={() => seek(secs(h.at))}>{h.at}</button> : <b>{h.at}</b>)}{h.at && ' '}{h.how}</li>)}</ul></Fragment>)}
    {t.learn.length > 0 && <><h4>{tr('Áp dụng cho video của bạn')}</h4><ul>{t.learn.map((s, i, l) => <li key={i} className={tip('learn', l, i)}>{s}</li>)}</ul></>}</div>
}
/** Cả bài phân tích thành chữ, để sao chép hoặc lưu thành file. */
export const howText = (t: Telling) => [[tr('Mở đầu'), t.open], [tr('Các phần'), ...t.parts.map((p, i) => `${i + 1}. ${p.name}${p.does && `: ${p.does}`}`)], [tr('Chỗ giữ người xem'), ...t.hooks.map(h => `- ${h.at && `${h.at} `}${h.how}`)], [tr('Chỗ dài dòng, nên tránh'), ...(t.slow ?? []).map(h => `- ${h.at && `${h.at} `}${h.how}`)], [tr('Áp dụng cho video của bạn'), ...t.learn.map(s => `- ${s}`)]].filter(l => l.length > 1 && l[1]).map(l => l.join('\n')).join('\n\n')
/** Phân tích cách kể của một video. Chưa có kịch bản trong máy mà đang chọn Gemini thì nhờ lấy trước; AI khác thì bảo người dùng dán vào. busy: lay là đang lấy lời nói, doc là đang phân tích. */
export function useHow(video: string, had: Telling | null | undefined, done?: (t: Telling) => void) {
  const app = useApp(), { want } = useAi(), stage = useRef<'lay' | 'doc'>('lay'), [busy, setBusy] = useState<'' | 'lay' | 'doc'>(''), [part, setPart] = useState<Telling | null>(null), [error, setError] = useState(''), turn = useRef(0), since = useRef(0)
  useEffect(() => { setBusy(''); setPart(null); setError(''); return () => { turn.current++ } }, [video])
  async function run(again = false) {
    const t = ++turn.current, mine = () => t === turn.current; since.current = Date.now(); setError(''); setPart(null); setBusy('lay'); stage.current = 'lay'
    try {
      let s = await call<Script | null>('script', video); if (!s && want !== 'gemini') throw new Error(tr`Máy chưa có kịch bản của video này, và ${AI_NAME[want]} không nhận link YouTube. Dán kịch bản vào rồi bấm Thử lại.`)
      while (mine() && (!s || (s.until !== undefined && want === 'gemini' && app.boot.hasGemini))) s = await call<Script>('pullScript', video)
      if (!mine()) return; setBusy('doc'); stage.current = 'doc'; const got = await callLive<Telling, Telling>(`cachke:${video}`, x => { if (mine()) setPart(x) }, 'readTelling', video, again); if (mine()) done?.(got)
    } catch (e) { if (mine()) setError((e as Error).message) }
    if (mine()) { setBusy(''); setPart(null) }
  }
  return { busy, error, stage: stage.current, run, part, since: since.current, shown: part ?? had ?? null }
}
