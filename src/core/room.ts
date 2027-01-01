import type { Asker } from './ai.ts'
import { another, type Have, MAX_ASK, type Me, prepare, type Read, reply, type Talk, titleOf, type Turn, turnTo } from './assistant.ts'
import { type Att, checkFile, MAX_BYTES, MAX_FILES, type Sent, takes, textOf } from './attach.ts'
import type { Store } from './db.ts'
import { BRUSH, type Painter, type Shape } from './draw.ts'
import type { Section } from './guide.ts'
import { modelOf, noFile } from './models.ts'
import { type Ai, AI_NAME } from './prefs.ts'
import type { Ref } from './typing.ts'
import { AppError } from './types.ts'
import { tr } from './lang.ts'

/** AI đang trả lời và những gì nó được đọc. by: cách hỏi, signal đứt thì thôi gọi. draw: cách nhờ vẽ ảnh. null là chưa có key. */
export interface Seat { by(signal: AbortSignal): Asker | null; draw?(signal: AbortSignal): Painter | null; ai: Ai; model: string; me: Me; guide: Section[]; have: Have | null; facts: string }
/** Phần đã có trong lúc chờ. read có trước khi gửi, text là chữ AI đã viết. more: câu trả lời đã trọn, AI đang nghĩ các câu hỏi tiếp. */
export interface Part { read: Read[]; text: string; more: boolean }
/** Một tệp gửi kèm: số là tệp đã có trong cuộc trò chuyện, còn lại là tệp vừa thêm. */
export type Adding = number | { name: string; bytes: Uint8Array }

