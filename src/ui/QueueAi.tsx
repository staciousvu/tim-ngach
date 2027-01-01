import type { ReactNode } from 'react'
import { type QueueAnswer, type QueueJob, queueKey, type Wish, type Word } from '../core/queueai.ts'
import { useAsking } from './Asking.tsx'

export { type Ask, AskButton, AskState } from './Asking.tsx'
const LONG: Record<QueueJob, number> = { loi: 1000, thieu: 600, ngan: 300, nhom: 500, dich: 1500 }
/** Một câu hỏi AI ở trang Danh sách chờ. slot: chỗ đang hỏi, mỗi chỗ nhớ một câu. */
export const useAsk = <T extends QueueAnswer>(job: QueueJob, slot: string = job) => useAsking<Wish, T>(`hang:${slot}`, { memo: `hang-${job}`, long: LONG[job], key: x => queueKey(job, x), cmd: 'queueAsk', args: x => [job, x] })
/** Các từ khóa AI viết, kèm nghĩa. Từ cuối còn viết dở thì chưa cho chọn. */
export const Words = ({ list, writing, has, flip, children }: { list: Word[]; writing: boolean; has(t: string): boolean; flip(t: string, on: boolean): void; children?: ReactNode }) =>
  <div className="q-words">{list.map((w, i) => { const half = writing && i === list.length - 1; return <label key={i} className="phrase"><input type="checkbox" disabled={half} checked={!half && has(w.text)} onChange={e => flip(w.text, e.target.checked)} /><span><span className={half && !w.vi ? 'typing' : undefined}>{w.text}</span>{w.vi && <small className={half ? 'typing' : undefined}>{w.vi}</small>}</span></label> })}{children}</div>
