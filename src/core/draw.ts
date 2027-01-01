import type { Sent } from './attach.ts'
import type { Ai } from './prefs.ts'

/** Khổ ảnh: ngang 16:9 như ảnh bìa YouTube, vuông 1:1, dọc 2:3. */
export type Shape = 'ngang' | 'vuong' | 'doc'
export const SHAPES: Shape[] = ['ngang', 'vuong', 'doc']
/** Khổ ảnh theo cách viết của CSS, để chừa đúng chỗ trong lúc chờ. */
export const RATIO: Record<Shape, string> = { ngang: '16/9', vuong: '1/1', doc: '2/3' }
/** Model vẽ ảnh của một AI. usd: giá ước tính cho một ảnh ở cỡ app xin. */
export interface Brush { id: string; name: string; usd: number }
/** Mỗi AI vẽ bằng một model riêng, khác với model trả lời bằng chữ. null là AI đó không tạo được ảnh. Tên và giá lấy từ trang của từng hãng, ngày 1/1/2027: GPT Image 2.5 mức vừa, Nano Banana 3 cỡ 1K. */
export const BRUSH: Record<Ai, Brush | null> = { chatgpt: { id: 'gpt-image-2.5-flare', name: 'GPT Image 2.5', usd: 0.0132 }, gemini: { id: 'gemini-nano-banana-3', name: 'Nano Banana 3', usd: 0.0336 }, claude: null }
/** Một lần nhờ vẽ. from: ảnh gốc để vẽ tiếp, trống là vẽ mới. */
export interface Order { ask: string; shape: Shape; from: Sent[] }
/** usd: số tiền hãng tính cho tấm này. say: lời AI viết kèm, thường là trống. */
export interface Drawn { bytes: Uint8Array; mime: string; usd: number; say: string }
export type Painter = (q: Order) => Promise<Drawn>

/** Lời nhờ đứng đầu câu, và phần "cho tôi một bức" đứng giữa động từ và thứ cần vẽ. */
const PLEASE = /^(?:(?:hãy|nhờ|bạn|giúp|cho|tôi|mình|em|làm ơn|please|can you|could you)[\s,]+)*/u.source, WHOM = /(?:\s+(?:giúp|cho|hộ))?(?:\s+(?:tôi|mình|em))?(?:\s+(?:một|1|vài))?(?:\s+(?:bức|tấm|cái|chiếc))?\s+/u.source
const ASKS = [
  /vẽ(?!\p{L})/u.source, /(?:tạo|làm|thiết kế)/u.source + WHOM + /(?:ảnh|tranh|logo|poster|banner|thumbnail|hình(?!\s+(?:học|thức|dung|thành|như)))(?!\p{L})/u.source,
  /draw(?:\s+me)?\s+(?:an?|the|some|my)\s+(?!conclusion|comparison|distinction|line\b)/u.source, /(?:generate|create|make|design)(?:\s+me)?(?:\s+(?:an?|the|some|my))?(?:\s+[\w\-]+){0,2}\s+(?:image|picture|photo|illustration|drawing|logo|poster|banner|thumbnail)s?\b/u.source,
].map(s => new RegExp(PLEASE + s, 'u'))
/** Mấy thứ này AI viết ra bằng chữ hoặc mã thì đúng hơn là vẽ thành ảnh. */
const CHART = /sơ đồ|biểu đồ|đồ thị|lưu đồ|bảng|mermaid|flowchart|diagram|\bcharts?\b|\btables?\b|\bsvg\b/
/** Câu này có phải đang nhờ vẽ ảnh không, để app bật sẵn phần tạo ảnh. Chỉ nhận khi câu mở đầu bằng lời nhờ, vì nhận nhầm thì người dùng mất tiền. */
export const wantsArt = (text: string): boolean => { const t = text.normalize('NFC').toLowerCase().trim(); return ASKS.some(r => r.test(t)) && !CHART.test(t.slice(0, 60)) }
