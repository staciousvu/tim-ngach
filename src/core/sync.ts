import { BUFFERING, ENDED, PLAYING } from './player.ts'
import { type Line, meant, weigh } from './script.ts'
import type { Stretch } from './voice.ts'

/** Chỗ của một đoạn đọc trong video, tính bằng giây của video. */
export interface Slot { start: number; end: number }
/** Mỗi đoạn được đọc từ câu đầu của nó tới dòng kế tiếp, kể cả khi dòng đó chỉ là nhạc. total: độ dài video, 0 là không biết. */
export function slots(lines: Line[], parts: Stretch[], total: number): Slot[] {
  let last = 0; return parts.map(s => { const start = last = Math.max(last, lines[s.from]!.at); return { start, end: Math.max(start, lines[s.from + s.len]?.at ?? (total || Infinity)) } })
}
/** Ở giây này thì tới lượt đoạn nào. Đang ở quãng không ai nói thì là đoạn sắp tới. Bằng số đoạn nghĩa là đã hết lời. */
export function slotAt(l: Slot[], t: number): number { let k = 0; while (k + 1 < l.length && l[k + 1]!.start <= t) k++; return l[k] && t >= l[k]!.end ? k + 1 : k }

/** Chậm hay nhanh hơn mức này thì nghe không còn tự nhiên. */
export const SLOWEST = 0.9, FASTEST = 1.6
/** Tốc độ để đọc hết left giây tiếng trong room giây còn lại. */
export const fit = (left: number, room: number) => room === Infinity ? 1 : room <= 0 ? FASTEST : Math.min(FASTEST, Math.max(SLOWEST, left / room))

/** Độ dài của một tệp WAV, tính bằng giây. 0 là không đọc được. */
export function wavSeconds(b: Uint8Array): number {
  if (b.length < 44) return 0; const v = new DataView(b.buffer, b.byteOffset, b.length), name = (i: number) => String.fromCharCode(...b.subarray(i, i + 4)), each = v.getUint32(28, true); if (name(0) !== 'RIFF' || !each) return 0
  for (let i = 12; i + 8 <= b.length;) { const n = v.getUint32(i + 4, true); if (name(i) === 'data') return Math.min(n, b.length - i - 8) / each; i += 8 + n + n % 2 } return 0
}
/** Các câu có lời của một đoạn, và phần tiếng đã đọc (0 tới 1) ở đầu, ở cuối mỗi câu, ước theo độ dài chữ. Dòng chỉ có ghi chú như [Âm nhạc] thì bỏ qua. */
function shares(lines: Line[], s: Stretch, to: string): { i: number; from: number; to: number }[] {
  const all = Array.from({ length: s.len }, (_, k) => s.from + k).map(i => ({ i, n: lines[i] ? weigh((meant(lines[i], to) ?? '').replace(/\[[^\]]*\]/g, '').trim()) : 0 })).filter(x => x.n > 0), sum = all.reduce((a, x) => a + x.n, 0)
  let past = 0; return all.map(x => ({ i: x.i, from: past / sum, to: (past += x.n) / sum }))
}
/** Câu nào của đoạn đang được đọc khi đã đọc được phần part (0 tới 1). */
export function lineAt(lines: Line[], s: Stretch, to: string, part: number): number { const all = shares(lines, s, to); return (all.find(x => x.to > part) ?? all.at(-1))?.i ?? s.from }
/** Vào đoạn lúc video ở giây t thì đọc từ phần nào của tiếng (0 tới 1). Tính theo từng câu, nên bấm vào câu nào là nghe từ đầu câu đó. end: giây kết thúc của đoạn. */
export function partAt(lines: Line[], s: Stretch, to: string, t: number, end: number): number {
  const all = shares(lines, s, to), x = all.findLast(x => lines[x.i]!.at <= t); if (!x) return 0
  const a = lines[x.i]!.at, b = x.i + 1 < s.from + s.len ? lines[x.i + 1]!.at : end; return x.from + (x.to - x.from) * (b === Infinity || b <= a ? 0 : Math.min(1, (t - a) / (b - a)))
}

