import type { Lang } from './lang.ts'

/** Kịch bản đang viết cho một ý tưởng. Lưu ngay trong ý tưởng đó nên sao lưu, xóa và hoàn tác đi theo luôn. */
export type Tone = 'ke' | 'giai' | 'hoihop' | 'tram' | 'hai'
export const TONES: Record<Tone, string> = { ke: 'Kể chuyện', giai: 'Giải thích dễ hiểu', hoihop: 'Hồi hộp', tram: 'Trầm lắng', hai: 'Hài hước nhẹ' }
/** Góc kể có sẵn cho người chưa biết chọn gì. */
export const ANGLES = ['Kể theo một người trong cuộc', 'Giải thích vì sao chuyện xảy ra', 'Bóc một điều nhiều người hiểu sai', 'So sánh hai bên', 'Kể theo dòng thời gian', 'Rút ra bài học cho hôm nay']
export const LENGTHS: [number, string][] = [[5, 'Khoảng 5 phút'], [9, '8 đến 10 phút'], [13, '12 đến 15 phút'], [20, 'Khoảng 20 phút']]
/** Chỗ AI thấy cần kiểm tra. say: đúng chữ trong bài. find: câu để tìm trên Google. */
export interface Flag { say: string; find: string }
export interface Written { text: string; flags: Flag[] }
/** Một đoạn. id giữ nguyên khi đổi chỗ, 0 là phần mở đầu. ok: chữ người dùng đã tự kiểm tra. old: bản trước khi viết lại. */
export interface Part extends Written { id: number; title: string; gist: string; ok: string[]; old?: Written }
/** of: bản gốc lúc dịch, để biết bản dịch còn khớp không. */
export interface Said { text: string; of: string }
/** Khóa của said: t là tên video, còn lại là id của đoạn. */
export interface Draft {
  lang: Lang; angle: string; point: string; tone: Tone; minutes: number; source: string
  /** Mã video mẫu học cách kể, rỗng là không dùng. */
  sample: string
  openings: Written[]; opening: Part; parts: Part[]; said: Record<string, Record<string, Said>>
}
export type Ask = Pick<Draft, 'angle' | 'point' | 'tone' | 'minutes' | 'source' | 'sample'>
/** Một thay đổi nhỏ. Giao diện và phần lưu dùng chung, nên bạn sửa đoạn này trong lúc AI viết đoạn kia thì không ai đè ai. at: id của đoạn. */
export type Change = { ask: Partial<Ask> } | { openings: Written[] } | { choose: number } | { outline: { id?: number; title: string; gist: string }[] } | { at: number; text: string } | { at: number; wrote: Written } | { at: number; back: true } | { at: number; ok: string } | { at: number; unok: string } | { to: string; said: Record<string, Said> }

const blank = (id: number, title = '', gist = ''): Part => ({ id, title, gist, text: '', flags: [], ok: [] })
export const fresh = (lang: Lang, tone: Tone = 'ke'): Draft => ({ lang, angle: '', point: '', tone, minutes: 9, source: '', sample: '', openings: [], opening: blank(0), parts: [], said: {} })
/** Mọi đoạn theo thứ tự đọc, kể cả mở đầu. */
export const sections = (d: Draft): Part[] => [d.opening, ...d.parts]
export const ready = (d: Pick<Draft, 'angle' | 'point'>) => !!(d.angle.trim() || d.point.trim())
export const partsFor = (minutes: number) => Math.min(14, Math.max(3, Math.round(minutes * .45 + 2)))
/** Số chữ đọc trong một phút, ước chừng theo giọng kể thong thả. */
const PACE: Record<Lang, number> = { vi: 200, en: 150 }, OPEN = 70
const count = (s: string) => s.match(/\S+/g)?.length ?? 0
/** Số giây đọc, ước chừng. Tiếng app chưa biết cách đếm thì là null. */
export const secondsOf = (text: string, lang: string): number | null => lang === 'vi' || lang === 'en' ? Math.round(count(text) / PACE[lang] * 60) : null
export const minutesOf = (text: string, lang: string): number | null => { const s = secondsOf(text, lang); return s === null ? null : Math.round(s / 60) }
/** Số chữ nên viết cho cả bài và cho mỗi đoạn. */
export const wordsFor = (d: Draft) => d.minutes * PACE[d.lang]
export const wordsEach = (d: Draft) => Math.round((wordsFor(d) - OPEN) / Math.max(1, d.parts.length) / 10) * 10
/** Mã cho đoạn thêm mới. */
export const nextId = (d: Draft) => Math.max(0, ...d.parts.map(p => p.id)) + 1
/** Đổi từ bản này sang bản kia thì có mất đoạn nào đã viết không. */
export const loses = (from: Draft, to: Draft) => from.parts.some(p => p.text.trim() && !to.parts.some(x => x.id === p.id))
/** Các bước của trang Viết kịch bản. Số là id của đoạn đang viết. */
export type Step = 'goc' | 'mo' | 'dany' | 'doc' | number
/** Mở trang ra thì đứng ở bước nào: chỗ đầu tiên còn làm dở. */
export const resume = (d: Draft): Step => d.parts.length ? d.parts.find(p => !p.text.trim())?.id ?? 'doc' : d.opening.text.trim() ? 'dany' : d.openings.length ? 'mo' : 'goc'
export const progress = (d?: Draft) => ({ done: d?.parts.filter(p => p.text.trim()).length ?? 0, of: d?.parts.length ?? 0 })

