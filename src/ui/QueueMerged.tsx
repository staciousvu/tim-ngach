import { useEffect, useMemo, useState } from 'react'
import type { Row } from '../core/types.ts'
import { Doing } from './Doing.tsx'
import { callLive, date, fmt, Icon, useApp } from './lib.tsx'
import { Results } from './Results.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

interface Merged { rows: Row[]; gone: string[]; fetchedAt: number | null }
export interface Step { at: number; of: number; got: number; name: string }
/** Gộp kết quả của nhiều từ khóa thành một bảng. ids: các mục đã xong, title: tên nhóm hoặc số mục. */
export function QueueMerged({ ids, title, onBack }: { ids: number[]; title: string; onBack(): void }) {
  const app = useApp(), [step, setStep] = useState<Step | null>(null), [data, setData] = useState<Merged | null>(null), [since] = useState(Date.now), [only, setOnly] = useState(''), [fresh, setFresh] = useState(false)
  useEffect(() => { let live = true; void app.run(() => callLive<Merged, Step>('hang:gop', p => { if (live) setStep(p) }, 'queueMerge', ids)).then(r => { if (!live) return; if (r) setData(r); else onBack() }); return () => { live = false } }, [])
  const names = useMemo(() => [...new Set(data?.rows.flatMap(r => r.from ?? []))], [data]), news = data?.rows.filter(r => r.fresh).length ?? 0, rows = useMemo(() => (data?.rows ?? []).filter(r => (!only || r.from?.includes(only)) && (!fresh || r.fresh)), [data, only, fresh])
  const shared = data?.rows.filter(r => (r.from?.length ?? 0) > 1).length ?? 0
  return <div className="q-merged"><header className="head"><button type="button" className="back" onClick={onBack}><Icon n="back" />{tr('Quay lại danh sách')}</button><h1>{tr`Kết quả gộp: ${title}`}</h1></header>
    {!data ? <Waiting text={tr('App đọc kết quả đã có trong máy, không hỏi lại YouTube.')}><Doing done={step ? [tr`Đã gộp ${fmt(step.got)} video`] : []} now={step ? tr`Đang gộp “${step.name}” (${step.at} trong ${step.of})…` : tr('Đang mở kết quả…')} at={step?.at ?? 0} total={step?.of ?? ids.length} since={since} /></Waiting> : <>
      <p className="source-note">{tr`${fmt(data.rows.length)} video từ ${names.length} từ khóa, mỗi video chỉ hiện một lần.`}{shared > 0 && ' ' + tr`${fmt(shared)} video xuất hiện ở nhiều từ khóa.`}{data.gone.length > 0 && ' ' + tr`Chưa có kết quả của ${data.gone.join(', ')}, hãy quét lại.`}</p>
      {data.rows.length > 0 ? <><div className="bar pick"><label className="inline">{tr('Từ khóa')}<select value={only} onChange={e => setOnly(e.target.value)}><option value="">{tr('Tất cả')}</option>{names.map(n => <option key={n} value={n}>{n}</option>)}</select></label>{news > 0 && <button type="button" aria-pressed={fresh} onClick={() => setFresh(!fresh)}><Icon n="moi" />{tr`Chỉ video mới (${fmt(news)})`}</button>}{data.fetchedAt && <p className="muted">{tr`Số lấy từ YouTube, cũ nhất là ngày ${date(data.fetchedAt)}.`}</p>}</div>
        <Results key={only + fresh} rows={rows} /></> : <div className="empty"><p>{tr('Các mục này không còn video nào trong máy. Quét lại rồi gộp.')}</p></div>}</>}</div>
}
