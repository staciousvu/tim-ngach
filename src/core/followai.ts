import type { Asker } from './ai.ts'
import { SAFE } from './chanai.ts'
import { loose } from './live.ts'
import { type Line, spokenText } from './script.ts'
import { bare, line, list, shape, text } from './split.ts'
import { AppError } from './types.ts'
import { lang, pick, tr } from './lang.ts'

// Ba việc nhờ AI ở trang Kênh theo dõi. AI chỉ nhận lời nói trong các video người dùng chọn, cùng phần Về bạn và tên ý tưởng đã có. Tên video, tên kênh và số liệu YouTube không gửi đi.

/** tom: tóm tắt một video và có nên làm đề tài này không. tin: bản tin các video mới. so: hai kênh kể cùng một đề tài thì khác nhau ở đâu. */
export type FollowJob = 'tom' | 'tin' | 'so'
export type Decide = 'nen' | 'can' | 'khong'
export const DECIDE: Record<Decide, string> = { nen: 'Nên làm', can: 'Cân nhắc', khong: 'Không nên' }
export interface Gist { say: string; points: string[]; lean: Decide | ''; why: string; title: string; angle: string }
/** n: video thứ mấy trong các video đã gửi, đếm từ 1. */
export interface Roundup { say: string; videos: { n: number; say: string; use: string }[]; ideas: { title: string; why: string }[] }
export interface Duel { say: string; rows: { what: string; a: string; b: string }[]; gap: string[]; title: string; angle: string }
export type FollowAnswer = Gist | Roundup | Duel
export interface Heard { scripts: Line[][]; about: string; had: string[] }

/** Số video mỗi việc cần: ít nhất và nhiều nhất. */
export const SPANS: Record<FollowJob, [number, number]> = { tom: [1, 1], tin: [2, 5], so: [2, 2] }
/** Video xếp theo mã, nên câu trả lời nói "video 1" là video có mã đứng trước. */
export const followKey = (job: FollowJob, videos: string[]) => `theodoi:${lang()}:${job}:${[...videos].sort().join(',')}`

