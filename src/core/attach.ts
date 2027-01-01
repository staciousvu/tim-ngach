import { decode } from './csv.ts'
import type { Ai } from './prefs.ts'
import { AppError } from './types.ts'
import { tr } from './lang.ts'

/** anh: ảnh. pdf: PDF. chu: tệp chỉ có chữ, app tự đọc. van: Word, Excel, PowerPoint, gửi nguyên cho AI đọc. */
export type Kind = 'anh' | 'pdf' | 'chu' | 'van'
/** Tệp của một cuộc trò chuyện, nằm trong máy. */
export interface Att { id: number; name: string; kind: Kind; size: number }
/** Một tệp gửi thẳng cho AI, data là base64. */
export interface Sent { name: string; kind: Kind; mime: string; data: string }
const OFFICE = 'application/vnd.openxmlformats-officedocument.'
const TYPES: Record<string, [Kind, string]> = {
  jpg: ['anh', 'image/jpeg'], jpeg: ['anh', 'image/jpeg'], png: ['anh', 'image/png'], webp: ['anh', 'image/webp'], gif: ['anh', 'image/gif'], bmp: ['anh', 'image/bmp'], avif: ['anh', 'image/avif'], pdf: ['pdf', 'application/pdf'],
  ...Object.fromEntries(['txt', 'md', 'csv', 'tsv', 'srt', 'vtt', 'json', 'xml', 'html', 'log'].map(e => [e, ['chu', 'text/plain'] as [Kind, string]])),
  docx: ['van', `${OFFICE}wordprocessingml.document`], xlsx: ['van', `${OFFICE}spreadsheetml.sheet`], pptx: ['van', `${OFFICE}presentationml.presentation`],
}
/** Đuôi tệp cho hộp chọn tệp. */
export const ACCEPT = Object.keys(TYPES).map(e => `.${e}`).join()
/** Google chỉ nhận cả câu hỏi dưới 20 MB, mà tệp gửi đi phình thêm một phần ba. Dùng chung một mức cho mọi AI để đổi AI giữa chừng vẫn gửi được. */
export const MAX_BYTES = 12 * 1024 * 1024, MAX_FILES = 10
/** Số chữ tối đa của các tệp chữ trong một câu hỏi. */
const MAX_TEXT = 200_000
export const kindOf = (name: string): { kind: Kind; mime: string } | null => { const t = TYPES[/\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '']; return t ? { kind: t[0], mime: t[1] } : null }
/** Claude không đọc thẳng được tệp Word, Excel, PowerPoint. */
export const takes = (ai: Ai, kind: Kind) => kind !== 'van' || ai !== 'claude'
const starts = (b: Uint8Array, ...list: number[][]) => list.some(l => l.every((x, i) => b[i] === x))
/** Kiểm tra một tệp trước khi cất và gửi. Xem cả mấy byte đầu, vì đuôi tệp có thể sai. size: cỡ thật, khi chưa đọc hết tệp vì nó quá nặng. */
export function checkFile(name: string, b: Uint8Array, size = b.length): { kind: Kind; mime: string } {
  const t = kindOf(name); if (!t) throw new AppError('input', tr`App chưa gửi được loại tệp này: ${name}. Dùng ảnh, PDF, Word, Excel, PowerPoint hoặc tệp chữ.`)
  if (!b.length) throw new AppError('input', tr`Tệp ${name} trống.`)
  if (size > MAX_BYTES) throw new AppError('input', tr`Tệp ${name} nặng quá. Các tệp gửi cùng một câu hỏi được tối đa 12 MB.`)
  if (t.kind === 'chu') { try { decode(b) } catch { throw new AppError('input', tr`Không đọc được chữ trong tệp ${name}. Mở tệp đó, lưu lại dạng UTF-8 rồi thử lại.`) } return t }
  const ok = t.kind === 'pdf' ? starts(b, [0x25, 0x50, 0x44, 0x46]) : t.kind === 'van' ? starts(b, [0x50, 0x4b]) : starts(b, [0xff, 0xd8], [0x89, 0x50, 0x4e, 0x47], [0x47, 0x49, 0x46], [0x52, 0x49, 0x46, 0x46])
  if (!ok) throw new AppError('input', tr`Tệp ${name} bị hỏng hoặc không đúng loại.`); return t
}
/** Chữ trong các tệp chữ, đưa thẳng vào lời hỏi nên AI nào cũng đọc được. */
export function inText(list: { name: string; text: string }[]): string {
  let left = MAX_TEXT
  return list.map(({ name, text }) => { const t = text.replace(/<\/?\s*tep\b[^>]*>/gi, ' '), part = t.slice(0, left); left -= part.length; return `<tep ten="${name.replace(/["<>]/g, '')}">\n${part}${part.length < t.length ? `\n${tr('(Tệp dài quá, phần sau đã bị cắt.)')}` : ''}\n</tep>` }).join('\n\n')
}
export const textOf = (b: Uint8Array) => decode(b)
/** Ảnh và PDF theo khuôn của từng AI. */
export const forGemini = (f: Sent) => ({ type: f.kind === 'anh' ? 'image' as const : 'document' as const, data: f.data, mime_type: f.mime })
export const forChatgpt = (f: Sent) => f.kind === 'anh' ? { type: 'input_image' as const, image_url: `data:${f.mime};base64,${f.data}`, detail: 'auto' as const } : { type: 'input_file' as const, filename: f.name, file_data: `data:${f.mime};base64,${f.data}` }
export const forClaude = (f: Sent) => f.kind === 'anh' ? { type: 'image' as const, source: { type: 'base64' as const, media_type: f.mime as 'image/jpeg', data: f.data } } : { type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: f.data } }
