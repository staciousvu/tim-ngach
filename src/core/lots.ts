import { weigh } from './script.ts'
import type { Stretch } from './voice.ts'

/** Một lần xin tiếng, gồm các đoạn số mấy. saved: tiếng đã có trên máy, không tốn lượt. */
export interface Lot { parts: number[]; saved: boolean }
/** Gemini đọc được tối đa hai giọng trong một lượt. */
const PAIR = 2
/** Còn secs giây tiếng chưa nghe thì lượt này nên xin chừng bao nhiêu chữ. Đang phải đợi thì xin ít để có tiếng sớm; còn nhiều thì xin dài, vì Google tính theo lượt chứ không theo độ dài. */
export const needed = (secs: number) => secs < 15 ? 500 : secs < 60 ? 1200 : 2400
/** Luôn có sẵn chừng này giây tiếng phía trước. Chạy giả lập một video 12 phút: 60 giây thì tốn 12 lượt, 120 giây thì 8 lượt. */
export const AHEAD = 120
/** Chọn các đoạn đi chung một lượt, kể từ đoạn from. Người thứ ba thì để lượt sau, hai người đầu vẫn được gộp tiếp qua chỗ đó. most: chừng bao nhiêu chữ, 0 là chỉ một đoạn. has: đã có tiếng hoặc đang xin. saved: có sẵn trên máy. */
export function lot(list: Stretch[], voices: string[], from: number, most: number, has: (k: number) => boolean, saved: (k: number) => boolean): Lot | null {
  let k = from; while (k < list.length && has(k)) k++; if (k >= list.length) return null
  const mine = saved(k), parts: number[] = [], cast: string[] = []; let size = 0, past = 0
  for (let i = k; i < list.length; i++) {
    if (mine && !saved(i)) break; if (has(i) || !mine && saved(i)) continue
    const n = weigh(list[i]!.text), v = voices[list[i]!.who]!
    if (!mine && !cast.includes(v)) { if (cast.length === PAIR) { if ((past += n) > most) break; continue } } // bỏ qua nhiều quá nghĩa là hai người đầu đã thôi nói
    if (parts.length && size + n > most) break
    if (!cast.includes(v)) cast.push(v); parts.push(i); size += n
  }
  return { parts, saved: mine }
}
