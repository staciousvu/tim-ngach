import { type ReactNode, useEffect, useReducer } from 'react'
import { AI_NAME } from '../core/prefs.ts'
import { type QueueAnswer, type QueueJob, queueKey, type Wish, type Word } from '../core/queueai.ts'
import { Doing } from './Doing.tsx'
import { callLive, Icon, useAi, useApp } from './lib.tsx'
import { Swap } from './Swap.tsx'
import { tr } from '../core/lang.ts'

/** Lần trước AI viết bao nhiêu chữ và mất bao nhiêu giây, để ước tính lần này. */
const LONG: Record<QueueJob, number> = { loi: 1000, thieu: 600, ngan: 300, nhom: 500, dich: 1500 }
const past = (job: QueueJob): { long: number; took?: number } => { try { return { long: LONG[job], ...JSON.parse(localStorage[`ai:hang-${job}`] ?? '{}') } } catch { return { long: LONG[job] } } }
interface Asked { x: Wish | null; part: QueueAnswer | null; got: QueueAnswer | null; busy: boolean; since: number; error: string }
const NONE: Asked = { x: null, part: null, got: null, busy: false, since: 0, error: '' }
// Câu hỏi nằm ngoài trang, nên sang trang khác rồi quay lại thì AI vẫn đang viết tiếp và phần đã viết còn nguyên.
const kept = new Map<string, Asked>(), turns = new Map<string, number>(), heard = new Set<() => void>()
const put = (slot: string, p: Partial<Asked>) => { kept.set(slot, { ...(kept.get(slot) ?? NONE), ...p }); heard.forEach(f => f()) }
/** Một câu hỏi AI ở trang Danh sách chờ. slot: chỗ đang hỏi, mỗi chỗ nhớ một câu. shown: phần đang viết, hoặc câu trả lời đã xong. */
export function useAsk<T extends QueueAnswer>(job: QueueJob, slot: string = job) {
  const [, draw] = useReducer((n: number) => n + 1, 0), s = kept.get(slot) ?? NONE
  useEffect(() => { heard.add(draw); return () => { heard.delete(draw) } }, [])
  const ask = async (x: Wish): Promise<T | undefined> => {
    const since = Date.now(), turn = (turns.get(slot) ?? 0) + 1, mine = () => turns.get(slot) === turn; turns.set(slot, turn); put(slot, { ...NONE, x, busy: true, since })
    try { const got = await callLive<T, T>(queueKey(job, x), part => { if (mine()) put(slot, { part }) }, 'queueAsk', job, x); if (!mine()) return undefined; localStorage[`ai:hang-${job}`] = JSON.stringify({ long: JSON.stringify(got).length, took: (Date.now() - since) / 1000 }); put(slot, { got, part: null, busy: false }); return got }
    catch (e) { if (mine()) put(slot, { error: (e as Error).message, busy: false, part: null }); return undefined }
  }
  return { ...s, job, ask, shown: (s.part ?? s.got) as T | null, clear: () => { turns.set(slot, (turns.get(slot) ?? 0) + 1); put(slot, NONE) } }
}
export type Ask = ReturnType<typeof useAsk<any>>
/** AI đang làm gì và còn bao lâu, hoặc vì sao hỏng. sent: đã gửi gì. now: việc đang làm khi đã có chữ. at, total: tiến độ đếm được, không có thì đoán theo số chữ. */
export function AskState({ a, sent, now, at, total }: { a: Ask; sent: string; now: string; at?: number; total?: number }) {
  const { name } = useAi(), { long, took } = past(a.job), n = at ?? (a.part ? JSON.stringify(a.part).length : 0)
  if (a.busy) return <Doing done={a.part ? [sent] : []} now={a.part ? now : tr`Đang chờ ${name ?? 'AI'} trả lời…`} at={n} total={total ?? Math.max(long, Math.round(n * 1.1))} since={a.since} usual={took} />
  return a.error ? <p className="warn" role="alert">{a.error}<Swap error={a.error} again={() => { if (a.x) void a.ask(a.x) }} /></p> : null
}
/** Nút nhờ AI. Chưa có key thì chỉ đường tới Cài đặt. */
export function AskButton({ text, off, run, main }: { text: string; off?: boolean; run(): void; main?: boolean }) {
  const app = useApp(), { name, fee, want } = useAi()
  return name ? <button type="button" className={main ? 'primary' : 'soft'} disabled={off} title={tr`Chỉ gửi từ khóa và tên nước cho ${name}.${fee}`} onClick={run}><Icon n="ai" />{text}</button>
    : <button type="button" className="soft" onClick={() => app.go('caidat', 'key', want)}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]} để nhờ AI`}</button>
}
/** Các từ khóa AI viết, kèm nghĩa. Từ cuối còn viết dở thì chưa cho chọn. */
export const Words = ({ list, writing, has, flip, children }: { list: Word[]; writing: boolean; has(t: string): boolean; flip(t: string, on: boolean): void; children?: ReactNode }) =>
  <div className="q-words">{list.map((w, i) => { const half = writing && i === list.length - 1; return <label key={i} className="phrase"><input type="checkbox" disabled={half} checked={!half && has(w.text)} onChange={e => flip(w.text, e.target.checked)} /><span><span className={half && !w.vi ? 'typing' : undefined}>{w.text}</span>{w.vi && <small className={half ? 'typing' : undefined}>{w.vi}</small>}</span></label> })}{children}</div>