/** Lý do ngắt khi người dùng hoàn tác: phần đang viết bỏ hẳn, khác với bấm Dừng. */
const BACK = 'hoantac'
/** Các cuộc trò chuyện với AI: lưu câu hỏi trước rồi mới hỏi, nên tắt app giữa chừng cũng không mất câu hỏi. */
export class Room {
  private store: Store; private clock: () => number; private going = new Map<number, { halt: AbortController; done: Promise<Talk | null> }>()
  constructor(store: Store, clock: () => number = Date.now) { this.store = store; this.clock = clock }
  private get(id: number): Talk { const t = this.store.talk(id); if (!t) throw new AppError('notfound', tr('Cuộc trò chuyện này đã bị xóa.')); return t }
  /** Tên còn là câu hỏi đầu, hoặc do AI đặt theo câu hỏi đầu. Người dùng đã tự đổi tên thì không đụng vào. */
  private loose(t: Talk): boolean { return !!t.auto || t.title === titleOf(t.list[0]?.ask ?? '') }
  /** Ghi một câu hỏi, chưa gửi. id null: mở cuộc trò chuyện mới. edit: sửa câu hỏi thứ mấy, các câu sau nó bị bỏ. refs: mục được nhắc bằng @. draw: nhờ vẽ ảnh theo khổ này, các ảnh gửi kèm thành ảnh gốc. */
  put(id: number | null, text: string, files: Adding[], edit: number | null, refs: Ref[] = [], draw: Shape | null = null): Talk {
    const ask = text.trim().slice(0, MAX_ASK); if (!ask) throw new AppError('input', tr('Nhập câu hỏi trước đã.'))
    const old = id === null ? null : this.get(id); if (edit !== null && !old?.list[edit]) throw new AppError('notfound', tr('Câu hỏi này không còn trong cuộc trò chuyện.'))
    const kept = files.flatMap(f => { const had = typeof f === 'number' && this.store.talkFile(f); return had && had.talk === id ? [{ id: f as number, name: had.name, kind: had.kind, size: had.data.length }] : [] })
    const added = files.flatMap(f => typeof f === 'number' ? [] : [{ ...f, ...checkFile(f.name, f.bytes) }]), size = [...kept.map(f => f.size), ...added.map(f => f.bytes.length)]
    if (size.length > MAX_FILES) throw new AppError('input', tr`Mỗi câu hỏi gửi kèm được tối đa ${MAX_FILES} tệp.`); if (size.reduce((a, b) => a + b, 0) > MAX_BYTES) throw new AppError('input', tr('Các tệp gửi cùng một câu hỏi được tối đa 12 MB. Bỏ bớt tệp rồi gửi lại.'))
    if (draw && [...kept, ...added].some(f => f.kind !== 'anh')) throw new AppError('input', tr('Tạo ảnh chỉ nhận tệp ảnh. Bỏ các tệp khác ra rồi gửi lại.'))
    const t = old ?? this.store.addTalk(titleOf(ask), this.clock()), fresh = added.map(f => this.store.addTalkFile(t.id, f.name.slice(0, 200), f.kind, f.mime, f.bytes)), last = edit === null ? undefined : t.list[edit]
    const note = (f: Att) => ({ name: f.name, kind: f.kind, id: f.id }), own = [...kept.filter(f => last?.files?.some(x => x.id === f.id)), ...fresh].map(note), base = [...kept, ...fresh].map(f => f.id), turn: Turn = { ask, ...(draw && { draw: { shape: draw, ...(base.length && { base }) } }), say: '', ...(own.length && { files: own }), ...(refs.length && { refs }) }
    const { keep: _, auto, ...rest } = t, keep = [...kept, ...fresh], anew = edit === 0 && this.loose(t)
    const now: Talk = { ...rest, ...(auto && !anew && { auto }), ...(anew && { title: titleOf(ask) }), at: this.clock(), list: [...(edit === null ? t.list : t.list.slice(0, edit)), turn], ...(keep.length && { keep }) }; this.store.saveTalk(now); return now
  }
  busy(id: number) { return this.going.has(id) }
  /** Trả lời câu hỏi gần nhất. Xong mới thêm vào, câu trả lời cũ thành một bản để so, nên hỏi lại mà hỏng thì không mất gì. null: cuộc trò chuyện đã bị xóa trong lúc chờ. */
  run(id: number, seat: Seat, show: (p: Part) => void): Promise<Talk | null> {
    const had = this.going.get(id); if (had) return had.done
    const halt = new AbortController(), done = (this.store.talk(id)?.list.at(-1)?.draw ? this.paint(id, seat, show, halt.signal) : this.answer(id, seat, show, halt.signal)).finally(() => this.going.delete(id)); this.going.set(id, { halt, done }); return done
  }
  private async answer(id: number, seat: Seat, show: (p: Part) => void, signal: AbortSignal): Promise<Talk | null> {
    const begun = this.clock(), t = this.get(id), turn = t.list.at(-1); if (!turn) throw new AppError('input', tr('Nhập câu hỏi trước đã.'))
    const files = (t.keep ?? []).flatMap(f => this.store.talkFile(f.id) ?? []), model = modelOf(seat.ai, seat.model); if (files.some(f => !takes(seat.ai, f.kind))) throw noFile(model)
    const sent = files.filter(f => f.kind !== 'chu').map((f): Sent => ({ name: f.name, kind: f.kind, mime: f.mime, data: Buffer.from(f.data).toString('base64') }))
    const q = prepare({ ask: turn.ask, past: t.list.slice(0, -1), me: seat.me, guide: seat.guide, have: seat.have, facts: seat.facts, refs: turn.refs, name: !t.auto && this.loose(t), texts: files.filter(f => f.kind === 'chu').map(f => ({ name: f.name, text: textOf(f.data) })) })
    const read: Read[] = [...q.read, ...sent.map((f): Read => ({ kind: 'tep', title: f.name }))]; let text = '', more = false, cut = false; show({ read, text, more })
    const halted = new Promise<null>(r => { if (signal.aborted) r(null); signal.addEventListener('abort', () => r(null), { once: true }) }), asking = reply(seat.by(signal), q, (x, m) => { if (!signal.aborted) { text = x; more = m; show({ read, text, more }) } }, sent)
    asking.catch(() => {}); const got = await Promise.race([asking, halted]); if (got === null) cut = !more; else text = got.say // đã bấm Dừng thì không chờ lệnh gọi AI tự báo đứt
    const now = this.store.talk(id); if (!now || !text || signal.reason === BACK) return now
    const end = this.clock(), title = got?.title && !now.auto && this.loose(now) ? { title: got.title, auto: true as const } : null
    const by = another(now.list.at(-1)!, { say: text, by: model.name, ms: end - begun, ...(cut && { cut: true as const }), ...(read.length && { read }), ...(got?.next.length && { next: got.next }) }), next = { ...now, ...title, at: end, list: [...now.list.slice(0, -1), by] }; this.store.saveTalk(next); return next
  }
  /** Vẽ ảnh cho câu gần nhất. Ảnh xong thì nằm trong máy và thay các tệp gửi kèm, để lời nhắn sau là sửa tiếp tấm này. */
  private async paint(id: number, seat: Seat, show: (p: Part) => void, signal: AbortSignal): Promise<Talk | null> {
    const begun = this.clock(), { ask, draw } = this.get(id).list.at(-1)!, brush = BRUSH[seat.ai]; if (!brush) throw new AppError('input', tr`${AI_NAME[seat.ai]} không tạo được ảnh. Đổi sang AI khác để tạo ảnh.`)
    const by = seat.draw?.(signal); if (!by) throw new AppError('key', tr`Chưa có key ${AI_NAME[seat.ai]} để tạo ảnh. Thêm key trong Cài đặt.`)
    const files = (draw!.base ?? []).flatMap(f => this.store.talkFile(f) ?? []), read = files.map((f): Read => ({ kind: 'tep', title: f.name })); show({ read, text: '', more: false })
    const halted = new Promise<null>(r => { if (signal.aborted) r(null); signal.addEventListener('abort', () => r(null), { once: true }) }), asking = by({ ask, shape: draw!.shape, from: files.map(f => ({ name: f.name, kind: f.kind, mime: f.mime, data: Buffer.from(f.data).toString('base64') })) })
    asking.catch(() => {}); const got = await Promise.race([asking, halted]), now = this.store.talk(id); if (!got || !now || signal.aborted) return now
    const name = `${titleOf(ask)}.${got.mime === 'image/png' ? 'png' : got.mime === 'image/webp' ? 'webp' : 'jpg'}`, { kind, mime } = checkFile(name, got.bytes), file = this.store.addTalkFile(id, name, kind, mime, got.bytes), end = this.clock()
    const turn = another(now.list.at(-1)!, { say: got.say || tr('Ảnh đã vẽ xong. Muốn sửa thì nhắn tiếp phần cần đổi, ví dụ: đổi nền thành ban đêm.'), by: brush.name, ms: end - begun, art: { id: file.id, usd: got.usd } }), next: Talk = { ...now, at: end, list: [...now.list.slice(0, -1), turn], keep: [file] }; this.store.saveTalk(next); return next
  }
  /** Dừng câu đang trả lời, phần đã viết được giữ. */
  stop(id: number) { this.going.get(id)?.halt.abort() }
  stopAll() { for (const x of this.going.values()) x.halt.abort() }
  rename(id: number, title: string) { const t = this.get(id), name = title.replace(/\s+/g, ' ').trim().slice(0, 120); if (!name) return t; const { auto: _, ...rest } = t, next: Talk = { ...rest, title: name }; this.store.saveTalk(next); return next }
  /** Ghim hoặc bỏ ghim. Giữ nguyên lúc nhắn gần nhất để danh sách không xáo trộn. */
  pin(id: number, on: boolean): Talk { const { pin: _, ...t } = this.get(id), next: Talk = { ...t, ...(on && { pin: true as const }) }; this.store.saveTalk(next); return next }
  /** Hiện bản trả lời thứ spot của câu hỏi thứ at. */
  pick(id: number, at: number, spot: number): Talk { const t = this.get(id), next = { ...t, list: t.list.map((c, i) => i === at ? turnTo(c, spot) : c) }; this.store.saveTalk(next); return next }
  /** Trả cuộc trò chuyện về như trước khi sửa câu hỏi. Câu đang trả lời thì thôi, không ghi đè lên bản cũ. */
  restore(old: Talk) { this.going.get(old.id)?.halt.abort(BACK); if (this.store.talk(old.id)) this.store.saveTalk(old) }
  /** Tệp nào còn gửi kèm ở câu hỏi sau. Tệp đã bỏ ra mà còn trong cuộc trò chuyện này thì gắn lại được. */
  hold(id: number, files: number[]): Talk { const { keep: _, ...t } = this.get(id), left = files.flatMap(f => { const had = this.store.talkFile(f); return had?.talk === id ? [{ id: f, name: had.name, kind: had.kind, size: had.data.length }] : [] }), next = { ...t, ...(left.length && { keep: left }) }; this.store.saveTalk(next); return next }
  /** Xóa, trả về cách lấy lại. */
  drop(id: number): () => void { this.stop(id); return this.store.deleteTalk(id) }
}
