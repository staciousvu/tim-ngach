import { markFor, type Notes } from './channel.ts'
import type { Channel, Row, Video } from './types.ts'
import { clean, LINK, parts, seg, VI, wordCount } from './words.ts'
import { locale, tr } from './lang.ts'

// Điểm tin của các kênh đang theo dõi. Chỉ so view gốc với mốc của từng kênh, đếm và xếp theo ngày; không tính tỉ lệ, trung bình, tốc độ hay điểm.

const DAY = 86_400_000
/** Điểm tin chỉ nói chuyện trong chừng này ngày, và kênh không đăng gì lâu hơn thì coi là đang im. */
export const WINDOW = 30
/** pin: đứng trước các kênh khác. off: tạm ngưng, không đọc video và không lên điểm tin. */
export interface Care { pin?: boolean; off?: boolean }
/** Phần người dùng tự đặt cho trang Kênh theo dõi. done: video đã xử lý và lúc đánh dấu. */
export interface Watch { care: Record<string, Care>; done: Record<string, number> }
export const NONE: Watch = { care: {}, done: {} }
const obj = (x: unknown): Record<string, any> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, any> : {}
export function cleanWatch(x: any): Watch {
  return { care: Object.fromEntries(Object.entries(obj(x?.care)).flatMap(([id, c]): [string, Care][] => { const pin = c?.pin === true, off = c?.off === true; return /^UC[\w-]{22}$/.test(id) && (pin || off) ? [[id, { ...(pin && { pin }), ...(off && { off }) }]] : [] })),
    done: Object.fromEntries(Object.entries(obj(x?.done)).filter(([id, at]) => /^[\w-]{1,40}$/.test(id) && typeof at === 'number').sort((a, b) => b[1] - a[1]).slice(0, 2000)) }
}
export const putCare = (w: Watch, id: string, p: Care): Watch => cleanWatch({ ...w, care: { ...w.care, [id]: { ...w.care[id], ...p } } })
export const putDone = (w: Watch, ids: string[], on: boolean, now: number): Watch => { const done = { ...w.done }; for (const i of ids) if (on) done[i] = now; else delete done[i]; return cleanWatch({ ...w, done }) }

/** Mốc view của một kênh: mốc bạn đặt ở trang Soi kênh, chưa đặt thì nấc tròn theo số sub. */
export const markOf = (c: Channel, notes: Notes) => notes[c.id]?.mark ?? markFor(c.subs)

/** Một lần app thấy video đổi tên. */
export interface Retitle { id: string; old: string; now: string; at: number }
const TAG = /^\[(?:Mẫu|Sample)\]/, same = (s: string) => clean(s).toLowerCase()
/** Có đúng là chủ kênh đổi tên không. Chữ mẫu đổi theo ngôn ngữ của app thì không tính. */
export const renamed = (old: string, now: string) => same(old) !== same(now) && (!TAG.test(old) || !TAG.test(now) || TAG.exec(old)![0] === TAG.exec(now)![0])

/** fresh: chạm mốc sau lần xem trước. */
export interface Hit { row: Row; mark: number; fresh: boolean }
/** Một đề tài có ở nhiều kênh. channels: số kênh. */
export interface Shared { text: string; rows: Row[]; channels: number }
export interface Quiet { channel: Channel; last: string; days: number }
export interface Renamed { row: Row; old: string; now: string; at: number; times: number }
export interface Brief { hits: Hit[]; shared: Shared[]; quiet: Quiet[]; titles: Renamed[] }
/** rows: mọi video đã đọc của các kênh. since: lần xem trước. */
export interface Told { rows: Row[]; channels: Channel[]; notes: Notes; watch: Watch; titles: Retitle[]; since: number; now: number }

