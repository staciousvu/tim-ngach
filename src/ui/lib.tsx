import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ANY, countryName } from '../core/places.ts'
import { modelOf } from '../core/models.ts'
import { type Ai, AI_NAME, type Giver, PAGE_NAME, PAID, type Page, PART_NAME, type Prefs, type SettingsPart, writer } from '../core/prefs.ts'
import type { Notes } from '../core/channel.ts'
import type { Line } from '../core/script.ts'
import type { Ref } from '../core/typing.ts'
import type { ItemKind, Query, QueueStatus, Rest, Row, Unseen, Video } from '../core/types.ts'
import type { Down } from '../core/choice.ts'
import type { Moved, Resting } from '../core/spare.ts'
import type { UpdateStatus } from '../core/update.ts'
import { useModal } from './motion.ts'
import type { PitchReq } from './Pitch.tsx'
import { dayText, dayTime, lang, locale, tr } from '../core/lang.ts'

/** Một key AI đã lưu, theo thứ tự dùng. tail: bốn ký tự cuối để nhận ra key. rest: đang nghỉ vì sao, null là dùng được. */
export interface KeyState { tail: string; rest: Resting | null }
export interface Boot { sample: boolean; hasClaude: boolean; hasGemini: boolean; hasChatgpt: boolean; hasCloud: boolean; cloud: { used: number; free: number }; keys: Record<Giver, KeyState[]>; down: Down; agreed: boolean; background: boolean; askedBackground: boolean; theme: string; version: string; saveDir: string | null; prefs: Prefs }
declare global { interface Window { api: { call(name: string, ...a: unknown[]): Promise<any>; onChanged(f: (m: string | null) => void): void; onUpdate(f: (s: UpdateStatus) => void): void; onKey(f: (m: Moved | null) => void): void; onQueue(f: () => void): void; onScript(f: (video: string, lines: Line[]) => void): void; onAi(f: (id: string, part: any) => void): () => void; onLeavePlayer(f: () => void): void; onGo(f: (p: Page) => void): void } } }
/** Câu báo lỗi nào là tại key hay model thì nhớ loại lỗi, để chỗ hiện câu đó kèm được nút đổi model (Swap.tsx). Các trang chỉ giữ câu chữ. */
const troubles = new Map<string, Rest>()
export const trouble = (message: string) => troubles.get(message)
export const failed = (message: string, rest?: Rest): Error => { if (rest) troubles.set(message, rest); return new Error(message) }
/** Nghe app vừa làm xong việc gì, để con mèo có chuyện mà nói. */
type Ear = (name: string, args: unknown[], got: unknown) => void
const ears = new Set<Ear>()
export const listen = (f: Ear) => { ears.add(f); return () => void ears.delete(f) }
export async function call<T = void>(name: string, ...a: unknown[]): Promise<T> {
  const r = await window.api.call(name, ...a); if (r.ok) for (const f of ears) f(name, a, r.data)
  if (!r.ok) throw failed(r.message, r.rest)
  return r.data as T
}
/** Nhờ AI một việc và nhận phần đã viết trong lúc chờ. id phải khớp với bên xử lý. */
export async function callLive<T, P>(id: string, show: (part: P) => void, name: string, ...a: unknown[]): Promise<T> {
  const off = window.api.onAi((i, part) => { if (i === id) show(part) }); try { return await call<T>(name, ...a) } finally { off() }
}
export type { Page, SettingsPart }
/** Số tiền nhỏ nhất app ghi ra là 0,01. */
export const money = (n: number) => `${Math.max(n, 0.01).toLocaleString(locale(), { maximumFractionDigits: 2 })} USD`
/** Cỡ tệp cho dễ đọc. */
export const weight = (n: number) => n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000)).toLocaleString(locale())} KB` : `${(n / 1_000_000).toLocaleString(locale(), { maximumFractionDigits: 1 })} MB`
export type KeyKind = 'youtube' | Giver
const group = (title: string, ...pages: Page[]) => ({ title, items: pages.map((p): [Page, string] => [p, PAGE_NAME[p]]) })
/** Các trang trong menu. Nhóm không tên nằm ở đáy, cửa sổ nhỏ cũng luôn thấy. Tên là tiếng Việt, chỗ hiện ra thì tra bằng trs. */
export const NAV = [group('Khám phá', 'danhcho', 'tim', 'hangcho', 'tukhoa', 'doben', 'nuoc', 'kenh', 'theodoi', 'kho'), group('Quản lý', 'luu', 'ytuong', 'thuanh'), group('', 'hoi', 'caidat')]
/** Các nhóm trong Cài đặt. */
export const PARTS = ([['chung', 'caidat'], ['veban', 'toi'], ['tim', 'tim'], ['bao', 'bao'], ['key', 'chiakhoa'], ['dulieu', 'save'], ['chamdiem', 'khoa'], ['gioithieu', 'info']] as const).map(([k, icon]): [SettingsPart, string, IconName] => [k, PART_NAME[k], icon])
/** Việc con mèo mời làm, kèm theo câu nó nói. */
export interface Offer { icon: IconName; text: string; run(): void }
/** film: mở thẳng video. from: giây bắt đầu xem. similar: thay cách mở Video tương tự. */
export interface ViewOptions { film?: boolean; from?: number; similar?(v: Video): void }
export interface Item { kind: ItemKind; ref: string; title: string }
export interface AppCtx {
  boot: Boot; setBoot(b: Boot): void; reload(data?: unknown): void; go(p: Page, part?: SettingsPart, key?: KeyKind): void; toast(m: string, bad?: boolean): void
  /** Báo một việc vừa làm, kèm nút Hoàn tác. id: mã mà lệnh đó trả về, 0 thì không có nút. done: câu báo khi đã hoàn tác, after: việc làm thêm lúc đó. */
  undo(m: string, id: number, done: string, after?: () => unknown): void
  /** Con mèo ở góc nói một câu ngắn về việc app vừa làm xong, vài giây thì thôi. Tắt mèo trong Cài đặt thì không có. */
  /** Câu rỗng: thôi nói câu đang hiện. */
  mew(m: string, act?: Offer): void
  /** Chạy một việc, hiện lỗi cho người dùng nếu hỏng. */
  run<T>(f: () => Promise<T>): Promise<T | undefined>
  /** Mở hộp Lưu vào ngách cho một hay nhiều mục cùng loại. saved: việc làm thêm khi đã lưu xong. */
  save(x: Item | Item[], q?: Query | null, saved?: () => void): void
  /** Đang nằm ở những ngách nào, khóa dạng video:mã hoặc channel:mã. seen: các video bạn đã mở xem. */
  saved: Record<string, string[]>; seen: ReadonlySet<string>; see(video: string, on?: boolean): void
  /** Mở một link ở trình duyệt. Link video thì tính luôn là đã xem. */
  web(href: string): void
  /** Mốc view và lý do theo dõi bạn ghi cho từng kênh, khóa là mã kênh. */
  notes: Notes; setNotes(n: Notes): void
  follows: string[]; setFollows(l: string[]): void; follow(id: string, title: string): void
  comments(v: Pick<Video, 'id' | 'title'>): void
  /** Mở hộp Kịch bản của một video, chưa có mà đang chọn Gemini thì nhờ lấy ngay. */
  script(v: Video): void
  /** Mở trang Chat với AI, câu hỏi điền sẵn trong ô, người dùng tự bấm gửi. ref: mục được nhắc bằng @ trong câu. */
  ask(text: string, ref?: Ref): void
  openNiche(id: number): void; openChannel(id: string): void; /** small: lọc sẵn kênh mới, nhỏ, view cao. */ openQuery(q: Query, old?: boolean, small?: boolean): void
  /** Mở hộp Chưa biết làm gì ở Tìm ngách. */
  spark(): void
  /** Mở hộp Lưu thành ý tưởng, một hay nhiều video làm mẫu. */
  idea(v: Pick<Video, 'id' | 'title'> | Pick<Video, 'id' | 'title'>[], saved?: () => void): void; openIdea(id: number): void
  /** Mở trang Viết kịch bản của một ý tưởng, đè lên trang đang xem. */
  write(idea: number): void
  /** Mở hộp gợi ý 10 video cho một chủ đề. */
  pitch(o: PitchReq): void
  /** Mở trang Video tương tự đè lên trang đang xem. country rỗng: mọi nước. covered: trang đó hoặc trang Viết kịch bản đang mở. */
  similar(v: Video, country: string): void; covered: boolean
  /** Xem ảnh bìa cỡ lớn hoặc xem video ngay trong app. rows: danh sách đang hiện, để chuyển sang mục trước và sau. */
  cover(r: Row, rows?: Row[], o?: ViewOptions): void
  /** Mở Độ bền chủ đề với một chủ đề, mở Thử ảnh bìa với một tiêu đề. */
  topic(text: string): void; /** title rỗng: giữ tiêu đề đang có. beside: các video muốn đặt cạnh. */ tryThumb(title: string, beside?: Row[]): void
  /** Mở So nước và so các nước cho một chủ đề. */
  lands(text: string): void
  /** Danh sách chờ quét. enqueue trả về true nếu thêm được. */
  queue: QueueStatus | null; enqueue(list: Query[]): Promise<boolean>
  /** Số video mới chưa xem. Đọc lại sau khi người dùng vừa xem. */
  unseen: Unseen; readUnseen(): void
  /** Mở hộp Báo lỗi hoặc góp ý. */
  report(): void
  /** Bản app mới. askUpdate: hỏi rồi cài. */
  update: UpdateStatus | null; askUpdate(): void
  /** Điền từ khóa vào ô tìm mà chưa quét, để người dùng xem lại nước và khoảng ngày. country rỗng: giữ các nước đang chọn; ANY: mọi nước. */
  fillSearch(term: string, country: string): void; changed: number
}
export const Ctx = createContext<AppCtx>(null!)
export const useApp = () => useContext(Ctx)
/** AI đang làm việc cho app. who: null khi chưa có key nào. fee: câu báo ai tính tiền, rỗng khi không tính. want: AI cần thêm key khi chưa có. */
export function useAi() {
  const b = useApp().boot, who = writer(b.prefs.ai, { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }), payee = who && PAID[who]
  return { who, name: who && AI_NAME[who], payee, fee: payee ? tr` ${payee} tính phí theo lượt dùng.` : '', want: b.prefs.ai, model: modelOf(b.prefs.ai, b.prefs.models[b.prefs.ai]) }
}
/** Biểu tượng có sẵn trong Windows (Segoe Fluent Icons; Windows 10 dùng Segoe MDL2 Assets). Tên trùng với trang là hình của trang đó trong menu, mỗi trang một hình riêng. */
const ICONS = { keo: 0xe76f, loa: 0xe767, giong: 0xe720, truoc: 0xe892, sau: 0xe893, loi: 0xebe8, hoi: 0xe8f2, toi: 0xe77b, ghim: 0xe723, gui: 0xe724, dung: 0xe71a, doi: 0xe8ab, hoantac: 0xe7a7, mat: 0xe890, bao: 0xe91c, lichsu: 0xe81c, sua: 0xe70f, ngonngu: 0xe775, hieuung: 0xe945, phong: 0xe8d2, cochu: 0xe8e9, ai: 0xe99a, chiakhoa: 0xe8d7, nguon: 0xe7e8, mau: 0xe790, nguoi: 0xe716, co: 0xe7c1, yen: 0xe708, gio: 0xe823, phim: 0xe714, khien: 0xea18, dinh: 0xe718, bodinh: 0xe77a, khuat: 0xed1a, dan: 0xe70b, thugon: 0xe89f, moray: 0xe8a0, chianho: 0xf003, kichban: 0xe7f0, phantich: 0xe9d2, chep: 0xe8c8, dienthoai: 0xe8ea, phongto: 0xe8a3, thunho: 0xe71f, left: 0xe76b, capnhat: 0xe896, doben: 0xeafc, thuanh: 0xeb9f, folder: 0xe8b7, lich: 0xe787, hangcho: 0xf0e3, ytuong: 0xea80, dich: 0xe775, anh: 0xe8b9, pause: 0xe769, theodoi: 0xea8f, kho: 0xe7b8, binhluan: 0xe90a, check: 0xe73e, right: 0xe76c, danhcho: 0xe80f, back: 0xe72b, menu: 0xe700, tim: 0xe721, nuoc: 0xe774, kenh: 0xe779, luu: 0xe8f1, khoa: 0xe9d9, caidat: 0xe713, lock: 0xe72e, save: 0xe74e, add: 0xe710, del: 0xe74d, refresh: 0xe72c, out: 0xede1, pdf: 0xe8a5, play: 0xe768, filter: 0xe71c, clear: 0xe711, info: 0xe946, tukhoa: 0xe8ec, more: 0xe712, open: 0xe8a7, list: 0xe8fd, grid: 0xf0e2, up: 0xe70e, down: 0xe70d, import: 0xe8b5, huongdan: 0xe82d, cachdung: 0xe897, lienket: 0xe71b, banphim: 0xe765, moi: 0xe789, nang: 0xe706, maytinh: 0xe977, canh: 0xe771, vui: 0xe76e, ro: 0xe7bf, canhbao: 0xe7ba, choi: 0xea99 }
export type IconName = keyof typeof ICONS
export const Icon = ({ n }: { n: IconName }) => <span className="ic" aria-hidden="true">{String.fromCodePoint(ICONS[n])}</span>
/** Ảnh cờ chỉ để nhìn cho nhanh, tên nước luôn đi kèm. */
export const Flag = ({ c }: { c: string }) => c && c !== ANY ? <img className="flag" src={`flags/${c.toLowerCase()}.svg`} alt="" /> : null
/** Một nước trong ô chọn, có cờ đi kèm. */
export const Nation = ({ c }: { c: string }) => <option value={c}><Flag c={c} />{countryName(c)}</option>
/** Bật hoặc tắt một việc: chữ bên trái, công tắc bên phải. */
export const Switch = ({ on, set, disabled, children }: { on: boolean; set(v: boolean): void; disabled?: boolean; children: ReactNode }) => <label className="set">{children}<input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={e => set(e.target.checked)} /></label>
export const Country = ({ list, max = 2 }: { list: string[]; max?: number }) => <span className="where" title={list.map(countryName).join(', ')}>{list.slice(0, max).map(c => <span key={c}><Flag c={c} />{countryName(c)}</span>)}{list.length > max && <span>{tr`và ${list.length - max} nước`}</span>}</span>
/** Cửa sổ app có đang hiện không. Thu nhỏ hoặc ẩn xuống khay thì không tính là đang xem. */
export function useVisible() {
  const [on, setOn] = useState(document.visibilityState === 'visible')
  useEffect(() => { const f = () => setOn(document.visibilityState === 'visible'); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  return on
}
/** Các nước tìm thấy video này. */
export const places = (r: Row) => r.countries ?? [r.country]
export const New = () => <mark className="new">{tr('Mới')}</mark>
export const fmt = (v: number | null | undefined) => v == null ? tr('Ẩn') : v.toLocaleString(locale())
export const date = (v: string | number | null | undefined) => v ? dayText(v) : ''
export const dateTime = dayTime
export const dur = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` }
export const parseNum = (s: string): number | null => { const n = s.replace(/[^\d]/g, ''); return n ? Number(n) : null }

export function Link({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const app = useApp(); return <a href={href} className={className} onClick={e => { e.preventDefault(); app.web(href) }}>{children}</a>
}
/** Ô số có dấu ngăn hàng nghìn. */
export function Num({ value, onChange, ...p }: { value: number | null; onChange(v: number | null): void; placeholder?: string; id?: string; 'aria-label'?: string }) {
  return <input {...p} inputMode="numeric" className="num" value={value == null ? '' : value.toLocaleString(locale())} onChange={e => onChange(parseNum(e.target.value))} />
}
export function Dialog({ title, onClose, children, wide, big }: { title: string; onClose(): void; children: ReactNode; wide?: boolean; big?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useModal(ref)
  return <dialog ref={ref} className={big ? 'big' : wide ? 'wide' : undefined} onCancel={e => { if (e.target !== ref.current) return; e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} aria-labelledby={id}>
    <div className="dlg"><h2 id={id}>{title}</h2>{children}</div></dialog>
}
