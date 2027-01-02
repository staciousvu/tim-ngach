import { cleanMolds, type Mold } from './chanai.ts'
import { cleanNotes, type Notes } from './channel.ts'
import { cleanHeard, type Heard } from './chantalk.ts'
import { cleanWatch, type Watch } from './follow.ts'
import { cleanTalks, type Talk } from './assistant.ts'
import { SOURCES } from './csv.ts'
import type { Store } from './db.ts'
import { packFilter, type StoredFilter } from './filters.ts'
import { cleanIdea, localDate } from './ideas.ts'
import { COUNTRIES } from './places.ts'
import { cleanPrefs } from './prefs.ts'
import { cleanQuery } from './queue.ts'
import { cleanPicked } from './lands.ts'
import { cleanSeen } from './landstart.ts'
import { cleanWatched } from './topics.ts'
import { cleanJournal } from './today.ts'
import { CHECKLIST, PRESETS, STATUS } from './review.ts'
import { type Chat, cleanChats, cleanPoints, type Point } from './digest.ts'
import { cleanLines, type Script } from './script.ts'
import { cleanTelling, type Telling } from './telling.ts'
import { cleanExtra, cleanKits } from './lineup.ts'
import { AppError, type Alert, type Idea, type Niche } from './types.ts'
import { tr } from './lang.ts'

/** Chỉ gồm nội dung người dùng tự làm ra. Không có API key, không có số liệu YouTube. */
export interface Own { niches: Niche[]; items: [number, string, string][]; alerts: Omit<Alert, 'id'>[]; keywords: { text: string; country: string; at: number; set?: string }[]; follows: string[]; queue: unknown[]; ideas: Idea[]; scripts?: Saved[]; tellings?: [video: string, Telling][]; points?: [video: string, Point[]][]; chats?: [video: string, Chat[]][]; notes?: Notes; heard?: Heard; watch?: Watch; molds?: Mold[] }
/** Kịch bản của một video. */
export interface Saved extends Script { video: string }
export interface Shared { settings: Record<string, string>; files: { name: string; source: string; at: number; json: string }[]; talks?: Talk[] }
/** real: phần làm với key thật. sample: phần làm trong bản mẫu. null: máy chưa có phần đó. */
export interface Backup { app: 'timngach'; format: 1; version: string; at: number; real: Own | null; sample: Own | null; shared: Shared }
/** Các lựa chọn được đem theo. Chạy nền và thư mục sao lưu là chuyện riêng của từng máy nên không đem theo. */
const CARRY = ['filters', 'danhcho', 'dich', 'theme', 'canhan', 'chudetheo', 'chotnuoc', 'nuocxem', 'mauquet', 'nhatky']

const read = (raw: string | null): unknown => { try { return JSON.parse(raw ?? 'null') } catch { return null } }
export const own = (s: Store): Own => ({
  niches: s.niches(), items: s.links(), alerts: s.allAlerts().map(({ id: _, ...a }) => a), keywords: s.keywords().map(({ id: _, ...k }) => k).reverse(),
  follows: s.follows().reverse(), queue: s.queue().filter(i => i.state !== 'xong' || i.every).map(i => ({ ...i.query, ...cleanExtra(i) })), ideas: s.ideas(), scripts: s.scripts(), tellings: s.tellings(), points: s.allPoints(), chats: s.allChats(), notes: cleanNotes(read(s.setting('kenhghi'))), heard: cleanHeard(read(s.setting('kenhnoi'))), watch: s.watch(), molds: cleanMolds(read(s.setting('khuon'))),
})
export const empty = (o: Own | null) => !o || !(o.niches.length || o.keywords.length || o.follows.length || o.ideas.length || o.queue.length || o.scripts?.length)
export function pack(real: Store | null, sample: Store | null, prefs: Store, version: string, at: number): Backup {
  const settings = Object.fromEntries(CARRY.flatMap(k => { const v = prefs.setting(k) ?? (k === 'canhan' ? '{}' : null); return v === null ? [] : [[k, v]] }))
  return { app: 'timngach', format: 1, version, at, real: real && own(real), sample: sample && own(sample), shared: { settings, files: prefs.rawImports(), talks: cleanTalks(prefs.talks()) } }
}
/** Chưa có gì của người dùng thì không tự sao lưu, để không đẩy mất các bản cũ còn dữ liệu. */
export const worthSaving = (b: Backup) => !empty(b.real) || !empty(b.sample) || b.shared.files.length > 0 || !!b.shared.settings.filters || !!b.shared.settings.chudetheo || !!b.shared.talks?.length

