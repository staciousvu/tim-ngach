import { lang, tr } from './lang.ts'
import { type Tongue, TONGUES } from './tongue.ts'
import { AppError } from './types.ts'

/** Một câu trong kịch bản. at: giây bắt đầu. head: tên phân cảnh, không phải lời nói. vi, en, ja…: bản dịch sang tiếng đó, mỗi tiếng một bản. p: câu này mở một đoạn văn mới. */
export interface Line extends Partial<Record<Tongue, string>> { at: number; text: string; head?: true; p?: true }
/** at: lúc lưu. until: app đang lấy dở, mới nghe tới giây này; không có nghĩa là đã đủ. by: mã model đã chép, PASTED là người dùng tự dán, không có là lấy từ bản app cũ. */
export interface Script { lines: Line[]; at: number; until?: number; by?: string }

export const PASTED = 'tay'

/** nhan: có chữ dành cho máy đọc màn hình dính sau mốc phút. lien: câu nằm cùng dòng với mốc phút. rieng: câu nằm ở dòng dưới. */
type Style = 'nhan' | 'lien' | 'rieng'
interface Cue { at: number; text: string; before: string[] }
const TIME = /^\s*[[(]?((?:\d+:)?\d{1,2}:\d{2})[\])]?/, HEAD = /^(?:Phân cảnh|Chapter) \d+:/
/** Sao chép từ YouTube thì ngay sau "6:42" có thêm "6 phút, 42 giây" vốn bị ẩn, dính liền với câu nói. */
function label(at: number): RegExp {
  const part = (n: number, en: string, vi: string) => n ? [`${n}\\s(?:${en}${n === 1 ? '' : 's'}|${vi})`] : []
  const l = [...part(Math.floor(at / 3600), 'hour', 'giờ'), ...part(Math.floor(at % 3600 / 60), 'minute', 'phút'), ...part(at % 60, 'second', 'giây')]
  return new RegExp(`^\\s*${l.join(',?\\s') || '0\\s(?:seconds|giây)'}`)
}
/** Đọc kịch bản từ chữ người dùng dán vào, thường là cả trang YouTube: tìm đoạn chép lời, bỏ phần còn lại. seconds: độ dài video. */
export function readScript(raw: string, seconds: number): Line[] {
  const runs: { style: Style; cues: Cue[] }[] = []; let loose: string[] = []
  for (const row of raw.split(/\r?\n/)) {
    const line = row.replace(/\s+/g, ' ').trim(), m = TIME.exec(line); if (!line) continue
    if (!m) { loose.push(line); continue }
    const at = m[1]!.split(':').reduce((a, x) => a * 60 + +x, 0), rest = line.slice(m[0].length), spoken = rest.replace(label(at), '')
    if (seconds > 0 && at > seconds + 2) { loose.push(line); continue } // thời lượng của video khác trên trang
    const style: Style = !rest.trim() ? 'rieng' : spoken !== rest ? 'nhan' : 'lien', run = runs.at(-1), last = run?.cues.at(-1)
    const same = run && last && run.style === style && at >= last.at && loose.length <= (style === 'rieng' ? 6 : 3)
    if (same) run.cues.push({ at, text: spoken.trim(), before: loose }); else runs.push({ style, cues: [{ at, text: spoken.trim(), before: loose.slice(-1).filter(x => HEAD.test(x)) }] })
    loose = []
  }
  const lines = (r: { style: Style; cues: Cue[] }): Line[] => r.cues.flatMap((c, i): Line[] => {
    const after = r.cues[i + 1]?.before ?? (r === runs.at(-1) && r.style === 'rieng' ? loose.slice(0, 1) : []), text = [c.text, ...after.filter(x => !HEAD.test(x))].join(' ').trim()
    return [...c.before.filter(x => HEAD.test(x)).map(x => ({ at: c.at, text: x.slice(0, 300), head: true as const })), ...(text ? [{ at: c.at, text: text.slice(0, 2000) }] : [])]
  })
  // Không có chữ ẩn thì có thể là danh sách phân cảnh trong phần mô tả: câu nói đi liền nhau, còn phân cảnh cách nhau hàng phút.
  const real = runs.filter(r => r.cues.length > 1 && (r.style === 'nhan' || r.cues.length > (r.style === 'rieng' ? 2 : 1) && (r.cues.at(-1)!.at - r.cues[0]!.at) / (r.cues.length - 1) <= 30))
  const best = real.sort((a, b) => +(b.style === 'nhan') - +(a.style === 'nhan') || b.cues.length - a.cues.length)[0], out = best ? lines(best) : []
  if (!out.length) throw new AppError('input', tr('Chưa thấy kịch bản trong phần vừa dán. Trên YouTube, bấm Bản chép lời cho các câu hiện ra, rồi bấm Ctrl+A, Ctrl+C và dán lại.'))
  return out.slice(0, 20_000)
}
/** Dùng khi khôi phục bản sao lưu: file có thể bị sửa tay. */
export function cleanLines(v: unknown): Line[] {
  return (Array.isArray(v) ? v : []).flatMap((x): Line[] => { const text = typeof x?.text === 'string' ? x.text.trim().slice(0, 2000) : '', said = TONGUES.flatMap(t => { const s = typeof x?.[t] === 'string' ? x[t].trim().slice(0, 4000) : ''; return s ? [[t, s]] : [] })
    return text && Number.isInteger(x.at) && x.at >= 0 ? [{ at: x.at, text, ...(x.head === true && { head: true as const }), ...Object.fromEntries(said), ...(x.p === true && { p: true as const }) }] : [] }).slice(0, 20_000)
}

