import { type Aim, AIM, AIM_MAX, AIMS } from './today.ts'
import { type Tone, TONES } from './draft.ts'
import { cleanModels, DEFAULT_MODEL, type Model, modelOf, MODELS } from './models.ts'
import { COUNTRIES } from './places.ts'
import { LEVELS, type Level, type Scene, SCENE, type SceneKind, SCENES } from './scene.ts'
import type { Duration, Order, Rest, Unseen } from './types.ts'
import { type Lang, LANG_NAME, locale, tr } from './lang.ts'
import { TONGUES } from './tongue.ts'
import { cleanReading, type Reading, READING } from './voice.ts'
import { type Clock, CLOCK, ZONES } from './zone.ts'

export const PAGES = ['danhcho', 'tim', 'hangcho', 'tukhoa', 'doben', 'nuoc', 'kenh', 'theodoi', 'kho', 'luu', 'ytuong', 'thuanh', 'hoi', 'caidat'] as const
export type Page = typeof PAGES[number]
/** Tên trong hai bảng này là tiếng Việt, chỗ hiện ra thì tra bằng trs (trang) và tr (nhóm cài đặt). */
export const PAGE_NAME: Record<Page, string> = { danhcho: 'Dành cho bạn', tim: 'Tìm ngách', hangcho: 'Danh sách chờ', tukhoa: 'Từ khóa', doben: 'Độ bền chủ đề', nuoc: 'So nước', kenh: 'Soi kênh', theodoi: 'Kênh theo dõi', kho: 'Tìm trong kho', luu: 'Ngách đã lưu', ytuong: 'Ý tưởng video', thuanh: 'Thử ảnh bìa', hoi: 'Chat với AI', caidat: 'Cài đặt' }
export const PART_NAME = { chung: 'Chung', veban: 'Về bạn', tim: 'Tìm kiếm', bao: 'Thông báo', key: 'API key', dulieu: 'Dữ liệu', chamdiem: 'Chấm điểm tự động', gioithieu: 'Giới thiệu' }
export type SettingsPart = keyof typeof PART_NAME
/** Người dùng tự giới thiệu để trợ lý trả lời hợp ý. how: muốn được trả lời thế nào. Dài hay ngắn thì AI tự chọn, hoặc theo lời dặn trong câu hỏi. read: cho trợ lý đọc ngách, ý tưởng và bài đang viết. */
export interface Me { name: string; about: string; how: string; read: boolean }
/** Câu dặn người dùng hay dùng ở trang Chat, gõ / để chọn. */
export interface Saying { name: string; text: string }
export const MAX_SAYINGS = 50
export const NOBODY: Me = { name: '', about: '', how: '', read: true }
export interface ScanOptions { countries: string[]; days: number; durations: Duration[]; order: Order }
/** Thế nào là kênh mới, nhỏ, view cao. null là không đặt mốc đó. */
export interface NewChannel { subs: number | null; views: number | null; months: number }
/** Báo của Windows. Trong giờ yên tĩnh thì giữ lại, hết giờ mới hiện. from, to là giờ trong ngày, có thể vắt qua nửa đêm. */
export interface Tell { goal: boolean; follow: boolean; niche: boolean; topic: boolean; queue: boolean; quiet: boolean; from: number; to: number }
/** Lựa chọn cá nhân trong Cài đặt. */
/** update: app tự kiểm tra và tải bản mới. script: kiểu xem kịch bản: đoạn văn, theo phút, hoặc bản gốc và bản dịch song song. motion: hiệu ứng chuyển động. lang: ngôn ngữ của app. tone: giọng kể chọn lần trước khi viết kịch bản. into: tiếng chọn lần trước khi dịch kịch bản của video, rỗng là theo ngôn ngữ của app. models: model đã chọn của từng AI. cat: con mèo hỗ trợ ở góc màn hình. asks: câu dặn mẫu của trang Chat. voice: cách nghe bản dịch bằng giọng AI. clock: đồng hồ trên thanh tiêu đề. scene: nền động. banter: mèo lâu lâu nói một câu vui. */
export interface Prefs { lang: Lang; scan: ScanOptions; fresh: NewChannel; start: Page; hidden: Page[]; tell: Tell; update: boolean; script: 'doan' | 'phut' | 'song'; ai: Ai; models: Record<Ai, string>; motion: boolean; cat: boolean; font: string; fontSize: number; tone: Tone; into: string; me: Me; asks: Saying[]; voice: Reading; clock: Clock; scene: Scene; banter: boolean; aim: Aim }
/** AI chọn được trong Cài đặt. Chọn cái nào thì mọi việc cần AI đều gọi đúng cái đó. Riêng link YouTube thì chỉ Gemini đọc được, xem linkModel. */
export const AIS = ['gemini', 'chatgpt', 'claude'] as const
export type Ai = typeof AIS[number]
export const AI_NAME: Record<Ai, string> = { gemini: 'Gemini', chatgpt: 'ChatGPT', claude: 'Claude' }
/** Nơi cấp key cho một việc nhờ tới AI. cloud: Google Cloud, chỉ dùng cho giọng đọc nên không nằm trong danh sách AI để chọn. */
export type Giver = Ai | 'cloud'
export const GIVER_NAME: Record<Giver, string> = { ...AI_NAME, cloud: 'Google Cloud' }
/** Bên tính tiền theo lượt dùng. Gemini có mức miễn phí nên không nằm ở đây. */
export const PAID: Partial<Record<Ai, string>> = { chatgpt: 'OpenAI', claude: 'Anthropic' }
/** AI sẽ làm việc: đúng AI đã chọn. Chưa có key của nó thì không có AI nào, app không tự sang AI khác. */
export const writer = (want: Ai, has: Record<Ai, boolean>): Ai | null => has[want] ? want : null
/** Model Gemini đọc link YouTube. Chọn AI khác thì app không tự gọi Gemini, trừ khi người dùng bấm nhờ riêng lần đó (byHand). */
export const linkModel = (p: Pick<Prefs, 'ai' | 'models'>, byHand = false): string | null => p.ai === 'gemini' || byHand ? p.models.gemini : null

