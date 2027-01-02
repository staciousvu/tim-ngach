import type { Asker } from './ai.ts'
import { ROOM, SAFE, tag, WHO } from './chanai.ts'
import { type FactKey, FACTS } from './chanhow.ts'
import { plain, secs, TIME } from './digest.ts'
import { pick, tr } from './lang.ts'
import { loose } from './live.ts'
import { type Line, spokenText } from './script.ts'
import { line, list, shape, text } from './split.ts'
import { AppError, type Video } from './types.ts'

// Cột AI ở trang Soi kênh: AI nghe lời vài video rồi kể kênh làm thế nào, và trả lời câu hỏi của người dùng. AI chỉ nhận lời nói, có đánh số video. Tên video, tên kênh và số liệu YouTube không gửi đi; câu hỏi nào về số liệu thì AI chỉ ra mục, app tự ghi số của mình.

/** Các dòng AI kể, theo thứ tự hiện ra. */
export const ROWS = { open: 'Mở đầu', tell: 'Dẫn chuyện', hold: 'Giữ người xem', voice: 'Giọng kể', end: 'Kết', learn: 'Nên học' } as const
export type RowKey = keyof typeof ROWS
/** line: một câu nói gọn cách làm riêng của kênh. videos: đã nghe video nào, theo đúng số thứ tự ghi trong lời kể. */
export type Tale = { line: string; videos: string[] } & Record<RowKey, string>
/** see: mục số liệu app tự ghi dưới câu trả lời. next: câu nên hỏi tiếp. videos: theo đúng số thứ tự ghi trong câu trả lời. */
export interface Reply { ask: string; say: string; videos: string[]; see: FactKey[]; next: string[] }
export interface Kept { at: number; tale?: Tale; talks: Reply[] }
export type Heard = Record<string, Kept>
/** Nghe nhiều nhất chừng này video một lần. */
export const MOST = 4
const KEEP = 30, CHANNELS = 60, KEYS = Object.keys(ROWS) as RowKey[]

const TELL = { vi: `${WHO.vi}
Mỗi thẻ <video_…> là lời của một video cùng kênh, mỗi đoạn có mốc phút ở đầu. Kể cho người dùng hiểu kênh này làm video thế nào, để đọc xong họ thấy "à, hóa ra họ làm như vậy". Chỉ nói điều cụ thể nghe được trong lời, không nói chung chung kiểu nội dung hấp dẫn hay giọng kể lôi cuốn.
- line: một câu dưới 25 chữ, nói cách làm riêng nhất của kênh này.
- open: khoảng 30 giây đầu họ làm gì.
- tell: họ xếp và dẫn câu chuyện từ đầu tới cuối ra sao.
- hold: họ làm gì để người xem không bỏ giữa chừng.
- voice: họ dùng chữ và nói với người xem thế nào.
- end: họ kết và mời xem tiếp ra sao.
- learn: một việc nên bắt chước ngay ở video sắp làm.
Mỗi mục từ open tới learn một hoặc hai câu, dưới 40 chữ. Nhắc tới chỗ nào thì ghi ngay sau đó số video và mốc phút trong ngoặc vuông, dạng [1, 2:10]; các mục từ open tới end có ít nhất một chỗ dẫn như vậy. Điều chỉ thấy ở một video thì nói rõ là một video. Không chép quá một câu ngắn của video.`, en: `${WHO.en}
Each <video_…> tag is what one video from the same channel says; every paragraph starts with its time. Explain how this channel makes its videos, so the user finishes reading and thinks "so that is how they do it". Only say specific things you can read in the words, nothing vague like engaging content or a captivating voice.
- line: one sentence under 25 words on what is most particular about how this channel works.
- open: what they do in the first 30 seconds or so.
- tell: how they order and carry the story from start to end.
- hold: what they do so viewers do not leave halfway.
- voice: how they use words and speak to the viewer.
- end: how they close and invite people to keep watching.
- learn: one thing worth copying in the very next video.
Each item from open to learn is one or two sentences, under 40 words. Whenever you mention a spot, add the video number and its time right after it in square brackets, like [1, 2:10]; each item from open to end has at least one such reference. If something appears in only one video, say so. Do not copy more than one short sentence of a video.` }
const ANSWER = { vi: `${WHO.vi}
Người dùng đang soi một kênh. Mỗi thẻ <video_…> là lời của một video của kênh đó, mỗi đoạn có mốc phút ở đầu. Trả lời câu hỏi trong thẻ <cau_hoi>. Thẻ <ve_toi> nếu có là hoàn cảnh của người dùng, thẻ <hoi_truoc> nếu có là các câu đã hỏi trước đó.
- answer: đi thẳng vào câu trả lời bằng ngôn ngữ của câu hỏi, dưới 150 chữ trừ khi được hỏi kỹ hơn. Nhắc tới chỗ nào thì ghi ngay sau đó số video và mốc phút trong ngoặc vuông, dạng [1, 2:10]. Lời của video không có điều được hỏi thì nói thẳng. Góp ý của riêng bạn thì nói rõ đó là góp ý. Chỉ viết chữ thường, cần liệt kê thì mỗi dòng bắt đầu bằng "- ", không dùng bảng, không dùng dấu **. Không chép quá một câu ngắn của video.
- see: app có sẵn số liệu của kênh mà bạn không thấy. Câu hỏi có phần nào về số liệu thì ghi mã của mục đó, app sẽ hiện số thật ngay dưới câu trả lời, còn bạn chỉ cần nói là số liệu ở bên dưới: lich là lịch đăng, loat là các loạt video, tieude là kiểu tiêu đề, dodai là độ dài video, dau là mất bao lâu mới nổi, gan là các video gần đây. Không liên quan tới số liệu thì để trống.
- next: đúng 2 câu người dùng nên hỏi tiếp, mỗi câu dưới 12 chữ, bám vào điều vừa trả lời và trả lời được từ lời của các video.`, en: `${WHO.en}
The user is looking closely at a channel. Each <video_…> tag is what one of its videos says; every paragraph starts with its time. Answer the question in the <cau_hoi> tag. The <ve_toi> tag, if present, describes the user; the <hoi_truoc> tag, if present, holds earlier questions.
- answer: get straight to the answer in the language of the question, under 150 words unless asked for more detail. Whenever you mention a spot, add the video number and its time right after it in square brackets, like [1, 2:10]. If the videos do not cover what is asked, say so plainly. Make it clear when something is your own suggestion. Plain text only; for a list, start each line with "- ", no tables, no ** marks. Do not copy more than one short sentence of a video.
- see: the app holds the channel's figures, which you cannot see. If part of the question is about figures, give the code of that item and the app shows the real numbers right below your answer; just say the figures are below: lich is the posting schedule, loat is the video series, tieude is the title style, dodai is the video length, dau is how long it took to take off, gan is the latest videos. Leave it empty if figures are not involved.
- next: exactly 2 questions worth asking next, each under 12 words, following from your answer and answerable from what the videos say.` }
const TELL_SHAPE = shape({ line: text, ...Object.fromEntries(KEYS.map(k => [k, text])) }), ANSWER_SHAPE = shape({ answer: text, see: list({ type: 'string', enum: [...FACTS] }), next: list(text) })