/** Chữ quen miệng trong tiêu đề, trùng nhau cũng không nói lên đề tài. */
const PLAIN = new Set('documentary documentaries full story stories true untold real history historical explained truth facts fact best top new life world episode part season video official complete entire hour hours minutes sleep boring biggest greatest worst most dark secret secrets mystery mysteries happened sự thật bí ẩn mật câu chuyện giải thích phim tài liệu lịch sử thế giới toàn tập đầy đủ phần điều chưa biết kỳ lạ đáng sợ nhất mẫu sample'.split(' '))
const wordsIn = (s: string) => [...seg.segment(s)].filter(x => x.isWordLike).map(x => x.segment), big = (w: string) => w !== w.toLowerCase()
/** Cụm đủ riêng để gọi là đề tài: nhiều chữ, hoặc là tên riêng. */
function telling(text: string, seen: string, title: string): boolean {
  const w = wordsIn(seen).filter(x => !LINK.has(x.toLowerCase())); if (!w.length || w.every(x => PLAIN.has(x.toLowerCase()))) return false
  const vi = VI.test(title), n = wordCount(text), own = w.every(big); return n >= (vi ? 3 : 2) || own && (n >= 2 || !vi && text.length >= 5)
}
/** Đề tài có ở ít nhất hai kênh trong 30 ngày. skip: video đã xử lý. Chữ mà một kênh dùng đi dùng lại (tên loạt, câu cửa miệng) thì bỏ. */
export function sharedTopics(rows: Row[], now: number, skip: Record<string, number> = {}, max = 6): Shared[] {
  const at = new Map<string, { rows: Row[]; by: Map<string, number>; ok: boolean }>(), size = new Map<string, number>(), since = now - WINDOW * DAY
  for (const r of rows) {
    const c = r.video.channelId, near = Date.parse(r.video.publishedAt) > since && !(r.video.id in skip); size.set(c, (size.get(c) ?? 0) + 1)
    for (const [t, [a, b]] of parts(r.video.title)) { const x = at.get(t) ?? { rows: [] as Row[], by: new Map<string, number>(), ok: false }; x.by.set(c, (x.by.get(c) ?? 0) + 1); if (near) { x.rows.push(r); x.ok ||= telling(t, r.video.title.slice(a, b), r.video.title) } at.set(t, x) }
  }
  const good = [...at].flatMap(([text, x]) => { const mine = new Set(x.rows.map(r => r.video.channelId)), most = wordCount(text) > 1 ? .25 : .05; return x.ok && mine.size > 1 && [...mine].every(c => x.by.get(c)! <= Math.max(2, size.get(c)! * most)) ? [{ text, rows: x.rows, channels: mine.size }] : [] })
    .sort((a, b) => b.channels - a.channels || b.rows.length - a.rows.length || b.text.length - a.text.length)
  // Mảnh hoặc cụm nằm chồng lên đề tài đã chọn thì thôi, chỉ giữ cụm dài nhất của cùng những video ấy.
  const out: Shared[] = []; for (const g of good) { const ids = new Set(g.rows.map(r => r.video.id)); if (out.some(o => o.rows.filter(r => ids.has(r.video.id)).length >= Math.min(ids.size, o.rows.length) * .8)) continue; out.push(g); if (out.length >= max) break }
  // Mỗi kênh một video đứng trước, để bốn ảnh đầu cho thấy nhiều kênh chứ không phải một kênh.
  return out.map(g => { const seen = new Set<string>(), lead = g.rows.filter(r => !seen.has(r.video.channelId) && seen.add(r.video.channelId)); return { ...g, rows: [...lead, ...g.rows.filter(r => !lead.includes(r))] } })
}
/** Chữ nối tiếng Việt: cụm mở đầu hay kết thúc bằng các chữ này là cụm cụt, không phải chủ đề. */
const STUB = new Set('nếu gì xảy ra vì sao tại thì mà là khi đã đang sẽ bị được cho để này đó một những các không có và của với từ trong ngoài bởi do đến tới về như hay hoặc rồi cũng vẫn còn'.split(' '))
/** Các chủ đề rút từ một video, để đem đi kiểm tra: cụm dài nhất trong tiêu đề trước, rồi tới thẻ. */
export function topicWords(v: Pick<Video, 'title' | 'tags'>, max = 6): string[] {
  const title = v.title.replace(TAG, ' '.repeat(8)), all = [...parts(title)].filter(([t, [a, b]]) => wordCount(t) <= 4 && telling(t, title.slice(a, b), title)).map(([, [a, b]]) => title.slice(a, b)).filter(t => { const w = wordsIn(t).map(x => x.toLowerCase()); return !w.some(x => PLAIN.has(x)) && !STUB.has(w[0]!) && !STUB.has(w.at(-1)!) }).sort((a, b) => b.length - a.length), tags = v.tags.map(clean).filter(t => t.length <= 40 && !wordsIn(t).every(w => PLAIN.has(w.toLowerCase()) || LINK.has(w.toLowerCase()))), out: string[] = []
  for (const t of [...all, ...tags]) { const k = t.toLowerCase(); if (t && !out.some(o => ` ${o.toLowerCase()} `.includes(` ${k} `) || ` ${k} `.includes(` ${o.toLowerCase()} `))) out.push(t); if (out.length >= max) break }
  return out
}
export function brief({ rows, channels, notes, watch, titles, since, now }: Told): Brief {
  const live = channels.filter(c => !watch.care[c.id]?.off), on = new Map(live.map(c => [c.id, c])), all = rows.filter(r => on.has(r.video.channelId)), start = now - WINDOW * DAY, pin = (id: string) => watch.care[id]?.pin ? 1 : 0, when = (r: Row) => Math.max(r.hitAt ?? 0, Date.parse(r.video.publishedAt))
  const hits = all.flatMap((row): Hit[] => { const v = row.video, mark = markOf(on.get(v.channelId)!, notes); return v.views !== null && v.views >= mark && when(row) > start && !(v.id in watch.done) ? [{ row, mark, fresh: (row.hitAt ?? 0) > since }] : [] })
    .sort((a, b) => Number(b.fresh) - Number(a.fresh) || pin(b.row.video.channelId) - pin(a.row.video.channelId) || when(b.row) - when(a.row))
  const last = new Map<string, string>(); for (const r of all) if (r.video.publishedAt > (last.get(r.video.channelId) ?? '')) last.set(r.video.channelId, r.video.publishedAt)
  const quiet = live.flatMap((channel): Quiet[] => { const l = last.get(channel.id), days = l ? Math.floor((now - Date.parse(l)) / DAY) : 0; return l && days >= WINDOW ? [{ channel, last: l, days }] : [] }).sort((a, b) => b.days - a.days)
  const names = new Map<string, Retitle[]>(); for (const t of [...titles].sort((a, b) => a.at - b.at)) if (t.at > start) names.set(t.id, [...(names.get(t.id) ?? []), t])
  const changed = all.flatMap((row): Renamed[] => { const l = names.get(row.video.id), a = l?.[0], z = l?.at(-1); return a && z && renamed(a.old, z.now) && !(row.video.id in watch.done) ? [{ row, old: a.old, now: z.now, at: z.at, times: l!.length }] : [] }).sort((a, b) => b.at - a.at)
  return { hits, shared: sharedTopics(all, now, watch.done), quiet, titles: changed }
}
/** Một câu kể điều đáng biết nhất. null: không có gì để kể. */
export function tale(b: Brief): string | null {
  const fresh = b.hits.filter(h => h.fresh), s = b.shared[0], q = b.quiet[0], t = b.titles[0], name = (r: Row) => r.channel?.title ?? r.video.channelTitle
  if (fresh.length) return fresh.length === 1 ? tr`${name(fresh[0]!.row)} vừa có video chạm mốc, xem trước nhé.` : tr`${fresh.length} video vừa chạm mốc, xem của ${name(fresh[0]!.row)} trước nhé.`
  if (s) return tr`${s.channels} kênh cùng làm về "${s.text}" trong ${WINDOW} ngày qua.`
  if (b.hits.length) return tr`${b.hits.length} video chạm mốc trong ${WINDOW} ngày qua đang chờ bạn xem.`
  return t ? tr`${name(t.row)} vừa đổi tên một video.` : q ? tr`${q.channel.title} đã im ${q.days} ngày.` : null
}