export const DAYS: [number, string][] = [[7, '7 ngày'], [30, '30 ngày'], [90, '3 tháng'], [180, '6 tháng'], [365, '1 năm'], [1095, '3 năm']]
export const HOURS = Array.from({ length: 24 }, (_, i) => i)
export const MONTHS = [1, 3, 6, 12, 24, 36]
export const DEFAULTS: Prefs = {
  lang: 'vi',
  scan: { countries: ['US'], days: 30, durations: ['medium', 'long'], order: 'viewCount' }, fresh: { subs: 10_000, views: 50_000, months: 12 },
  start: 'danhcho', hidden: [], tell: { goal: true, follow: true, niche: true, topic: true, queue: true, quiet: false, from: 22, to: 7 }, update: true, script: 'doan', ai: 'gemini', models: DEFAULT_MODEL, motion: true, cat: true, font: '', fontSize: 14, tone: 'ke', into: '', me: NOBODY, asks: [], voice: READING, clock: CLOCK, scene: SCENE, banter: true, aim: AIM,
}
/** Đọc lựa chọn đã lưu, chỗ nào thiếu hoặc sai thì dùng mặc định. */
export function cleanPrefs(x: any): Prefs {
  const d = DEFAULTS, one = <T,>(v: unknown, list: readonly T[], or: T): T => list.includes(v as T) ? v as T : or, yes = (v: unknown, or: boolean) => typeof v === 'boolean' ? v : or, text = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : ''
  const num = (v: unknown, or: number | null) => v === null ? null : typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), 1e12) : or
  const some = <T,>(v: unknown, list: readonly T[], or: T[]): T[] => Array.isArray(v) ? list.filter(i => v.includes(i)) : or
  const start = one(x?.start, PAGES, d.start), durations = some(x?.scan?.durations, ['medium', 'long'] as Duration[], d.scan.durations), codes = COUNTRIES.map(c => c.code)
  const from = one(x?.tell?.from, HOURS, d.tell.from), to = one(x?.tell?.to, HOURS, d.tell.to)
  return {
    lang: one(x?.lang, Object.keys(LANG_NAME) as Lang[], d.lang),
    scan: { countries: Array.isArray(x?.scan?.countries) ? [...new Set<string>(x.scan.countries.filter((c: string) => codes.includes(c)))] : d.scan.countries, days: one(x?.scan?.days, DAYS.map(([n]) => n), d.scan.days),
      durations: durations.length ? durations : d.scan.durations, order: one(x?.scan?.order, ['viewCount', 'relevance', 'date'] as Order[], d.scan.order) },
    fresh: { subs: num(x?.fresh?.subs, d.fresh.subs), views: num(x?.fresh?.views, d.fresh.views), months: one(x?.fresh?.months, MONTHS, d.fresh.months) },
    // Trang mở đầu và Cài đặt luôn có trong menu, để không bao giờ mất đường quay lại.
    start, hidden: some(x?.hidden, PAGES, []).filter(p => p !== start && p !== 'caidat'),
    tell: { goal: yes(x?.tell?.goal, d.tell.goal), follow: yes(x?.tell?.follow, d.tell.follow), niche: yes(x?.tell?.niche, d.tell.niche), topic: yes(x?.tell?.topic, d.tell.topic), queue: yes(x?.tell?.queue, d.tell.queue), quiet: yes(x?.tell?.quiet, d.tell.quiet), from, to: to === from ? (from + 1) % 24 : to },
    update: yes(x?.update, d.update), script: one(x?.script, ['doan', 'phut', 'song'] as const, d.script), ai: one(x?.ai, AIS, d.ai), models: cleanModels(x?.models), motion: yes(x?.motion, d.motion), cat: yes(x?.cat, d.cat), font: fontOf(text(x?.font, 100)), fontSize: one(x?.fontSize, FONT_SIZES, d.fontSize), tone: one(x?.tone, Object.keys(TONES) as Tone[], d.tone), into: one(x?.into, ['', ...TONGUES] as string[], d.into),
    me: { name: text(x?.me?.name, 60), about: text(x?.me?.about, 2000), how: text(x?.me?.how, 1000), read: yes(x?.me?.read, d.me.read) },
    asks: (Array.isArray(x?.asks) ? x.asks : []).map((a: any): Saying => ({ name: text(a?.name, 60).trim(), text: text(a?.text, 4000).trim() })).filter((a: Saying) => a.name && a.text).slice(0, MAX_SAYINGS), voice: cleanReading(x?.voice),
    clock: { on: yes(x?.clock?.on, d.clock.on), zone: one(x?.clock?.zone, ['', ...ZONES.map(z => z.id)], d.clock.zone), h12: yes(x?.clock?.h12, d.clock.h12) }, scene: { kind: one(x?.scene?.kind, Object.keys(SCENES) as SceneKind[], d.scene.kind), level: one(x?.scene?.level, Object.keys(LEVELS) as Level[], d.scene.level) }, banter: yes(x?.banter, d.banter),
    aim: { what: one(x?.aim?.what, Object.keys(AIMS) as Aim['what'][], d.aim.what), n: Math.min(num(x?.aim?.n, d.aim.n) ?? 0, AIM_MAX), chain: yes(x?.aim?.chain, d.aim.chain) },
  }
}

