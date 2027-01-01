import { type Meter, speakCloud } from './cloud.ts'
import { speakGemini } from './gemini.ts'
import { dayTime, tr } from './lang.ts'
import type { Giver } from './prefs.ts'
import { nextMonth } from './queue.ts'
import type { Spares } from './spare.ts'
import type { Tapes } from './tapes.ts'
import type { Tongue } from './tongue.ts'
import { AppError } from './types.ts'
import { giverOf, mouths, type Spoken, VOICES } from './voice.ts'

/** Những thứ cần để đọc thành tiếng. tapes: tiếng đã giữ trên máy. meter: số chữ đã gửi Google Cloud. turn: có được tự đổi nguồn không. */
export interface Booth { tapes: Tapes; meter: Meter; spares: Spares; http: typeof fetch; keys(ai: Giver): string[]; turn(): boolean }
/** Google Cloud đọc từng đoạn riêng, mỗi lúc chừng này đoạn. */
const SIDE = 4
/** Đọc nhiều đoạn thành tiếng, trả về mỗi đoạn một tệp. Đoạn có sẵn trên máy thì lấy ra dùng, phần còn lại mới hỏi Google: Gemini đọc cả nhóm trong một lượt, hết lượt thì tới nguồn kế. by: nguồn nào vừa đọc, rỗng là có sẵn hết. */
export async function recite(b: Booth, parts: Spoken[], to: Tongue, model: string): Promise<{ clips: Uint8Array[]; by: string }> {
  const list = (Array.isArray(parts) ? parts : []).slice(0, 200).map(p => ({ text: String(p?.text ?? '').trim().slice(0, 5000), voice: String(p?.voice) })); if (!list.length || list.some(p => !p.text || !VOICES.some(v => v.id === p.voice))) throw new AppError('input', tr('Không có gì để đọc.'))
  const clips = list.map(p => b.tapes.get(p.text, p.voice)), left = () => list.flatMap((_, i) => clips[i] ? [] : [i]), keep = (i: number, x: Uint8Array<ArrayBuffer>) => { clips[i] = x; b.tapes.put(list[i]!.text, list[i]!.voice, x) }; if (!left().length) return { clips: clips as Uint8Array[], by: '' }
  const from = mouths(model, to, b.turn(), id => b.keys(giverOf(id)).length > 0).map(id => ({ ai: giverOf(id), model: id, keys: b.keys(giverOf(id)) })); if (!from.length) throw new AppError('key', giverOf(model) === 'cloud' ? tr('Chưa có API key Google Cloud. Thêm key trong Cài đặt.') : tr('Chưa có API key Gemini. Thêm key trong Cài đặt.'))
  const { by } = await b.spares.round(from, async (s, key, wait) => {
    const todo = left(); if (s.ai !== 'cloud') { (await speakGemini(key, todo.map(i => list[i]!), s.model, b.http, wait)).forEach((x, k) => keep(todo[k]!, x)); return }
    const one = async () => { for (let i; (i = todo.shift()) !== undefined;) { const p = list[i]!; if (!b.meter.room(p.text)) { todo.length = 0; throw new AppError('quota', tr`Đã dùng gần hết phần miễn phí tháng này của Google Cloud nên app dừng lại để bạn không bị tính tiền. Dùng lại được từ ${dayTime(nextMonth(Date.now()))}.`, 'thang') } b.meter.add(p.text); keep(i, await speakCloud(key, p.text, p.voice, to, b.http, wait)) } }
    await Promise.all(Array.from({ length: SIDE }, one))
  }); return { clips: clips as Uint8Array[], by }
}
