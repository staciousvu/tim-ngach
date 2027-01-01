import { minutesOf } from './draft.ts'
import { lang } from './lang.ts'
import { clock, gap, isEnglish, isNative, isVietnamese, type Line, meant, paragraphs, prose, weigh, wording } from './script.ts'
import type { Prefs } from './prefs.ts'

const shown = (l: Line, own: boolean) => own && meant(l) || wording(l)
/** Cả bài thành chữ, giống kiểu đang xem: đoạn văn, theo phút (kèm bản dịch ở dòng dưới), hoặc từng đoạn gốc rồi tới đoạn dịch. own: đang xem bản dịch. */
export function asText(lines: Line[], view: Prefs['script'], own: boolean): string {
  if (view === 'doan') return prose(lines, own)
  if (view === 'phut') return lines.map(l => `${l.head ? '\n' : clock(l.at) + ' '}${wording(l)}${own && meant(l) && meant(l) !== wording(l) ? '\n' + meant(l) : ''}`).join('\n').trim()
  const join = (l: string[]) => l.length ? l.reduce((a, t) => a + gap(a, t) + t) : ''
  return paragraphs(lines).map(p => { const a = join(p.lines.map(wording)), b = join(p.lines.flatMap(l => meant(l) ?? [])); return b && b !== a ? `${a}\n${b}` : a }).join('\n\n')
}

/** Một dòng phụ đề dài tối đa bằng này, chữ Nhật, Trung tính gấp đôi. Mỗi lần hiện hai dòng. */
const ROW = 42
function rows(text: string): string[] {
  const out: string[] = []; let row = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (row && weigh(row) + 1 + weigh(word) <= ROW) { row += ' ' + word; continue }
    if (row) out.push(row); row = ''
    for (const c of word) { if (weigh(row) + weigh(c) > ROW) { out.push(row); row = '' } row += c } // chữ viết liền không có dấu cách thì cắt theo độ dài
  }
  return row ? [...out, row] : out
}
const stamp = (ms: number) => `${[ms / 3_600_000, ms / 60_000 % 60, ms / 1000 % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':')},${String(ms % 1000).padStart(3, '0')}`
/** File phụ đề .srt. Kịch bản chỉ có giây bắt đầu của mỗi câu, nên giờ của từng dòng được chia theo độ dài chữ. seconds: độ dài video. */
export function srt(lines: Line[], own: boolean, seconds: number): string {
  const groups: { at: number; cues: string[][] }[] = []
  for (const l of lines) {
    if (l.head) continue
    const r = rows(shown(l, own)), cues = Array.from({ length: Math.ceil(r.length / 2) }, (_, i) => r.slice(i * 2, i * 2 + 2)), last = groups.at(-1)
    if (last && l.at <= last.at) last.cues.push(...cues); else groups.push({ at: l.at, cues }) // nhiều câu cùng một giây thì chia nhau khoảng đó
  }
  const size = (c: string[]) => Math.max(1, c.reduce((a, r) => a + weigh(r), 0)); let n = 0
  return groups.flatMap((g, i) => {
    const all = g.cues.reduce((a, c) => a + size(c), 0), need = all * 0.11 + 0.5, end = groups[i + 1]?.at ?? (seconds > g.at ? seconds : g.at + need), room = Math.min(end - g.at, need) * 1000; let done = 0 // nói xong thì tắt chữ, không treo tới câu sau
    return g.cues.map(c => { const a = g.at * 1000 + Math.round(done / all * room); done += size(c); return `${++n}\r\n${stamp(a)} --> ${stamp(g.at * 1000 + Math.round(done / all * room))}\r\n${c.join('\r\n')}\r\n` })
  }).join('\r\n')
}

const JOINED = /[\u0e00-\u0eff\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff]/
/** Số chữ và số phút đọc thành tiếng của bản đang xem. Tiếng mà app chưa biết tốc độ đọc thì minutes là null. */
export function sizeOf(lines: Line[], own: boolean): { words: number; minutes: number | null } {
  const text = lines.map(l => shown(l, own)).join(' '), tongue = own || isNative(lines) ? lang() : isEnglish(lines) ? 'en' : isVietnamese(lines) ? 'vi' : '', m = minutesOf(text, tongue)
  const words = JOINED.test(text) ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].filter(s => s.isWordLike).length : text.match(/\S+/g)?.length ?? 0
  return { words, minutes: m === null ? null : Math.max(1, m) }
}