const vn = (n: number) => n.toLocaleString(locale())
export function freshText(f: NewChannel, views: boolean): string {
  const s = [f.subs !== null && tr`sub đến ${vn(f.subs)}`, views && f.views !== null && tr`view từ ${vn(f.views)}`, tr`kênh tạo trong ${f.months} tháng qua`].filter(Boolean).join(', ')
  return s[0]!.toUpperCase() + s.slice(1)
}
/** Ngày cách đây n tháng, dạng YYYY-MM-DD. Tháng đó ngắn hơn thì lấy ngày cuối tháng. */
export function monthsAgo(n: number, now = Date.now()): string {
  const d = new Date(now), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n)
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10)
}

export const isQuiet = (t: Tell, hour: number) => t.quiet && (t.from < t.to ? hour >= t.from && hour < t.to : hour >= t.from || hour < t.to)
const total = (u: Unseen) => Object.values(u.niches).reduce((a, b) => a + b, 0)
/** Số video đáng xem ở những chỗ người dùng muốn được báo. null khi không có gì. */
export function newsText(u: Unseen, t: Pick<Tell, 'follow' | 'niche'> = { follow: true, niche: true }): string | null {
  const n = total(u), l = [t.follow && u.follow > 0 && tr`${vn(u.follow)} video chạm mốc ở Kênh theo dõi`, t.niche && n > 0 && tr`${vn(n)} video mới ở Ngách đã lưu`].filter(Boolean); return l.length ? l.join(', ') : null
}
/** Lần quét vừa rồi có thêm video mới không, để không báo lại mỗi ngày những video đã báo. */
export const hasNews = (old: Unseen, now: Unseen, t: Tell) => (t.follow && now.follow > old.follow) || (t.niche && total(now) > total(old))

