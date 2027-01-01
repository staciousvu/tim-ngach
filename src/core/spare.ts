import type { Asker } from './ai.ts'
import { type Ai, type Giver, GIVER_NAME } from './prefs.ts'
import { nextMonth, nextReset } from './queue.ts'
import { AppError, type Rest } from './types.ts'
import { dayTime, tr } from './lang.ts'

/** Một nguồn làm được việc đang cần, kèm key của nó. */
export interface Source { ai: Giver; model: string; keys: string[] }
const MIN = 60_000
/** Một key đang nghỉ: vì sao, tới khi nào, với model nào. Google tính lượt riêng cho từng model nên phải ghi kèm. */
export interface Resting { why: Rest; until: number; model: string }
/** App vừa chuyển từ key này sang key kia. from, to là thứ tự trong danh sách, 0 là key chính. */
export interface Moved { ai: Giver; from: number; to: number; why: Rest }
/** why: lỗi khiến phải đợi. Còn key khác và lỗi là tại key này thì không đợi mà ném lại lỗi đó. */
export type Wait = (ms: number, why?: unknown) => Promise<void>
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
/** Lỗi tại key hay model thì mới đổi key. Lỗi tại tệp đính kèm thì key nào cũng vậy. */
const blame = (e: unknown) => e instanceof AppError && e.rest !== 'tep' ? e.rest : undefined

/** Dùng key đầu danh sách; key đó hết lượt, hết tiền hoặc bị từ chối thì sang key kế, có lượt lại thì quay về. Chỉ nhớ trong lúc app mở: mở lại app thì thử lại từ key đầu. */
export class Spares {
  private beds = new Map<string, Resting>(); private clock: () => number; private changed: (m: Moved | null) => void; private nap: (ms: number) => Promise<void>
  /** changed: gọi khi chuyển key, hoặc gọi với null khi chỉ có tình trạng của key thay đổi. */
  constructor(clock: () => number = Date.now, changed: (m: Moved | null) => void = () => {}, nap = sleep) { this.clock = clock; this.changed = changed; this.nap = nap }
  private bed(key: string, model: string): Resting | null { const r = this.beds.get(`${model} ${key}`); return r && r.until > this.clock() ? r : null }
  private lay(key: string, model: string, why: Rest) { const now = this.clock(); this.beds.set(`${model} ${key}`, { why, model, until: why === 'ngay' ? nextReset(now) : why === 'thang' ? nextMonth(now) : now + (why === 'phut' ? MIN : why === 'tien' ? 60 * MIN : 10 * MIN) }) }
  /** Tình trạng của một key để hiện trong Cài đặt. null là đang dùng được. */
  state(key: string): Resting | null { return [...this.beds].filter(([k, r]) => k.endsWith(` ${key}`) && r.until > this.clock()).map(([, r]) => r).sort((a, b) => b.until - a.until)[0] ?? null }
  /** Vì sao một model không dùng được lúc này: mọi key của AI đó đều đang nghỉ. null là còn key dùng được. Key bị từ chối thì hỏng với mọi model; hết tiền cũng vậy, trừ Gemini vì còn model miễn phí. */
  down(ai: Giver, model: string, keys: string[]): Resting | null {
    const now = this.clock(), beds = keys.map(key => [...this.beds].filter(([k, r]) => k.endsWith(` ${key}`) && r.until > now && (r.model === model || r.why === 'sai' || r.why === 'tien' && ai !== 'gemini')).map(([, r]) => r).sort((a, b) => b.until - a.until)[0])
    return beds.length && beds.every(b => b) ? beds.sort((a, b) => a!.until - b!.until)[0]! : null
  }
  /** Quên hết các key đang nghỉ để thử lại ngay, khi người dùng vừa nạp tiền hoặc đổi cài đặt ở trang của AI. */
  wake() { this.beds.clear(); this.changed(null) }
  forget(key: string) { for (const k of [...this.beds.keys()]) if (k.endsWith(` ${key}`)) this.beds.delete(k) }
  async use<T>(ai: Giver, model: string, keys: string[], job: (key: string, wait: Wait) => Promise<T>): Promise<T> {
    const awake = keys.filter(k => !this.bed(k, model)), line = awake.length ? awake : [...keys].sort((a, b) => this.bed(a, model)!.until - this.bed(b, model)!.until) // mọi key đều đang nghỉ thì vẫn thử, biết đâu bạn vừa nạp tiền
    let left: Pick<Moved, 'from' | 'why'> | undefined
    for (let i = 0; ; i++) {
      const key = line[i]!, next = line[i + 1]
      try {
        const r = await job(key, (ms, why) => next !== undefined && blame(why) ? Promise.reject(why) : this.nap(ms))
        if (this.beds.delete(`${model} ${key}`)) this.changed(null); if (left) this.changed({ ai, ...left, to: keys.indexOf(key) }); return r // chỉ báo đã chuyển khi key mới trả lời được
      } catch (e) {
        const why = blame(e); if (!why) throw e
        if (!this.bed(key, model)) left = { from: keys.indexOf(key), why }
        this.lay(key, model, why); this.changed(null)
        if (next === undefined) throw keys.length > 1 ? new AppError((e as AppError).code, tr`Cả ${keys.length} key ${GIVER_NAME[ai]} đều chưa dùng được. ${(e as AppError).message}`, why) : e
      }
    }
  }
  /** Xoay tua nhiều nguồn cùng làm được một việc: nguồn đầu đang nghỉ thì nguồn kế làm, có lượt lại thì quay về. Chỉ dùng cho giọng đọc, vì các việc khác phải gọi đúng AI người dùng đã chọn. by: nguồn nào đã làm. */
  async round<T>(list: Source[], job: (s: Source, key: string, wait: Wait) => Promise<T>): Promise<{ got: T; by: string }> {
    const bed = (s: Source) => this.down(s.ai, s.model, s.keys), awake = list.filter(s => !bed(s)), soonest = () => [...list].sort((a, b) => (bed(a)?.until ?? 0) - (bed(b)?.until ?? 0))[0]!, line = awake.length ? awake : [soonest()] // nguồn nào cũng đang nghỉ thì vẫn thử nguồn sắp dậy nhất
    for (let i = 0; ; i++) {
      const s = line[i]!, more = i + 1 < line.length
      try { return { got: await this.use(s.ai, s.model, s.keys, (key, wait) => job(s, key, (ms, why) => more && blame(why) ? Promise.reject(why) : wait(ms, why))), by: s.model } } catch (e) {
        const why = blame(e); if (!why || more) { if (why) continue; throw e }
        const next = bed(soonest()); throw list.length > 1 && next ? new AppError((e as AppError).code, tr`Mọi nguồn giọng đều chưa dùng được. Nguồn sớm nhất dùng lại được từ ${dayTime(next.until)}. ${(e as AppError).message}`, why) : e
      }
    }
  }
  /** Cách hỏi AI có sẵn key dự phòng. make: cách hỏi với một key. */
  asker(ai: Ai, model: string, keys: string[], make: (key: string, wait: Wait) => Asker): Asker { return (...ask) => this.use(ai, model, keys, (key, wait) => make(key, wait)(...ask)) }
}
