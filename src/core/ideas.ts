import { cleanDraft } from './draft.ts'
import type { Idea, Stage } from './types.ts'

export const STAGES: Stage[] = ['ytuong', 'kichban', 'dung', 'dang']
/** Chỉ giữ những phần hợp lệ của một ý tưởng, từ giao diện hoặc từ file sao lưu. */
export function cleanIdea(x: Partial<Idea>): Partial<Idea> {
  const o: Partial<Idea> = {}
  if (typeof x?.title === 'string' && x.title.trim()) o.title = x.title.trim().slice(0, 200)
  if (typeof x?.notes === 'string') o.notes = x.notes.slice(0, 100_000)
  if (STAGES.includes(x?.stage!)) o.stage = x.stage!
  if (x?.niche === null || Number.isInteger(x?.niche)) o.niche = x.niche!
  if (Array.isArray(x?.refs)) o.refs = [...new Set(x.refs.filter(r => /^[\w-]{1,40}$/.test(r)))]
  if (typeof x?.link === 'string') o.link = x.link.trim().slice(0, 300)
  if (typeof x?.posted === 'string' && (!x.posted || /^\d{4}-\d\d-\d\d$/.test(x.posted))) o.posted = x.posted
  const draft = cleanDraft(x?.draft); if (draft) o.draft = draft
  return o
}
/** Thêm ngày đăng khi ý tưởng vừa chuyển sang Đã đăng mà chưa có ngày. */
export const stamp = (x: Idea, now: number): Idea => x.stage === 'dang' && !x.posted ? { ...x, posted: localDate(now) } : x
export const localDate = (t: number) => { const d = new Date(t), p = (v: number) => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
