import { COUNTRIES } from './places.ts'
import { AppError } from './types.ts'
import { rising, type Rise, type Site, type Top } from './rising.ts'
import { lang as mine, locale, tr } from './lang.ts'

/** Lượt đọc bài Wikipedia: số mở của Wikimedia nên app được phép tính toán. Không trộn với số của YouTube. */
export interface Topic { lang: string; title: string; about: string }
/** Tên một bài, dùng để gợi ý khi gõ. was: tên khác của bài, khi chữ đang gõ khớp với tên đó. */
export interface Title { title: string; about: string; was?: string }
/** Một tháng: 'YYYY-MM' và số lượt người đọc. */
export type Month = [string, number]
/** Một bài tra ở Wikidata. names, about: theo tiếng, chỉ có vi và en. at: tên bài ở từng thứ tiếng app hỗ trợ. */
export interface Known { title: string; names: Record<string, string>; about: Record<string, string>; at: Record<string, string> }

const NAMES: Record<string, string> = { en: 'Tiếng Anh', vi: 'Tiếng Việt', de: 'Tiếng Đức', fr: 'Tiếng Pháp', es: 'Tiếng Tây Ban Nha', pt: 'Tiếng Bồ Đào Nha', it: 'Tiếng Ý', nl: 'Tiếng Hà Lan', sv: 'Tiếng Thụy Điển', no: 'Tiếng Na Uy', da: 'Tiếng Đan Mạch', pl: 'Tiếng Ba Lan', ja: 'Tiếng Nhật', ko: 'Tiếng Hàn', zh: 'Tiếng Trung', hi: 'Tiếng Hindi', id: 'Tiếng Indonesia', th: 'Tiếng Thái', tr: 'Tiếng Thổ Nhĩ Kỳ', ar: 'Tiếng Ả Rập' }
export const LANGS = Object.keys(NAMES)
export const langName = (l: string) => tr(NAMES[l] ?? l)
/** Tên ngôn ngữ khi đứng giữa câu: tiếng Anh thì vẫn viết hoa. */
export const langIn = (l: string) => mine() === 'vi' ? langName(l).replace(/^./, c => c.toLowerCase()) : langName(l)
/** Ngôn ngữ Wikipedia của một nước trong danh sách. */
export const wikiLang = (country: string) => { const l = COUNTRIES.find(c => c.code === country)?.lang ?? 'en'; return l === 'zh-Hant' ? 'zh' : l }
export const articleUrl = (t: Pick<Topic, 'lang' | 'title'>) => `https://${t.lang}.wikipedia.org/wiki/${encodeURIComponent(t.title.replace(/ /g, '_'))}`

