import { useEffect, useReducer } from 'react'
import { AI_NAME } from '../core/prefs.ts'
import { Doing } from './Doing.tsx'
import { callLive, Icon, useAi, useApp } from './lib.tsx'
import { Swap } from './Swap.tsx'
import { tr } from '../core/lang.ts'

interface Asked { x: any; part: any; got: any; busy: boolean; since: number; error: string }
const NONE: Asked = { x: null, part: null, got: null, busy: false, since: 0, error: '' }
// Câu hỏi nằm ngoài trang, nên sang trang khác rồi quay lại thì AI vẫn đang viết tiếp và phần đã viết còn nguyên.
const kept = new Map<string, Asked>(), turns = new Map<string, number>(), heard = new Set<() => void>()
const put = (slot: string, p: Partial<Asked>) => { kept.set(slot, { ...(kept.get(slot) ?? NONE), ...p }); heard.forEach(f => f()) }
/** Cách hỏi một việc. memo: tên để nhớ lần trước AI viết bao nhiêu chữ và mất bao lâu. long: độ dài đoán cho lần đầu. key: mã của câu hỏi, khớp với live() bên main. */
export interface How<X> { memo: string; long: number; key(x: X): string; cmd: string; args(x: X): unknown[] }
/** Một câu hỏi AI. slot: chỗ đang hỏi, mỗi chỗ nhớ một câu. shown: phần đang viết, hoặc câu trả lời đã xong. */
export function useAsking<X, T>(slot: string, how: How<X>) {
  const [, draw] = useReducer((n: number) => n + 1, 0), s = (kept.get(slot) ?? NONE) as Asked & { x: X | null; part: T | null; got: T | null }
  useEffect(() => { heard.add(draw); return () => { heard.delete(draw) } }, [])
  const ask = async (x: X): Promise<T | undefined> => {
    const since = Date.now(), turn = (turns.get(slot) ?? 0) + 1, mine = () => turns.get(slot) === turn; turns.set(slot, turn); put(slot, { ...NONE, x, busy: true, since })
    try { const got = await callLive<T, T>(how.key(x), part => { if (mine()) put(slot, { part }) }, how.cmd, ...how.args(x)); if (!mine()) return undefined; if (Date.now() - since > 500) localStorage[`ai:${how.memo}`] = JSON.stringify({ long: JSON.stringify(got).length, took: (Date.now() - since) / 1000 }); put(slot, { got, part: null, busy: false }); return got }
    catch (e) { if (mine()) put(slot, { error: (e as Error).message, busy: false, part: null }); return undefined }
  }
  return { ...s, memo: how.memo, long: how.long, ask, shown: (s.part ?? s.got) as T | null, clear: () => { turns.set(slot, (turns.get(slot) ?? 0) + 1); put(slot, NONE) } }
}
export type Ask = ReturnType<typeof useAsking<any, any>>
const past = (a: Ask): { long: number; took?: number } => { try { return { long: a.long, ...JSON.parse(localStorage[`ai:${a.memo}`] ?? '{}') } } catch { return { long: a.long } } }
/** AI đang làm gì và còn bao lâu, hoặc vì sao hỏng. sent: đã gửi gì. now: việc đang làm khi đã có chữ. at, total: tiến độ đếm được, không có thì đoán theo số chữ. */
export function AskState({ a, sent, now, at, total }: { a: Ask; sent: string; now: string; at?: number; total?: number }) {
  const { name } = useAi(), { long, took } = past(a), n = at ?? (a.part ? JSON.stringify(a.part).length : 0)
  if (a.busy) return <Doing done={a.part ? [sent] : []} now={a.part ? now : tr`Đang chờ ${name ?? 'AI'} trả lời…`} at={n} total={total ?? Math.max(long, Math.round(n * 1.1))} since={a.since} usual={took} />
  return a.error ? <p className="warn" role="alert">{a.error}<Swap error={a.error} again={() => { if (a.x) void a.ask(a.x) }} /></p> : null
}
/** Nút nhờ AI. Chưa có key thì chỉ đường tới Cài đặt. sends: câu nói rõ sẽ gửi gì, khi không chỉ gửi từ khóa và tên nước. */
export function AskButton({ text, off, run, main, sends, leave }: { text: string; off?: boolean; run(): void; main?: boolean; sends?: string; /** Đóng hộp thoại đang mở trước khi sang Cài đặt. */ leave?(): void }) {
  const app = useApp(), { name, fee, want } = useAi()
  return name ? <button type="button" className={main ? 'primary' : 'soft'} disabled={off} title={sends ? `${sends}${fee}` : tr`Chỉ gửi từ khóa và tên nước cho ${name}.${fee}`} onClick={run}><Icon n="ai" />{text}</button>
    : <button type="button" className="soft" onClick={() => { leave?.(); app.go('caidat', 'key', want) }}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]} để nhờ AI`}</button>
}