export function change(d: Draft, c: Change): Draft {
  if ('ask' in c) return { ...d, ...c.ask }
  if ('openings' in c) return { ...d, openings: c.openings }
  if ('outline' in c) { let next = Math.max(0, ...d.parts.map(p => p.id), ...c.outline.map(o => o.id ?? 0)); return { ...d, parts: c.outline.map(o => ({ ...(d.parts.find(p => p.id === o.id) ?? blank(o.id ?? ++next)), title: o.title, gist: o.gist })) } }
  if ('said' in c) return { ...d, said: { ...d.said, [c.to]: { ...d.said[c.to], ...c.said } } }
  if ('choose' in c) { const o = d.openings[c.choose]; return o && o.text !== d.opening.text ? change(d, { at: 0, wrote: o }) : d }
  const one = (p: Part): Part => {
    if (p.id !== c.at) return p
    const { old, ...now } = p, was: Written = { text: p.text, flags: p.flags }
    if ('text' in c) return { ...p, text: c.text }
    if ('wrote' in c) return { ...now, ...c.wrote, ...(p.text.trim() && p.text !== c.wrote.text && { old: was }) }
    if ('back' in c) return old ? { ...now, ...old, old: was } : p
    if ('ok' in c) return { ...p, ok: [...new Set([...p.ok, c.ok.toLowerCase()])] }
    return { ...p, ok: p.ok.filter(x => x !== c.unok.toLowerCase()) }
  }
  return { ...d, opening: one(d.opening), parts: d.parts.map(one) }
}

/** Một chỗ cần kiểm tra. at: vị trí trong bài. */
export interface Check { at: number; text: string; find: string; ok: boolean }
const NUMBER = /(?:(?:năm|thế kỷ(?: thứ)?)\s+)?\d+(?:[.,]\d+)*(?:\s?(?:%|phần trăm|nghìn|ngàn|vạn|triệu|tỷ|tỉ|percent|thousand|million|billion)|(?:st|nd|rd|th) century)?/giu
/** Số lặt vặt như "3 lý do" thì bỏ qua: chỉ lấy số từ ba chữ số, số có đơn vị lớn, và thế kỷ. */
const big = (s: string) => /thế kỷ|century|%|\p{L}$/iu.test(s) || s.replace(/\D/g, '').length > 2
const bare = (s: string) => s.replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1').toLowerCase()
/** Câu chứa chỗ đó, để tìm trên Google. */
function around(text: string, at: number, end: number) { const from = Math.max(...[...'.!?…\n'].map(c => text.lastIndexOf(c + (c === '\n' ? '' : ' '), at - 1))) + 1, to = /[!?…\n]|\.(?!\d)/.exec(text.slice(end)); return text.slice(from, to ? end + to.index : undefined).trim().slice(0, 200) }
/** Các chỗ nên kiểm tra trong một đoạn, theo thứ tự đọc, mỗi chỗ một lần. source: tài liệu người dùng đưa, điều có trong đó thì không cần kiểm tra nữa. */
export function checks(p: Pick<Part, 'text' | 'flags' | 'ok'>, source: string): Check[] {
  const low = p.text.toLowerCase(), given = bare(source), numbers = new Set(given.match(/\d+(?:[.,]\d+)*/g)), out: Check[] = [], seen = new Set<string>()
  /** Tài liệu có đúng chữ này, hoặc có đủ các con số trong đó. */
  const known = (t: string) => { const b = bare(t), n = b.match(/\d+(?:[.,]\d+)*/g); return given.includes(b) || !!n?.every(x => numbers.has(x)) }
  const add = (at: number, text: string, find: string) => { const k = text.toLowerCase(); if (at < 0 || !k.trim() || seen.has(k) || known(text) || out.some(c => at < c.at + c.text.length && c.at < at + text.length)) return; seen.add(k); out.push({ at, text, find: find.trim() || around(p.text, at, at + text.length), ok: p.ok.includes(k) }) }
  for (const f of p.flags) { const at = low.indexOf(f.say.toLowerCase()); add(at, p.text.slice(at, at + f.say.length), f.find) }
  for (const m of p.text.matchAll(NUMBER)) if (big(m[0])) add(m.index, m[0], '')
  return out.sort((a, b) => a.at - b.at)
}
export const googleFor = (find: string) => `https://www.google.com/search?${new URLSearchParams({ q: find.slice(0, 200) })}`

