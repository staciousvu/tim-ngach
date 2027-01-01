import type { Asker } from './ai.ts'
import { type Have, MAX_ASK, type Me, prepare, type Read, reply, type Talk, titleOf, type Turn } from './assistant.ts'
import { type Att, checkFile, MAX_BYTES, MAX_FILES, type Sent, takes, textOf } from './attach.ts'
import type { Store } from './db.ts'
import type { Section } from './guide.ts'
import { modelOf, noFile } from './models.ts'
import type { Ai } from './prefs.ts'
import { AppError } from './types.ts'
import { tr } from './lang.ts'

/** AI đang trả lời và những gì nó được đọc. by: cách hỏi, signal đứt thì thôi gọi. null là chưa có key. */
export interface Seat { by(signal: AbortSignal): Asker | null; ai: Ai; model: string; me: Me; guide: Section[]; have: Have | null; facts: string }
/** Phần đã có trong lúc chờ. read có trước khi gửi, text là chữ AI đã viết. */
export interface Part { read: Read[]; text: string }
/** Một tệp gửi kèm: số là tệp đã có trong cuộc trò chuyện, còn lại là tệp vừa thêm. */
export type Adding = number | { name: string; bytes: Uint8Array }

/** Các cuộc trò chuyện với AI: lưu câu hỏi trước rồi mới hỏi, nên tắt app giữa chừng cũng không mất câu hỏi. */
export class Room {
  private store: Store; private clock: () => number; private going = new Map<number, { halt: AbortController; done: Promise<Talk | null> }>()
  constructor(store: Store, clock: () => number = Date.now) { this.store = store; this.clock = clock }
  private get(id: number): Talk { const t = this.store.talk(id); if (!t) throw new AppError('notfound', tr('Cuộc trò chuyện này đã bị xóa.')); return t }
  /** Ghi một câu hỏi, chưa gửi. id null: mở cuộc trò chuyện mới. edit: thay câu hỏi gần nhất. */
  put(id: number | null, text: string, files: Adding[], edit: boolean): Talk {
    const ask = text.trim().slice(0, MAX_ASK); if (!ask) throw new AppError('input', tr('Nhập câu hỏi trước đã.'))
    const old = id === null ? null : this.get(id), kept = files.flatMap(f => { const had = typeof f === 'number' && this.store.talkFile(f); return had && had.talk === id ? [{ id: f as number, name: had.name, kind: had.kind, size: had.data.length }] : [] })
    const added = files.flatMap(f => typeof f === 'number' ? [] : [{ ...f, ...checkFile(f.name, f.bytes) }]), size = [...kept.map(f => f.size), ...added.map(f => f.bytes.length)]
    if (size.length > MAX_FILES) throw new AppError('input', tr`Mỗi câu hỏi gửi kèm được tối đa ${MAX_FILES} tệp.`); if (size.reduce((a, b) => a + b, 0) > MAX_BYTES) throw new AppError('input', tr('Các tệp gửi cùng một câu hỏi được tối đa 12 MB. Bỏ bớt tệp rồi gửi lại.'))
    const t = old ?? this.store.addTalk(titleOf(ask), this.clock()), fresh = added.map(f => this.store.addTalkFile(t.id, f.name.slice(0, 200), f.kind, f.mime, f.bytes)), last = edit ? t.list.at(-1) : undefined
    const note = (f: Att) => ({ name: f.name, kind: f.kind, id: f.id }), own = [...kept.filter(f => last?.files?.some(x => x.id === f.id)), ...fresh].map(note), turn: Turn = { ask, say: '', ...(own.length && { files: own }) }
    const { keep: _, ...rest } = t, keep = [...kept, ...fresh], now: Talk = { ...rest, at: this.clock(), list: [...(edit ? t.list.slice(0, -1) : t.list), turn], ...(keep.length && { keep }) }; this.store.saveTalk(now); return now
  }
  busy(id: number) { return this.going.has(id) }
  /** Trả lời câu hỏi gần nhất. Xong mới thay câu trả lời cũ, nên hỏi lại mà hỏng thì không mất gì. null: cuộc trò chuyện đã bị xóa trong lúc chờ. */
  run(id: number, seat: Seat, show: (p: Part) => void): Promise<Talk | null> {
    const had = this.going.get(id); if (had) return had.done
    const halt = new AbortController(), done = this.answer(id, seat, show, halt.signal).finally(() => this.going.delete(id)); this.going.set(id, { halt, done }); return done
  }
  private async answer(id: number, seat: Seat, show: (p: Part) => void, signal: AbortSignal): Promise<Talk | null> {
    const t = this.get(id), turn = t.list.at(-1); if (!turn) throw new AppError('input', tr('Nhập câu hỏi trước đã.'))
    const files = (t.keep ?? []).flatMap(f => this.store.talkFile(f.id) ?? []), model = modelOf(seat.ai, seat.model); if (files.some(f => !takes(seat.ai, f.kind))) throw noFile(model)
    const sent = files.filter(f => f.kind !== 'chu').map((f): Sent => ({ name: f.name, kind: f.kind, mime: f.mime, data: Buffer.from(f.data).toString('base64') }))
    const q = prepare({ ask: turn.ask, past: t.list.slice(0, -1), me: seat.me, guide: seat.guide, have: seat.have, facts: seat.facts, texts: files.filter(f => f.kind === 'chu').map(f => ({ name: f.name, text: textOf(f.data) })) })
    const read: Read[] = [...q.read, ...sent.map((f): Read => ({ kind: 'tep', title: f.name }))]; let text = '', cut = false; show({ read, text })
    const halted = new Promise<null>(r => { if (signal.aborted) r(null); signal.addEventListener('abort', () => r(null), { once: true }) }), asking = reply(seat.by(signal), q, x => { if (!signal.aborted) { text = x; show({ read, text }) } }, sent)
    asking.catch(() => {}); const say = await Promise.race([asking, halted]); if (say === null) cut = true; else text = say // đã bấm Dừng thì không chờ lệnh gọi AI tự báo đứt
    const now = this.store.talk(id); if (!now || cut && !text) return now
    const by: Turn = { ask: turn.ask, say: text, by: model.name, ...(cut && { cut: true as const }), ...(read.length && { read }), ...(turn.files && { files: turn.files }) }, next = { ...now, at: this.clock(), list: [...now.list.slice(0, -1), by] }; this.store.saveTalk(next); return next
  }
  /** Dừng câu đang trả lời, phần đã viết được giữ. */
  stop(id: number) { this.going.get(id)?.halt.abort() }
  stopAll() { for (const x of this.going.values()) x.halt.abort() }
  rename(id: number, title: string) { const t = this.get(id), name = title.replace(/\s+/g, ' ').trim().slice(0, 120); if (!name) return t; const next = { ...t, title: name }; this.store.saveTalk(next); return next }
  /** Tệp nào còn gửi kèm ở câu hỏi sau. */
  hold(id: number, files: number[]): Talk { const { keep = [], ...t } = this.get(id), left = keep.filter(f => files.includes(f.id)), next = { ...t, ...(left.length && { keep: left }) }; this.store.saveTalk(next); return next }
  /** Xóa, trả về cách lấy lại. */
  drop(id: number): () => void { this.stop(id); return this.store.deleteTalk(id) }
}