export interface Box { x: number; y: number; width: number; height: number }
/** Phông mặc định của app. Không kèm trong bộ cài vì Apple không cho phát lại, máy nào không có thì app dùng Segoe UI của Windows. */
export const BASE_FONT = 'SF Pro Display'
/** Có nên đề xuất cài phông mặc định không. Máy Mac có sẵn phông này của hệ thống nên không hỏi; đã nhắc rồi hoặc đã tự chọn phông khác thì thôi. */
export const offerFont = (x: { font: string; has: boolean; mac: boolean; told: boolean }) => !x.font && !x.has && !x.mac && !x.told
const fontOf = (x: string) => { const f = x.replace(/["\\;{}\p{Cc}]/gu, '').trim(); return f === BASE_FONT ? '' : f }
/** Cỡ chữ tính theo px của chữ thường. 14 là mặc định; cỡ khác thì phóng cả cửa sổ theo cùng tỉ lệ, để nút và khoảng cách vừa với chữ. */
export const FONT_SIZES: number[] = [12, 13, 14, 15, 16, 17, 18]
export const zoomOf = (size: number) => size / 14
/** Cửa sổ nhỏ nhất. Bố cục được thử ở 900 × 600 với chữ 14, chữ lớn hơn thì cần rộng hơn bấy nhiêu, miễn là còn vừa màn hình. */
export const least = (size: number, area: { width: number; height: number }) => { const z = Math.max(1, zoomOf(size)); return { width: Math.max(900, Math.min(Math.round(900 * z), area.width)), height: Math.max(600, Math.min(Math.round(600 * z), area.height)) } }
/** Chỗ đặt cửa sổ lần trước. Màn hình cũ không còn thì chỉ giữ kích thước, để cửa sổ không nằm ngoài tầm nhìn. */
export function place(b: Partial<Box> | null, areas: Box[]): Partial<Box> & { width: number; height: number } {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v), size = (a: Box, w: number, h: number) => ({ width: Math.max(900, Math.min(Math.round(w), a.width)), height: Math.max(600, Math.min(Math.round(h), a.height)) })
  if (!b || !ok(b.width) || !ok(b.height)) return { width: 1320, height: 860 }
  const { x, y, width, height } = b, home = ok(x) && ok(y) ? areas.find(a => Math.min(x + width, a.x + a.width) - Math.max(x, a.x) >= 200 && y >= a.y - 10 && y <= a.y + a.height - 80) : undefined
  return home ? { x: Math.round(x!), y: Math.round(y!), ...size(home, width, height) } : areas[0] ? size(areas[0], width, height) : { width: 1320, height: 860 }
}
/** AI hoặc model nên thử khi cái đang chọn không dùng được vì why. Chỉ để đề xuất, người dùng bấm mới đổi. link: việc đọc link YouTube, chỉ Gemini làm được. */
export function instead(p: Pick<Prefs, 'ai' | 'models'>, has: Record<Ai, boolean>, why: Rest, link = false): { ai: Ai; model: Model }[] {
  const ai = link ? 'gemini' : p.ai, now = modelOf(ai, p.models[ai]), best = (a: Model, b: Model) => +(b.id === DEFAULT_MODEL[ai]) - +(a.id === DEFAULT_MODEL[ai])
  const same = MODELS[ai].filter(m => m.id !== now.id && (ai === 'gemini' && m.free ? why !== 'sai' && (why !== 'tien' || !now.free) : why === 'model' && m.id === DEFAULT_MODEL[ai])).sort(best) // Google tính lượt theo từng model, nên model khác có thể còn lượt
  return [...same.map(model => ({ ai, model })), ...AIS.filter(a => !link && a !== ai && has[a]).map(a => ({ ai: a, model: modelOf(a, p.models[a]) }))]
}
