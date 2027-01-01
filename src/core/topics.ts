import { kindName } from './lasting.ts'
import { type Kind, LANGS, type Month, monthText, read, type Topic } from './wiki.ts'
import { tr } from './lang.ts'

/** Một chủ đề người dùng theo dõi. month: số mới nhất app đã xem. was: nhận xét trước lần đổi chiều gần nhất. spark: 24 tháng gần nhất để vẽ nhanh, không phải hỏi lại Wikipedia. */
export interface Watched extends Topic { since: number; month: string; kind: Kind; recent: number; spark: number[]; was?: { kind: Kind; month: string } }
export const MAX_WATCHED = 50
const KINDS: Kind[] = ['ben', 'tang', 'giam', 'mua', 'bung', 'dangbung', 'it', 'moi'], MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
export const sameTopic = (a: Pick<Topic, 'lang' | 'title'>, b: Pick<Topic, 'lang' | 'title'>) => a.lang === b.lang && a.title === b.title

const state = (list: Month[], total: Month[]) => { const r = read(list, total); return { month: list.at(-1)![0], kind: r.kind, recent: Math.round(r.recent), spark: list.slice(-24).map(m => m[1]) } }
export const watch = (t: Topic, list: Month[], total: Month[], now: number): Watched => ({ lang: t.lang, title: t.title, about: t.about, since: now, ...state(list, total) })
/** Xem lại khi có số mới. Nhận xét khác lần trước thì ghi lại nhận xét cũ để báo. */
export function look(w: Watched, list: Month[], total: Month[]): Watched {
  const s = state(list, total), { was, ...rest } = w
  return { ...rest, ...s, ...(s.kind !== w.kind ? { was: { kind: w.kind, month: w.month } } : was && { was }) }
}
/** Câu báo đổi chiều. null: chưa đổi lần nào. */
export const turned = (w: Watched): string | null => w.was ? tr`${w.title}: ${monthText(w.was.month)} là "${kindName(w.was.kind)}", nay là "${kindName(w.kind)}".` : null

export function cleanWatched(v: unknown): Watched[] {
  const out: Watched[] = [], num = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0
  for (const x of Array.isArray(v) ? v : []) {
    if (!LANGS.includes(x?.lang) || typeof x.title !== 'string' || !x.title.trim() || !KINDS.includes(x.kind) || !MONTH.test(x.month) || out.some(o => sameTopic(o, x)) || out.length >= MAX_WATCHED) continue
    out.push({ lang: x.lang, title: x.title.slice(0, 300), about: typeof x.about === 'string' ? x.about.slice(0, 300) : '', since: num(x.since), month: x.month, kind: x.kind, recent: num(x.recent), spark: (Array.isArray(x.spark) ? x.spark : []).slice(-24).map(num), ...(KINDS.includes(x.was?.kind) && MONTH.test(x.was.month) && { was: { kind: x.was.kind, month: x.was.month } }) })
  }
  return out
}