/** Những gì bộ giữ nhịp điều khiển: loa đọc giọng AI, và trình phát video. */
export interface Band {
  /** Đoạn k dài bao nhiêu giây ở tốc độ thường. Không có là chưa tạo xong tiếng. */
  size(k: number): number | undefined
  /** Video ở giây t thì vào đoạn k từ phần nào của tiếng, 0 tới 1. */
  part(k: number, t: number): number
  sing(k: number, from: number, rate: number): void
  /** Số giây còn lại của đoạn đang đọc, ở tốc độ thường. */
  left(): number
  rate(r: number): void
  rest(): void
  resume(): void
  hold(): void
  go(): void
  seek(t: number): void
  /** Vừa chuyển sang đoạn k: lo tạo sẵn tiếng từ đây. */
  at(k: number): void
  done(): void
}
/** Sớm hơn giờ của câu chừng này thì bắt đầu được rồi. */
const EARLY = 0.15
/** Giọng được đọc lố sang câu sau nhiều nhất chừng này giây, quá nữa thì video chờ. */
const SLACK = 2
/** Vào giữa đoạn thì lùi lại chừng này giây tiếng, để không mất chữ đầu câu. */
export const LEAD = 0.3
/** Trình phát cần chừng này (phần nghìn giây) để làm theo lệnh. */
const LATE = 3000
/** Giờ của video đứng yên lâu hơn chừng này là đang tải, hoặc đang có quảng cáo. */
const STILL = 1000
/** Giữ giọng AI đi cùng video đang chạy. Video là nhịp chính: video chạy thì đọc, dừng thì nghỉ, tua thì nhảy theo. Mỗi đoạn được đọc nhanh hay chậm sao cho vừa hết lúc video sang câu sau; chỉ khi đọc nhanh nhất vẫn không kịp, hoặc chưa tạo xong tiếng, thì video mới chờ.
 * Không đụng tới màn hình hay âm thanh, chỉ gọi qua Band, nên chạy thử được bằng đồng hồ giả. */
export class Pacer {
  k = 0
  private t = 0; private state = -1; private speed = 1; private heard = 0; private moved = 0; private rate = 1
  private reading = false; private resting = false; private held: '' | 'tao' | 'cho' = ''; private free = false; private mid = true; private over = false
  /** Tới lúc nào thì còn đợi video chạy vì vừa bảo nó chạy, và còn bỏ qua lời báo "đang chạy" vì vừa bảo nó dừng. */
  private pushed = 0; private hushed = 0; private calmed = 0; private aim: { t: number; until: number } | null = null
  private list: Slot[]; private band: Band
  constructor(list: Slot[], band: Band) { this.list = list; this.band = band }

