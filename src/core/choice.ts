import { type Kind, takes } from './attach.ts'
import { DEFAULT_MODEL, type Model, MODELS, modelOf } from './models.ts'
import { type Ai, AIS, type Prefs } from './prefs.ts'
import type { Resting } from './spare.ts'
import type { Rest } from './types.ts'

/** Vì sao một model không dùng được lúc này. key: chưa có key của AI đó. tep: không đọc được tệp đang đính kèm. */
export type Why = Rest | 'key'
/** Model đang không dùng được, theo mã model. */
export type Down = Record<string, Resting>
/** kinds: loại các tệp đang đính kèm. refused: các model vừa từ chối đúng những tệp này. */
export interface Now { has: Record<Ai, boolean>; down: Down; kinds: Kind[]; refused: string[]; now: number }
/** null là chọn được. */
export const locked = (n: Now, ai: Ai, id: string): Why | null => !n.has[ai] ? 'key' : n.down[id] && n.down[id].until > n.now ? n.down[id].why : n.refused.includes(id) || n.kinds.some(k => !takes(ai, k)) ? 'tep' : null
/** Các model dùng được để đề xuất đổi sang: cùng AI trước, model nên dùng đứng đầu; rồi tới model đã chọn của AI khác. */
export function offers(p: Pick<Prefs, 'ai' | 'models'>, n: Now): { ai: Ai; model: Model }[] {
  const now = modelOf(p.ai, p.models[p.ai]), free = (ai: Ai, m: Model) => locked(n, ai, m.id) === null, best = (ai: Ai) => (a: Model, b: Model) => +(b.id === DEFAULT_MODEL[ai]) - +(a.id === DEFAULT_MODEL[ai])
  const first = (ai: Ai) => [modelOf(ai, p.models[ai]), ...[...MODELS[ai]].sort(best(ai))].filter((m, i, l) => l.indexOf(m) === i && free(ai, m))
  return [...first(p.ai).filter(m => m.id !== now.id).map(model => ({ ai: p.ai, model })), ...AIS.filter(a => a !== p.ai).flatMap(ai => first(ai).slice(0, 2).map(model => ({ ai, model })))]
}
/** Hai lời mời cho hai hướng khác nhau: model hợp nhất, rồi tới một AI khác nếu có. */
export const advice = <T extends { ai: Ai }>(l: T[]): T[] => { const [a] = l; return a ? [a, l.find(x => x.ai !== a.ai) ?? l[1]].filter(x => x !== undefined) : [] }