const FIRST = '2015-07' // Wikimedia chỉ có số từ tháng này
export const step = (m: string, n: number) => { const [y, x] = m.split('-').map(Number), t = y! * 12 + x! - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}` }
/** Ngày đầu và ngày cuối của một tháng. */
export const monthSpan = (m: string): [string, string] => [`${m}-01`, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10)]
/** Tháng gần nhất đã trọn, theo giờ UTC như Wikimedia. Hai ngày đầu tháng số tháng trước có thể chưa xong. */
export const lastMonth = (now: number) => step(new Date(now - 2 * 86_400_000).toISOString().slice(0, 7), -1)

const AGENT = 'CreatorManager (desktop app)'
export class Wiki {
  private http: typeof fetch; private rest: (ms: number) => Promise<void>; private line: Promise<unknown> = Promise.resolve()
  constructor(http: typeof fetch, rest: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))) { this.http = http; this.rest = rest }

  /** Wikimedia chỉ cho vài lượt mỗi phút nên app gọi lần lượt, và khi bị báo quá nhanh thì đợi đúng số giây họ yêu cầu. */
  private get(url: string): Promise<any> {
    const job = async () => {
      for (let tries = 0; ; tries++) {
        let res: Response
        try { res = await this.http(url, { headers: { 'User-Agent': AGENT, 'Api-User-Agent': AGENT }, signal: AbortSignal.timeout(20_000) }) }
        catch { throw new AppError('network', tr('Không kết nối được tới Wikipedia. Kiểm tra mạng rồi thử lại.')) }
        if (res.status === 404) return null
        if (res.status === 429 && tries < 2) { const s = Number(res.headers.get('retry-after')); await this.rest((Number.isFinite(s) && s > 0 ? Math.min(s, 90) : 30) * 1000 + 500); continue }
        if (res.status === 429) throw new AppError('slow', tr('Wikipedia đang giới hạn lượt lấy số. Đợi vài phút rồi thử lại.'))
        const body: any = await res.json().catch(() => null)
        if (!res.ok || !body || body.error) throw new AppError('other', tr('Wikipedia đang trục trặc. Thử lại sau ít phút.'))
        return body
      }
    }
    const mine = this.line.then(job, job); this.line = mine.catch(() => {}); return mine
  }
  private query(lang: string, p: Record<string, string>) {
    if (!LANGS.includes(lang)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.'))
    return this.get(`https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...p })}`)
  }
  /** Các bài khớp với chữ người dùng gõ, bỏ trang định hướng. */
  async search(text: string, lang: string): Promise<Topic[]> {
    const q = text.replace(/\s+/g, ' ').trim().slice(0, 200); if (!q) throw new AppError('input', tr('Nhập chủ đề cần xem.'))
    const r = await this.query(lang, { generator: 'search', gsrsearch: q, gsrlimit: '8', prop: 'description|pageprops', ppprop: 'disambiguation' })
    return ((r?.query?.pages ?? []) as any[]).filter(p => p.pageprops?.disambiguation === undefined).sort((a, b) => a.index - b.index).slice(0, 6)
      .map(p => ({ lang, title: String(p.title), about: String(p.description ?? '') }))
  }
  private hush = 0
  /** Tên các bài bắt đầu bằng chữ đang gõ. Gõ tới đâu hỏi tới đó nên không xếp hàng, không đợi. null là hỏng hoặc đang bị chặn: thiếu gợi ý thì vẫn gõ được nên không báo lỗi. */
  async titles(text: string, lang: string, now = Date.now()): Promise<Title[] | null> {
    const q = text.replace(/\s+/g, ' ').trim().slice(0, 100); if (!q || !LANGS.includes(lang) || now < this.hush) return null
    try {
      const res = await this.http(`https://${lang}.wikipedia.org/w/rest.php/v1/search/title?${new URLSearchParams({ q, limit: '8' })}`, { headers: { 'User-Agent': AGENT, 'Api-User-Agent': AGENT }, signal: AbortSignal.timeout(5_000) })
      if (res.status === 429) { const s = Number(res.headers.get('retry-after')); this.hush = now + (Number.isFinite(s) && s > 0 ? s : 60) * 1000 }
      if (!res.ok) return null
      return ((await res.json() as any)?.pages as any[]).map(p => ({ title: String(p.title), about: String(p.description ?? ''), ...(p.matched_title && { was: String(p.matched_title) }) }))
    } catch { return null }
  }
  /** Bài cùng chủ đề ở các ngôn ngữ app hỗ trợ, gồm cả bài gốc. */
  async others(t: Topic): Promise<Topic[]> {
    const r = await this.query(t.lang, { titles: t.title, prop: 'langlinks', lllimit: '500', redirects: '1' })
    const links = ((r?.query?.pages?.[0]?.langlinks ?? []) as any[]).map(l => ({ lang: l.lang === 'nb' ? 'no' : String(l.lang), title: String(l.title), about: '' }))
    const by = new Map([...links, t].filter(x => LANGS.includes(x.lang)).map(x => [x.lang, x]))
    return LANGS.flatMap(l => by.get(l) ?? [])
  }
  /**
   * Các nhánh nhỏ quanh một chủ đề. Chỗ tìm bài liên quan của Wikipedia tiếng Anh chuẩn hơn hẳn các tiếng khác, nên app tìm ở đó rồi lấy tên bài ở tiếng đang xem.
   * lang của kết quả khác lang đã hỏi nghĩa là tiếng đó có quá ít bài gần nghĩa, nên đây là các bài tiếng Anh.
   */
  async related(t: Topic): Promise<{ list: Topic[]; lang: string }> {
    const en = t.lang === 'en' ? t.title : (await this.query(t.lang, { titles: t.title, prop: 'langlinks', lllang: 'en', redirects: '1' }))?.query?.pages?.[0]?.langlinks?.[0]?.title as string | undefined
    const near = async (lang: string, title: string, into?: string): Promise<{ page: Topic; mine?: string }[]> => {
      const r = await this.query(lang, { generator: 'search', gsrsearch: `morelike:${title}`, gsrlimit: '30', gsrnamespace: '0', prop: `description|pageprops${into ? '|langlinks' : ''}`, ppprop: 'disambiguation', ...(into && { lllang: into, lllimit: 'max' }) })
      return ((r?.query?.pages ?? []) as any[]).filter(p => p.pageprops?.disambiguation === undefined && p.title !== title).sort((a, b) => a.index - b.index).map(p => ({ page: { lang, title: String(p.title), about: String(p.description ?? '') }, mine: p.langlinks?.[0]?.title }))
    }
    if (!en) return { list: (await near(t.lang, t.title)).map(x => x.page).slice(0, 12), lang: t.lang }
    const all = await near('en', en, t.lang === 'en' ? undefined : t.lang), own = t.lang === 'en' ? [] : all.flatMap(x => x.mine && x.mine !== t.title ? [{ lang: t.lang, title: String(x.mine), about: '' }] : [])
    return own.length >= 5 ? { list: own.slice(0, 12), lang: t.lang } : { list: all.map(x => x.page).slice(0, 12), lang: 'en' }
  }
  /** Lượt đọc từng ngày. Số của hai ngày gần nhất thường chưa có nên không hỏi. */
  async days(t: Pick<Topic, 'lang' | 'title'>, from: string, to: string, now: number): Promise<Month[]> {
    if (!LANGS.includes(t.lang)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.'))
    const DAY = 86_400_000, end = Math.min(Date.parse(to), Date.parse(new Date(now - 2 * DAY + 1).toISOString().slice(0, 10))), flat = (ms: number) => new Date(ms).toISOString().slice(0, 10).replaceAll('-', '')
    if (![from, to].every(d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)))) throw new AppError('input', tr('Ngày cần xem không đúng.'))
    if (end < Date.parse(from)) return []
    const r = await this.get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${t.lang}.wikipedia/all-access/user/${encodeURIComponent(t.title.replace(/ /g, '_'))}/daily/${flat(Date.parse(from))}/${flat(end)}`)
    const got = new Map<string, number>(((r?.items ?? []) as any[]).map(i => [String(i.timestamp).slice(0, 8), Number(i.views) || 0])), out: Month[] = []
    for (let d = Date.parse(from); d <= end; d += DAY) out.push([new Date(d).toISOString().slice(0, 10), got.get(flat(d)) ?? 0]); return out
  }
  /** Các chủ đề đang lên ở một ngôn ngữ trong tháng vừa qua, kèm một dòng giải thích từng bài. */
  async rising(lang: string, now: number): Promise<{ month: string; list: (Rise & { about: string })[] }> {
    const { month, list } = await this.lifts(lang, now, 30); if (!list.length) return { month, list: [] }
    const said = await this.query(lang, { titles: list.map(r => r.title).join('|'), prop: 'description' }).catch(() => null), about = new Map<string, string>(((said?.query?.pages ?? []) as any[]).map(p => [String(p.title), String(p.description ?? '')]))
    return { month, list: list.map(r => ({ ...r, about: about.get(r.title) ?? '' })) }
  }
  /** Như trên nhưng chưa kèm lời giải thích, lấy được danh sách dài để còn lọc. */
  async lifts(lang: string, now: number, most: number): Promise<{ month: string; list: Rise[] }> {
    const month = lastMonth(now), top = async (m: string): Promise<Top[]> => ((await this.get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${m.replace('-', '/')}/all-days`))?.items?.[0]?.articles ?? []).map((a: any): Top => [String(a.article), Number(a.views) || 0])
    const info = (await this.query(lang, { meta: 'siteinfo', siprop: 'general|namespaces' }))?.query, site: Site = { main: String(info?.general?.mainpage ?? ''), spaces: Object.values(info?.namespaces ?? {}).flatMap((n: any) => [n.name, n.canonical]).filter(Boolean) }
    return { month, list: rising(await top(month), await top(step(month, -1)), await top(step(month, -12)), site, most) }
  }
  /** Tên thật của từng bài: theo trang chuyển hướng và cách viết hoa của Wikipedia. Tên không có bài thì bỏ. */
  async real(lang: string, titles: string[]): Promise<Record<string, string>> {
    if (!titles.length) return {}; const r = (await this.query(lang, { titles: titles.slice(0, 50).join('|'), redirects: '1' }))?.query, hop = new Map<string, string>([...r?.normalized ?? [], ...r?.redirects ?? []].map((x: any) => [String(x.from), String(x.to)])), have = new Set(((r?.pages ?? []) as any[]).filter(p => !p.missing && !p.invalid).map(p => String(p.title)))
    return Object.fromEntries(titles.flatMap(t => { let at = t; for (let n = 0; n < 4 && hop.has(at); n++) at = hop.get(at)!; return have.has(at) ? [[t, at]] : [] }))
  }
  /** Tra nhiều bài một lượt ở Wikidata: tên và lời giải thích tiếng Việt, tiếng Anh, cùng tên bài ở các thứ tiếng khác. Bài không có thì bỏ. */
  async known(lang: string, titles: string[]): Promise<Known[]> {
    if (!LANGS.includes(lang)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.')); const out: Known[] = [], said = (x: any): Record<string, string> => Object.fromEntries(Object.entries(x ?? {}).map(([l, v]: [string, any]) => [l, String(v.value)]))
    for (let i = 0; i < titles.length; i += 50) {
      const r = await this.get(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', sites: `${lang}wiki`, titles: titles.slice(i, i + 50).join('|'), props: 'labels|descriptions|sitelinks', languages: 'vi|en', sitefilter: LANGS.map(l => `${l}wiki`).join('|'), format: 'json', formatversion: '2' })}`)
      for (const e of Object.values(r?.entities ?? {}) as any[]) { const at = Object.fromEntries(LANGS.flatMap(l => { const t = e.sitelinks?.[`${l}wiki`]?.title; return t ? [[l, String(t)]] : [] })); if (at[lang]) out.push({ title: at[lang], names: said(e.labels), about: said(e.descriptions), at }) }
    }
    return out
  }
  private async series(path: string, now: number): Promise<Month[]> {
    const last = lastMonth(now), day = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5), 0)).getUTCDate()
    const r = await this.get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/${path}/monthly/${FIRST.replace('-', '')}0100/${last.replace('-', '')}${day}00`)
    const got = new Map<string, number>(((r?.items ?? []) as any[]).map(i => [`${String(i.timestamp).slice(0, 4)}-${String(i.timestamp).slice(4, 6)}`, Number(i.views) || 0]))
    const first = [...got.keys()].sort()[0]; if (!first) return []
    const out: Month[] = []; for (let m = first; m <= last; m = step(m, 1)) out.push([m, got.get(m) ?? 0])
    if (!got.get(last) && (out.at(-2)?.[1] ?? 0) >= 10) out.pop() // Wikimedia chưa tính xong tháng vừa qua, không phải là không ai đọc
    return out
  }
  /** Tổng lượt đọc của cả Wikipedia một ngôn ngữ, để biết chủ đề giảm hay cả Wikipedia cùng giảm. */
  total(lang: string, now: number): Promise<Month[]> {
    if (!LANGS.includes(lang)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.'))
    return this.series(`aggregate/${lang}.wikipedia.org/all-access/user`, now)
  }
  /** Lượt đọc từng tháng của một bài, tới hết tháng vừa qua. Bài từng đổi tên thì cộng cả số nằm ở tên cũ. */
  async months(t: Pick<Topic, 'lang' | 'title'>, now: number): Promise<{ list: Month[]; old: string[] }> {
    if (!LANGS.includes(t.lang)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.'))
    const one = (title: string) => this.series(`per-article/${t.lang}.wikipedia.org/all-access/user/${encodeURIComponent(title.replace(/ /g, '_'))}`, now)
    let list = await one(t.title); const old: string[] = []
    while (old.length < 2) {
      const at = leap(list.map(m => m[1])); if (at < 0) break
      const was = await this.oldName(t, list[at]![0], [t.title, ...old]); if (!was) break
      old.push(was); const add = new Map(await one(was)), by = new Map(list)
      for (const [m, v] of add) by.set(m, (by.get(m) ?? 0) + v)
      list = [...by].sort((a, b) => a[0].localeCompare(b[0]))
    }
    return { list, old }
  }
  /** Lịch sử bài ghi mỗi lần đổi tên dạng "[[tên cũ]] ... [[tên mới]]", ở mọi ngôn ngữ. */
  private async oldName(t: Pick<Topic, 'lang' | 'title'>, month: string, known: string[]): Promise<string | null> {
    const r = await this.query(t.lang, { titles: t.title, redirects: '1', prop: 'revisions', rvprop: 'comment|timestamp', rvlimit: '500', rvdir: 'older', rvstart: `${step(month, 2)}-01T00:00:00Z`, rvend: `${step(month, -1)}-01T00:00:00Z` })
    for (const v of (r?.query?.pages?.[0]?.revisions ?? []) as any[]) {
      const [from, to] = [...String(v.comment ?? '').matchAll(/\[\[:?([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map(m => m[1]!.replace(/_/g, ' ').trim())
      if (from && to && known.includes(to) && !known.includes(from) && !/^[^:]{2,20}:\S/.test(from)) return from
    }
    return null
  }
}
/** Chỗ số nhảy từ gần như không có lên hẳn: dấu hiệu bài mới đổi tên. */
function leap(v: number[]): number {
  for (let i = 2; i < v.length; i++) { const next = Math.max(v[i]!, v[i + 1] ?? 0), before = mid(v.slice(Math.max(0, i - 12), i)); if (next >= 100 && before < next * 0.05 && v[i]! > before * 3) return i }
  return -1
}

export type Kind = 'ben' | 'tang' | 'giam' | 'mua' | 'bung' | 'dangbung' | 'it' | 'moi'
export interface Reading { kind: Kind; label: string; why: string
  /** Trung bình mỗi tháng của 12 tháng gần nhất. */
  recent: number
  /** Tháng trong năm (1 đến 12) luôn cao hơn hẳn, nếu có. */
  season: number[]
  /** Tháng bắt đầu xét, nếu app đã bỏ phần trước đó. */
  from: string | null }
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const avg = (a: number[]) => a.length ? sum(a) / a.length : 0
export const mid = (a: number[]) => { const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[n]! : (s[n - 1]! + s[n]!) / 2 }
const vn = (v: number) => Math.round(v).toLocaleString(locale()), pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`
export const monthText = (m: string) => mine() === 'vi' ? `tháng ${+m.slice(5)}/${m.slice(0, 4)}` : new Date(`${m}-15T00:00:00Z`).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
/** Tên các tháng trong năm, nối bằng dấu phẩy: "6, 12" hoặc "June, December". */
export const monthNames = (l: number[]) => l.map(m => mine() === 'vi' ? m : new Date(Date.UTC(2020, m - 1, 15)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' })).join(', ')

/** Đổi tên bài thì số cũ nằm ở tên cũ: chuỗi gần như bằng 0 rồi nhảy hẳn lên và giữ nguyên. Trả về vị trí bắt đầu số thật. */
function renamed(v: number[]): number {
  for (let i = 3; i + 12 <= v.length; i++) {
    const before = mid(v.slice(0, i)), after = v.slice(i, i + 12), level = mid(after)
    if (level >= 100 && before < level * 0.05 && v[i - 1]! < level * 0.5 && v[i]! >= level * 0.4 && mid(after.slice(6)) >= mid(after.slice(0, 6)) * 0.5 && mid(after.slice(6)) <= mid(after.slice(0, 6)) * 2) return i
  }
  return 0
}
/** Nhận xét bằng quy tắc cố định, chỉ dựa trên lượt đọc Wikipedia. total: lượt đọc của cả Wikipedia, để bỏ phần tăng giảm chung. */
export function read(all: Month[], total: Month[] = []): Reading {
  const cut = renamed(all.map(m => m[1])), list = all.slice(cut), v = list.map(m => m[1]), recent = avg(v.slice(-12)), from = cut ? list[0]![0] : null
  const out = (kind: Kind, label: string, why: string, season: number[] = []): Reading => ({ kind, label, why, recent, season, from })
  if (v.length < 24) return out('moi', tr('Chưa đủ dữ liệu'), tr`Mới có số của ${v.length} tháng. Cần ít nhất 24 tháng để nhận xét.`)
  if (Math.max(recent, avg(v)) < 200) return out('it', tr('Ít người đọc'), tr`Trung bình chỉ ${vn(recent)} lượt mỗi tháng, quá ít để nhận xét. Xem thêm ngôn ngữ khác hoặc chủ đề rộng hơn.`)
  // Bùng một lần: một quãng 6 tháng chiếm phần lớn tổng lượt đọc, và nay chỉ còn một phần nhỏ của quãng đó.
  let peak = 0, at = 0; for (let i = 0; i + 6 <= v.length; i++) { const s = sum(v.slice(i, i + 6)); if (s > peak) { peak = s; at = i } }
  const top = list[at + v.slice(at, at + 6).indexOf(Math.max(...v.slice(at, at + 6)))]!
  if (at + 6 <= v.length - 6 && peak / 6 > recent * 5 && peak / sum(v) > 0.3) return out('bung', tr('Bùng lên rồi tắt'), tr`Đông nhất vào ${monthText(top[0])} với ${vn(top[1])} lượt. Nay còn khoảng ${vn(recent)} lượt mỗi tháng.`)
  // Từ đây so theo phần của chủ đề trong tổng lượt đọc, vì lượt đọc của cả Wikipedia cũng lên xuống.
  const all12 = new Map(total), known = list.every(([m]) => (all12.get(m) ?? 0) > 0), w = known ? list.map(([m, x]) => x / all12.get(m)!) : v
  // Theo mùa: cùng một tháng cao hơn hẳn mức giữa của 12 tháng quanh nó, ở gần như mọi năm.
  const season: number[] = []
  for (let m = 1; m <= 12; m++) {
    const r: number[] = []; list.forEach(([k], i) => { if (+k.slice(5) !== m) return; const near = mid(w.slice(Math.max(0, i - 6), i + 7)); if (near) r.push(w[i]! / near) })
    if (r.length >= 3 && r.filter(x => x >= 1.5).length >= Math.ceil(r.length * 0.75)) season.push(m)
  }
  const now = mid(w.slice(-12)), old = mid(w.slice(-48, -12)), change = old ? now / old - 1 : 0, long = mid(w), hot = avg(w.slice(-3)), calm = mid(w.slice(-27, -3))
  const trend = change > 2 ? tr('cao hơn gấp nhiều lần so với 3 năm trước đó') : change > 0.3 ? tr`cao hơn ${pct(change)} so với 3 năm trước đó` : change < -0.3 ? tr`thấp hơn ${pct(change)} so với 3 năm trước đó` : tr('gần bằng 3 năm trước đó')
  const base = known ? tr`12 tháng qua trung bình ${vn(recent)} lượt mỗi tháng, ${trend} (đã trừ phần tăng giảm chung của cả Wikipedia).` : tr`12 tháng qua trung bình ${vn(recent)} lượt mỗi tháng, ${trend}.`
  if (season.length && season.length <= 4) return out('mua', tr('Theo mùa'), tr`Năm nào cũng tăng vào tháng ${monthNames(season)}. ${base}`, season)
  if (calm && hot > calm * 3) return out('dangbung', tr('Đang bùng lên'), tr`3 tháng qua cao gấp ${Math.round(hot / calm)} lần mức thường thấy. Chưa biết có giữ được không, nên xem lại sau vài tháng.`)
  if (change > 0.3) return out('tang', tr('Đang tăng'), base)
  if (change < -0.3) return out('giam', tr('Đang giảm'), base)
  if (now < long * 0.5) return out('giam', tr('Đang giảm'), tr`${base} Nhưng chưa bằng một nửa mức thường thấy từ ${monthText(list[0]![0])}.`)
  const years = Math.floor(v.length / 12)
  return years < 5 ? out('ben', tr('Đều, nhưng còn mới'), tr`${base} Mới có số của ${years} năm.`) : out('ben', tr('Bền'), tr`${base} Có người đọc đều qua ${years} năm.`)
}
/** Trung bình mỗi tháng của từng năm. Năm chưa đủ tháng vẫn tính theo số tháng đã có. */
export const yearly = (list: Month[]) => { const m = new Map<string, number[]>(); for (const [k, v] of list) { const y = k.slice(0, 4); m.set(y, [...m.get(y) ?? [], v]) } return [...m].map(([year, v]) => ({ year, avg: Math.round(avg(v)), months: v.length })).reverse() }