const WHO = { vi: 'Bạn giúp một người làm YouTube video dài, không lộ mặt, có dùng AI, theo dõi các kênh cùng nghề để biết nên làm gì tiếp. Viết tiếng Việt, câu ngắn, dễ hiểu, nói thẳng vào việc.', en: 'You help someone who makes long, faceless YouTube videos with AI keep up with channels in their field and decide what to make next. Write in English, in short simple sentences, straight to the point.' }
const TASK: Record<FollowJob, { vi: string; en: string }> = {
  tom: { vi: `${WHO.vi}
Thẻ <video_1> là lời của một video vừa đăng. Tóm tắt rồi cho biết họ có nên làm đề tài này không, xét theo phần <ve_toi>.
- say: 2 đến 3 câu, video kể chuyện gì và kết luận ra sao, có tên người, nơi, mốc thời gian nếu lời nói có nhắc.
- points: 3 đến 5 ý đáng nhớ nhất, mỗi ý một câu dưới 25 chữ.
- lean: nen nếu hợp kênh của họ và còn góc chưa kể; can nếu làm được nhưng có chỗ vướng; khong nếu lệch kênh hoặc quá khó cho một người.
- why: 1 đến 2 câu, lý do của kết luận, nói luôn chỗ vướng nhất.
- title: tên một video họ nên làm từ đề tài này, 5 đến 14 chữ, khác góc với video trong thẻ.
- angle: một câu dưới 30 chữ, kể từ góc nào.
Không lặp lại các ý trong thẻ <da_co>.`, en: `${WHO.en}
The <video_1> tag is what a newly published video says. Summarise it, then tell them whether to make this topic, given the <ve_toi> tag.
- say: 2 to 3 sentences on the story and how it ends, with names, places and dates when the speech gives them.
- points: the 3 to 5 most memorable points, one sentence each, under 25 words.
- lean: nen if it suits their channel and an angle is still untold; can if it is possible but something stands in the way; khong if it does not fit or is too hard for one person.
- why: 1 to 2 sentences on the reason, naming the biggest obstacle.
- title: the name of one video they should make from this topic, 5 to 14 words, from a different angle than the video in the tag.
- angle: one sentence under 30 words on how to tell it.
Do not repeat the ideas in the <da_co> tag.` },
  tin: { vi: `${WHO.vi}
Mỗi thẻ <video_…> là lời của một video mới từ các kênh họ theo dõi. Viết một bản tin ngắn để họ nắm hết mà không phải xem từng video.
- say: 2 đến 3 câu, các kênh đang nói về chuyện gì, có điểm nào chung hay trái nhau.
- videos: đúng một dòng cho mỗi video, theo thứ tự đáng chú ý nhất trước. n: số trong tên thẻ. say: một câu dưới 30 chữ, video kể gì. use: một câu dưới 25 chữ, cách kể hay chi tiết nào đáng học.
- ideas: 2 đến 3 video họ nên làm sau khi đọc bản tin này. title: 5 đến 14 chữ. why: một câu dưới 25 chữ.
Không lặp lại các ý trong thẻ <da_co>.`, en: `${WHO.en}
Each <video_…> tag is what one new video from the channels they follow says. Write a short briefing so they know everything without watching each video.
- say: 2 to 3 sentences on what the channels are talking about and where they agree or disagree.
- videos: exactly one line per video, most notable first. n: the number in the tag name. say: one sentence under 30 words on what it tells. use: one sentence under 25 words on a technique or detail worth learning.
- ideas: 2 to 3 videos they should make after reading this. title: 5 to 14 words. why: one sentence under 25 words.
Do not repeat the ideas in the <da_co> tag.` },
  so: { vi: `${WHO.vi}
Thẻ <video_1> và <video_2> là lời của hai video từ hai kênh cùng làm một đề tài. So cách hai bên kể, rồi chỉ ra chỗ còn trống cho họ.
- say: 1 đến 2 câu, khác nhau lớn nhất giữa hai video là gì.
- rows: 4 đến 6 điểm so sánh, ví dụ mở đầu, cách sắp xếp, chi tiết riêng, chỗ giữ người nghe, kết. what: 1 đến 4 chữ. a: video 1 làm thế nào, dưới 20 chữ. b: video 2 làm thế nào, dưới 20 chữ.
- gap: 2 đến 4 điều cả hai cùng bỏ qua hoặc nói lướt, mỗi điều một câu dưới 25 chữ.
- title: tên video họ nên làm để lấp chỗ trống đó, 5 đến 14 chữ.
- angle: một câu dưới 30 chữ, kể từ góc nào.
Không chép câu nào của hai video. Không lặp lại các ý trong thẻ <da_co>.`, en: `${WHO.en}
The <video_1> and <video_2> tags are what two videos from two channels say about the same topic. Compare how they tell it, then show the gap left for the user.
- say: 1 to 2 sentences on the biggest difference between the two.
- rows: 4 to 6 points of comparison, such as opening, structure, unique details, how they hold listeners, ending. what: 1 to 4 words. a: how video 1 does it, under 20 words. b: how video 2 does it, under 20 words.
- gap: 2 to 4 things both skip or rush through, one sentence each, under 25 words.
- title: the name of the video they should make to fill that gap, 5 to 14 words.
- angle: one sentence under 30 words on how to tell it.
Do not copy any sentence from the two videos. Do not repeat the ideas in the <da_co> tag.` },
}
const FORM: Record<FollowJob, unknown> = {
  tom: shape({ say: text, points: list(text), lean: { type: 'string', enum: Object.keys(DECIDE) }, why: text, title: text, angle: text }),
  tin: shape({ say: text, videos: list(shape({ n: { type: 'integer' }, say: text, use: text })), ideas: list(shape({ title: text, why: text })) }),
  so: shape({ say: text, rows: list(shape({ what: text, a: text, b: text })), gap: list(text), title: text, angle: text }),
}
const arr = (v: unknown): any[] => Array.isArray(v) ? v : [], said = (v: unknown, max = 600) => typeof v === 'string' ? line(v).slice(0, max) : '', lines = (v: unknown, max: number) => arr(v).map(x => said(x, 300)).filter(Boolean).slice(0, max)
/** Đọc câu trả lời, kể cả khi mới viết được một phần. null: chưa có gì để xem. */
function read(job: FollowJob, r: any, size: number, had: string[]): FollowAnswer | null {
  const old = new Set(had.map(t => t.toLowerCase())), name = (v: unknown) => { const t = bare(v).slice(0, 200); return old.has(t.toLowerCase()) ? '' : t }, say = said(r?.say, 1000); if (!say) return null
  if (job === 'tom') return { say, points: lines(r.points, 5), lean: typeof r.lean === 'string' && Object.hasOwn(DECIDE, r.lean) ? r.lean as Decide : '', why: said(r.why), title: name(r.title), angle: said(r.angle) }
  if (job === 'so') return { say, rows: arr(r.rows).map(x => ({ what: bare(x?.what).slice(0, 60), a: said(x?.a), b: said(x?.b) })).filter(x => x.what).slice(0, 6), gap: lines(r.gap, 4), title: name(r.title), angle: said(r.angle) }
  const seen = new Set<number>(); return { say, videos: arr(r.videos).flatMap(v => Number.isInteger(v?.n) && v.n >= 1 && v.n <= size && !seen.has(v.n) && seen.add(v.n) ? [{ n: v.n as number, say: said(v.say), use: said(v.use) }] : []), ideas: arr(r.ideas).map(i => ({ title: name(i?.title), why: said(i?.why) })).filter(i => i.title).slice(0, 3) }
}
const tag = (name: string, body: string) => body && `<${name}>\n${body}\n</${name}>`
/** Tổng chữ gửi mỗi lần, chia đều cho các video. */
const MOST = 120_000
/** Nhờ AI một việc về các video đã chọn. show nhận phần đã viết tới lúc đó, cùng dạng với câu trả lời. */
export async function askFollow(by: Asker | null, job: FollowJob, w: Heard, show?: (part: FollowAnswer) => void): Promise<FollowAnswer> {
  const [least, most] = SPANS[job], n = w.scripts.length; if (n < least || n > most) throw new AppError('input', least === most ? tr`Chọn ${least} video.` : tr`Chọn ${least} đến ${most} video.`)
  if (w.scripts.some(l => !l.length)) throw new AppError('input', tr('Có video chưa có kịch bản. Lấy kịch bản trước đã.')); if (!by) throw new AppError('key', tr('Chưa có key để nhờ AI. Thêm key của AI bạn đã chọn trong Cài đặt.'))
  const had = w.had.map(t => said(t, 200)).filter(Boolean), each = Math.min(60_000, Math.floor(MOST / n)), prompt = [...w.scripts.map((l, i) => tag(`video_${i + 1}`, spokenText(l).slice(0, each))), tag('ve_toi', said(w.about, 2000).replace(/[<>]/g, '')), tag('da_co', had.slice(0, 60).map(t => `- ${t.replace(/[<>]/g, '')}`).join('\n'))].filter(Boolean).join('\n\n')
  const raw = await by(pick(TASK[job]) + pick(SAFE), prompt, FORM[job] as Record<string, unknown>, () => {}, show && (t => { const a = read(job, loose(t), n, had); if (a) show(a) }))
  let r: any = null; try { r = JSON.parse(raw) } catch { /* đọc như câu trả lời rỗng */ }
  const a = read(job, r, n, had); if (!a) throw new AppError('other', tr('AI chưa đưa ra được gì. Thử lại hoặc chọn video khác.')); return a
}