/** kind: ngach là một ngách đã lưu, chua là chưa nằm trong ngách nào, ngung là đang tạm ngưng. */
export interface Group { kind: 'ngach' | 'chua' | 'ngung'; name: string; ids: string[] }
/** Xếp kênh theo ngách đã lưu: kênh hoặc một video của kênh nằm ở ngách nào thì thuộc ngách đó. saved: khóa dạng video:mã, channel:mã. owners: video của kênh nào. */
export function groupsOf(channels: Channel[], saved: Record<string, string[]>, owners: ReadonlyMap<string, string>, watch: Watch): Group[] {
  const at = new Map<string, Set<string>>(); for (const [k, names] of Object.entries(saved)) { const id = k.startsWith('video:') ? owners.get(k.slice(6)) : k.slice(8); if (id) { const s = at.get(id) ?? new Set(); names.forEach(n => s.add(n)); at.set(id, s) } }
  const pin = (id: string) => watch.care[id]?.pin ? 0 : 1, ids = channels.map(c => c.id).sort((a, b) => pin(a) - pin(b)), on = ids.filter(i => !watch.care[i]?.off), names = [...new Set(on.flatMap(i => [...(at.get(i) ?? [])]))].sort((a, b) => a.localeCompare(b)), rest = on.filter(i => !at.get(i)?.size), off = ids.filter(i => watch.care[i]?.off)
  return [...names.map((name): Group => ({ kind: 'ngach', name, ids: on.filter(i => at.get(i)?.has(name)) })), ...(rest.length ? [{ kind: 'chua', name: '', ids: rest } as Group] : []), ...(off.length ? [{ kind: 'ngung', name: '', ids: off } as Group] : [])]
}
/** Tin Windows cho các video vừa chạm mốc. Nhiều hơn ba thì gộp thành một tin. */
export function notices(rows: Row[], notes: Notes): { title: string; body: string }[] {
  const num = (n: number) => n.toLocaleString(locale()), few = rows.slice(0, 3).map(r => r.video.title).join(', '); if (!rows.length) return []
  return rows.length > 3 ? [{ title: tr`${rows.length} video của kênh theo dõi vừa chạm mốc`, body: tr`${few} và ${rows.length - 3} video nữa` }] : rows.map(r => ({ title: tr`${r.channel?.title ?? r.video.channelTitle} có video chạm mốc`, body: tr`${r.video.title}: ${num(r.video.views ?? 0)} view (mốc ${num(r.channel ? markOf(r.channel, notes) : 0)})` }))
}
/** Kênh nên theo dõi: learn là kênh bạn đã kết luận Học theo, near là kênh có mặt trong ngách đã lưu kèm tên các ngách. Kênh đang theo dõi hoặc đã kết luận Bỏ thì không nhắc. */
export function hints(notes: Notes, saved: Record<string, string[]>, owners: ReadonlyMap<string, string>, have: ReadonlySet<string>): { learn: string[]; near: { id: string; names: string[] }[] } {
  const learn = Object.entries(notes).filter(([id, n]) => n.say === 'hoc' && !have.has(id)).map(([id]) => id), at = new Map<string, Set<string>>()
  for (const [k, names] of Object.entries(saved)) { const id = k.startsWith('video:') ? owners.get(k.slice(6)) : k.slice(8); if (!id || have.has(id) || learn.includes(id) || notes[id]?.say === 'bo') continue; const s = at.get(id) ?? new Set(); names.forEach(n => s.add(n)); at.set(id, s) }
  return { learn, near: [...at].map(([id, s]) => ({ id, names: [...s] })).sort((a, b) => b.names.length - a.names.length) }
}