const arr = (v: unknown): any[] => Array.isArray(v) ? v : [], one = (v: unknown, max: number) => typeof v === 'string' ? line(v).slice(0, max) : '', ids = (v: unknown) => arr(v).filter((x): x is string => typeof x === 'string').slice(0, MOST)
const tale = (r: any, videos: string[]): Tale | null => { const t = { line: one(r?.line, 300), ...Object.fromEntries(KEYS.map(k => [k, one(r?.[k], 600)])) as Record<RowKey, string>, videos }; return t.line || t.open ? t : null }
const talk = (r: any, ask: string, videos: string[]): Reply => ({ ask, say: plain(r?.answer, 8000), videos, see: [...new Set(arr(r?.see).filter((k): k is FactKey => FACTS.includes(k)))], next: arr(r?.next).map(q => one(q, 160)).filter(Boolean).slice(0, 2) })
/** Kiểm tra trước khi hỏi: có video, video nào cũng đã có lời, có key. */
function need(by: Asker | null, scripts: Line[][]): Asker {
  if (!scripts.length) throw new AppError('input', tr('Chọn ít nhất một video để AI nghe.')); if (scripts.some(l => !l.length)) throw new AppError('input', tr('Có video chưa có kịch bản. Lấy kịch bản trước đã.'))
  if (!by) throw new AppError('key', tr('Chưa có key để nhờ AI. Thêm key của AI bạn đã chọn trong Cài đặt.')); return by
}
const heard = (scripts: Line[][]) => scripts.map((l, i) => tag(`video_${i + 1}`, spokenText(l).slice(0, ROOM))).join('\n\n'), parsed = (raw: string) => { try { return JSON.parse(raw) } catch { return null } }
/** AI kể kênh này làm video thế nào. show nhận các dòng đã kể tới lúc đó. */
export async function tellChannel(by: Asker | null, videos: string[], scripts: Line[][], show?: (t: Tale) => void): Promise<Tale> {
  const raw = await need(by, scripts)(pick(TELL) + pick(SAFE), heard(scripts), TELL_SHAPE, () => {}, show && (t => { const x = tale(loose(t), videos); if (x) show(x) }))
  const t = tale(parsed(raw), videos); if (!t) throw new AppError('other', tr('AI chưa kể được gì. Thử lại hoặc chọn video khác.')); return t
}
/** Trả lời một câu hỏi về kênh. past: các câu đã hỏi, chỉ gửi kèm vài câu gần nhất. */
export async function sayChannel(by: Asker | null, w: { videos: string[]; scripts: Line[][]; about: string; past: Reply[] }, ask: string, show?: (t: Reply) => void): Promise<Reply> {
  const q = plain(ask, 1000); if (!q) throw new AppError('input', tr('Nhập câu hỏi trước đã.'))
  // Câu cũ nghe bộ video khác thì số thứ tự trong đó không còn đúng, nên bỏ chỗ dẫn.
  const same = (t: Reply) => t.videos.join() === w.videos.join(), past = w.past.slice(-4).map(t => `- ${t.ask}\n${same(t) ? t.say : t.say.replace(MARK, '').replace(/ +([.,;]|$)/gm, '$1').trim()}`).join('\n\n')
  const raw = await need(by, w.scripts)(pick(ANSWER) + pick(SAFE), [heard(w.scripts), tag('ve_toi', one(w.about, 2000).replace(/[<>]/g, '')), tag('hoi_truoc', past), `<cau_hoi>${q}</cau_hoi>`].filter(Boolean).join('\n\n'), ANSWER_SHAPE, () => {}, show && (t => { const x = talk(loose(t), q, w.videos); if (x.say) show(x) }))
  const t = talk(parsed(raw), q, w.videos); if (!t.say) throw new AppError('other', tr('Chưa trả lời được câu này. Thử hỏi lại.')); return t
}