/** Chữ chỉ có trong tiếng Việt, để khỏi mời dịch một kịch bản vốn là tiếng Việt. */
const VIET = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉĩịọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/gi
export function isVietnamese(lines: Line[]): boolean {
  const s = lines.slice(0, 200).map(l => l.text).join(' ').normalize('NFC'), letters = s.match(/\p{L}/gu)?.length ?? 0
  return letters > 0 && (s.match(VIET)?.length ?? 0) / letters > 0.08
}

/** Chữ hay gặp nhất trong lời nói tiếng Anh. Các tiếng khác dùng chung chữ cái chỉ trùng vài chữ trong số này. */
const COMMON = new Set("the and to of a in is it you that i for on was with this are as be have but they so we not what from at or do just like if all there my about can one your it's i'm don't that's".split(' '))
export function isEnglish(lines: Line[]): boolean {
  const w = lines.slice(0, 200).map(l => l.text).join(' ').toLowerCase().replaceAll('’', "'").match(/[\p{L}']+/gu) ?? []
  return w.length > 0 && w.filter(x => COMMON.has(x)).length / w.length > 0.25
}
/** Tiếng nào có bộ chữ riêng thì nhìn chữ là biết. */
const OWN: Record<string, RegExp> = { ja: /[\u3040-\u30ff]/g, ko: /[\uac00-\ud7af]/g, th: /[\u0e00-\u0e7f]/g }
/** Kịch bản vốn đã là tiếng này thì không cần dịch. App chỉ nhận ra tiếng Việt, Anh, Nhật, Hàn, Thái; tiếng khác thì dịch xong mới biết. */
export function isIn(lines: Line[], to: string): boolean {
  if (to === 'en') return isEnglish(lines); if (to === 'vi') return isVietnamese(lines)
  const own = OWN[to], s = own ? lines.slice(0, 200).map(l => l.text).join(' ') : '', letters = s.match(/\p{L}/gu)?.length ?? 0
  return !!own && letters > 0 && (s.match(own)?.length ?? 0) / letters > 0.3
}
/** Tiếng chọn sẵn để dịch: tiếng người dùng hay dịch sang, không thì ngôn ngữ của app. Chưa có bản dịch tiếng đó mà có tiếng khác thì mở bản đã có; không bao giờ là tiếng của chính video. */
export const aim = (lines: Line[], want: string) => { const first = want || lang(), had = TONGUES.filter(t => lines.some(l => l[t])); return [...had.filter(t => t === first), ...had, first, lang(), 'vi', 'en'].find(t => !isIn(lines, t))! }
/** Dòng app tự thêm ở chỗ Gemini từ chối chép. Đây là lời của app nên hiện theo ngôn ngữ đang dùng, không cần dịch. */
export const SKIPPED = 'Gemini không chép đoạn này'
/** Chữ gốc của một dòng. */
export const wording = (l: Line) => l.text === SKIPPED ? tr(SKIPPED) : l.text
/** Bản dịch sang một tiếng, nếu có. Không nói tiếng nào thì là ngôn ngữ của app. */
export const meant = (l: Line, to: string = lang()): string | undefined => l.text === SKIPPED ? tr(SKIPPED) : l[to as Tongue]

/** Một đoạn văn. from: số thứ tự của câu đầu trong kịch bản. */
export interface Paragraph { from: number; lines: Line[]; head?: true }
/** Độ dài khi đọc lên: chữ Hán, Nhật tính gấp đôi. */
export const weigh = (s: string) => s.length + (s.match(WIDE)?.length ?? 0)
const CUT = new Intl.Segmenter(undefined, { granularity: 'sentence' })
/** Tách một đoạn văn thành từng câu. Không có dấu câu thì cắt theo độ dài, ở chỗ có dấu cách. */
export const sentences = (text: string) => [...CUT.segment(text)].flatMap(s => s.segment.length > 400 ? s.segment.match(/.{1,300}(?:\s|$)|.{1,300}/gs)! : [s.segment]).map(s => s.trim()).filter(Boolean)
const WIDE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/g, ENDS = /[.!?…。！？؟।]["'”’»」』)\]]*$/
/** Ghép các câu thành đoạn văn để đọc liền mạch. Ưu tiên chỗ Gemini ngắt ý; không có thì ngắt ở cuối câu khi đoạn đã đủ dài. Không có dấu câu thì ngắt theo độ dài. */
export function paragraphs(lines: Line[]): Paragraph[] {
  const [enough, full] = lines.some(l => l.p) ? [1500, 2200] : [600, 1000], out: Paragraph[] = []; let size = 0
  lines.forEach((l, i) => {
    const last = out.at(-1), before = last?.lines.at(-1), n = weigh(l.text), ended = !!before && ENDS.test(before.text)
    if (!last || !before || l.head || last.head || size + n > full || ended && (size >= enough || l.p && size >= 200)) { out.push({ from: i, lines: [l], ...(l.head && { head: true as const }) }); size = n } else { last.lines.push(l); size += n }
  })
  return out
}
/** Khoảng trống giữa hai câu liền nhau. Chữ Nhật, Trung viết liền. */
export const gap = (a: string, b: string) => a.slice(-1).match(WIDE) && b.slice(0, 1).match(WIDE) ? '' : ' '
/** Cả bài dạng đoạn văn, để sao chép. to: lấy bản dịch sang tiếng này, rỗng là bản gốc. */
export const prose = (lines: Line[], to: string) => paragraphs(lines).map(p => p.lines.map(l => to && meant(l, to) || wording(l)).reduce((a, t) => a + gap(a, t) + t)).join('\n\n')
/** 130 thành "2:10". */
export const clock = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` }
/** Lời của cả video để gửi cho AI đọc, mỗi đoạn có mốc phút ở đầu. */
export const spokenText = (lines: Line[]) => paragraphs(lines).map(p => `[${clock(p.lines[0]!.at)}] ${p.lines.map(wording).join(' ')}`).join('\n').replace(/[<>]/g, '').slice(0, 200_000)
const PART = 3000
const left = (lines: Line[], to?: string) => lines.flatMap((l, i) => meant(l, to) ? [] : [i])
/** Chia các câu chưa dịch sang tiếng này thành từng phần vừa một lần gửi. */
export function parts(lines: Line[], to?: string, full = PART): number[][] {
  const out: number[][] = []; let size = full
  for (const i of left(lines, to)) { const n = lines[i]!.text.length; if (size + n > full) { out.push([]); size = 0 } out.at(-1)!.push(i); size += n }
  return out
}
/** Ước tính tiền dịch phần còn lại, tính dư một chút. back: giá mỗi triệu token trả về của model đang dùng; model nào cũng lấy phần gửi đi bằng một phần năm. Chữ Hán, Nhật, Hàn tốn gấp khoảng ba lần chữ Latinh. */
export const guessUsd = (lines: Line[], to?: string, back = 20) => left(lines, to).reduce((a, i) => { const s = lines[i]!.text; return a + s.length + 2 * (s.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0) }, 0) * back * 0.00000075