const bad = () => new AppError('input', tr('File này không phải bản sao lưu của Creator Manager, hoặc đã bị hỏng.'))
export const list = (v: unknown): any[] => Array.isArray(v) ? v : [], when = (v: unknown) => typeof v === 'number' && v > 0 ? v : 0
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null
export const text = (v: unknown, max = 100_000) => typeof v === 'string' ? v.slice(0, max) : ''
export const id = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,40}$/.test(v)
export function cleanNiche(x: any): Niche | null {
  if (!Number.isInteger(x?.id) || !text(x.name).trim()) return null
  const rate = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5
  let query: Niche['query'] = null; try { if (x.query) query = cleanQuery(x.query) } catch { /* lần quét không dùng được thì bỏ */ }
  return { id: x.id, name: text(x.name, 120).trim(), status: Object.hasOwn(STATUS, x.status) ? x.status : 'xem', tags: list(x.tags).filter(t => typeof t === 'string'), notes: text(x.notes), ideas: text(x.ideas),
    ratings: Object.fromEntries(CHECKLIST.flatMap(c => rate(x.ratings?.[c.key]) ? [[c.key, x.ratings[c.key]]] : [])), preset: Object.hasOwn(PRESETS, x.preset) ? x.preset : 'rieng',
    weights: Object.fromEntries(CHECKLIST.map(c => [c.key, rate(x.weights?.[c.key]) ? x.weights[c.key] : PRESETS.antoan!.weights[c.key]])) as Niche['weights'],
    targetViews: num(x.targetViews), rpmLow: num(x.rpmLow), rpmHigh: num(x.rpmHigh), query, autoScan: x.autoScan === true, lastAutoScan: when(x.lastAutoScan) || null, aiText: text(x.aiText), createdAt: when(x.createdAt), updatedAt: when(x.updatedAt) }
}
function cleanOwn(o: any): Own | null {
  if (!o || typeof o !== 'object') return null
  const niches = list(o.niches).flatMap(x => cleanNiche(x) ?? []), known = new Set(niches.map(n => n.id)), kind = (k: unknown) => k === 'video' || k === 'channel'
  return { niches, items: list(o.items).filter(i => Array.isArray(i) && known.has(i[0]) && kind(i[1]) && id(i[2])).map(i => [i[0], i[1], i[2]]),
    alerts: list(o.alerts).filter(a => kind(a?.kind) && id(a.ref) && num(a.target)).map(a => ({ kind: a.kind, ref: a.ref, metric: a.kind === 'video' ? 'views' as const : 'subs' as const, target: Math.round(a.target), firedAt: when(a.firedAt) || null })),
    keywords: list(o.keywords).filter(k => text(k?.text).trim()).map(k => ({ text: text(k.text, 200).trim(), country: COUNTRIES.some(c => c.code === k.country) ? k.country : '', at: when(k.at), ...(text(k.set, 60).trim() && { set: text(k.set, 60).trim() }) })),
    follows: list(o.follows).filter(c => typeof c === 'string' && /^UC[\w-]{22}$/.test(c)), queue: list(o.queue).flatMap(q => { try { return [{ ...cleanQuery(q), ...cleanExtra(q) }] } catch { return [] } }),
    ideas: list(o.ideas).flatMap((x): Idea[] => { const c = cleanIdea(x ?? {}); return c.title && Number.isInteger(x.id) ? [{ stage: 'ytuong', notes: '', refs: [], ...c, title: c.title, niche: known.has(c.niche!) ? c.niche! : null, id: x.id, createdAt: when(x.createdAt), updatedAt: when(x.updatedAt) }] : [] }),
    ...(Array.isArray(o.tellings) && { tellings: list(o.tellings).flatMap((x): [string, Telling][] => { const t = cleanTelling(x?.[1]); return id(x?.[0]) && t ? [[x[0], t]] : [] }) }),
    ...(o.notes && { notes: cleanNotes(o.notes) }), ...(o.heard && { heard: cleanHeard(o.heard) }), ...(o.watch && { watch: cleanWatch(o.watch) }), ...(Array.isArray(o.molds) && { molds: cleanMolds(o.molds) }),
    ...(Array.isArray(o.points) && { points: list(o.points).flatMap((x): [string, Point[]][] => { const l = cleanPoints(x?.[1]); return id(x?.[0]) && l.length ? [[x[0], l]] : [] }) }),
    ...(Array.isArray(o.chats) && { chats: list(o.chats).flatMap((x): [string, Chat[]][] => { const l = cleanChats(x?.[1]); return id(x?.[0]) && l.length ? [[x[0], l]] : [] }) }),
    ...(Array.isArray(o.scripts) && { scripts: list(o.scripts).flatMap((x): Saved[] => { const lines = cleanLines(x?.lines); return id(x?.video) && lines.length ? [{ video: x.video, at: when(x.at), lines, ...(Number.isInteger(x.until) && x.until > 0 && { until: x.until as number }), ...(typeof x.by === 'string' && /^[\w.-]{1,60}$/.test(x.by) && { by: x.by as string }) }] : [] }) }) }
}
function cleanSettings(s: any): Record<string, string> {
  const o: Record<string, string> = {}, json = (k: string) => { try { return JSON.parse(s?.[k]) } catch { return null } }
  const f = json('filters'); if (Array.isArray(f)) o.filters = JSON.stringify(f.filter(x => text(x?.name).trim()).map((x: { name: string; filter: StoredFilter }) => ({ name: x.name.slice(0, 60), filter: { ...(x.filter?.channelAfter && { channelAfter: text(x.filter.channelAfter, 10) }), ...(x.filter?.publishedAfter && { publishedAfter: text(x.filter.publishedAfter, 10) }), ...packFilter({ ...x.filter, channelAfter: '', publishedAfter: '' }, 0) } })))
  const p = json('danhcho'); if (p && typeof p === 'object') o.danhcho = JSON.stringify(p)
  const d = json('dich'); if (d && typeof d === 'object' && !Array.isArray(d)) o.dich = JSON.stringify(Object.fromEntries(Object.entries(d).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => [k, Object.fromEntries(Object.entries(v as object).filter(([, t]) => typeof t === 'string' && t))])))
  if (['auto', 'light', 'dark'].includes(s?.theme)) o.theme = s.theme
  const c = json('canhan'); if (c && typeof c === 'object') o.canhan = JSON.stringify(cleanPrefs(c))
  const n = cleanJournal(json('nhatky')); if (Object.keys(n).length) o.nhatky = JSON.stringify(n)
  const m = cleanKits(json('mauquet')); if (m.length) o.mauquet = JSON.stringify(m)
  const w = cleanWatched(json('chudetheo')); if (w.length) o.chudetheo = JSON.stringify(w)
  const l = cleanPicked(json('chotnuoc')); if (l.length) o.chotnuoc = JSON.stringify(l)
  const g = cleanSeen(json('nuocxem')); if (g.length) o.nuocxem = JSON.stringify(g)
  return o
}
/** Đọc file sao lưu, bỏ phần không hợp lệ. File có thể bị sửa tay hoặc hỏng một phần. */
export function unpack(raw: string): Backup {
  let b: any; try { b = JSON.parse(raw.replace(/^\ufeff/, '')) } catch { throw bad() }
  if (b?.app === 'creator-manager-ngach') throw new AppError('input', tr('Đây là file ngách được gửi, không phải bản sao lưu. Mở nó ở trang Ngách đã lưu, nút Mở ngách được gửi.'))
  if (b?.app !== 'timngach' || !when(b.at)) throw bad()
  if (b.format !== 1) throw new AppError('input', tr('Bản sao lưu này do phiên bản app mới hơn tạo ra. Cập nhật app rồi khôi phục lại.'))
  const files = list(b.shared?.files).filter(f => { try { const t = JSON.parse(f.json); return text(f.name) && Array.isArray(t.columns) && Array.isArray(t.rows) && [...t.rows, t.columns].every((r: unknown) => Array.isArray(r) && r.every(c => typeof c === 'string')) && (t.keyword === null || Number.isInteger(t.keyword)) } catch { return false } })
    .map(f => ({ name: text(f.name, 260), source: Object.hasOwn(SOURCES, f.source) ? f.source as string : 'khac', at: when(f.at), json: f.json as string }))
  return { app: 'timngach', format: 1, version: text(b.version, 20), at: b.at, real: cleanOwn(b.real), sample: cleanOwn(b.sample), shared: { settings: cleanSettings(b.shared?.settings), files, ...(Array.isArray(b.shared?.talks) && { talks: cleanTalks(b.shared.talks) }) } }
}
export interface Summary { at: number; niches: number; keywords: number; ideas: number; follows: number; scripts: number; talks: number; files: number }
export const summary = (b: Backup): Summary => { const n = (f: (o: Own) => number) => (b.real ? f(b.real) : 0) + (b.sample ? f(b.sample) : 0); return { at: b.at, niches: n(o => o.niches.length), keywords: n(o => o.keywords.length), ideas: n(o => o.ideas.length), follows: n(o => o.follows.length), scripts: n(o => o.scripts?.length ?? 0), talks: b.shared.talks?.length ?? 0, files: b.shared.files.length } }

export const WEEK = 7 * 86_400_000, KEEP = 5
export const fileName = (at: number) => `TimNgach-${localDate(at)}.json`
/** Trong thư mục người dùng chọn, app chỉ được xóa các file do chính nó đặt tên, và luôn giữ lại các bản mới nhất. */
export const tooOld = (names: string[]) => names.filter(n => /^TimNgach-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse().slice(KEEP)