/** Chỗ dẫn trong lời AI: [1, 2:10], hoặc nhiều chỗ trong một ngoặc. */
const SPOT = `(?:(?:video\\s*)?(\\d{1,2})\\s*[,:.]\\s+)?(${TIME})`, MARK = new RegExp(`\\[\\s*${SPOT}(?:\\s*[;,]\\s*${SPOT})*\\s*\\]`, 'gi')
export type Piece = string | { video: number; at: number; text: string }
/** Tách chỗ dẫn để làm nút bấm. spans: độ dài từng video, tính bằng giây. Dẫn sai số video hoặc quá độ dài thì để nguyên chữ. */
export function refs(say: string, spans: number[]): Piece[] {
  const out: Piece[] = []; let from = 0
  for (const m of say.matchAll(MARK)) {
    const spots = [...m[0].matchAll(new RegExp(SPOT, 'gi'))].map(s => ({ video: s[1] ? Number(s[1]) - 1 : spans.length === 1 ? 0 : -1, at: secs(s[2]!), text: s[2]! })); if (spots.some(s => !(s.at <= (spans[s.video] ?? -1)))) continue
    if (m.index > from) out.push(say.slice(from, m.index)); out.push(...spots); from = m.index + m[0].length
  }
  if (from < say.length) out.push(say.slice(from)); return out
}
/** Video để AI nghe lúc đầu: trong các video nhiều view nhất, video đã có lời đứng trước, rồi tới video không quá dài để khỏi chờ lâu. */
export function forReading(l: Video[], have: ReadonlySet<string>, n = 2): string[] {
  const top = [...l].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).slice(0, 8), rank = (v: Video) => (have.has(v.id) ? 0 : 2) + (v.durationSec <= 45 * 60 ? 0 : 1), best = [...top].sort((a, b) => rank(a) - rank(b))
  return best.filter(v => have.has(v.id) || v.durationSec <= 45 * 60 || best.length === 1 || best.every(x => x.durationSec > 45 * 60)).slice(0, n).map(v => v.id)
}
const isId = (id: string) => /^UC[\w-]{22}$/.test(id)
/** Dọn dữ liệu từ máy hoặc từ file sao lưu. */
export function cleanHeard(x: any): Heard {
  return Object.fromEntries(Object.entries(x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, any> : {}).flatMap(([id, v]): [string, Kept][] => {
    const t = v?.tale && tale(v.tale, ids(v.tale.videos)), talks = arr(v?.talks).flatMap((c): Reply[] => { const ask = plain(c?.ask, 1000), x = talk({ ...c, answer: c?.say }, ask, ids(c?.videos)); return ask && x.say ? [x] : [] }).slice(-KEEP)
    return isId(id) && (t || talks.length) ? [[id, { at: typeof v.at === 'number' ? v.at : 0, ...(t && { tale: t }), talks }]] : []
  }).sort((a, b) => b[1].at - a[1].at).slice(0, CHANNELS))
}
export const putHeard = (m: Heard, id: string, p: Partial<Omit<Kept, 'at'>>, now: number): Heard => cleanHeard({ ...m, [id]: { ...(m[id] ?? { talks: [] }), ...p, at: now } })
/** Câu hỏi gợi ý theo phần đang xem, để người chưa biết hỏi gì vẫn bấm được. */
export const ASKS = {
  chung: ['30 giây đầu họ nói gì để giữ người xem?', 'Làm một mình thì bắt chước được phần nào?', 'Điều gì ở kênh này khó làm theo nhất?'],
  cach: ['Các video này có chung một khuôn kể không?', 'Họ nối phần này sang phần kia bằng câu gì?', 'Họ gợi tò mò ở những chỗ nào?'],
  video: ['Trong các video này, video nào kể chặt nhất?', 'Đoạn nào dài dòng, cắt được?', 'Hai video khác nhau ở cách mở đầu thế nào?'],
  ai: ['Đem khuôn này kể chủ đề khác thì cần đổi gì?', 'Họ dùng những nguồn tư liệu nào?', 'Nên tránh điều gì khi học theo kênh này?'],
} as const
