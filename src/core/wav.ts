import { weigh } from './script.ts'

/** Đọc và cắt tệp WAV 16 bit, một kênh, là loại tiếng Gemini và Google Cloud trả về. */
interface Sound { rate: number; pcm: Int16Array }
function open(b: Uint8Array): Sound {
  const v = new DataView(b.buffer, b.byteOffset, b.length), name = (i: number) => String.fromCharCode(...b.subarray(i, i + 4)); let rate = 0
  if (b.length > 44 && name(0) === 'RIFF') for (let i = 12; i + 8 <= b.length;) {
    const n = v.getUint32(i + 4, true); if (name(i) === 'fmt ' && v.getUint16(i + 10, true) === 1 && v.getUint16(i + 22, true) === 16) rate = v.getUint32(i + 12, true)
    if (name(i) === 'data') { if (!rate) break; const size = Math.min(n, b.length - i - 8) >> 1, pcm = new Int16Array(size); for (let k = 0; k < size; k++) pcm[k] = v.getInt16(i + 8 + k * 2, true); return { rate, pcm } } i += 8 + n + n % 2
  }
  throw new Error('wav')
}
export function toWav(pcm: Int16Array, rate: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(44 + pcm.length * 2), v = new DataView(b.buffer), put = (i: number, s: string) => { for (let k = 0; k < 4; k++) b[i + k] = s.charCodeAt(k) }
  put(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); put(8, 'WAVE'); put(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, pcm.length * 2, true)
  for (let k = 0; k < pcm.length; k++) v.setInt16(44 + k * 2, pcm[k]!, true); return b
}
/** Nối các tệp cùng loại thành một. */
export function joinWav(all: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> { if (all.length === 1) return all[0]!; const l = all.map(open), pcm = new Int16Array(l.reduce((a, s) => a + s.pcm.length, 0)); let at = 0; for (const s of l) { pcm.set(s.pcm, at); at += s.pcm.length } return toWav(pcm, l[0]!.rate) }

/** Mỗi khung dài một phần trăm giây. */
const FRAME = 100
/** Một quãng im: từ khung a tới khung b. said: trước nó đã có bao nhiêu khung có tiếng. */
interface Gap { a: number; b: number; said: number }
/** Chừa lại chừng này khung im ở đầu và cuối mỗi đoạn, để không mất hơi đầu hay âm cuối. */
const EDGE = 8
/** Cắt một tệp đọc liền nhiều đoạn ra từng đoạn. texts: lời của từng đoạn. Gemini không báo giờ của từng câu nên app tự dò: mỗi dấu câu trong lời thường là một quãng nghỉ trong tiếng, và giữa hai đoạn thì chắc chắn có nghỉ vì app đã dặn. */
export function cutWav(b: Uint8Array<ArrayBuffer>, texts: string[]): Uint8Array<ArrayBuffer>[] {
  if (texts.length < 2) return [b]
  const { rate, pcm } = open(b), step = Math.round(rate / FRAME), n = Math.floor(pcm.length / step), loud = Float64Array.from({ length: n }, (_, f) => { let s = 0; for (let i = f * step; i < (f + 1) * step; i++) s += pcm[i]! ** 2; return Math.sqrt(s / step) }), top = [...loud].sort((x, y) => x - y)[Math.floor(n * .95)] ?? 0, sizes = texts.map(weigh), all = sizes.reduce((x, y) => x + y, 0)
  let cuts: { a: number; b: number }[] | null = null, from = 0, to = n
  // Tìm quãng im rõ trước; không đủ thì nới dần thế nào là im
  for (const [level, least] of [[.04, 12], [.08, 8], [.15, 4]] as const) {
    const still = (f: number) => loud[f]! <= top * level; from = 0; while (from < n && still(from)) from++; to = n; while (to > from && still(to - 1)) to--
    const gaps: Gap[] = []; let said = 0; for (let f = from; f < to; f++) { if (!still(f)) { said++; continue } const a = f; while (f < to && still(f)) f++; if (f - a >= least) gaps.push({ a, b: f, said }); else said += f - a; f-- }
    if (cuts = said ? pick(gaps, marks(texts, said), said) : null) break
  }
  // Không có chỗ nghỉ nào: cắt theo độ dài chữ, dời tới chỗ nhỏ tiếng nhất gần đó
  if (!cuts) { let past = 0; cuts = sizes.slice(0, -1).map(s => { past += s; const mid = Math.round(from + past / all * (to - from)); let best = mid; for (let f = Math.max(from, mid - 30); f < Math.min(to, mid + 30); f++) if (loud[f]! < loud[best]!) best = f; return { a: best, b: best } }) }
  return texts.map((_, i) => { const x = i ? cuts![i - 1]! : { a: 0, b: from }, y = cuts![i] ?? { a: to, b: n }, start = Math.max((x.a + x.b) >> 1, x.b - EDGE), end = Math.min((y.a + y.b + 1) >> 1, y.a + EDGE); return toWav(pcm.slice(start * step, Math.max(start, end) * step), rate) })
}
/** Một chỗ có thể nghỉ trong lời. at: tới đây thì phải đọc được chừng bao nhiêu khung tiếng. miss: bỏ qua nó thì mất bao nhiêu điểm, vô cùng nghĩa là chỗ phải cắt. */
interface Mark { at: number; miss: number }
function marks(texts: string[], said: number): Mark[] {
  const out: Mark[] = []; let past = 0
  texts.forEach((t, i) => { const bits = t.split(/(?<=[.!?…,;:。！？、，]["'”’)]*)\s+|(?<=[。！？、，])/).filter(x => /[\p{L}\p{N}]/u.test(x)); if (!bits.length) bits.push(t); bits.forEach((x, k) => { past += weigh(x) + 2; out.push({ at: past, miss: k < bits.length - 1 ? /[,;:、，]["'”’)]*\s*$/.test(x) ? .7 : 3 : i < texts.length - 1 ? Infinity : 0 }) }) })
  return out.map(m => ({ ...m, at: m.at / past * said }))
}
/** Ghép các chỗ nghỉ trong lời với các quãng im trong tiếng sao cho khớp nhất, rồi trả về quãng im của những chỗ phải cắt. Không ghép đủ thì trả về null. */
function pick(gaps: Gap[], all: Mark[], said: number): Gap[] | null {
  // BACK: giữa hai chỗ nghỉ liền nhau trong lời có nhiều nhất chừng này quãng im
  const last = all.length - 1, g = [{ a: 0, b: 0, said: 0 }, ...gaps, { a: 0, b: 0, said }], end = g.length - 1, m = [{ at: 0, miss: 0 }, ...all], BACK = 40
  /** Bỏ qua một quãng im càng dài càng vô lý. Nghỉ giữa hai đoạn thường từ 0,7 giây trở lên. */
  const stray = g.map(x => 5 * Math.min(1, ((x.b - x.a) / 70) ** 2)), score = m.map(() => g.map(() => Infinity)), back = m.map(() => g.map(() => [0, 0] as [number, number])); score[0]![0] = 0
  for (let i = 1; i <= last + 1; i++) for (let j = 1; j <= end; j++) {
    if ((i === last + 1) !== (j === end)) continue; const must = m[i]!.miss === Infinity, own = i === last + 1 ? 0 : must ? 5 * Math.max(0, 1 - (g[j]!.b - g[j]!.a) / 70) : 0
    for (let x = i - 1, lost = 0; x >= 0; x--) {
      for (let y = j - 1, skip = 0; y >= 0 && j - y <= BACK; y--) {
        const was = score[x]![y]!, w = m[i]!.at - m[x]!.at, c = was + lost + skip + own + (g[j]!.said - g[y]!.said - w) ** 2 / (.06 * w * w + 500); if (c < score[i]![j]!) { score[i]![j] = c; back[i]![j] = [x, y] } skip += stray[y]!
      }
      if (m[x]!.miss === Infinity) break; lost += m[x]!.miss // chỗ phải cắt thì không được bỏ qua
    }
  }
  if (score[last + 1]![end] === Infinity) return null
  const out: Gap[] = []; for (let i = last + 1, j = end; i > 0;) { if (m[i]!.miss === Infinity) out.unshift(g[j]!); [i, j] = back[i]![j]! } return out
}
