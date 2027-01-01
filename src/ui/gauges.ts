import { useEffect, useReducer, useState } from 'react'
import { fold, type Signal, type Term } from '../core/hunt.ts'
import { call } from './lib.tsx'

// Tín hiệu đã đo, nhớ tới khi tắt app. Số của Wikipedia theo tháng nên không cần đo lại, main cũng giữ một bản trong máy.
const gauges = new Map<string, Signal | null>(), heard = new Set<() => void>()
const keyOf = (lang: string, t: Term) => `${lang}:${t.topic ?? fold(t.text)}`
/** undefined: chưa đo. null: Wikipedia không có bài nào khớp. */
export const gaugeFor = (lang: string, t: Term) => gauges.get(keyOf(lang, t))
export async function measure(lang: string, t: Term): Promise<Signal | null> {
  const k = keyOf(lang, t), had = gauges.get(k); if (had !== undefined) return had
  const s = await call<Signal | null>('gauge', { text: t.text, lang, title: t.topic }); gauges.set(k, s); heard.forEach(f => f()); return s
}
/** Vẽ lại mỗi khi có số mới. */
export const useGauges = () => { const [n, draw] = useReducer((x: number) => x + 1, 0); useEffect(() => { heard.add(draw); return () => { heard.delete(draw) } }, []); return n }
/** Đo lần lượt từng từ, mỗi lúc một từ để Wikipedia không chặn. Rời trang thì dừng. Trả về đang đo tới đâu, hoặc vì sao dừng. */
export function useMeasuring(list: Term[], lang: string, on: boolean) {
  const [at, setAt] = useState<{ n: number; of: number; text: string } | null>(null), [error, setError] = useState(''), [turn, again] = useState(0), ids = list.map(t => keyOf(lang, t)).join('|')
  useEffect(() => {
    if (!on) return; let live = true; setError('')
    void (async () => {
      const todo = list.filter(t => gaugeFor(lang, t) === undefined)
      for (const [i, t] of todo.entries()) { if (!live) return; setAt({ n: i + 1, of: todo.length, text: t.text }); try { await measure(lang, t) } catch (e) { if (live) { setError((e as Error).message); setAt(null) } return } }
      if (live) setAt(null)
    })()
    return () => { live = false; setAt(null) }
  }, [ids, lang, on, turn])
  return { at, error, again: () => again(n => n + 1) }
}