  /** Trình phát báo: đang ở giây t, trạng thái và tốc độ xem. */
  film(t: number, state: number, speed: number, now: number) {
    if (state === PLAYING && now < this.calmed) return // vừa bảo dừng, trình phát chưa kịp làm theo
    if (this.aim) { if (Math.abs(t - this.aim.t) > 3 && now < this.aim.until) return; this.aim = null } // còn là lời báo từ trước khi tua
    const gone = this.state === PLAYING || now < this.pushed ? (now - this.heard) / 1000 * this.speed : 0, jumped = t < this.t - 1 || t > this.t + gone + SLACK
    if (t !== this.t) this.moved = now; this.t = t; this.speed = speed || 1; this.heard = now; this.state = state
    if (state === PLAYING) { this.pushed = 0; if (this.held && now > this.hushed) { this.held = ''; this.free = this.mid = true } } // đang chờ mà vẫn chạy là người xem tự bấm phát
    if (jumped) this.turn(); this.beat(now)
  }
  /** Chuyển video và giọng tới giây t rồi chạy. */
  to(t: number, now: number) { this.place(t, now); this.aim = { t, until: now + LATE }; this.pushed = now + LATE; this.band.seek(t); const s = this.list[this.k]; if (s && t >= s.start - EARLY && this.band.size(this.k) === undefined) this.hold('tao', now); this.beat(now) }
  /** Đứng sẵn ở giây t, đợi người xem bấm phát. */
  place(t: number, now: number) { this.state = -1; this.t = t; this.heard = this.moved = now; this.held = ''; this.over = false; this.turn() }
  /** Thôi chờ và thôi đọc, cho tới khi video chạy lại. */
  calm(now: number) { this.held = ''; this.pushed = 0; this.state = -1; this.calmed = now + 600; if (this.reading && !this.resting) { this.resting = true; this.band.rest() } }
  /** Gọi đều đặn, và mỗi khi có thêm tiếng vừa tạo xong. */
  beat(now: number): void {
    if (this.over) return; const last = this.state === ENDED && now >= this.pushed, on = !!this.held || last || this.rolling(now), s = this.list[this.k]
    if (last && !this.reading) { this.held = ''; this.finish(now); return } // video hết thì đọc nốt đoạn đang đọc, không đợi đoạn nào nữa
    if (this.reading) {
      if (!on) { if (!this.resting) { this.resting = true; this.band.rest() } return }
      if (this.resting) { this.resting = false; this.band.resume() }
      if (this.held || last) return; const left = this.band.left(), room = (s!.end - this.t) / this.speed
      if (this.t > s!.end + SLACK && left / this.rate > 0.4) { if (!this.free) this.hold('cho', now); return }
      const r = fit(left, room); if ((room > 2 || room < 0) && Math.abs(r - this.rate) > 0.1) this.band.rate(this.rate = r); return
    }
    if (!s) { this.finish(now); return } if (!on) return
    if (this.mid && this.free) { const k = slotAt(this.list, this.t); if (k !== this.k) { this.k = k; this.band.at(k); return this.beat(now) } } // video chạy trước, giọng đuổi theo tới đúng đoạn
    if (this.t < s.start - EARLY) { if (this.held) this.go(now); return }
    const size = this.band.size(this.k); if (size === undefined) { if (this.held) this.held = 'tao'; else if (!this.free) this.hold('tao', now); return }
    if (this.held) { this.go(now); return } // video nhích rồi mới đọc, để khỏi đọc trước lúc nó còn đang tải
    const from = this.mid && this.t > s.start + 1 ? Math.max(0, Math.min(0.95, this.band.part(this.k, this.t)) * size - LEAD) : 0
    this.reading = true; this.resting = this.mid = this.free = false; this.band.sing(this.k, from, this.rate = fit(size - from, (s.end - this.t) / this.speed))
  }
  /** Đọc hết một đoạn. */
  ended(now: number) { if (!this.reading || this.over) return; this.reading = false; this.k++; if (this.list[this.k]) this.band.at(this.k); this.beat(now) }
  /** tao: video chờ tạo tiếng. doc: đang đọc. im: video chạy mà chưa tới câu sau. nghi: video đang dừng. */
  mood(now: number): 'tao' | 'doc' | 'im' | 'nghi' { return this.held === 'tao' ? 'tao' : this.held ? 'doc' : this.state !== PLAYING && this.state !== BUFFERING && now >= this.pushed ? 'nghi' : this.reading ? 'doc' : 'im' }
  get pace() { return this.rate }
  /** Video đang đứng chờ giọng. */
  get waiting() { return !!this.held }
  private rolling(now: number) { return this.state === PLAYING && now - this.moved < STILL }
  private turn() { if (this.reading) this.band.rest(); this.reading = this.resting = this.free = false; this.mid = true; this.k = slotAt(this.list, this.t); this.band.at(this.k) }
  private hold(why: 'tao' | 'cho', now: number) { this.held = why; this.pushed = 0; this.hushed = now + LATE; this.band.hold() }
  private go(now: number) { this.held = ''; this.pushed = now + LATE; this.band.go() }
  private finish(now: number) { this.over = true; if (this.held) this.go(now); this.band.done() }
}
