import type { Video } from './types.ts'
import { clean, find, LINK, parts, seg, START, VI, WIDE } from './words.ts'

/** YouTube không cho app xem danh sách video gợi ý, nên app tìm theo cụm chữ lấy từ thẻ và tiêu đề của video gốc. */
export interface SimilarWords { picked: string[]; others: string[] }
/** Mỗi cụm chữ tốn hai lượt tìm, nên chỉ dùng tối đa hai cụm. */
export const MAX_WORDS = 2
const LETTERS = 60, OTHERS = 16, JUNK = /youtube|viral|trending|subscribe|^#?shorts?$|^(full |new )?(video|movie|episode)s?$|xu hướng|thịnh hành/i
const PARTICLE = /^\p{Script=Hiragana}{1,3}$/u
const words = (s: string) => [...seg.segment(s.toLowerCase())].filter(x => x.isWordLike).map(x => x.segment)
const weak = (w: string) => LINK.has(w) || PARTICLE.test(w)
const weight = (s: string) => words(s).filter(w => !weak(w) && /\p{L}/u.test(w)).length
const inside = (a: string, b: string) => { const x = ` ${words(a).join(' ')} `, y = ` ${words(b).join(' ')} `; return x.includes(y) || y.includes(x) }

/** Phần chính của tiêu đề: bỏ ngoặc, hashtag, tên kênh và chữ để hỏi ở đầu. */
function core(title: string, channel: string): string {
  let s = title.replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|（[^）]*）/g, ' | ').replace(/#[\p{L}\p{N}_]+/gu, ' | ')
  const name = channel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), SEP = '[|:•–—-]'
  // Tên kênh một chữ như "Rain" có thể là chữ của chủ đề, nên chỉ bỏ khi nó đứng riêng một phần.
  if (name) s = s.replace(new RegExp(words(channel).length > 1 ? name : `(?<=^|${SEP})\\s*${name}\\s*(?=$|${SEP})`, 'giu'), ' | ')
  s = s.replace(/^[^\p{L}\p{N}]+/u, '').replace(START, ' ')
  return /\p{L}/u.test(s) ? s : title
}
export function similarWords(v: Pick<Video, 'title' | 'tags' | 'channelTitle'>): SimilarWords {
  const channel = clean(v.channelTitle), own = channel.toLowerCase(), title = core(v.title, channel), best = VI.test(title) ? 6 : 4
  const seen = new Set<string>(), tags = v.tags.map(clean).filter(t => { const k = t.toLowerCase(), ok = !!t && t.length <= LETTERS && !JUNK.test(t) && !(own && (k === own || (words(own).length > 1 && k.includes(own)))) && !seen.has(k); seen.add(k); return ok })
  // Hai tiếng trong tiếng Việt thường chỉ là một từ.
  const wordy = (t: string) => weight(t) >= (VI.test(t) ? 3 : 2) || (WIDE.test(t) && t.length >= 3)
  // Cụm nhiều chữ có nghĩa trước, rồi tới cụm gọn hơn, rồi tới cụm đứng trước.
  const said = [...parts(title)].filter(([t]) => { const w = words(t); return t.length <= LETTERS && !weak(w[0]!) && !weak(w.at(-1)!) && w.every(x => !PARTICLE.test(x) || x === 'の') && weight(t) <= best })
    .sort((a, b) => weight(b[0]) - weight(a[0]) || words(a[0]).length - words(b[0]).length)
  const apart = (at: [number, number]) => (x: [string, [number, number]]) => x[1][1] <= at[0] || x[1][0] >= at[1]
  const picked: string[] = [], take = (t?: string) => { if (t && picked.length < MAX_WORDS && !picked.some(p => inside(p, t))) picked.push(t) }
  tags.filter(t => wordy(t) && find(title, t.toLowerCase())).sort((a, b) => weight(b) - weight(a)).forEach(take)
  if (!picked.length) take(said[0]?.[0])
  tags.filter(wordy).forEach(take)
  if (picked.length < MAX_WORDS && said[0]) take(said.filter(apart(said[0][1])).find(([t]) => wordy(t))?.[0])
  if (!picked.length) tags.forEach(take)
  const used = new Set(picked.map(t => t.toLowerCase())), left = [said[0]?.[0], ...tags].filter((t): t is string => !!t && !used.has(t.toLowerCase()) && !!used.add(t.toLowerCase()))
  return { picked, others: left.slice(0, OTHERS) }
}

/** Chỗ cần tô trong tiêu đề: chữ có trong các cụm đang tìm. Chỉ để nhìn cho nhanh, app không đếm hay chấm điểm. */
export function hits(title: string, phrases: string[]): [number, number][] {
  const want = new Set(phrases.flatMap(words)), vi = VI.test(title), out: [number, number][] = []
  let run: { from: number; to: number; end: number; n: number; last: string } | null = null
  const close = () => { if (run && (run.n > 1 || (!vi && run.last.length >= (WIDE.test(run.last) ? 2 : 4)))) out.push([run.from, run.to]); run = null }
  if (want.size) for (const x of seg.segment(title)) {
    const w = x.segment.toLowerCase(), to = x.index + x.segment.length
    if (!x.isWordLike) { if (/\S/.test(x.segment)) close(); continue }
    if (!want.has(w)) { close(); continue }
    if (weak(w)) { if (run) run.end = to; continue }
    if (run) { run.to = run.end = to; run.n++ } else run = { from: x.index, to, end: to, n: 1, last: w }
  }
  close(); return out
}