/** Các phần còn thiếu bản dịch, hoặc bản gốc đã sửa sau khi dịch. n là khóa trong said. */
export const stale = (d: Draft, title: string, to: string): { n: string | number; text: string }[] => [{ n: 't', text: title }, ...sections(d).map(p => ({ n: p.id, text: p.text }))].filter(x => x.text.trim() && d.said[to]?.[x.n]?.of !== x.text)
/** Cả bài để đọc và sao chép. to: lấy bản dịch, kèm tên video ở đầu. */
export const whole = (d: Draft, title: string, to?: string) => (to === undefined ? sections(d).map(p => p.text) : ['t', ...sections(d).filter(p => p.text.trim()).map(p => p.id)].map(n => d.said[to]?.[n]?.text ?? (n === 't' ? title : ''))).map(t => t.trim()).filter(Boolean).join('\n\n')

const str = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : '', arr = (v: unknown): any[] => Array.isArray(v) ? v : []
const cleanWritten = (x: any): Written => ({ text: str(x?.text, 40_000), flags: arr(x?.flags).flatMap((f): Flag[] => str(f?.say, 120).trim() ? [{ say: str(f.say, 120).trim(), find: str(f.find, 200).trim() }] : []).slice(0, 40) })
const cleanPart = (x: any, id: number): Part => ({ id, title: str(x?.title, 200), gist: str(x?.gist, 2000), ...cleanWritten(x), ok: arr(x?.ok).filter(o => typeof o === 'string').slice(0, 200), ...(str(x?.old?.text, 1) && { old: cleanWritten(x.old) }) })
/** Chỉ giữ phần hợp lệ. Dữ liệu tới từ giao diện hoặc từ file sao lưu có thể đã bị sửa tay. */
export function cleanDraft(x: any): Draft | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return
  const ids = new Set<number>(), parts = arr(x.parts).flatMap((p): Part[] => { if (!Number.isInteger(p?.id) || p.id < 1 || ids.has(p.id)) return []; ids.add(p.id); return [cleanPart(p, p.id)] }).slice(0, 40)
  const said = Object.fromEntries(Object.entries(x.said && typeof x.said === 'object' ? x.said : {}).filter(([l]) => /^[a-z]{2,3}$/i.test(l)).map(([l, m]) => [l, Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).flatMap(([n, s]: [string, any]) => /^(t|\d+)$/.test(n) && str(s?.text, 1) ? [[n, { text: str(s.text, 40_000), of: str(s.of, 40_000) }]] : []))]))
  return { lang: x.lang === 'en' ? 'en' : 'vi', angle: str(x.angle, 400), point: str(x.point, 4000), tone: Object.hasOwn(TONES, x.tone) ? x.tone : 'ke', minutes: Number.isInteger(x.minutes) && x.minutes >= 3 && x.minutes <= 60 ? x.minutes : 9, source: str(x.source, 100_000), sample: /^[\w-]{1,40}$/.test(x.sample) ? x.sample : '',
    openings: arr(x.openings).map(cleanWritten).filter(o => o.text).slice(0, 5), opening: cleanPart(x.opening, 0), parts, said }
}
