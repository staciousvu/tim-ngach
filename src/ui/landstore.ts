import { useEffect, useReducer } from 'react'
import { bestLand, groupOf, type Land } from '../core/lands.ts'
import type { Topic } from '../core/wiki.ts'
import { call } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Chủ đề đang xem ở trang So nước. lands: số của từng thứ tiếng đã đọc, null là bài chưa có lượt đọc. lang, country: nước đang mở thẻ. */
export interface LandState { text: string; topic: Topic | null; found: Topic[]; list: Topic[]; lands: Record<string, Land | null>; doing: '' | 'tim' | 'doc'; error: string; lang: string; country: string; /** Cách gọi bản xứ người dùng tự sửa. */ words: Record<string, string> }
const NONE: LandState = { text: '', topic: null, found: [], list: [], lands: {}, doing: '', error: '', lang: '', country: '', words: {} }
// Nằm ngoài trang, nên sang trang khác thì app vẫn đọc tiếp và quay lại còn nguyên. Đổi chủ đề giữa chừng thì lần đọc cũ tự thôi.
let state = NONE, turn = 0, chosen = false; const heard = new Set<() => void>()
const put = (p: Partial<LandState>) => { state = { ...state, ...p }; heard.forEach(f => f()) }
export function useLandState(): LandState { const [, draw] = useReducer((n: number) => n + 1, 0); useEffect(() => { heard.add(draw); return () => { heard.delete(draw) } }, []); return state }
export const openLand = (country: string, lang: string) => { chosen = true; put({ country, lang }) }
/** Mở thẻ của nước AI hay app thấy đáng xem, trừ khi người dùng đã tự chọn một nước. */
export const suggestLand = (country: string, lang: string) => { if (!chosen && state.country !== country) put({ country, lang }) }
export const setLandWord = (lang: string, text: string) => put({ words: { ...state.words, [lang]: text } })
export const clearLands = () => { turn++; chosen = false; put(NONE) }

async function fill(mine: () => boolean, often: string[]) {
  for (const t of state.list) { if (t.lang in state.lands) continue; const l = await call<Land | null>('land', t); if (!mine()) return; put({ lands: { ...state.lands, [t.lang]: l } }) }
  const best = chosen ? null : bestLand(Object.values(state.lands).filter(l => l !== null)); put({ doing: '', ...(best && { lang: best.lang, country: groupOf(best.lang, often)[0]! }) })
}
const work = async (f: (mine: () => boolean) => Promise<void>) => { const t = ++turn, mine = () => t === turn; try { await f(mine) } catch (e) { if (mine()) put({ doing: '', error: (e as Error).message }) } }
const begin = async (topic: Topic, mine: () => boolean, often: string[]) => {
  chosen = false; put({ topic, lands: {}, list: [], words: {}, doing: 'doc', lang: '', country: '' }); const list = await call<Topic[]>('landList', topic); if (!mine()) return
  if (!list.length) throw new Error(tr('Chủ đề này chưa có bài ở thứ tiếng nào app hỗ trợ. Chọn chủ đề khác.')); put({ list, lang: list[0]!.lang, country: groupOf(list[0]!.lang, often)[0]! }); await fill(mine, often)
}
/** Tìm chủ đề rồi đọc lần lượt từng thứ tiếng. x là chữ người dùng gõ, hoặc một chủ đề đã rõ. */
export const lookUp = (x: string | Topic, often: string[]) => work(async mine => {
  put({ ...NONE, text: typeof x === 'string' ? x : x.title, doing: 'tim' }); const found = typeof x === 'string' ? await call<Topic[]>('landFind', x) : [x]; if (!mine()) return
  if (!found.length) throw new Error(tr('Wikipedia chưa có bài nào về chủ đề này. Thử chữ ngắn hơn hoặc gõ bằng tiếng Anh.')); put({ found }); await begin(found[0]!, mine, often)
})
/** Chọn nghĩa khác của chữ vừa gõ. */
export const switchTopic = (t: Topic, often: string[]) => work(mine => { put({ error: '' }); return begin(t, mine, often) })
/** Mất mạng hay bị chặn giữa chừng thì đọc tiếp những tiếng còn thiếu. */
export const resume = (often: string[]) => state.list.length ? work(mine => { put({ error: '', doing: 'doc' }); return fill(mine, often) }) : lookUp(state.topic ?? state.text, often)

// Mũ của mèo theo nước đang xem. Rời trang thì bỏ mũ.
let hat = ''; const hatters = new Set<() => void>()
export const wearHat = (country: string) => { if (hat !== country) { hat = country; hatters.forEach(f => f()) } }
export const useHat = () => { const [, draw] = useReducer((n: number) => n + 1, 0); useEffect(() => { hatters.add(draw); return () => { hatters.delete(draw) } }, []); return hat }
