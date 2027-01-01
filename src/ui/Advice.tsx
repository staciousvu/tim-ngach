import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Advice, adviceKey, type Answer, type Guessed, type Job, type Seasonal, SURE, type Which } from '../core/advice.ts'
import { cap } from '../core/lasting.ts'
import { LEVELS } from '../core/pitch.ts'
import { AI_NAME } from '../core/prefs.ts'
import type { Idea } from '../core/types.ts'
import { monthText } from '../core/wiki.ts'
import { Doing } from './Doing.tsx'
import { Blank } from './Split.tsx'
import { Swap } from './Swap.tsx'
import { call, callLive, Icon, useAi, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Lần trước AI viết bao nhiêu chữ và mất bao nhiêu giây, để ước tính lần này. */
const LONG: Record<Job, number> = { ketluan: 900, nhanh: 800, sosanh: 900, tieng: 800, danglen: 1200, dinh: 600, video: 2400 }
const past = (job: Job): { long: number; took?: number } => { try { return { long: LONG[job], ...JSON.parse(localStorage[`ai:${job}`] ?? '{}') } } catch { return { long: LONG[job] } } }
interface State<T> { key: string; answer: T | null; draft: T | null; busy: boolean; since: number; error: string }
/** Một câu hỏi AI ở trang Độ bền chủ đề: nhớ câu đã trả lời trong tháng, nhận chữ đang viết dở, rời đi rồi quay lại vẫn thấy tiếp. which null: chưa đủ số để hỏi. */
export function useAdvice<T extends Answer>(job: Job, which: Which | null) {
  const key = which ? adviceKey(job, which) : '', blank = (): State<T> => ({ key, answer: null, draft: null, busy: false, since: 0, error: '' }), [s, setS] = useState(blank), now = useRef(key), live = useRef(true); now.current = key
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const put = (k: string, p: Partial<State<T>>) => { if (live.current && now.current === k) setS(x => ({ ...(x.key === k ? x : blank()), ...p })) }
  const ask = async (again = false) => {
    if (!which) return; const k = key, since = Date.now(); put(k, { busy: true, draft: null, error: '', since })
    try { const answer = await callLive<T, T>(k, draft => put(k, { draft }), 'topicAsk', job, which, again); localStorage[`ai:${job}`] = JSON.stringify({ long: JSON.stringify(answer).length, took: (Date.now() - since) / 1000 }); put(k, { answer }) }
    catch (e) { put(k, { error: (e as Error).message }) }
    put(k, { busy: false, draft: null })
  }
  useEffect(() => {
    setS(blank()); if (!which) return; const k = key
    void call<{ answer: T | null; going: boolean }>('topicAsked', job, which).then(r => { put(k, { answer: r.answer }); if (r.going) void ask() }, () => {})
  }, [key])
  const fresh = s.key === key ? s : blank(); return { ...fresh, shown: fresh.draft ?? (fresh.busy ? null : fresh.answer), writing: !!fresh.draft, ask, ready: !!which }
}
type Asking = ReturnType<typeof useAdvice<any>>
/** Nút nhờ AI, dòng đang làm gì và lỗi: giống nhau ở mọi khối. text: chữ trên nút. children: phần trả lời. sent: nói rõ sẽ gửi gì. */
export function AskAi({ a, job, text, sent, children }: { a: Asking; job: Job; text: string; sent: string; children?: ReactNode }) {
  const app = useApp(), { name: who, fee, want } = useAi(), { long, took } = past(job), at = a.draft ? JSON.stringify(a.draft).length : 0
  return <section className="advice" aria-busy={a.busy}>
    {a.busy ? <Doing done={at ? [sent] : []} now={at ? tr`${who ?? 'AI'} đang viết…` : tr`Đang chờ ${who ?? 'AI'} trả lời…`} at={at} total={Math.max(long, Math.round(at * 1.1))} since={a.since} usual={took} />
      : !a.answer && <div className="ask-row">{who ? <button type="button" className="soft" disabled={!a.ready} onClick={() => void a.ask()}><Icon n="ai" />{text}</button> : <button type="button" className="soft" onClick={() => app.go('caidat', 'key', want)}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]} để nhờ AI`}</button>}<span className="muted">{who ? (job === 'video' ? tr`Gửi tên chủ đề, số của Wikipedia và tên các ý tưởng đã lưu cho ${who}, để không gợi ý trùng.${fee}` : tr`Chỉ gửi tên chủ đề và số của Wikipedia cho ${who}.${fee}`) : tr('AI giải thích thêm điều con số chưa nói được.')}</span></div>}
    {a.error && <p className="warn" role="alert">{a.error}<Swap error={a.error} again={() => void a.ask(!!a.answer)} /></p>}
    {a.shown ? children : a.busy && <Blank n={3} two />}
    {a.answer && !a.busy && <p className="signed muted"><Icon n="ai" /><span>{tr('AI viết dựa trên số của Wikipedia, có thể sai. Kiểm tra lại trước khi làm.')}</span>{who && <button type="button" className="text" onClick={() => void a.ask(true)}>{tr('Hỏi lại')}</button>}</p>}
  </section>
}
/** Nhận xét bằng lời, hoặc chọn vài dòng trong một bảng. open: mở được chủ đề có tên đó thì trả về việc cần làm khi bấm. */
export function Tips({ job, which, text, open }: { job: Job; which: Which | null; text: string; open?(name: string): (() => void) | undefined }) {
  const a = useAdvice<Advice>(job, which), { name: who } = useAi(), s = a.shown as Advice | null, last = s?.points.length ? s.points.length - 1 : -1
  return <AskAi a={a} job={job} text={text} sent={tr`Đã gửi số của Wikipedia cho ${who ?? 'AI'}`}>{s && <div className="tips"><p className={a.writing && last < 0 ? 'typing' : undefined}>{s.say}</p>
    {s.points.length > 0 && <ul>{s.points.map((p, i) => { const go = a.writing ? undefined : open?.(p.name); return <li key={i}>{go ? <button type="button" className="text" onClick={go}>{p.name}</button> : <b>{p.name}</b>}<span className={a.writing && i === last ? 'typing' : undefined}>{p.text}</span></li> })}</ul>}</div>}</AskAi>
}
/** Chuyện có thể đã xảy ra ở một tháng tăng vọt. */
export function Guess({ which }: { which: Which }) {
  const a = useAdvice<Guessed>('dinh', which), { name: who } = useAi(), s = a.shown as Guessed | null, typing = (on: boolean) => a.writing && on ? 'typing' : undefined
  return <AskAi a={a} job="dinh" text={tr('Nhờ AI đoán chuyện đã xảy ra')} sent={tr`Đã gửi các ngày đông nhất cho ${who ?? 'AI'}`}>{s && <div className="tips"><p><b className={typing(!s.why)}>{s.what}</b>{!a.writing && <em data-sure={s.sure}>{tr(SURE[s.sure])}</em>}</p>
    {s.why && <p className={typing(!s.use)}>{s.why}</p>}{s.use && <ul><li><b>{tr('Dùng cho video')}</b><span className={typing(true)}>{s.use}</span></li></ul>}</div>}</AskAi>
}
/** Video nên làm cho các tháng sắp tới. Bấm một cái là lưu vào Ý tưởng video. */
export function Seasonals({ which }: { which: Which }) {
  const app = useApp(), a = useAdvice<Seasonal[]>('video', which), { name: who } = useAi(), l = (a.shown ?? []) as Seasonal[], [own, setOwn] = useState<Set<string>>(new Set()), low = (s: string) => s.trim().toLowerCase(), read = () => void call<Idea[]>('ideas').then(i => setOwn(new Set(i.map(x => low(x.title)))), () => {})
  useEffect(read, [app.changed])
  const keep = (list: Seasonal[]) => app.run(async () => {
    const { ids, undo } = await call<{ ids: number[]; undo: number }>('addIdeas', list.map(v => ({ title: v.title, angle: v.angle, notes: [v.month && tr`Nên đăng ${monthText(v.month)}.`, v.why].filter(Boolean).join(' ') })), null)
    read(); app.reload(true); app.undo(ids.length === 1 ? tr`Đã lưu "${list[0]!.title}" vào Ý tưởng video.` : tr`Đã lưu ${ids.length} video vào Ý tưởng video.`, undo, tr('Đã bỏ các ý tưởng vừa lưu.'), read)
  }), left = l.filter(v => !own.has(low(v.title)))
  return <AskAi a={a} job="video" text={tr('Gợi ý 8 video hợp mùa')} sent={tr`Đã gửi chủ đề và các tháng đông cho ${who ?? 'AI'}`}>{l.length > 0 && <div className="calendar">
    <ul>{l.map((v, i) => { const half = a.writing && i === l.length - 1, had = own.has(low(v.title)); return <li key={i}><div className="at-month"><Icon n="lich" />{v.month ? cap(monthText(v.month)) : half ? '…' : tr('Lúc nào cũng được')}</div>
      <div><b className={half && !v.angle ? 'typing' : undefined}>{v.title}</b>{v.angle && <p className={half && !v.why ? 'typing' : undefined}>{v.angle}</p>}{v.why && <p className="muted"><em data-level={v.level}>{tr(LEVELS[v.level])}</em><span className={half ? 'typing' : undefined}>{v.why}</span></p>}</div>
      {!a.writing && (had ? <span className="muted done-mark"><Icon n="check" />{tr('Đã lưu')}</span> : <button type="button" onClick={() => void keep([v])}><Icon n="ytuong" />{tr('Lưu')}</button>)}</li> })}</ul>
    {!a.writing && left.length > 1 && <div className="acts"><button type="button" className="soft" onClick={() => void keep(left)}><Icon n="add" />{tr`Lưu cả ${left.length} video`}</button></div>}</div>}</AskAi>
}
