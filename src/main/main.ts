import { app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, Menu, nativeImage, nativeTheme, net, Notification, safeStorage, screen, session, shell, Tray } from 'electron'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { autoUpdater } from 'electron-updater'
import { aiPrompt, askAi, askClaude, type Asker, type By, translate, translateNext } from '../core/ai.ts'
import { factsOf, mine, seek, type Talk } from '../core/assistant.ts'
import { type Backup, fileName, KEEP, pack, summary, tooOld, unpack, WEEK, worthSaving } from '../core/backup.ts'
import { DAY, KEEP_DAYS, nicheScope, Store } from '../core/db.ts'
import { type Cover, fetchCover, safeName, saveFolder } from '../core/cover.ts'
import { decode, guessSource, parseCsv, SOURCES, type Source } from '../core/csv.ts'
import { channelsToExcel, nichesToExcel, nicheToHtml, queueToExcel, rowsToExcel } from '../core/export.ts'
import { type ChannelRow, type Filter, openFilter, packFilter, sortRows, type StoredFilter } from '../core/filters.ts'
import { change, type Change, cleanDraft, type Draft, fresh, loses, nextId, progress, resume, stale } from '../core/draft.ts'
import { cleanIdea, stamp } from '../core/ideas.ts'
import { chain, cleanJournal, dayOf, type Deed, doneJob, type Job as Todo, type Known as Before, note, plan, reached, visit, weekOf, widen } from '../core/today.ts'
import { askToday, type DayAnswer, type DayAsk, type DayJob, todayKey, type Subject } from '../core/todayai.ts'
import { BRUSH, type Painter, SHAPES } from '../core/draw.ts'
import { askGemini, checkGemini, drawGemini, pullNext } from '../core/gemini.ts'
import { type Gift, inside, open as openGift, type Parts, put, wrap } from '../core/gift.ts'
import { GUIDES, readGuide, type Section } from '../core/guide.ts'
import { Spares } from '../core/spare.ts'
import { checkCloud, FREE, Meter } from '../core/cloud.ts'
import { recite } from '../core/recite.ts'
import { Tapes } from '../core/tapes.ts'
import { hintLang, type Known } from '../core/hints.ts'
import { askChatgpt, checkChatgpt, drawChatgpt } from '../core/openai.ts'
import { paced } from '../core/live.ts'
import { type Adding, Room } from '../core/room.ts'
import { modelOf, MODELS } from '../core/models.ts'
import type { Down } from '../core/choice.ts'
import { type Ask, cleanAsk, type Spark, sparked, sparkId, sparkNext, type Way } from '../core/spark.ts'
import { type Pitch, pitched, pitchId, pitchNext } from '../core/pitch.ts'
import { type Branch, splitId, splitNext } from '../core/split.ts'
import { tellingOf } from '../core/telling.ts'
import { askChannel, type ChanAnswer, type ChanJob, cleanMolds, type Mold, type MoldAnswer, moldId, needs, putSaid, type Said, SPAN, workKey } from '../core/chanai.ts'
import { askFollow, type FollowAnswer, type FollowJob, followKey, SPANS } from '../core/followai.ts'
import { type Care, hints, notices, putCare, putDone, type Watch } from '../core/follow.ts'
import { type Card, cardOf, cleanNotes, finds, type Notes, putNote } from '../core/channel.ts'
import { cleanHeard, type Heard, MOST, putHeard, type Reply, sayChannel, type Tale, tellChannel } from '../core/chantalk.ts'
import { castOf, cleanCast, giverOf, type Spoken, VOICE_MODELS } from '../core/voice.ts'
import { type How, translateDraft, writeOpenings, writeOutline, writePart } from '../core/write.ts'
import { APP_REFERER, isVideoId, PLAYER } from '../core/player.ts'
import { refresh, runDaily } from '../core/monitor.ts'
import { SampleYouTube } from '../core/sample.ts'
import { cleanKits, doneText, type Extra, type Kit, nameOf, readWords } from '../core/lineup.ts'
import { cleanQuery, nextMonth, Queue } from '../core/queue.ts'
import { askQueue, type QueueJob, queueKey, type Wish } from '../core/queueai.ts'
import { answerOf, type Chat, pointsOf } from '../core/digest.ts'
import { PASTED, readScript, type Script } from '../core/script.ts'
import { HOUR, LONG, Service } from '../core/service.ts'
import { refsOf } from '../core/typing.ts'
import { AppError, type ForYouPrefs, type Idea, type ItemKind, type Metric, type Niche, type Query, type QueueItem, type Row } from '../core/types.ts'
import { category, categoryId, catTerm, DEFAULT_CATS, isGap, langOf, type Translated } from '../core/categories.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { type Ai, AI_NAME, AIS, cleanPrefs, DAYS, type Giver, hasNews, isQuiet, least, linkModel, newsText, type Page, place, type Prefs, zoomOf } from '../core/prefs.ts'
import { fetchTrends, type Trend } from '../core/trends.ts'
import { Faults, report, type Scene } from '../core/report.ts'
import { agreed, TERMS } from '../core/terms.ts'
import { newer, recent, type Source as Shelf, Updates } from '../core/update.ts'
import { articleUrl, LANGS, lastMonth, type Month, monthSpan, type Title, type Topic, Wiki, wikiLang } from '../core/wiki.ts'
import { adviceKey, type Answer, ask, asked, type Job, type Reads, type Which } from '../core/advice.ts'
import { noteOf, topicToExcel, topicToHtml } from '../core/topicsheet.ts'
import { cleanWatched, look, MAX_WATCHED, sameTopic, turned, watch, type Watched } from '../core/topics.ts'
import { clean, type Keyword } from '../core/words.ts'
import { cleanHeld, fold, forgotten, type Held, hotTerms, type Nudged, signal, type Signal, type Term, trailsOf } from '../core/hunt.ts'
import { cleanSeen, homeLand, hotHere, type Idea as LandIdea, ideaOf, type Own as OwnLand, ownLands, pastLooks, putSeen, type Seen, tellable, withAi } from '../core/landstart.ts'
import { bestLand, cleanPicked, clues, fits, groupOf, hotIn, type Land, landOf, lastWide, MAX_PICKED, type Picked, pickedFor, dailyOf, tonguesFor } from '../core/lands.ts'
import { askLand, askTopics, type Hint, TOPICS_KEY, type Deep, type LandAnswer, type LandJob, landKey, type Overview } from '../core/landai.ts'
import { fetchMarkets, type Market } from '../core/market.ts'
import { askHunt, type Find, type Found, type Gloss, type HuntAnswer, type HuntAsk, type HuntJob, huntKey, placesFor } from '../core/huntai.ts'
import { YouTubeApi, type YouTube } from '../core/youtube.ts'
import { lang, locale, setLang, tr } from '../core/lang.ts'
import { type Tongue, TONGUES } from '../core/tongue.ts'

const dataDir = process.env.TIMNGACH_DATA || join(app.getPath('appData'), 'TimNgach')
mkdirSync(dataDir, { recursive: true })
app.setPath('userData', dataDir)
// App cài thật và bản chạy thử phải khác mã: khi có thông báo, Windows tạo lối tắt theo mã này rồi lấy biểu tượng từ đó.
const installed = app.isPackaged && !process.env.TIMNGACH_DATA
/** Ngôn ngữ đã chọn, phải biết từ trước khi app chạy hẳn nên đọc thẳng từ file. */
const spoken = () => { try { const s = new Store(join(dataDir, 'prefs.db')); try { return cleanPrefs(JSON.parse(s.setting('canhan') ?? '{}')).lang } finally { s.close() } } catch { return 'vi' } }
app.commandLine.appendSwitch('lang', spoken() === 'en' ? 'en-GB' : 'vi') // ô ngày và lịch hiện theo ngôn ngữ của app, kể cả khi Windows để tiếng khác. Chỉ đặt được lúc mở app
app.setAppUserModelId(installed ? 'vn.timngach.app' : 'vn.timngach.thu')

// Dùng kết nối mạng của Chromium: theo proxy của Windows và ổn định hơn fetch của Node.
// Không gửi kèm cookie: trình phát YouTube trong app có thể để lại cookie, các lệnh hỏi số liệu không cần tới.
// Giao diện tiếng nào thì cũng hỏi các dịch vụ bằng tiếng Anh như trước, để dữ liệu trả về không đổi
const http = ((u: any, o: any) => { const headers = new Headers(o?.headers); headers.set('Accept-Language', 'en-US'); return net.fetch(u, { ...o, headers, credentials: 'omit' }) }) as typeof fetch
type KeyName = 'youtube' | Giver
const keyFile = join(dataDir, 'keys.json')
/** Key chính nằm đúng chỗ cũ để bản app cũ vẫn đọc được, key dự phòng nằm riêng trong duphong. */
type Locked = Partial<Record<KeyName, string>> & { duphong?: Partial<Record<Giver, string[]>> }
const readKeys = (): Locked => { try { return JSON.parse(readFileSync(keyFile, 'utf8')) } catch { return {} } }
const unlock = (v: string | undefined): string | null => { try { return v ? safeStorage.decryptString(Buffer.from(v, 'base64')) : null } catch { return null } }
/** Key chính rồi tới các key dự phòng, theo thứ tự thêm vào. */
const keysOf = (k: Giver): string[] => { const all = readKeys(), more = all.duphong?.[k]; return [all[k], ...(Array.isArray(more) ? more : [])].flatMap(v => unlock(v) ?? []) }
const getKey = (k: KeyName): string | null => k === 'youtube' ? unlock(readKeys().youtube) : keysOf(k)[0] ?? null
function storeKeys(k: KeyName, list: string[]) {
  const all = readKeys(); if (list.length && !safeStorage.isEncryptionAvailable()) throw new AppError('other', tr('Windows không mã hóa được key trên máy này nên app không lưu key.'))
  const [first, ...more] = list.map(v => safeStorage.encryptString(v).toString('base64')); if (first) all[k] = first; else delete all[k]
  if (k !== 'youtube' && k !== 'cloud') all.duphong = { ...all.duphong, [k]: more }
  writeFileSync(keyFile, JSON.stringify(all))
}
const spares = new Spares(Date.now, m => win?.webContents.send('key', m))
/** Tiếng đã đọc, giữ nhiều nhất 1 GB, chừng sáu tiếng nghe. */
const tapes = new Tapes(join(dataDir, 'tieng'), 1e9)
/** Số chữ đã gửi cho Google Cloud tháng này. */
const meter = new Meter({ get: () => prefs.setting('giongcloud'), set: v => prefs.setSetting('giongcloud', v) })

// Dữ liệu mẫu và dữ liệu thật nằm ở hai file riêng, không bao giờ trộn vào nhau.
interface Ctx { sample: boolean; store: Store; yt: YouTube; service: Service; queue: Queue }
let ctx: Ctx, prefs: Store, room: Room, win: BrowserWindow | null = null, tray: Tray | null = null, quitting = false, busy = false
function open() {
  const key = getKey('youtube'), sample = !key
  ctx?.queue.stop(); ctx?.store.close(); last = null
  const store = new Store(join(dataDir, sample ? 'mau.db' : 'data.db')); store.purge(Date.now())
  const yt = key ? new YouTubeApi(key, http) : new SampleYouTube()
  const service = new Service(store, yt)
  ctx = { sample, store, yt, service, queue: new Queue(store, service, () => win?.webContents.send('queue')) }
}
/** Chưa đồng ý điều khoản thì app không tự hỏi YouTube. */
const consent = () => agreed(prefs.setting('dongy'))
async function runQueue() {
  const q = ctx.queue, since = Date.now(); if (!consent()) return
  try {
    if (!await q.run() || q !== ctx.queue) return
    const body = doneText(q.status().items, since); win?.webContents.send('changed', body ?? tr('Đã quét xong danh sách chờ.'))
    if (body && !ctx.sample && !win?.isFocused() && personal().tell.queue) tell([{ title: tr('Danh sách chờ đã quét xong'), body, page: 'hangcho', at: Date.now(), about: 'queue' }]) // đang nhìn app thì dòng báo trong app là đủ
  } catch (e) { console.error('queue', (e as Error).message) }
}
const chosenItems = (ids: number[]) => { const set = new Set(ids.map(Number)); return ctx.queue.status().items.filter(i => set.has(i.id)) }
/** Mục đã quét từ hai lần trở lên thì biết video nào là mới. */
const markOf = (i: QueueItem) => i.fresh && i.doneAt ? { scope: ctx.queue.scope(i.id), since: i.doneAt } : undefined
/** Nhường cho cửa sổ vẽ xong rồi mới làm tiếp, để tiến độ hiện ra ngay. */
const breathe = () => new Promise<void>(r => setTimeout(r, 0))
const kits = (): Kit[] => { try { return cleanKits(JSON.parse(prefs.setting('mauquet') ?? '[]')) } catch { return [] } }
const translated = (): Translated => { try { return JSON.parse(prefs.setting('dich') ?? '{}') } catch { return {} } }
const terms = (id: string) => { const t = translated(); return Object.fromEntries([ANY, ...COUNTRIES.map(c => c.code)].map(c => [c, catTerm(id, c, t)])) }
const pulling = new Map<string, Promise<Script>>(), turning = new Map<string, ReturnType<typeof translateNext>>(), splitting = new Map<string, Promise<Branch[]>>(), sparking = new Map<string, Promise<Spark[]>>(), going = new Map<string, Promise<any>>()
/** Việc đang nhờ AI làm dở thì đợi chung, để rời trang rồi quay lại không hỏi hai lần. */
const share = <T>(id: string, f: () => Promise<T>): Promise<T> => { const p: Promise<T> = going.get(id) ?? f().finally(() => going.delete(id)); going.set(id, p); return p }
/** Câu trả lời lần trước ở hộp Chưa biết làm gì. */
const sparkAsks = (): { way?: Way } & Partial<Record<Way, Ask>> => { try { return JSON.parse(prefs.setting('goiy') ?? '{}') } catch { return {} } }
/** AI viết tới đâu báo cho giao diện tới đó. id phải khớp với callLive bên giao diện. */
const live = (id: string) => paced((part: unknown) => win?.webContents.send('ai', id, part), 80)
const videoId = (id: unknown): string => { const v = String(id); if (!/^[\w-]{1,40}$/.test(v)) throw new AppError('input', tr('Video không hợp lệ.')); return v }
const idea = (id: number): Idea => { const x = ctx.store.ideas().find(i => i.id === id); if (!x) throw new AppError('notfound', tr('Ý tưởng này đã bị xóa.')); return x }
/** Việc vừa làm còn hoàn tác được. Chỉ giữ một việc, vì lời báo có nút Hoàn tác cũng chỉ hiện một cái. Đổi kho dữ liệu thì bỏ. */
let last: { id: number; back(): void } | null = null, undos = 0
const undoable = (back: () => void): number => { last = { id: ++undos, back }; return undos }
/** Kịch bản đang viết của một ý tưởng, chưa có thì là bản trống. */
const draftOf = (x: Idea): Draft => x.draft ?? fresh(lang(), personal().tone)
/** Nhật ký việc đã làm cho kênh, để tính việc hôm nay, mục tiêu tuần và chuỗi ngày. Dữ liệu mẫu ghi riêng. */
const diary = () => ctx.sample ? 'nhatkymau' : 'nhatky', parsed = <T,>(raw: string | null, or: T): T => { try { return JSON.parse(raw ?? 'null') ?? or } catch { return or } }
const journal = () => cleanJournal(parsed(prefs.setting(diary()), {}))
function log(deed: Deed, ref: string | number) { const j = journal(), n = note(j, deed, String(ref).slice(0, 200), Date.now()); if (n !== j) prefs.setSetting(diary(), JSON.stringify(n)) }
/** Lệnh nào chạy xong thì tính là đã làm một việc. */
const DEED_OF: Record<string, (args: any[], out: any) => [Deed, string | number][]> = {
  scan: ([q, how]) => how === 'cu' ? [] : [['quet', Object.values(q?.terms ?? {}).join(', ') || 'moi']], addIdea: (_, x) => [['ytuong', x.id]], addIdeas: (_, r) => (r?.ids ?? []).map((i: number) => ['ytuong', i]), follow: ([id, on]) => on ? [['theo', id]] : [],
  createNiche: (_, n) => [['luu', n.id]], nicheFrom: (_, r) => [['luu', r.id]], landPick: (_, r) => r.id ? [['luu', r.id]] : [], judge: ([, p, keep]) => keep === true ? [['duyet', p.name]] : [], addItems: ([id]) => [['luu', id]], feed: ([, look]) => look === true ? [['xem', 'theodoi']] : [], niche: ([id, look]) => look === true ? [['xem', id]] : [], patchIdea: ([id], x) => x.stage === 'dang' ? [['dang', id]] : [],
}
/** Câu trả lời của AI ở trang Dành cho bạn, nhớ trong ngày để mở lại không hỏi lần nữa. had: các chủ đề đã gợi ý những ngày qua. */
interface Dayful { day: string; got: Record<string, DayAnswer>; had: string[] }
const dayful = (): Dayful => { const d = parsed<Dayful>(prefs.setting('homnay'), { day: '', got: {}, had: [] }), day = dayOf(Date.now()); return { day, got: d.day === day ? d.got ?? {} : {}, had: Array.isArray(d.had) ? d.had : [] } }
/** Áp các thay đổi lên bản mới nhất rồi lưu. Có chữ trong bài thì ý tưởng sang bước Kịch bản. undo: mã để lấy lại đoạn đã viết vừa bị bỏ, 0 là không mất gì. */
function saveDraft(id: number, list: Change[]): { undo: number } {
  const x = idea(id), old = draftOf(x), draft = cleanDraft(list.reduce(change, old))!, begun = !!draft.opening.text.trim() || draft.parts.length > 0
  ctx.store.saveIdea({ ...x, draft, stage: begun && x.stage === 'ytuong' ? 'kichban' : x.stage, updatedAt: Date.now() })
  if (begun) { log('viet', id); if (resume(draft) === 'doc') log('bai', id) }
  return { undo: loses(old, draft) ? undoable(() => { const y = idea(id); ctx.store.saveIdea({ ...y, draft: { ...draftOf(y), parts: old.parts } }) }) : 0 }
}
/** Nhờ AI làm một việc cho kịch bản, xong thì lưu luôn dù người dùng đã rời trang. Trả về thay đổi để giao diện áp theo. */
const compose = (id: number, job: string, f: (x: Idea, d: Draft, show: (part: unknown) => void) => Promise<(now: Draft) => Change>) => share(`viet:${id}:${job}`, async () => {
  const store = ctx.store, x = idea(id), make = await f(x, draftOf(x), live(`viet:${id}:${job}`)); if (store !== ctx.store) throw new AppError('other', tr('Kho dữ liệu đã đổi trong lúc chờ. Thử lại.'))
  const done = make(draftOf(idea(id))); return { change: done, ...saveDraft(id, [done]) }
})
/** Ghi chú của bạn về từng kênh, khuôn kịch bản đã rút, và các câu AI đã trả lời ở trang Soi kênh. */
const notesNow = (): Notes => cleanNotes(parsed(ctx.store.setting('kenhghi'), {})), moldsNow = (): Mold[] => cleanMolds(parsed(ctx.store.setting('khuon'), [])), heardNow = (s = ctx.store): Heard => cleanHeard(parsed(s.setting('kenhnoi'), {})), chanSaid = (s = ctx.store): Said => parsed<Said>(s.setting('kenhai'), {})
/** Các video để AI nghe, giữ đúng thứ tự vì lời kể dẫn theo số thứ tự. */
const heardIds = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).map(videoId))].slice(0, MOST)
const channelId = (id: unknown): string => { if (!/^UC[\w-]{22}$/.test(String(id))) throw new AppError('input', tr('Kênh không hợp lệ.')); return String(id) }
/** Kênh gói gọn từ số còn trong máy, chỉ tính video dài. mark: một mốc chung cho mọi kênh, để so cạnh nhau. */
const cardFor = (id: string, notes: Notes, mark?: number): Card | null => { const p = ctx.service.held(id), c = p?.channel ?? ctx.store.channel(id); return c && cardOf(c, p?.videos.filter(v => v.durationSec >= LONG) ?? [], p?.whole ?? false, notes[id], mark) }
const followSaid = (): Record<string, { channel: string; at: number; got: FollowAnswer }> => parsed(ctx.store.setting('theodoiai'), {})
/** Sửa phần ghim, tạm ngưng, đã xử lý của trang Kênh theo dõi. Hoàn tác thì về đúng như trước lần sửa này. */
const keepWatch = (f: (w: Watch) => Watch) => { const store = ctx.store, was = store.watch(), put = (w: Watch) => store.setSetting('theodoi', JSON.stringify(w)); put(f(was)); return { watch: store.watch(), undo: undoable(() => put(was)) } }
const cardsFor = (ids: string[], mark?: number) => { const notes = notesNow(); return [...new Set(ids)].flatMap(i => cardFor(i, notes, mark) ?? []) }
const markOk = (m: unknown) => Number.isInteger(m) && (m as number) > 0 ? m as number : undefined
const howOf = (d: Draft) => d.sample ? ctx.store.telling(d.sample) : null
const background = () => prefs.setting('background') === '1'
// Khởi động cùng Windows là một mục chung của cả máy, nên app chạy thử với thư mục dữ liệu riêng không được đụng vào.
const HIDDEN = ['--hidden']
const autoStart = (on: boolean) => { if (installed) app.setLoginItemSettings({ openAtLogin: on, args: HIDDEN }) }
/** Đang bật chạy nền mà mục khởi động đã mất thì đăng ký lại. Mục còn đó nhưng bị tắt trong Task Manager thì giữ nguyên. */
const repairAutoStart = () => { if (installed && background() && !app.getLoginItemSettings({ args: HIDDEN }).launchItems.length) autoStart(true) }
const theme = () => prefs.setting('theme') ?? 'auto'
const applyTheme = () => { nativeTheme.themeSource = theme() === 'auto' ? 'system' : theme() as 'light' | 'dark' }
// Nút thu nhỏ, phóng to, đóng là nút thật của Windows, chỉ đổi màu theo nền.
const overlay = () => ({ color: '#00000000', symbolColor: nativeTheme.shouldUseDarkColors ? '#f5f5f5' : '#1b1b1b', height: Math.round(39 * zoomOf(personal().fontSize)) })
/** Áp cỡ chữ: phóng cả trang, kéo theo ba nút của Windows trên thanh tiêu đề và cỡ cửa sổ nhỏ nhất. Cửa sổ đang nhỏ hơn mức đó thì nới ra, vẫn nằm trong màn hình. */
function fitText() {
  if (!win || win.isDestroyed()) return
  const { fontSize } = personal(), at = win.getBounds(), area = screen.getDisplayMatching(at).workArea, m = least(fontSize, area), width = Math.max(at.width, m.width), height = Math.max(at.height, m.height)
  win.webContents.setZoomFactor(zoomOf(fontSize)); win.setTitleBarOverlay(overlay()); win.setMinimumSize(m.width, m.height)
  if (!win.isMaximized() && !win.isFullScreen() && (width > at.width || height > at.height)) win.setBounds({ width, height, x: Math.max(area.x, Math.min(at.x, area.x + area.width - width)), y: Math.max(area.y, Math.min(at.y, area.y + area.height - height)) })
}
/** Các model đang không dùng được, để trang chat không cho chọn và nói rõ vì sao. */
const down = (): Down => Object.fromEntries(AIS.flatMap(ai => { const keys = keysOf(ai); return MODELS[ai].flatMap(m => { const r = spares.down(ai, m.id, keys); return r ? [[m.id, r]] : [] }).concat([BRUSH[ai]].flatMap(m => { const r = m && spares.down(ai, m.id, keys); return r ? [[m.id, r]] : [] })) }).concat(VOICE_MODELS.flatMap(m => { const ai = giverOf(m.id), r = ai === 'cloud' && !meter.room('a') ? { why: 'thang' as const, until: nextMonth(Date.now()), model: m.id } : spares.down(ai, m.id, keysOf(ai)); return r ? [[m.id, r]] : [] })))
const boot = () => ({ sample: ctx.sample, hasClaude: !!getKey('claude'), hasGemini: !!getKey('gemini'), hasChatgpt: !!getKey('chatgpt'), hasCloud: !!getKey('cloud'), cloud: { used: meter.used(), free: FREE }, keys: Object.fromEntries([...AIS, 'cloud' as const].map(k => [k, keysOf(k).map(v => ({ tail: v.slice(-4), rest: spares.state(v) }))])), down: down(), agreed: consent(), background: background(), askedBackground: prefs.setting('background') !== null, theme: theme(), version: app.getVersion(), saveDir: saveDir(), prefs: personal() })
/** Phần chạy nền nói cùng ngôn ngữ với giao diện. */
const speak = () => { const l = personal().lang; if (l !== lang()) { setLang(l); trayMenu() } }
const personal = (): Prefs => { try { return cleanPrefs(JSON.parse(prefs.setting('canhan') ?? '{}')) } catch { return cleanPrefs({}) } }
/** AI và model người dùng chỉ đích danh cho riêng một câu. */
type Seat = { ai: Ai; model: string }
const seatOf = (v: any): Seat | undefined => AIS.includes(v?.ai) && MODELS[v.ai as Ai].some(m => m.id === v.model) ? { ai: v.ai, model: v.model } : undefined
/** AI đã chọn trong Cài đặt, kèm key và model của nó. Chưa có key của nó thì là null: app không tự gọi AI khác. */
const chosen = (as?: Seat): { who: Ai; keys: string[]; model: string } | null => { const { ai, models } = personal(), who = as?.ai ?? ai, keys = keysOf(who); return keys.length ? { who, keys, model: as?.model ?? models[who] } : null }
/** Cách hỏi AI đang dùng, key này hết lượt thì tự sang key dự phòng. job là việc đang nhờ, để lời báo lỗi nói đúng việc đó. signal: đứt thì ngắt luôn lệnh đang gọi. as: người dùng vừa bấm chọn model khác cho riêng câu này. */
const asker = (job: string, signal?: AbortSignal, as?: Seat): Asker | null => {
  const c = chosen(as), web = !signal ? http : ((u: any, o: any) => http(u, { ...o, signal: o?.signal ? AbortSignal.any([o.signal, signal]) : signal })) as typeof fetch
  return c && spares.asker(c.who, c.model, c.keys, (key, wait) => c.who === 'gemini' ? askGemini(key, web, wait, job, c.model) : c.who === 'chatgpt' ? askChatgpt(key, web, wait, job, c.model) : askClaude(key, web, c.model))
}
/** Cách nhờ vẽ ảnh bằng AI đang chọn. null: chưa có key, hoặc AI đó không tạo được ảnh. */
const painter = (ai: Ai, signal: AbortSignal): Painter | null => {
  const m = BRUSH[ai], keys = keysOf(ai), web = ((u: any, o: any) => http(u, { ...o, signal: AbortSignal.any([o.signal, signal]) })) as typeof fetch
  return m && keys.length ? q => spares.use(ai, m.id, keys, (key, wait) => (ai === 'gemini' ? drawGemini : drawChatgpt)(key, q, web, wait)) : null
}
/** Tài liệu hướng dẫn đi kèm app, để trợ lý trả lời cách dùng. Chỉ đọc một lần. */
let manual: Section[] | null = null
const guide = (): Section[] => manual ??= (() => { try { return readGuide(GUIDES.map(f => readFileSync(join(__dirname, 'huong-dan', f), 'utf8'))) } catch (e) { console.error('huong-dan', (e as Error).message); return [] } })()
/** Như trên, nhưng Claude thì đưa thẳng key, vì phần dịch và góp ý có cách riêng cho Claude. */
const helper = (job: string): By => { const c = chosen(); if (!c) throw new AppError('key', tr`Chưa có key ${AI_NAME[personal().ai]}. Thêm key trong Cài đặt, hoặc chọn AI khác.`); const ask = asker(job)!; return c.who === 'claude' ? { key: c.keys[0]!, model: c.model, ask } : ask }
const niche = (id: number): Niche => { const n = ctx.store.niche(id); if (!n) throw new AppError('notfound', tr('Ngách này đã bị xóa.')); return n }
const detail = (id: number) => { ctx.store.purge(Date.now()); return { niche: niche(id), items: ctx.store.items(id), ideas: ideasOf(id) } }
const EDITABLE = ['name', 'status', 'tags', 'notes', 'ideas', 'ratings', 'preset', 'weights', 'targetViews', 'rpmLow', 'rpmHigh', 'query', 'autoScan'] as const
const LINKS = ['www.youtube.com', 'console.cloud.google.com', 'developers.google.com', 'support.google.com', 'policies.google.com', 'myaccount.google.com', 'platform.claude.com', 'platform.openai.com', 'aistudio.google.com', 'trends.google.com', 'www.google.com', 'github.com', 'developer.apple.com', 'devimages-cdn.apple.com', 'www.7-zip.org', ...LANGS.map(l => `${l}.wikipedia.org`)]

// Bản mới lấy từ trang phát hành trên GitHub (địa chỉ nằm trong package.json, mục publish). Bản chạy thử không tự cập nhật, trừ khi bài thử bật lên.
function shelf(): Shelf | null {
  if (!app.isPackaged || (process.env.TIMNGACH_DATA && !process.env.TIMNGACH_UPDATE)) return null
  const u = autoUpdater; let file = ''
  u.autoDownload = false; u.autoInstallOnAppQuit = false; u.logger = null; u.requestHeaders = { 'x-user-staging-id': '' } // không gửi mã nhận diện máy
  u.on('error', e => console.error('update', e.message))
  return {
    check: async () => {
      try { const i = (await u.checkForUpdates())?.updateInfo; return i ? { version: i.version, notes: typeof i.releaseNotes === 'string' ? i.releaseNotes : '' } : null }
      catch (e) { if ((e as { code?: string }).code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND') return null; throw e }
    },
    download: async on => { const f = (p: { percent: number }) => on(p.percent); u.on('download-progress', f); try { file = (await u.downloadUpdate())[0] ?? '' } finally { u.off('download-progress', f) } },
    // Cài im lặng rồi tự mở lại. App nằm trong Program Files thì bộ cài tự hỏi quyền của Windows.
    install: () => { if (!existsSync(file)) return false; u.quitAndInstall(true, true); return true },
  }
}
const updates = new Updates(shelf(), app.getVersion(), Date.now, () => win?.webContents.send('update', updates.status))
/** Lần mở đầu tiên sau khi lên bản mới thì báo một câu. */
let risen: string | null = null
function noteVersion() { const v = app.getVersion(), old = prefs.setting('phienban'); if (old && newer(v, old)) risen = tr`Đã cập nhật lên bản ${v}.`; if (old !== v) prefs.setSetting('phienban', v) }

// Nơi lưu file tải về do người dùng chọn. Đường dẫn chỉ đúng trên máy này nên không đi theo bản sao lưu.
const saveDir = () => prefs.setting('noiluu') || null
const ready = (dir: string | null) => { try { if (dir) mkdirSync(dir, { recursive: true }); return dir } catch { return null } }
async function pickSaveDir() {
  const r = await dialog.showOpenDialog(win!, { title: tr('Chọn nơi lưu file tải về'), defaultPath: ready(saveDir()) ?? app.getPath('pictures'), properties: ['openDirectory', 'createDirectory'] }), picked = r.filePaths[0]
  if (r.canceled || !picked) return null
  const dir = saveFolder(picked), probe = join(dir, `.timngach-${Date.now()}`)
  try { mkdirSync(dir, { recursive: true }); writeFileSync(probe, ''); rmSync(probe) } catch { throw new AppError('other', tr('App không ghi được vào chỗ này. Chọn thư mục hoặc ổ đĩa khác.')) }
  prefs.setSetting('noiluu', dir); return boot()
}
const KIND = { xlsx: 'Excel', pdf: 'PDF', png: 'Ảnh PNG', txt: 'File chữ', srt: 'File phụ đề', json: 'File ngách' }
async function save(name: string, ext: keyof typeof KIND, make: () => Promise<Uint8Array | string>): Promise<string | null> {
  const r = await dialog.showSaveDialog(win!, { defaultPath: join(ready(saveDir()) ?? app.getPath('documents'), `${safeName(name, 'Ngach')}.${ext}`), filters: [{ name: tr(KIND[ext]), extensions: [ext] }] })
  if (r.canceled || !r.filePath) return null
  const data = await make()
  try { writeFileSync(r.filePath, data) } catch { throw new AppError('other', tr('Không ghi được file. Nếu file đang mở trong Excel hoặc trình đọc PDF, hãy đóng rồi thử lại.')) }
  return r.filePath
}
/** File ngách vừa lưu, để mở thư mục chứa nó. given: file ngách vừa mở, chờ người dùng xem rồi mới thêm. */
let lastGift = '', given: Gift | null = null
function readGift(file: string) {
  let raw: string
  try { if (statSync(file).size > 50_000_000) throw new AppError('input', tr('File này quá lớn, không phải file ngách của Creator Manager.')); raw = readFileSync(file, 'utf8') }
  catch (e) { throw e instanceof AppError ? e : new AppError('other', tr('Không mở được file này.')) }
  given = openGift(raw); return inside(given)
}
/** Lỗi đã báo từ lúc mở app, để kèm vào bản báo lỗi. */
const faults = new Faults()
// Ảnh bìa chỉ nằm trong bộ nhớ khi đang xem. Chỉ ghi ra ổ đĩa đúng tấm người dùng bấm Tải ảnh.
const covers = new Map<string, Cover>(); let lastCover = ''
async function cover(id: string): Promise<Cover> {
  const had = covers.get(id); if (had) return had
  const c = await fetchCover(await ctx.service.cover(id), http)
  covers.set(id, c); if (covers.size > 12) covers.delete(covers.keys().next().value!)
  return c
}
const saveCover = async (id: string) => savePic(await cover(id), safeName(ctx.store.video(id)?.title ?? '', id))
/** Ghi một ảnh vào nơi người dùng đã chọn. */
function savePic(c: { bytes: Uint8Array; ext: string }, name: string): { name: string; dir: string | null } {
  const own = saveDir(), dir = own ?? join(process.env.TIMNGACH_DATA ? dataDir : app.getPath('pictures'), 'Creator Manager')
  try {
    mkdirSync(dir, { recursive: true })
    for (let n = 1; ; n++) {
      const file = join(dir, `${name}${n > 1 ? ` (${n})` : ''}.${c.ext}`), had = existsSync(file)
      if (had && !readFileSync(file).equals(c.bytes)) continue // cùng tên nhưng là ảnh khác thì giữ cả hai
      if (!had) writeFileSync(file, c.bytes)
      lastCover = file; return { name: basename(file), dir: own }
    }
  } catch { throw new AppError('other', own ? tr`Không ghi được ảnh vào ${own}. Kiểm tra ổ đĩa còn cắm và còn chỗ, hoặc đổi nơi lưu trong Cài đặt, Dữ liệu.` : tr('Không ghi được ảnh vào thư mục Ảnh\\Creator Manager. Kiểm tra ổ đĩa còn chỗ rồi thử lại.')) }
}
async function copyPic(bytes: Uint8Array): Promise<void> { const i = nativeImage.createFromBuffer(Buffer.from(bytes)); if (i.isEmpty()) throw new AppError('other', tr('Không sao chép được ảnh này. Bạn thử Tải ảnh.')); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(i.toPNG())], { type: 'image/png' }) })]) }
/** Một ảnh trong cuộc trò chuyện. */
const artOf = (id: unknown) => { const f = prefs.talkFile(Number(id)); if (f?.kind !== 'anh') throw new AppError('notfound', tr('Ảnh này không còn trong máy.')); return { f, ext: f.mime === 'image/jpeg' ? 'jpg' : f.mime.split('/')[1]! } }
/** Chọn một file CSV và đọc chữ trong đó. null: người dùng đổi ý. */
async function openCsv(): Promise<{ name: string; text: string } | null> {
  const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv', 'tsv', 'txt'] }] })
  const file = r.filePaths[0]; if (r.canceled || !file) return null
  let bytes: Uint8Array
  try { if (statSync(file).size > 10_000_000) throw new AppError('input', tr('File lớn hơn 10 MB. Xuất ít dòng hơn rồi nhập lại.')); bytes = readFileSync(file) }
  catch (e) { throw e instanceof AppError ? e : new AppError('other', tr('Không mở được file. Nếu file đang mở trong Excel, hãy đóng rồi thử lại.')) }
  return { name: basename(file), text: decode(bytes) }
}
async function importCsv(): Promise<number | null> { const f = await openCsv(); return f && prefs.addImport(f.name, guessSource(f.name, f.text), parseCsv(f.text), Date.now()) }
// Bộ lọc đã lưu là lựa chọn của người dùng, dùng chung cho dữ liệu mẫu và dữ liệu thật.
type SavedFilter = { name: string; filter: StoredFilter }
const rawFilters = (): SavedFilter[] => JSON.parse(prefs.setting('filters') ?? '[]')
const savedFilters = (): { name: string; filter: Filter }[] => rawFilters().map(x => ({ name: x.name, filter: openFilter(x.filter, Date.now()) }))
/** Ý tưởng đã gắn với một ngách, mới sửa đứng trước. */
const ideasOf = (id: number) => ctx.store.ideas().filter(i => i.niche === id)
const prompt = (id: number) => aiPrompt(niche(id), ideasOf(id).map(i => i.title))

// Độ bền chủ đề: số của Wikipedia, giữ lại trong máy tới khi có số tháng mới.
const wiki = new Wiki(http)
async function kept<T>(key: string, get: () => Promise<T>, whole: (v: T) => boolean): Promise<T> {
  const month = lastMonth(Date.now()), hit = prefs.wiki<T>(key, month); if (hit) return hit
  const v = await get(); if (whole(v)) prefs.putWiki(key, month, v); return v
}
async function topicReads(t: Pick<Topic, 'lang' | 'title'> & { about?: string }): Promise<Reads> {
  const lang = String(t?.lang), title = clean(String(t?.title)).slice(0, 300); if (!LANGS.includes(lang) || !title) throw new AppError('input', tr('Chọn một chủ đề trong danh sách.'))
  const { list, old } = await kept(`bai:${lang}:${title}`, () => wiki.months({ lang, title }, Date.now()), v => v.list.at(-1)?.[0] === lastMonth(Date.now()))
  if (!list.length) throw new AppError('notfound', tr('Wikipedia chưa có số lượt đọc của bài này. Chọn bài khác.'))
  const total = await kept<Month[]>(`tong:${lang}`, () => wiki.total(lang, Date.now()), v => v.at(-1)?.[0] === lastMonth(Date.now())).catch(() => [])
  return { topic: { lang, title, about: String(t.about ?? '') }, url: articleUrl({ lang, title }), months: list, total, old }
}
/** Lượt đọc từng ngày đã lấy từ lúc mở app. Số ngày đổi mỗi ngày nên không ghi vào máy. */
const daysRead = new Map<string, Month[]>()
async function topicDays(t: Topic, from: string, to: string): Promise<Month[]> {
  const key = [t.lang, t.title, from, to, new Date().toISOString().slice(0, 10)].join('|'), had = daysRead.get(key); if (had) return had
  const l = await wiki.days({ lang: String(t.lang), title: String(t.title) }, String(from), String(to), Date.now()); daysRead.set(key, l); if (daysRead.size > 40) daysRead.delete(daysRead.keys().next().value!); return l
}
const risingOf = (lang: string) => kept(`len:${lang}`, () => wiki.rising(lang, Date.now()), v => v.list.length > 0)
/** Chủ đề đang theo dõi, dùng chung cho dữ liệu mẫu và dữ liệu thật vì số đều của Wikipedia. */
const watched = (): Watched[] => { try { return cleanWatched(JSON.parse(prefs.setting('chudetheo') ?? '[]')) } catch { return [] } }
const setWatched = (l: Watched[]) => { prefs.setSetting('chudetheo', JSON.stringify(cleanWatched(l))); return watched() }
let looking = false
/** Mỗi tháng có số mới thì xem lại từng chủ đề đang theo dõi, đổi chiều thì báo. */
async function checkTopics() {
  const month = lastMonth(Date.now()), due = watched().filter(w => w.month < month); if (looking || !due.length || !consent()) return
  looking = true; const notes: Note[] = []
  try {
    for (const w of due) {
      const d = await topicReads(w), next = look(w, d.months, d.total); if (next.month <= w.month) continue
      setWatched(watched().map(x => sameTopic(x, w) ? next : x)); if (next.kind !== w.kind) notes.push({ title: tr('Chủ đề đổi chiều'), body: turned(next)!, page: 'doben', at: Date.now(), about: 'topic' })
    }
  } catch { /* mất mạng hoặc Wikipedia bận thì lần sau xem tiếp */ }
  finally { looking = false; if (personal().tell.topic) tell(notes); win?.webContents.send('changed', notes.length ? tr`${notes.length} chủ đề bạn theo dõi vừa đổi chiều.` : null) }
}

// Trang Từ khóa: chủ đề đang nóng, ba ngách AI chọn trong ngày, rổ của mèo và những từ đã bỏ.
interface Hunted { day: string; got: Record<string, { terms: Term[]; found: Found }>; had: string[]; said: Record<string, 'giu' | 'bo'> }
const hunted = (): Hunted => { const d = parsed<Partial<Hunted>>(ctx.store.setting('sanngach'), {}), day = dayOf(Date.now()), same = d.day === day; return { day, got: same ? d.got ?? {} : {}, had: Array.isArray(d.had) ? d.had : [], said: same ? d.said ?? {} : {} } }
const setHunted = (h: Hunted) => ctx.store.setSetting('sanngach', JSON.stringify({ ...h, had: h.had.slice(0, 60) }))
const hot = new Map<string, Term[]>(), lost = new Set<string>()
const hiddenWords = (): string[] => { const l = parsed<unknown>(ctx.store.setting('tubo'), []); return Array.isArray(l) ? l.map(String) : [] }
const heldWords = (): Held[] => cleanHeld(parsed(ctx.store.setting('ro'), []))
const placesNow = () => ({ keywords: ctx.store.keywords(), recents: ctx.store.recents().map(r => r.query), queue: ctx.queue.status().items, niches: ctx.store.niches(), ideas: ctx.store.ideas() })
const nation = (c: unknown, or = 'US') => COUNTRIES.some(k => k.code === c) ? String(c) : or
/** Chủ đề nóng của một nước. Trong ngày thì giữ nguyên thứ tự đã đưa cho AI, từ mới lên thì nối vào sau. */
async function hotOf(country: string, fresh = false) {
  const was = hunted().got[country], tongue = wikiLang(country), [up, list] = await Promise.allSettled([risingOf(tongue), trends(country, fresh)]); if (up.status === 'rejected' && list.status === 'rejected') throw up.reason
  const now = hotTerms(up.status === 'fulfilled' ? up.value.list : [], list.status === 'fulfilled' ? list.value : []), old = was?.terms ?? hot.get(country) ?? [], seen = new Set(old.map(t => fold(t.text))), terms = [...old, ...now.filter(t => !seen.has(fold(t.text)))]
  hot.set(country, terms); return { terms, lang: tongue, month: up.status === 'fulfilled' ? up.value.month : '', off: [up, list].flatMap(r => r.status === 'rejected' ? [(r.reason as Error).message] : []) }
}
// Trang So nước: một chủ đề, nên làm ở nước nào.
const topicOf = (t: any): Topic => { const title = clean(String(t?.title ?? '')).slice(0, 300); if (!LANGS.includes(t?.lang) || !title) throw new AppError('input', tr('Chọn một chủ đề trong danh sách.')); return { lang: t.lang, title, about: clean(String(t.about ?? '')).slice(0, 300) } }
/** Chủ đề này ở các thứ tiếng. Trang Từ khóa dùng chung danh sách đã nhớ. */
const everywhere = (t: Topic) => kept(`noi:${t.lang}:${t.title}`, () => wiki.others({ ...t, about: '' }), v => v.length > 0)
async function landRead(t: Topic): Promise<Land | null> { try { const d = await topicReads(t); return landOf(d.topic, d.months, d.total) } catch (e) { if (e instanceof AppError && e.code === 'notfound') return null; throw e } }
/** undefined: chưa lấy được số. Hỏng thì lần sau hỏi lại, không chặn phần còn lại của trang. */
const marketOf = async (country: string): Promise<Market | null | undefined> => { try { return (await allMarkets())[country] ?? null } catch { return undefined } }
const allMarkets = () => kept('sucmua', () => share('sucmua', () => fetchMarkets(http)), v => Object.keys(v).length > 20)
const pickedLands = (): Picked[] => { const l = cleanPicked(parsed(prefs.setting('chotnuoc'), [])), names = new Map(ctx.store.niches().map(n => [n.id, n.name])); return l.map(p => names.get(p.niche) === p.name ? p : { ...p, niche: 0 }) }
const setPickedLands = (l: Picked[]) => prefs.setSetting('chotnuoc', JSON.stringify(l.slice(0, MAX_PICKED)))
/** Câu trả lời của AI về các nước, nhớ trong tháng vì số liệu mỗi tháng đổi một lần. */
const landSaid = (): { month: string; got: Record<string, LandAnswer> } => { const month = lastMonth(Date.now()), d = parsed<{ month?: string; got?: Record<string, LandAnswer> }>(prefs.setting('nuocai'), {}); return { month, got: d.month === month ? d.got ?? {} : {} } }
/** Bài đang được đọc nhiều lên ở một thứ tiếng mà kể được lâu. Chỉ giữ những bài qua được bộ lọc nên nhẹ. */
const storiesIn = (lang: string) => share(`kelau:${lang}`, () => kept(`kelau:${lang}`, async () => { const r = await wiki.lifts(lang, Date.now(), 150), known = (await wiki.known(lang, r.list.map(x => x.title))).filter(tellable), ok = new Set(known.map(k => k.title)); return { month: r.month, rise: r.list.filter(x => ok.has(x.title)), known } }, v => v.rise.length > 0))
/** Các chủ đề đã đem so, mới nhất đứng đầu. */
const seenLands = (): Seen[] => { const s = prefs.setting('nuocxem'), { got } = landSaid(); return s ? withAi(cleanSeen(parsed(s, [])), t => (got[landKey('chon', { topic: `${t.lang}:${t.title}` })] as Overview | undefined)?.picks.map(p => p.lang)) : pastLooks(got) }
const myLands = () => ({ picked: pickedLands(), often: personal().scan.countries, niches: ctx.store.niches(), recents: ctx.store.recents() })
/** Chủ đề AI chọn hôm nay, mỗi tiếng của app một danh sách. had: các chủ đề đã gợi ý, để hôm sau không lặp. */
interface TopicsSaid { day: string; got: Record<string, LandIdea[]>; had: string[] }
const topicsSaid = (): TopicsSaid => { const d = parsed<Partial<TopicsSaid>>(prefs.setting('nuocgoi'), {}), day = dayOf(Date.now()); return { day, got: d.day === day ? d.got ?? {} : {}, had: Array.isArray(d.had) ? d.had.map(String) : [] } }
/** Tìm bài thật cho từng chủ đề AI nghĩ ra. Tên bài viết lệch thì tìm bài gần nhất, không ra thì bỏ chủ đề đó. */
async function groundTopics(l: Hint[]): Promise<LandIdea[]> {
  const real = await wiki.real('en', l.map(h => h.wiki)); for (const h of l) if (!real[h.wiki]) { const t = (await wiki.search(h.wiki, 'en').catch(() => []))[0]; if (t) real[h.wiki] = t.title }
  const known = new Map((await wiki.known('en', [...new Set(Object.values(real))])).map(k => [k.title, k])), seen = new Set<string>()
  return l.flatMap(h => { const i = ideaOf(h, known.get(real[h.wiki] ?? '')); if (!i || seen.has(i.en)) return []; seen.add(i.en); return [i] })
}
/** Số liệu mở của một nước để gửi cho AI và để ghi lại lúc chốt. Không có số của YouTube. */
async function landFacts(land: Land | null, lang: string, country: string, names: string[], google: boolean) {
  const list = google ? await trends(country).catch(() => undefined) : undefined; return clues(land, { country, lang, market: await marketOf(country), hot: list && hotIn(names, list), room: null, now: Date.now() }).filter(c => c.id !== 'cho' && (google || c.id !== 'google'))
}
/** Tín hiệu của một chủ đề. Từ của Google Trends thì tìm bài Wikipedia gần nhất trước. null: không có bài hoặc chưa có số. */
async function gaugeOf(x: { text: string; lang: string; title?: string }): Promise<Signal | null> {
  const tongue = String(x?.lang), word = clean(String(x?.text ?? '')).slice(0, 200), id = `${tongue}:${x.title ?? word}`; if (!LANGS.includes(tongue) || lost.has(id)) return null
  const at = x.title ? { lang: tongue, title: String(x.title), about: '' } : await kept(`tim:${tongue}:${fold(word)}`, async () => (await wiki.search(word, tongue))[0] ?? null, v => !!v); if (!at) { lost.add(id); return null }
  try { const d = await topicReads(at); return signal(d.topic.title, tongue, d.months, d.total) } catch (e) { if (e instanceof AppError && e.code === 'notfound') { lost.add(id); return null } throw e }
}

// Sao lưu: một file chỉ gồm nội dung người dùng tự làm. Không có key và số liệu YouTube.
interface Keep { dir: string | null; last: number | null; error: string | null }
const keep = (): Keep => { try { return { dir: null, last: null, error: null, ...JSON.parse(prefs.setting('saoluu') ?? '{}') } } catch { return { dir: null, last: null, error: null } } }
const setKeep = (p: Partial<Keep>) => prefs.setSetting('saoluu', JSON.stringify({ ...keep(), ...p }))
const undoFile = join(dataDir, 'truoc-khi-khoi-phuc.json')
/** Mở cả phần thật và phần mẫu, kể cả phần đang không dùng. */
function withStores<T>(f: (get: (sample: boolean, create?: boolean) => Store | null) => T): T {
  const opened: Store[] = []
  try { return f((sample, create = false) => { if (sample === ctx.sample) return ctx.store; const file = join(dataDir, sample ? 'mau.db' : 'data.db'); if (!create && !existsSync(file)) return null; const s = new Store(file); opened.push(s); return s }) }
  finally { opened.forEach(s => s.close()) }
}
const snapshot = (): Backup => withStores(get => pack(get(false), get(true), prefs, app.getVersion(), Date.now()))
/** Ghi ra file tạm rồi đổi tên, để mất điện giữa chừng cũng không hỏng bản cũ. */
function writeSafe(file: string, b: Backup) { const tmp = file + '.tmp'; try { writeFileSync(tmp, JSON.stringify(b)); renameSync(tmp, file) } catch (e) { rmSync(tmp, { force: true }); throw e } }
function backupTo(dir: string) {
  try {
    if (!statSync(dir).isDirectory()) throw new Error(tr('không phải thư mục'))
    writeSafe(join(dir, fileName(Date.now())), snapshot())
    for (const n of tooOld(readdirSync(dir))) rmSync(join(dir, n), { force: true })
    setKeep({ last: Date.now(), error: null })
  } catch { const m = tr('Không ghi được vào thư mục sao lưu. Kiểm tra thư mục còn đó và ổ đĩa còn chỗ, hoặc chọn thư mục khác.'); setKeep({ error: m }); throw new AppError('other', m) }
}
function weekly() {
  const k = keep(); if (!k.dir || (k.last && !k.error && Date.now() - k.last < WEEK)) return
  try { if (worthSaving(snapshot())) backupTo(k.dir) } catch (e) { if (!k.error) win?.webContents.send('changed', e instanceof AppError ? e.message : null) }
}
const backups = () => { const k = keep(), found = k.dir ? (() => { try { return readdirSync(k.dir).filter(n => /^TimNgach-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse() } catch { return [] } })() : []; return { ...k, keep: KEEP, found, undo: existsSync(undoFile) } }
let picked: Backup | null = null
function readBackup(file: string) {
  let raw: string
  try { if (statSync(file).size > 200_000_000) throw new AppError('input', tr('File này quá lớn, không phải bản sao lưu của Creator Manager.')); raw = readFileSync(file, 'utf8') }
  catch (e) { throw e instanceof AppError ? e : new AppError('other', tr('Không mở được file này.')) }
  picked = unpack(raw); return summary(picked)
}
function restore() {
  const b = picked; if (!b) throw new AppError('input', tr('Chọn file sao lưu trước.'))
  try { writeSafe(undoFile, snapshot()) } catch { throw new AppError('other', tr('Chưa khôi phục: không lưu được bản dự phòng của dữ liệu hiện tại. Kiểm tra ổ đĩa còn chỗ.')) }
  ctx.queue.stop(); room.stopAll()
  withStores(get => { for (const sample of [false, true]) { const o = sample ? b.sample : b.real; if (o) { const s = get(sample, true)!; s.replaceOwn(o, Date.now()); s.setSetting('lastDaily', '') } } })
  prefs.replaceShared(b.shared); prefs.setSetting('chobao', '{}'); picked = null; applyTheme(); speak(); open()
  setTimeout(() => { win?.webContents.reload(); void refresh(ctx.store, ctx.yt, Date.now()).then(r => { goals(r.fired); win?.webContents.send('changed', null) }, () => {}); void runQueue() }, 100)
}

async function pdf(html: string): Promise<Uint8Array> {
  const tmp = join(dataDir, `bao-cao-${Date.now()}.html`); writeFileSync(tmp, html)
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } })
  try { await w.loadFile(tmp); return await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { top: .7, bottom: .7, left: .7, right: .7 } }) }
  finally { w.destroy(); rmSync(tmp, { force: true }) }
}
/** Chụp cả trang báo cáo thành một ảnh nét gấp đôi, dài bao nhiêu cũng đủ. */
async function picture(html: string): Promise<Uint8Array> {
  const tmp = join(dataDir, `bao-cao-${Date.now()}.html`); writeFileSync(tmp, html)
  const w = new BrowserWindow({ show: false, width: 1100, height: 900, useContentSize: true, webPreferences: { offscreen: true, sandbox: true } })
  try {
    await w.loadFile(tmp); const at = w.webContents.debugger; at.attach('1.3')
    const { cssContentSize: size } = await at.sendCommand('Page.getLayoutMetrics'), shot = await at.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 2 } })
    return Buffer.from(shot.data, 'base64')
  } finally { w.destroy(); rmSync(tmp, { force: true }) }
}

function forYouPrefs(): ForYouPrefs {
  try { return cleanForYou(JSON.parse(prefs.setting('danhcho') ?? '{}')) } catch { return cleanForYou({}) }
}
function cleanForYou(p: Partial<ForYouPrefs>): ForYouPrefs {
  const topics = [...new Set((Array.isArray(p.topics) ? p.topics : []).map(t => categoryId(String(t))).filter(t => t !== null))].slice(0, 4)
  // Chưa từng chọn thì gợi ý sẵn vài thể loại; người dùng đã bỏ hết thì giữ đúng là không chọn.
  const none = Array.isArray(p.topics) && !p.topics.length
  return { country: p.country === ANY || COUNTRIES.some(c => c.code === p.country) ? p.country! : 'US', days: p.days === 30 ? 30 : 7, topics: topics.length || none ? topics : [...DEFAULT_CATS] }
}
const titleCache = new Map<string, Title[]>()
const trendCache = new Map<string, { at: number; list: Trend[] }>()
async function trends(country: string, fresh = false): Promise<Trend[]> {
  if (!COUNTRIES.some(c => c.code === country)) throw new AppError('input', tr('Chọn một nước trong danh sách.'))
  const hit = trendCache.get(country)
  if (hit && !fresh && Date.now() - hit.at < 3_600_000) return hit.list
  const list = await fetchTrends(country, http); trendCache.set(country, { at: Date.now(), list }); return list
}

function newIdea(x: Partial<Idea>): Idea { const c = cleanIdea(x), now = Date.now(); if (!c.title) throw new AppError('input', tr('Đặt tên cho ý tưởng.')); return ctx.store.addIdea(stamp({ id: 0, title: c.title, stage: c.stage ?? 'ytuong', notes: c.notes ?? '', niche: c.niche ?? null, refs: c.refs ?? [], createdAt: now, updatedAt: now }, now)) }
const handlers: Record<string, (...a: any[]) => unknown> = {
  boot,
  /** 'cu': mở lại kết quả đã quét. 'moi': lấy số mới dù vừa quét hôm nay. */
  scan: async (q: Query, how?: 'cu' | 'moi') => {
    const { store, service } = ctx, id = `quet:${JSON.stringify(q)}`
    const r = await service.scan(q, how === 'cu' ? KEEP_DAYS * DAY : how === 'moi' ? HOUR : undefined, undefined, undefined, s => win?.webContents.send('ai', id, s))
    if (store === ctx.store) store.putRecent(cleanQuery(q), Date.now()); return r
  },
  recents: () => ctx.store.recents(),
  /** Các cụm có sẵn trong máy để gợi ý khi gõ ở ô Từ khóa. */
  known: (): Known => ({ recent: ctx.store.recents().flatMap(r => Object.values(r.query.terms)), saved: ctx.store.keywords().map(k => k.text), tags: ctx.service.tags() }),
  titles: async (text: string, country: string) => {
    const t = clean(String(text)).slice(0, 100), lang = hintLang(t, String(country)), key = `${lang}:${t.toLowerCase()}`, hit = titleCache.get(key); if (hit) return hit
    const l = await wiki.titles(t, lang); if (!l) return []
    if (titleCache.size >= 300) titleCache.delete(titleCache.keys().next().value!)
    titleCache.set(key, l); return l
  },
  dropRecent: (q: Query) => { ctx.store.dropRecent(cleanQuery(q)); return ctx.store.recents() },
  /** Dấu trên thẻ video: đã lưu ở ngách nào, đã mở xem chưa. */
  marks: () => ({ saved: ctx.store.saved(), seen: ctx.store.seen() }),
  see: (id: string, on: boolean) => ctx.store.see(videoId(id), on !== false, Date.now()),
  more: (q: Query) => ctx.service.more(q),
  /** Mọi thứ của riêng người dùng ở trang Dành cho bạn: video mới, việc dở, việc hôm nay, mục tiêu tuần, chuỗi ngày. */
  today: (country: string) => {
    const now = Date.now(), day = dayOf(now), j = journal(), ideas = ctx.store.ideas(), news = ctx.service.waiting(), half = ideas.find(i => i.draft && i.stage !== 'dang' && !['goc', 'doc'].includes(String(resume(i.draft)))), idle = ideas.find(i => i.stage === 'ytuong' && !i.draft?.parts.length)
    const old = parsed<{ day: string; jobs: Todo[] } | null>(ctx.store.setting('viechomnay'), null), real = (t: Todo) => !('id' in t) || ideas.some(i => i.id === t.id), few = (i?: Idea) => i ? { id: i.id, title: i.title } : null
    const jobs = old?.day === day && old.jobs.every(real) ? old.jobs : plan({ fresh: news.reduce((n, f) => n + f.count, 0), where: news[0]?.niche ?? 0, draft: few(half), idea: few(idle), follows: ctx.store.follows().length, niches: ctx.store.niches().length, hunt: !!asker('gợi ý') })
    if (jobs !== old?.jobs) ctx.store.setSetting('viechomnay', JSON.stringify({ day, jobs }))
    const topic = dayful().got[todayKey('chude', { country: String(country) })] as Subject | undefined
    const told = ctx.service.brief()
    return { news, told: { ...told, hits: told.hits.slice(0, 12), all: told.hits.length }, draft: half ? { ...few(half)!, ...progress(half.draft) } : null, idea: few(idle), recent: ctx.store.recents()[0] ?? null, jobs: jobs.map(t => ({ ...t, done: doneJob(t, j, now) })), got: reached(j, personal().aim.what, now), week: weekOf(j, now), chain: chain(j, now), topic: topic ?? null, kept: !!topic && ideas.some(i => i.title.toLowerCase() === topic.title.toLowerCase()) }
  },
  /** Những mã chưa có ở lần xem trước của một danh sách, và lần xem trước là lúc nào. */
  newHere: (what: string, ids: string[], more: boolean) => {
    const all = parsed<Record<string, Before>>(ctx.store.setting('thay'), {}), now = Date.now(), k = String(what).slice(0, 300), list = (Array.isArray(ids) ? ids : []).map(String).slice(0, 1000), r = more === true ? { known: widen(all[k], list, now), fresh: [], since: 0 } : visit(all[k], list, now)
    ctx.store.setSetting('thay', JSON.stringify(Object.fromEntries(Object.entries({ ...all, [k]: r.known }).filter(([, v]) => now - v.at < KEEP_DAYS * DAY).sort((a, b) => b[1].at - a[1].at).slice(0, 40)))); return { fresh: r.fresh, since: r.since }
  },
  todayAsk: (job: DayJob, x: DayAsk, again: boolean) => {
    const country = COUNTRIES.some(c => c.code === x.country) ? x.country : ANY, ask: DayAsk = { ...x, country }, id = todayKey(job, ask), was = dayful(); if (!again && was.got[id]) return was.got[id]
    return share(id, async () => {
      const me = personal().me, deep = job === 'chude' || job === 'hoi', none = () => []; const [list, up] = await Promise.all([country === ANY ? [] : trends(country).catch(none), deep ? risingOf(wikiLang(country)).then(r => r.list.map(t => t.title), none) : []])
      const got = await askToday(asker('gợi ý'), job, ask, { me, niches: ctx.store.niches().map(n => n.name), ideas: ctx.store.ideas().map(i => i.title), trends: list, rising: up, had: was.had }, live(id)), d = dayful()
      prefs.setSetting('homnay', JSON.stringify({ day: d.day, got: Object.fromEntries(Object.entries({ ...d.got, [id]: got }).slice(-30)), had: 'angle' in got ? [got.title, ...d.had].slice(0, 30) : d.had })); return got
    })
  },
  forYouPrefs,
  setForYouPrefs: (p: ForYouPrefs) => prefs.setSetting('danhcho', JSON.stringify(cleanForYou(p))),
  trends,
  trendingMore: (p: ForYouPrefs) => { const t = translated(); return ctx.service.trendingMore(cleanForYou(p), (id, c) => catTerm(id, c, t)) },
  similar: (id: string, words: string[], country: string, days: number, next: boolean) => ctx.service.similar(String(id), (Array.isArray(words) ? words : []).map(w => String(w).slice(0, 100)), COUNTRIES.some(c => c.code === country) ? country : ANY, DAYS.some(([d]) => d === days) ? days : 365, next === true),
  trending: (p: ForYouPrefs, fresh: boolean) => { const t = translated(); return ctx.service.trending(cleanForYou(p), fresh, (id, c) => catTerm(id, c, t)) },
  queue: () => ctx.queue.status(),
  queueAdd: (list: Query[]) => { const n = ctx.queue.add(list); void runQueue(); return n },
  /** Thêm nhiều nhóm một lần, mỗi nhóm có tên, lịch lặp và giờ hẹn riêng. undo: mã để bỏ các mục vừa thêm, 0 là không có mục mới. */
  queueFill: (sets: { list: Query[]; extra?: Extra }[]) => { const q = ctx.queue, ids = sets.flatMap(s => q.put(s.list, s.extra)); void runQueue(); return { added: ids.length, undo: ids.length ? undoable(() => { q.remove(ids) }) : 0 } },
  queuePause: (on: boolean) => { ctx.queue.pause(on); if (!on) void runQueue() },
  queueFirst: (id: number) => { ctx.queue.first(Number(id)); void runQueue() },
  queueMove: (id: number, before: number | null) => ctx.queue.move(Number(id), before === null ? null : Number(before)),
  queueAgain: (ids: number[]) => { const n = undoable(ctx.queue.again(ids)); void runQueue(); return n },
  queueEdit: (ids: number[], p: Parameters<Queue['edit']>[1]) => { const n = undoable(ctx.queue.edit(ids, p)); void runQueue(); return n },
  queueRemove: (ids: number[]) => undoable(ctx.queue.remove(ids)),
  queueClear: () => undoable(ctx.queue.clear()),
  /** Xem nhanh: vài video nhiều view nhất của một mục, lấy từ kết quả còn trong máy. */
  queueLook: (id: number) => { const i = ctx.queue.status().items.find(x => x.id === Number(id)); if (!i) return null; const r = ctx.service.kept(i.query, markOf(i)); return { rows: sortRows(r.rows, 'views').slice(0, 5), all: r.rows.length, fetchedAt: r.fetchedAt } },
  queueMerge: (ids: number[]) => { const tell = live('hang:gop'); return ctx.service.merge(chosenItems(ids).map(i => ({ name: nameOf(i.query), q: i.query, mark: markOf(i) })), async (at, of, got, name) => { tell({ at, of, got, name }); await breathe() }) },
  exportQueue: (ids: number[]) => save(tr('Danh sách quét'), 'xlsx', async () => { const tell = live('hang:xuat'), l = chosenItems(ids); return queueToExcel(l.map(item => ({ item, rows: ctx.service.kept(item.query, markOf(item)).rows })), ctx.sample, async (at, of, name) => { tell({ at, of, got: 0, name }); await breathe() }) }),
  /** Nhờ AI một việc ở Danh sách chờ. Chữ hiện dần theo mã của câu hỏi. */
  queueAsk: (job: QueueJob, x: Wish) => { const id = queueKey(job, x); return share(id, () => askQueue(asker('gợi ý'), job, x, live(id))) },
  /** Đọc từ khóa trong một file CSV, không lưu file lại. null: người dùng đổi ý. */
  wordsFromFile: async () => { const f = await openCsv(); if (!f) return null; const t = parseCsv(f.text), k = t.keyword ?? 0; return { name: f.name, words: readWords(t.rows.map(r => r[k] ?? '').join('\n')) } },
  kits: () => kits(),
  setKits: (l: Kit[]) => { prefs.setSetting('mauquet', JSON.stringify(cleanKits(l))); return kits() },
  terms: (id: string) => { if (!category(id)) throw new AppError('input', tr('Chọn một thể loại trong danh sách.')); return terms(id) },
  /** Các thể loại đang phải tìm bằng tiếng Anh ở nước này. */
  gaps: (ids: string[], countries: string[]) => { const t = translated(); return ids.filter(i => category(i) && countries.some(c => isGap(i, c, t))) },
  translate: async (text: string, countries: string[], id: string | null) => {
    const ai = helper('dịch')
    const x = id === null ? null : category(id), old = translated(), known = countries.filter(c => COUNTRIES.some(k => k.code === c)), want = x ? known.filter(c => isGap(x.cat.id, c, old)) : known
    const word = x ? `${x.cat.name} (${x.cat.en})` : clean(String(text)).slice(0, 200)
    if (!word) throw new AppError('input', tr('Nhập từ khóa cần dịch.'))
    const tell = live(`tukhoa:${id ?? text}`), by = (r: Record<string, string>) => Object.fromEntries(known.flatMap(c => r[langOf(c)] ? [[c, r[langOf(c)]!]] : []))
    const got = want.length ? await translate(ai, word, want, http, r => tell(by(r))) : {}
    if (x) { const t = translated(); t[x.cat.id] = { ...t[x.cat.id], ...got }; prefs.setSetting('dich', JSON.stringify(t)); return Object.fromEntries(known.map(c => [c, catTerm(x.cat.id, c, t)])) }
    return by(got)
  },
  ideas: () => { ctx.store.purge(Date.now()); return ctx.store.ideas().map(i => ({ ...i, videos: i.refs.map(r => ctx.store.video(r)) })) },
  /** Cho con mèo hỗ trợ: tài liệu hướng dẫn, có gì mới ở bản đang dùng, và video hoặc kênh của một link dán vào. */
  manual: () => guide(),
  news: () => { try { return recent(readFileSync(join(__dirname, 'release-notes.md'), 'utf8'), app.getVersion(), 3) } catch { return [] } },
  byLink: (link: string) => ctx.service.lookup(String(link).slice(0, 500)),
  addIdea: (x: Partial<Idea>) => newIdea(x),
  patchIdea: (id: number, p: Partial<Idea>) => { const now = Date.now(), old = idea(id), next = { ...old, ...cleanIdea(p), updatedAt: now }, x = old.stage === 'dang' ? next : stamp(next, now); ctx.store.saveIdea(x); return x },
  /** Ý tưởng ghi chung một ô ở ngách từ bản cũ: mỗi dòng thành một ý tưởng. */
  splitIdeas: (id: number) => {
    const n = niche(id), lines = [...new Set(n.ideas.split('\n').map(l => l.replace(/^[\s\-*•]+/, '').trim()).filter(Boolean))], had = new Set(ideasOf(id).map(i => i.title)), now = Date.now()
    for (const l of lines) if (!had.has(l.slice(0, 200))) ctx.store.addIdea({ title: l.slice(0, 200), stage: 'ytuong', notes: l.length > 200 ? l : '', niche: id, refs: [], createdAt: now, updatedAt: now })
    ctx.store.saveNiche({ ...n, ideas: '', updatedAt: now }); return lines.length
  },
  /** undo: mã để hoàn tác, 0 là không có gì mới. */
  addIdeaRefs: (id: number, refs: string[]) => {
    const x = idea(id), all = cleanIdea({ refs: [...x.refs, ...refs] }).refs!, fresh = all.filter(r => !x.refs.includes(r)); ctx.store.saveIdea({ ...x, refs: all, updatedAt: Date.now() })
    return { title: x.title, undo: fresh.length ? undoable(() => { const y = idea(id); ctx.store.saveIdea({ ...y, refs: y.refs.filter(r => !fresh.includes(r)) }) }) : 0 }
  },
  /** Thêm nhiều ý tưởng một lần, bỏ qua tên đã có. angle: góc kể, để sẵn trong kịch bản. notes: ghi chú. */
  addIdeas: (list: { title: string; angle?: string; notes?: string }[], to: number | null) => {
    const had = new Set(ctx.store.ideas().map(i => i.title.toLowerCase())), at = to === null ? null : niche(to).id, now = Date.now(), ids: number[] = []
    for (const [i, p] of list.slice(0, 100).entries()) { const c = cleanIdea({ title: p.title, notes: p.notes }), k = c.title?.toLowerCase(); if (!k || had.has(k)) continue; had.add(k); ids.push(ctx.store.addIdea({ title: c.title!, stage: 'ytuong', notes: c.notes ?? '', niche: at, refs: [], createdAt: now, updatedAt: now - i, draft: { ...fresh(lang(), personal().tone), angle: String(p.angle ?? '').slice(0, 400) } }).id) }
    return { ids, undo: ids.length ? undoable(() => { for (const id of ids) ctx.store.deleteIdea(id) }) : 0 }
  },
  /** Mọi thứ trang Viết kịch bản cần. going: các việc AI đang làm dở cho bài này. */
  draft: (id: number) => { ctx.store.purge(Date.now()); const x = idea(id); return { idea: { ...x, videos: x.refs.map(r => ctx.store.video(r)) }, draft: draftOf(x), tellings: Object.fromEntries([...x.refs, ...moldsNow().map(m => m.id)].flatMap(r => { const t = ctx.store.telling(r); return t ? [[r, t]] : [] })), molds: moldsNow().filter(m => ctx.store.telling(m.id)).map(({ id, name, channel }) => ({ id, name, channel })), going: [...going.keys()].filter(k => k.startsWith(`viet:${id}:`)).map(k => k.split(':').slice(2).join(':')) } },
  editDraft: (id: number, list: Change[]) => { const tone = list.findLast(c => 'ask' in c && c.ask.tone) as Extract<Change, { ask: unknown }> | undefined; if (tone) prefs.setSetting('canhan', JSON.stringify(cleanPrefs({ ...personal(), tone: tone.ask.tone }))); return saveDraft(id, list) },
  writeOpenings: (id: number) => compose(id, 'mo', async (x, d, show) => { const openings = await writeOpenings(asker('viết'), x.title, d, howOf(d), show); return () => ({ openings }) }),
  writeOutline: (id: number) => compose(id, 'dany', async (x, d, show) => { const l = await writeOutline(asker('viết'), x.title, d, howOf(d), show); return now => ({ outline: l.map((o, i) => ({ ...o, id: nextId(now) + i })) }) }),
  writePart: (id: number, at: number, how: How) => compose(id, `doan:${Number(at)}`, async (x, d, show) => { const wrote = await writePart(asker('viết'), x.title, d, at, how, show); return () => ({ at, wrote }) }),
  /** Dịch từng lượt, lượt nào xong lưu lượt đó. Trả về các thay đổi đã lưu và lỗi nếu đứt giữa chừng. */
  translateDraft: (id: number, to: string) => share(`viet:${id}:dich:${to}`, async () => {
    if (!COUNTRIES.some(c => c.lang === to)) throw new AppError('input', tr('Chọn một ngôn ngữ trong danh sách.'))
    const store = ctx.store, x = idea(id), done: Change[] = []; let error: string | undefined, rest: AppError['rest']
    try { await translateDraft(asker('dịch'), x.title, draftOf(x), to, c => { if (store !== ctx.store) throw new AppError('other', tr('Kho dữ liệu đã đổi trong lúc chờ. Thử lại.')); saveDraft(id, [c]); done.push(c) }, live(`viet:${id}:dich:${to}`)) } catch (e) { if (!done.length) throw e; error = (e as Error).message; rest = (e as AppError).rest }
    return { changes: done, left: stale(draftOf(idea(id)), idea(id).title, to).length, ...(error && { error, rest }) }
  }),
  telling: (video: string) => ctx.store.telling(videoId(video)),
  /** Phân tích cách kể từ kịch bản đã có trong máy. again: làm lại dù đã có. */
  readTelling: (video: string, again: unknown) => { const v = videoId(video), had = ctx.store.telling(v); return had && again !== true ? had : share(`cachke:${v}`, async () => { const store = ctx.store, t = await tellingOf(asker('phân tích'), store.script(v)?.lines ?? [], live(`cachke:${v}`)); if (store === ctx.store) store.putTelling(v, t); return t }) },
  points: (video: string) => ctx.store.points(videoId(video)),
  /** Rút ý chính từ kịch bản đã có trong máy. again: làm lại dù đã có. */
  readPoints: (video: string, again: unknown) => { const v = videoId(video), had = ctx.store.points(v); return had && again !== true ? had : share(`ychinh:${v}`, async () => { const store = ctx.store, l = await pointsOf(asker('tóm tắt'), store.script(v)?.lines ?? [], live(`ychinh:${v}`)); if (store === ctx.store && store.script(v)) store.putPoints(v, l); return l }) },
  chats: (video: string) => ctx.store.chats(videoId(video)),
  /** Hỏi AI một câu về kịch bản đã có trong máy. Trả lời xong thì lưu, kể cả khi người dùng đã đóng hộp. */
  askScript: (video: string, ask: string): Promise<Chat[]> => { const v = videoId(video), q = String(ask).trim().slice(0, 1000); return share(`hoi:${v}:${q}`, async () => { const store = ctx.store, say = await answerOf(asker('trả lời'), store.script(v)?.lines ?? [], store.chats(v), q, live(`hoi:${v}`)), l = [...store.chats(v), { ask: q, say }].slice(-30); if (store === ctx.store && store.script(v)) store.putChats(v, l); return l }) },
  talks: () => prefs.talks().map(({ id, title, at, pin }) => ({ id, title, at, pin: !!pin, busy: room.busy(id) })),
  findTalks: (q: string) => seek(prefs.talks(), String(q).slice(0, 200)),
  talk: (id: number) => prefs.talk(Number(id)),
  /** Ghi câu hỏi vào cuộc trò chuyện, chưa hỏi AI. id null: cuộc mới. files: số của tệp đã có, hoặc tệp vừa thêm. edit: sửa câu hỏi thứ mấy, các câu sau nó bị bỏ. refs: ngách và ý tưởng được nhắc bằng @. draw: nhờ vẽ ảnh theo khổ này. undo: mã để lấy lại phần vừa bỏ, 0 là không bỏ gì. */
  chatPut: (id: number | null, ask: string, files: unknown, edit: unknown, refs: unknown, draw: unknown): { talk: Talk; undo: number } => {
    const old = id === null ? null : prefs.talk(Number(id)), at = Number.isInteger(edit) ? edit as number : null, talk = room.put(id === null ? null : Number(id), String(ask), (Array.isArray(files) ? files : []).flatMap((f): Adding[] => typeof f === 'number' ? [f] : f?.bytes instanceof Uint8Array ? [{ name: basename(String(f.name)), bytes: f.bytes }] : []), at, refsOf(refs), SHAPES.find(s => s === draw) ?? null)
    return { talk, undo: old && at !== null && (old.list[at]?.say || old.list.length > at + 1) ? undoable(() => { const now = prefs.talk(old.id); room.restore({ ...old, list: [...old.list, ...(now?.list.slice(at + 1) ?? [])] }) }) : 0 } // đã hỏi tiếp rồi mới hoàn tác thì giữ cả các câu mới
  },
  /** Trả lời câu hỏi gần nhất, viết tới đâu báo tới đó. Rời trang vẫn làm tiếp và vẫn lưu. null: cuộc trò chuyện đã bị xóa. as: model người dùng chọn cho riêng lần trả lời này, Cài đặt giữ nguyên. */
  chatRun: (id: number, as: unknown) => { const { me, ...p } = personal(), want = seatOf(as), ai = want?.ai ?? p.ai, model = want?.model ?? p.models[ai], niches = ctx.store.niches(), ideas = ctx.store.ideas(); return room.run(Number(id), { by: signal => asker('trả lời', signal, want), draw: signal => painter(ai, signal), ai, model, me, guide: guide(), have: mine(niches, ideas), facts: factsOf({ version: app.getVersion(), model: modelOf(ai, model).name, youtube: !ctx.sample, niches: niches.length, ideas: ideas.length }) }, live(`chat:${id}`)) },
  chatStop: (id: number) => room.stop(Number(id)),
  chatHold: (id: number, files: unknown) => room.hold(Number(id), Array.isArray(files) ? files.map(Number) : []),
  renameTalk: (id: number, title: string) => room.rename(Number(id), String(title)),
  pinTalk: (id: number, on: unknown) => room.pin(Number(id), on === true),
  /** Hiện bản trả lời khác của một câu hỏi. */
  chatPick: (id: number, at: number, spot: number) => room.pick(Number(id), Number(at), Number(spot)),
  deleteTalk: (id: number) => undoable(room.drop(Number(id))),
  /** Ảnh đã gửi trong cuộc trò chuyện, để hiện lại. Tệp khác thì null. */
  talkFile: (id: number) => { const f = prefs.talkFile(Number(id)); return f?.kind === 'anh' ? `data:${f.mime};base64,${Buffer.from(f.data).toString('base64')}` : null },
  /** Tải một ảnh trong cuộc trò chuyện về máy, vào cùng chỗ với ảnh bìa. */
  artSave: (id: number) => { const { f, ext } = artOf(id); return savePic({ bytes: f.data, ext }, safeName(f.name.replace(/\.[^.]+$/, ''), 'anh')) },
  artCopy: (id: number) => copyPic(artOf(id).f.data),
  /** Người dùng vừa nạp tiền hay sửa key thì cho mọi model thử lại, không bắt đợi hết giờ nghỉ. */
  wake: () => { spares.wake(); return boot() },
  /** Ý tưởng mới lấy video này làm mẫu để học cách kể, sẵn sàng cho trang Viết kịch bản. */
  retell: (video: string, title: string) => { const v = videoId(video), x = newIdea({ title: String(title), refs: [v] }); saveDraft(x.id, [{ ask: { sample: v } }]); return x.id },
  deleteIdea: (id: number) => undoable(ctx.store.deleteIdea(id)),
  profile: async (link: string) => { const store = ctx.store, r = await ctx.service.profile(link); if (store === ctx.store) store.peek(r.channel.id); return r },
  /** Trang Soi kênh lúc chưa mở kênh nào: kênh vừa soi, kênh theo dõi, và kênh đáng soi gặp trong các lần quét. Không gọi YouTube. */
  chanStart: () => {
    ctx.store.purge(Date.now()); const peeks = ctx.store.peeks().map(c => c.id), follows = ctx.store.follows()
    return { peeks: cardsFor(peeks), follows: cardsFor(follows).slice(0, 24), finds: finds(ctx.service.stock(), personal().fresh, Date.now(), new Set([...peeks, ...follows])) }
  },
  chanCards: (ids: string[], mark: unknown) => cardsFor((Array.isArray(ids) ? ids : []).slice(0, 20).map(channelId), markOk(mark)),
  /** Đọc một kênh rồi gói gọn, cho bảng nhiều kênh. */
  chanLine: async (link: string): Promise<Card> => { const store = ctx.store, r = await ctx.service.profile(link); if (store !== ctx.store) throw new AppError('other', tr('Kho dữ liệu đã đổi trong lúc chờ. Thử lại.')); store.peek(r.channel.id); return cardFor(r.channel.id, notesNow())! },
  chanNotes: notesNow,
  /** Đổi mốc view hoặc lý do theo dõi của một kênh. */
  chanNote: (id: string, p: { mark?: number | null; why?: string }): Notes => {
    const m = putNote(notesNow(), channelId(id), { ...('mark' in p && { mark: p.mark }), ...('why' in p && { why: String(p.why ?? '') }) }, Date.now()); ctx.store.setSetting('kenhghi', JSON.stringify(m)); return m
  },
  chanNamed: (name: string) => ctx.service.named(String(name).slice(0, 100)),
  /** Đoán @tên trong lúc gõ. Không dùng lượt tìm. */
  chanGuess: (name: string) => ctx.service.guess(String(name).slice(0, 100)),
  chanSearch: (name: string) => ctx.service.nameSearch(String(name)),
  /** Kênh khác có video cùng chủ đề. Dùng lượt tìm của YouTube. */
  chanKin: (words: string[], self: string, country: string) => ctx.service.kin((Array.isArray(words) ? words : []).map(w => String(w).slice(0, 100)), channelId(self), nation(country, ANY)),
  /** scripts: video nào đã có kịch bản. said: các câu AI đã trả lời về kênh này, mới nhất đứng đầu. molds: khuôn đã rút từ các video này. */
  chanWork: (id: string, videos: string[]) => {
    const k = channelId(id), list = (Array.isArray(videos) ? videos : []).slice(0, 300).map(videoId), got = Object.entries(chanSaid()).filter(([, s]) => s.channel === k).map(([key, s]) => ({ key, at: s.at, got: s.got }))
    return { scripts: list.filter(v => ctx.store.script(v)?.lines.length), told: list.filter(v => ctx.store.telling(v)), said: got }
  },
  /** Nhờ AI đọc kịch bản của các video đã chọn. Khuôn rút xong thì lưu luôn để dùng ở Viết kịch bản. */
  chanAsk: (job: ChanJob, id: string, videos: string[], again: unknown): Promise<ChanAnswer> | ChanAnswer => {
    if (!Object.hasOwn(SPAN, String(job))) throw new AppError('input', tr('Có lỗi trong app. Thử lại; nếu vẫn lỗi, mở lại app.')); const k = channelId(id), list = [...new Set((Array.isArray(videos) ? videos : []).map(videoId))].sort(), key = workKey(job, list), had = needs(job, list.length) ? chanSaid()[key]?.got : undefined
    return had && again !== true ? had : share(key, async () => {
      const store = ctx.store, me = personal().me, got = await askChannel(asker(job === 'ytuong' ? 'gợi ý' : 'phân tích'), job, { scripts: list.map(v => store.script(v)?.lines ?? []), about: me.about, had: me.read ? store.ideas().map(i => i.title) : [] }, live(key)); if (store !== ctx.store) return got
      store.setSetting('kenhai', JSON.stringify(putSaid(chanSaid(store), key, k, got, Date.now())))
      if (job === 'khuon') { const { name, ...t } = got as MoldAnswer, m = moldId(list); store.putTelling(m, t); store.setSetting('khuon', JSON.stringify(cleanMolds([{ id: m, name, videos: list, channel: store.channel(k)?.title ?? '', at: Date.now() }, ...moldsNow().filter(o => o.id !== m)]))) }
      return got
    })
  },
  /** Cột AI của một kênh: lời kể và các câu đã hỏi. */
  chanHeard: (id: string) => heardNow()[channelId(id)] ?? null,
  /** AI nghe lời các video rồi kể kênh làm thế nào. Kể lại thì thay bản cũ. */
  chanTell: (id: string, videos: string[]): Promise<Tale> => { const k = channelId(id), key = `kenhke:${k}`; return share(key, async () => {
    const store = ctx.store, list = heardIds(videos), t = await tellChannel(asker('phân tích'), list, list.map(v => store.script(v)?.lines ?? []), live(key)); if (store === ctx.store) store.setSetting('kenhnoi', JSON.stringify(putHeard(heardNow(store), k, { tale: t }, Date.now()))); return t }) },
  /** Hỏi AI một câu về kênh. Câu trả lời được cất cùng các câu đã hỏi. */
  chanSay: (id: string, videos: string[], ask: string): Promise<Reply> => { const k = channelId(id), q = String(ask).trim().slice(0, 1000); return share(`kenhhoi:${k}:${q}`, async () => {
    const store = ctx.store, list = heardIds(videos), past = () => heardNow(store)[k]?.talks ?? [], r = await sayChannel(asker('trả lời'), { videos: list, scripts: list.map(v => store.script(v)?.lines ?? []), about: personal().me.about, past: past() }, q, live(`kenhhoi:${k}`))
    if (store === ctx.store) store.setSetting('kenhnoi', JSON.stringify(putHeard(heardNow(store), k, { talks: [...past(), r] }, Date.now()))); return r }) },
  /** Xóa các câu đã hỏi về một kênh, lời kể giữ lại. */
  chanHush: (id: string) => { const k = channelId(id), store = ctx.store, was = heardNow()[k]?.talks ?? [], put = (talks: Reply[]) => store.setSetting('kenhnoi', JSON.stringify(putHeard(heardNow(store), k, { talks }, Date.now()))); put([]); return undoable(() => put(was)) },
  /** Viết một ý tưởng mới theo khuôn đã rút. Trả về mã ý tưởng. */
  moldWrite: (videos: string[], title: string) => { const m = moldId([...new Set((Array.isArray(videos) ? videos : []).map(videoId))].sort()); if (!ctx.store.telling(m)) throw new AppError('notfound', tr('Khuôn này không còn. Rút lại khuôn rồi thử lại.')); const x = newIdea({ title: String(title) }); saveDraft(x.id, [{ ask: { sample: m } }]); return x.id },
  /** Kênh vừa soi và kênh theo dõi, bằng số đang có trong máy. Không gọi YouTube. */
  peeks: () => { ctx.store.purge(Date.now()); return { peeks: ctx.store.peeks(), follows: ctx.store.follows().map(i => ctx.store.channel(i)).filter(c => c !== null) } },
  dropPeek: (id: string) => ctx.store.dropPeek(String(id)),
  follows: () => ctx.store.follows(),
  follow: (id: string, on: boolean) => { if (!/^UC[\w-]{22}$/.test(String(id))) throw new AppError('input', tr('Kênh không hợp lệ.')); on ? ctx.store.follow(id, Date.now()) : ctx.store.unfollow(id); return ctx.store.follows() },
  followLink: async (link: string) => {
    const store = ctx.store, c = await ctx.service.channel(link)
    if (store !== ctx.store) throw new AppError('other', tr('Kho dữ liệu đã đổi trong lúc chờ. Thử lại.'))
    const had = store.follows().includes(c.id); store.follow(c.id, Date.now()); return { title: c.title, had, follows: store.follows() }
  },
  /** Ghim, tạm ngưng một kênh; đánh dấu video đã xử lý. Trả về cả bảng để trang vẽ lại, kèm mã hoàn tác. */
  watch: () => ctx.store.watch(),
  watchCare: (id: string, p: Care) => keepWatch(w => putCare(w, channelId(id), { ...('pin' in p && { pin: p.pin === true }), ...('off' in p && { off: p.off === true }) })),
  watchDone: (ids: string[], on: unknown) => { const l = (Array.isArray(ids) ? ids : []).slice(0, 200).map(videoId); return keepWatch(w => putDone(w, l, on !== false, Date.now())) },
  /** Kênh nên theo dõi, từ các ngách đã lưu. Không gọi YouTube. */
  followHints: () => {
    const store = ctx.store, saved = store.saved(), owners = new Map(Object.keys(saved).filter(k => k.startsWith('video:')).flatMap(k => { const v = store.video(k.slice(6)); return v ? [[v.id, v.channelId] as const] : [] })), h = hints(saved, owners, new Set(store.follows()))
    return h.slice(0, 24).flatMap(x => cardsFor([x.id]).map(card => ({ card, names: x.names }))).slice(0, 12)
  },
  /** Thẻ của mọi kênh đang theo dõi, bằng số trong máy. */
  followCards: () => cardsFor(ctx.store.follows()),
  /** Video nào đã có kịch bản, và các câu AI đã trả lời ở trang này. */
  followWork: (videos: string[]) => ({ scripts: (Array.isArray(videos) ? videos : []).slice(0, 300).map(videoId).filter(v => ctx.store.script(v)?.lines.length), said: followSaid() }),
  followAsk: (job: FollowJob, videos: string[], again: unknown): Promise<FollowAnswer> | FollowAnswer => {
    if (!Object.hasOwn(SPANS, String(job))) throw new AppError('input', tr('Có lỗi trong app. Thử lại; nếu vẫn lỗi, mở lại app.')); const list = [...new Set((Array.isArray(videos) ? videos : []).map(videoId))].sort(), key = followKey(job, list), had = followSaid()[key]?.got
    return had && again !== true ? had : share(key, async () => {
      const store = ctx.store, me = personal().me, got = await askFollow(asker('phân tích'), job, { scripts: list.map(v => store.script(v)?.lines ?? []), about: me.about, had: me.read ? store.ideas().map(i => i.title) : [] }, live(key))
      if (store === ctx.store) store.setSetting('theodoiai', JSON.stringify(putSaid(followSaid(), key, '', got, Date.now()))); return got
    })
  },
  /** look: người dùng đang nhìn trang này, nên lần sau chỉ tính là mới những video thấy sau lúc này. */
  feed: (fresh: boolean, look: boolean) => ctx.service.feed(fresh ? HOUR : undefined, look === true),
  unseen: () => ctx.store.unseen(),
  stock: () => ctx.service.stock(),
  cover: async (id: string) => { const c = await cover(String(id)); return `data:${c.type};base64,${Buffer.from(c.bytes).toString('base64')}` },
  coverSave: (id: string) => saveCover(String(id)),
  coverShow: () => { if (!existsSync(lastCover)) throw new AppError('notfound', tr('Ảnh vừa tải không còn trong thư mục.')); shell.showItemInFolder(lastCover) },
  coverCopy: async (id: string) => copyPic((await cover(String(id))).bytes),
  script: (id: string) => ctx.store.script(videoId(id)),
  saveScript: (id: string, raw: string) => { const v = videoId(id), s: Script = { lines: readScript(String(raw).slice(0, 10_000_000), ctx.store.video(v)?.durationSec ?? 0), at: Date.now(), by: PASTED }; ctx.store.putScript(v, s); return s },
  /** Ghi chữ đang xem ra file, trả về tên file. tag: phần đang xem, ghi vào tên file để không trùng nhau. null là người dùng đã hủy. */
  exportScript: async (id: string, kind: 'txt' | 'srt', text: string, tag = '') => { const v = videoId(id), f = await save([ctx.store.video(v)?.title || tr('Kịch bản'), String(tag).slice(0, 40)].filter(Boolean).join(' - '), kind === 'srt' ? 'srt' : 'txt', async () => String(text).replace(/\r?\n/g, '\r\n')); return f && basename(f) },
  dropScript: (id: string) => ctx.store.dropScript(videoId(id)),
  /** Lấy bằng model Gemini đã chọn. Đang chọn AI khác thì chỉ chạy khi người dùng tự bấm nhờ Gemini (byHand). Đang lấy dở thì đợi chung, để đóng rồi mở lại ô Kịch bản không tốn thêm lượt. Gemini viết tới đâu báo cho giao diện tới đó. */
  pullScript: (id: string, byHand?: boolean) => {
    const model = linkModel(personal(), byHand === true); if (!model) throw new AppError('input', tr`${AI_NAME[personal().ai]} không nhận link YouTube nên không tự lấy được kịch bản.`)
    const v = videoId(id), keys = keysOf('gemini'), store = ctx.store; if (!isVideoId(v)) throw new AppError('input', tr('Video mẫu không có kịch bản thật.')); if (!keys.length) throw new AppError('key', tr('Chưa có API key Gemini. Thêm key trong Cài đặt.'))
    const p = pulling.get(v) ?? spares.use('gemini', model, keys, (key, wait) => pullNext(store, key, v, store.video(v)?.durationSec ?? 0, http, { model, wait, tell: lines => win?.webContents.send('script', v, lines) })).finally(() => pulling.delete(v)); pulling.set(v, p); return p
  },
  translateScript: (id: string, into: unknown) => { const ai = helper('dịch'), v = videoId(id), to = TONGUES.find(t => t === into) ?? lang(), k = `${v}:${to}`, p = turning.get(k) ?? translateNext(ctx.store, ai, v, http, live(`dich:${k}`), to).finally(() => turning.delete(k)); turning.set(k, p); return p },
  cast: (id: string) => ctx.store.cast(videoId(id)),
  /** Ai nói câu nào, do AI đang chọn xem từ kịch bản. */
  findCast: (id: string, again: unknown) => { const v = videoId(id), had = ctx.store.cast(v); return had && again !== true ? had : share(`vai:${v}`, async () => { const store = ctx.store, c = await castOf(asker('chia nhân vật'), store.script(v)?.lines ?? [], live(`vai:${v}`)); if (store === ctx.store && store.script(v)) store.putCast(v, c); return c }) },
  saveCast: (id: string, x: unknown) => { const v = videoId(id), c = cleanCast(x, ctx.store.script(v)?.lines.length ?? 0); if (!c) throw new AppError('input', tr('Kịch bản vừa đổi. Tắt giọng đọc rồi bật lại.')); ctx.store.putCast(v, c) },
  /** Đọc nhiều đoạn thành tiếng trong một lượt, trả về mỗi đoạn một tệp. Đoạn nào có sẵn trên máy thì lấy ra dùng. Việc này chỉ dùng key Gemini hoặc Google Cloud, dù bạn chọn AI nào cho các việc khác. by: nguồn nào vừa đọc, rỗng là có sẵn. */
  sayAll: (parts: Spoken[], to: string, model: string): Promise<{ clips: Uint8Array[]; by: string }> => share(`tieng:${to} ${model} ${JSON.stringify(parts)}`, () => recite({ tapes, meter, spares, http, keys: keysOf, turn: () => personal().voice.turn }, parts, (TONGUES as readonly string[]).includes(to) ? to as Tongue : 'en', String(model))),
  /** Đoạn nào đã có tiếng trên máy. */
  spoken: (parts: Spoken[]): boolean[] => (Array.isArray(parts) ? parts : []).slice(0, 5000).map(p => tapes.has(String(p?.text ?? '').trim().slice(0, 5000), String(p?.voice))),
  voiceRoom: () => tapes.size(),
  clearVoice: () => { tapes.clear(); return tapes.size() },
  /** Chia nhỏ một chủ đề. Đang hỏi dở thì đợi chung, để đóng rồi mở lại hộp không hỏi hai lần. */
  split: (path: unknown, country: string, more: boolean) => {
    const where = COUNTRIES.some(c => c.code === country) ? country : ANY, id = splitId(path, where, more === true)
    const p = splitting.get(id) ?? splitNext(prefs, asker('chia nhỏ'), path, where, lastMonth(Date.now()), more === true, live(id)).finally(() => splitting.delete(id)); splitting.set(id, p); return p
  },
  /** Mười video cho một chủ đề. */
  pitch: (topic: unknown, country: string, more: unknown) => {
    const where = COUNTRIES.some(c => c.code === country) ? country : ANY, id = pitchId(topic, where, more === true)
    return share<Pitch[]>(id, () => pitchNext(prefs, asker('gợi ý'), topic, where, lastMonth(Date.now()), { more: more === true, own: ctx.store.ideas().map(i => i.title), show: live(id) }))
  },
  /** Video đã gợi ý cho chủ đề này, không hỏi AI. */
  pitched: (topic: unknown, country: string) => pitched(prefs, topic, COUNTRIES.some(c => c.code === country) ? country : ANY, lastMonth(Date.now())),
  sparkLast: () => {
    const o = sparkAsks(), month = lastMonth(Date.now()), one = (x?: Ask) => { if (!x) return; const ask = cleanAsk(x), going = sparking.has(sparkId(ask, true)) ? 'them' : sparking.has(sparkId(ask, false)) ? 'moi' : ''; return { ask, list: sparked(prefs, ask, month), going } }
    return o.way ? { way: o.way, hoi: one(o.hoi), ghep: one(o.ghep) } : null
  },
  spark: (from: unknown, more: unknown) => {
    const ask = cleanAsk(from), id = sparkId(ask, more === true); prefs.setSetting('goiy', JSON.stringify({ ...sparkAsks(), way: ask.way, [ask.way]: ask }))
    const p = sparking.get(id) ?? sparkNext(prefs, asker('gợi ý'), ask, lastMonth(Date.now()), more === true, live(id)).finally(() => sparking.delete(id)); sparking.set(id, p); return p
  },
  comments: (video: string, cursor: string | null) => ctx.service.comments(String(video), cursor ? String(cursor) : null),
  categories: (r: string) => ctx.service.categories(r),
  popular: (r: string, c: string) => ctx.service.popular(r, c),
  niches: () => ctx.store.niches(),
  niche: (id: number, look: boolean) => { const d = detail(id); return { ...d, news: ctx.service.news(d.niche, look === true) } },
  createNiche: (name: string) => { if (!String(name).trim()) throw new AppError('input', tr('Đặt tên cho ngách.')); return ctx.store.createNiche(String(name).trim(), Date.now()) },
  patchNiche: (id: number, p: Partial<Niche>) => {
    const clean = Object.fromEntries(EDITABLE.filter(k => k in p).map(k => [k, p[k]]))
    if ('name' in clean && !String(clean.name).trim()) delete clean.name
    const old = niche(id), n = { ...old, ...clean, updatedAt: Date.now() } as Niche; ctx.store.saveNiche(n)
    if (JSON.stringify(old.query) !== JSON.stringify(n.query)) ctx.store.forget(nicheScope(id)) // lần quét khác thì kết quả cũ không còn để so
    return n
  },
  /** Nối thêm một đoạn vào cuối ghi chú của ngách. Trả về mã để hoàn tác. */
  addNote: (id: number, text: string) => {
    const old = niche(id), more = String(text).trim().slice(0, 40_000); if (!more) throw new AppError('input', tr('Chưa có chữ nào để lưu.')); const notes = old.notes.trim() ? `${old.notes.trimEnd()}\n\n${more}` : more
    ctx.store.saveNiche({ ...old, notes, updatedAt: Date.now() }); return undoable(() => { const n = niche(id); ctx.store.saveNiche({ ...n, notes: n.notes === notes ? old.notes : n.notes.replace(more, '').trimEnd() }) })
  },
  deleteNiche: (id: number) => undoable(ctx.store.deleteNiche(id)),
  addItems: (id: number, k: ItemKind, refs: string[]) => { niche(id); const { added, back } = ctx.store.addItems(id, k, refs); return { added, undo: added ? undoable(back) : 0 } },
  removeItem: (id: number, k: ItemKind, ref: string) => undoable(ctx.store.removeItem(id, k, ref)),
  /** Hoàn tác việc vừa làm. id là mã mà lệnh đó trả về. */
  undo: (id: number) => { if (last?.id !== id) throw new AppError('notfound', tr('Không hoàn tác được nữa.')); last.back(); last = null },
  addAlert: (k: ItemKind, ref: string, m: Metric, t: number) => {
    if (!(Number.isFinite(t) && t > 0)) throw new AppError('input', tr('Nhập một mốc lớn hơn 0.'))
    const target = Math.round(t), now = k === 'video' ? ctx.store.video(ref)?.views : ctx.store.channel(ref)?.subs
    if (now != null && now >= target) throw new AppError('input', tr`Hiện đã có ${now.toLocaleString(locale())} ${k === 'video' ? tr('view') : tr('sub')}. Đặt mốc cao hơn số này.`)
    if (ctx.store.alerts(k, ref).some(a => a.target === target && !a.firedAt)) throw new AppError('input', tr('Bạn đã đặt mốc này rồi.'))
    ctx.store.addAlert(k, ref, m, target)
  },
  deleteAlert: (id: number) => ctx.store.deleteAlert(id),
  refreshNow: async () => { const r = await refresh(ctx.store, ctx.yt, Date.now()); goals(r.fired); return r.refreshed },
  aiPreview: prompt,
  aiAsk: async (id: number, seen: string) => {
    const ai = helper('góp ý')
    if (seen !== prompt(id)) throw new AppError('input', tr('Ghi chú đã thay đổi sau khi xem trước. Mở lại phần xem trước.'))
    const store = ctx.store, tell = live(`gopy:${id}`), c = chosen(), aiText = await (c?.who === 'claude' ? spares.use('claude', c.model, c.keys, key => askAi({ key, model: c.model }, seen, http, tell)) : askAi(ai, seen, http, tell)) // phần góp ý hỏi Claude theo cách riêng nên đổi key ở đây
    if (store !== ctx.store) throw new AppError('other', tr('Kho dữ liệu đã đổi trong lúc chờ. Hỏi lại.'))
    ctx.store.saveNiche({ ...niche(id), aiText }); return aiText
  },
  pickSaveDir: () => pickSaveDir(),
  clearSaveDir: () => { prefs.setSetting('noiluu', ''); return boot() },
  exportRows: (rows: Row[]) => save(tr('Kết quả tìm ngách'), 'xlsx', () => rowsToExcel(rows, ctx.sample)),
  exportNiches: () => { ctx.store.purge(Date.now()); return save(tr('Ngách đã lưu'), 'xlsx', () => nichesToExcel(ctx.store.niches().map(n => ({ niche: n, items: ctx.store.items(n.id), ideas: ideasOf(n.id).map(i => i.title) })), ctx.sample)) },
  /** Ghi một ngách ra file để gửi cho người khác. Trả về tên file, null là người dùng đổi ý. */
  giftSend: async (id: number, p: Partial<Parts>) => {
    const part = (k: keyof Parts) => p?.[k] === true, file = await save(`Creator Manager - ${niche(id).name}`, 'json', async () => JSON.stringify(wrap(ctx.store, id, { notes: part('notes'), ratings: part('ratings'), ideas: part('ideas'), items: part('items'), by: part('by') }, { version: app.getVersion(), at: Date.now(), by: personal().me.name, sample: ctx.sample })))
    if (!file) return null
    lastGift = file; return basename(file)
  },
  giftShow: () => { if (!existsSync(lastGift)) throw new AppError('notfound', tr('File vừa lưu không còn trong thư mục.')); shell.showItemInFolder(lastGift) },
  giftPick: async () => {
    const r = await dialog.showOpenDialog(win!, { title: tr('Chọn file ngách'), defaultPath: app.getPath('downloads'), properties: ['openFile'], filters: [{ name: tr(KIND.json), extensions: ['json'] }] }); return r.canceled || !r.filePaths[0] ? null : readGift(r.filePaths[0])
  },
  giftPut: () => {
    if (!given) throw new AppError('input', tr('Chọn file ngách trước.'))
    const { id, name, back } = put(ctx.store, given, Date.now()), more = given.items.length > 0 && !ctx.sample; given = null
    if (more) void refresh(ctx.store, ctx.yt, Date.now()).then(r => { goals(r.fired); win?.webContents.send('changed', null) }, e => win?.webContents.send('changed', e instanceof AppError ? tr`Chưa lấy được tên và số liệu của các mẫu. ${e.message}` : null))
    return { id, name, undo: undoable(back) }
  },
  exportPdf: (id: number) => { const d = detail(id); return save(d.niche.name, 'pdf', () => pdf(nicheToHtml(d.niche, d.items, Date.now(), ctx.sample, d.ideas.map(i => i.title)))) },
  exportChannels: (list: ChannelRow[]) => save(tr('Kênh tìm thấy'), 'xlsx', () => channelsToExcel(list, ctx.sample)),
  keywords: () => ctx.store.keywords(),
  /** Trang Từ khóa: chủ đề đang nóng, câu trả lời của AI trong ngày, từ đã bỏ. */
  hunt: async (country: string, fresh: unknown) => { const c = nation(country), h = await hotOf(c, fresh === true), d = hunted(); return { country: c, ...h, found: d.got[c]?.found ?? null, said: d.said, hidden: hiddenWords() } },
  /** again: true thì hỏi lại từ đầu, 'nho' thì chỉ đọc câu đã có chứ không hỏi AI. */
  huntAsk: (job: HuntJob, x: HuntAsk, again: unknown): Promise<HuntAnswer> | HuntAnswer | null => {
    const ask: HuntAsk = { ...x, country: nation(x?.country) }, id = huntKey(job, ask), book = job === 'ngach' ? null : parsed<Record<string, Gloss>>(ctx.store.setting('nghiatu'), {})
    if (again !== true) { const had = job === 'ngach' ? hunted().got[ask.country]?.found : book![id]; if (had || again === 'nho') return had ?? null }
    return share(id, async () => {
      const store = ctx.store, me = personal().me, terms = job === 'ngach' ? hot.get(ask.country) ?? (await hotOf(ask.country)).terms : []
      const got = await askHunt(asker('gợi ý'), job, ask, { terms, saved: store.keywords().map(k => k.text), niches: me.read ? store.niches().map(n => n.name) : [], about: me.about, had: hunted().had, places: placesFor(ask.country, personal().scan.countries) }, live(id)); if (store !== ctx.store) return got
      if (job === 'ngach') { const d = hunted(), f = got as Found; setHunted({ ...d, got: { ...d.got, [ask.country]: { terms, found: f } }, had: [...new Set([...f.picks.map(p => p.name), ...d.had])] }) }
      else store.setSetting('nghiatu', JSON.stringify(Object.fromEntries([...Object.entries(parsed<Record<string, unknown>>(store.setting('nghiatu'), {})).filter(([k]) => k !== id), [id, got]].slice(-300))))
      return got
    })
  },
  gauge: gaugeOf,
  /** Các thứ tiếng có bài về chủ đề này, tiếng đông người xem đứng trước. */
  spread: async (t: Topic) => { const l = await kept(`noi:${t.lang}:${t.title}`, () => wiki.others({ lang: String(t.lang), title: String(t.title), about: '' }), v => v.length > 0); return [...new Set([String(t.lang), 'en', 'es', 'de', 'ja', 'fr', 'pt', ...LANGS])].flatMap(k => l.find(x => x.lang === k) ?? []).slice(0, 6) },
  /** So nước: tìm chủ đề từ chữ gõ vào. Bài đầu không khớp thì thử tiếng khác trước khi dùng tạm. */
  landFind: async (text: string): Promise<Topic[]> => {
    const q = clean(String(text ?? '')).slice(0, 200); if (!q) throw new AppError('input', tr('Nhập chủ đề trước đã.')); let spare: Topic[] = []
    for (const l of tonguesFor(q, personal().scan.countries)) { const r = await kept(`timbai:${l}:${fold(q)}`, () => wiki.search(q, l), v => v.length > 0); if (fits(q, r)) return r; if (!spare.length) spare = r } return spare
  },
  /** Các thứ tiếng có bài về chủ đề này mà app có nước để quét, tiếng của nước hay quét đứng trước. */
  landList: async (t: Topic): Promise<Topic[]> => { const x = topicOf(t), l = await everywhere(x); return [...new Set([...personal().scan.countries.map(wikiLang), x.lang, 'en', 'es', 'de', 'ja', 'fr', 'pt', ...LANGS])].flatMap(k => l.find(o => o.lang === k && groupOf(k, []).length > 0) ?? []) },
  land: (t: Topic) => landRead(topicOf(t)),
  /** Sức mua và việc hôm nay có ai tìm trên Google không. Phần nào không lấy được thì bỏ trống. */
  landMore: async (country: string, names: string[]) => { const c = nation(country), [market, list] = await Promise.all([marketOf(c), trends(c).catch(() => undefined)]); return { market, hot: list && hotIn((Array.isArray(names) ? names : []).map(String), list) } },
  /** again: true thì hỏi lại từ đầu, 'nho' thì chỉ đọc câu đã có chứ không hỏi AI. */
  landAsk: (job: LandJob, topic: Topic, lang: string, country: string, again: unknown): Promise<LandAnswer> | LandAnswer | null => {
    const t = topicOf(topic), c = nation(country), id = landKey(job, { topic: `${t.lang}:${t.title}`, ...(job === 'ky' && { lang, country: c }) }); if (again !== true) { const had = landSaid().got[id]; if (had || again === 'nho') return had ?? null }
    return share(id, async () => {
      const all = (await everywhere(t)).filter(x => groupOf(x.lang, []).length && (job === 'chon' || x.lang === lang)), often = personal().scan.countries, lands: { lang: string; facts: Awaited<ReturnType<typeof landFacts>> }[] = []
      for (const x of all) { const land = await landRead(x).catch(() => null), at = job === 'ky' ? c : groupOf(x.lang, often)[0]!; if (land || job === 'ky') lands.push({ lang: x.lang, facts: await landFacts(land, x.lang, at, [x.title], job === 'ky') }) }
      if (!lands.length && job === 'ky') lands.push({ lang: wikiLang(c), facts: await landFacts(null, wikiLang(c), c, [t.title], true) })
      const got = await askLand(asker('gợi ý'), job, { topic: t.title + (t.about ? ` (${t.about})` : ''), ...(job === 'ky' && { lang, country: c }) }, { lands, about: personal().me.about }, live(id)), d = landSaid()
      prefs.setSetting('nuocai', JSON.stringify({ month: d.month, got: Object.fromEntries([...Object.entries(d.got).filter(([k]) => k !== id), [id, got]].slice(-80)) })); return got
    })
  },
  /** Video đã quét của chủ đề này ở từng nước, lấy từ các lần quét còn trong máy. */
  landRows: (list: { country: string; word: string }[]) => (Array.isArray(list) ? list : []).slice(0, 6).map(({ country, word }) => {
    const k = fold(String(word ?? '')), q = k ? ctx.store.recents().find(r => fold(r.query.terms[country] ?? '') === k)?.query : undefined, r = q && ctx.service.kept(q); return { country, query: q ?? null, rows: r ? r.rows.filter(x => x.country === country) : [], at: r?.fetchedAt ?? null }
  }),
  /** Lần quét gần nhất có từ hai nước, còn lưu trong máy, để mở lại app vẫn thấy. */
  landLast: () => lastWide(ctx.store.recents(), q => ctx.service.kept(q)),
  landPicked: pickedLands,
  /** Chốt một nước: ghi lý do và số lúc này vào ngách, kèm từ khóa bản xứ, theo dõi chủ đề, ý tưởng làm thử và lần quét nếu được chọn. */
  landPick: async (x: { topic: Topic; lang: string; title: string; country: string; word: string; niche: number | null; name: string; why: string; backup: string; watch: boolean; tries: Deep['tries']; scan: boolean }) => {
    const t = topicOf(x?.topic), country = nation(x.country), word = clean(String(x.word ?? '')).slice(0, 200) || t.title, name = clean(String(x.name ?? '')).slice(0, 100), store = ctx.store, q = ctx.queue, now = Date.now(); if (x.niche === null && !name) throw new AppError('input', tr('Đặt tên cho ngách.'))
    const here = x.title ? await landRead({ lang: String(x.lang), title: clean(String(x.title)), about: '' }).catch(() => null) : null, facts = (await landFacts(here, String(x.lang), country, [String(x.title ?? ''), word], true)).filter(f => f.side !== 'chua').map(f => f.text); if (store !== ctx.store) return { id: 0, undo: 0 }
    const backup = nation(x.backup, ''), had = new Set(store.keywords().map(k => k.id)), old = x.niche === null ? null : niche(Number(x.niche)), base = old ?? store.createNiche(name, now), query: Query = { terms: { [country]: word }, days: 30, durations: ['medium', 'long'], order: 'viewCount' }, why = String(x.why ?? '').trim().slice(0, 2000)
    const note = [tr`Chốt ${countryName(country)} cho "${t.title}" ngày ${new Date(now).toLocaleDateString(locale())}.`, why, ...facts.map(f => `- ${f}`), backup && tr`Nước dự phòng: ${countryName(backup)}.`].filter(Boolean).join('\n')
    store.saveNiche({ ...base, query: base.query ?? query, notes: [note, base.notes].filter(Boolean).join('\n\n') }); store.addKeyword(word, country, now, base.name)
    const mine = store.keywords().filter(k => !had.has(k.id)).map(k => k.id), here2 = { lang: String(x.lang), title: clean(String(x.title ?? '')) }; let seen: Watched | null = null
    if (x.watch && here && !watched().some(w => sameTopic(w, here2)) && watched().length < MAX_WATCHED) { const d = await topicReads({ ...here2, about: '' }); seen = watch(d.topic, d.months, d.total, now); setWatched([seen, ...watched()]) }
    const ideas = x.tries?.length ? (handlers.addIdeas!(x.tries.slice(0, 3).map(v => ({ title: String(v.title), notes: String(v.vi ?? '') })), base.id) as { ids: number[] }).ids : [], ids = x.scan ? q.put([query], { group: base.name.slice(0, 60) }) : []; if (ids.length) void runQueue()
    const was = pickedLands(); setPickedLands([{ topic: t, lang: String(x.lang), country, word, niche: base.id, name: base.name, backup, at: now, facts }, ...was.filter(p => !pickedFor([p], t).length)])
    return { id: base.id, name: base.name, undo: undoable(() => { setPickedLands(was); if (ids.length) q.remove(ids); for (const i of ideas) store.deleteIdea(i); if (seen) setWatched(watched().filter(w => !sameTopic(w, seen!))); store.deleteKeywords(mine); if (old) store.saveNiche(old); else store.deleteNiche(base.id) }) }
  },
  landDrop: (t: Topic) => { const was = pickedLands(); setPickedLands(was.filter(p => !pickedFor([p], topicOf(t)).length)); return undoable(() => setPickedLands(was)) },
  /** Vài chủ đề đáng so do app tự chọn, mỗi ngày một lượt khác: đang được đọc nhiều lên và có bài ở nhiều thứ tiếng. */
  landIdeas: async (): Promise<LandIdea[]> => {
    const out: LandIdea[] = [], day = Math.floor(Date.now() / DAY); let bad: unknown = null
    for (const lang of new Set([wikiLang(homeLand(myLands()) || 'US'), 'en', 'de', 'ja'])) { if (out.length >= 6) break; try { const up = await storiesIn(lang); for (const { at: _, least: _l, ...h } of dailyOf(hotHere(up.rise, up.known, 99).filter(h => h.langs >= 6 && !out.some(o => o.name === h.name)), day, Math.min(4, 6 - out.length))) out.push({ ...h, why: '', lands: [lang] }) } catch (e) { bad ??= e } }
    if (!out.length && bad) throw bad; return out
  },
  /** Nhờ AI chọn chủ đề đáng so theo phần Về bạn và các bài đang lên. again: true thì hỏi lại, 'nho' thì chỉ đọc câu đã có. */
  landTopics: (again: unknown): Promise<LandIdea[]> | LandIdea[] | null => {
    const key = lang(); if (again !== true) { const had = topicsSaid().got[key]; if (had || again === 'nho') return had ?? null }
    return share(TOPICS_KEY(), async () => {
      const me = personal().me, mine = myLands(), ups = await Promise.all([...new Set([wikiLang(homeLand(mine) || 'US'), 'en'])].map(l => storiesIn(l).then(u => hotHere(u.rise, u.known, 20), () => [])))
      const hints = await askTopics(asker('gợi ý'), { up: ups.flat(), about: me.about, niches: me.read ? mine.niches.map(n => n.name) : [], had: [...new Set([...topicsSaid().had, ...seenLands().map(s => s.topic.title), ...mine.picked.map(p => p.topic.title)])] }, live(TOPICS_KEY())), got = await groundTopics(hints); if (!got.length) throw new AppError('other', tr('Wikipedia chưa có bài cho các chủ đề AI vừa chọn. Thử lại để AI chọn chủ đề khác.'))
      const d = topicsSaid(); prefs.setSetting('nuocgoi', JSON.stringify({ day: d.day, got: { ...d.got, [key]: got }, had: [...new Set([...got.map(g => g.name), ...d.had])].slice(0, 60) })); return got
    })
  },
  /** Bản đồ lúc mới vào trang: thu nhập và người dùng mạng của mọi nước, nước nào dính tới bạn, nên mở sẵn nước nào. */
  landMarkets: () => allMarkets(),
  landOwn: (): { own: Record<string, OwnLand>; home: string } => { const x = myLands(); return { own: ownLands(x), home: homeLand(x) } },
  /** Chuyện đang được đọc nhiều lên ở một nước, và ba từ đang lên trên Google Trends. */
  landHot: async (country: string) => { const c = nation(country), [up, google] = await Promise.all([storiesIn(wikiLang(c)), trends(c).catch(() => [])]); return { month: up.month, list: hotHere(up.rise, up.known), google: google.slice(0, 3).map(t => t.text) } },
  landSeen: seenLands,
  landSaw: (topic: Topic, langs: string[], ai: unknown) => { const l = putSeen(seenLands(), { topic: topicOf(topic), at: Date.now(), langs: cleanSeen([{ topic, langs }])[0]?.langs ?? [], ai: ai === true }); prefs.setSetting('nuocxem', JSON.stringify(l)) },
  landForget: (topic: Topic) => { const was = seenLands(), t = topicOf(topic); prefs.setSetting('nuocxem', JSON.stringify(was.filter(s => s.topic.lang !== t.lang || s.topic.title !== t.title))); return undoable(() => prefs.setSetting('nuocxem', JSON.stringify(was))) },
  trails: (words: string[]) => trailsOf((Array.isArray(words) ? words : []).map(String).slice(0, 1000), placesNow()),
  /** Bỏ từ rác, hoặc lấy lại. Từ đã bỏ thì lần sau tự ẩn. */
  hideWords: (words: string[], on: unknown) => { const was = hiddenWords(), mine = (Array.isArray(words) ? words : []).map(w => fold(String(w))).filter(Boolean), put = (l: string[]) => ctx.store.setSetting('tubo', JSON.stringify(l.slice(-800))); put(on === false ? mine.length ? was.filter(w => !mine.includes(w)) : [] : [...new Set([...was, ...mine])]); return { hidden: hiddenWords(), undo: undoable(() => put(was)) } },
  basket: heldWords,
  setBasket: (l: Held[]) => { const was = heldWords(), now = cleanHeld(l); ctx.store.setSetting('ro', JSON.stringify(now)); return { list: now, undo: undoable(() => ctx.store.setSetting('ro', JSON.stringify(was))) } },
  /** Xong việc với cả rổ: quet là đưa vào Danh sách chờ, cat là cất vào Của bạn. Rổ trống lại, hoàn tác thì lấy về đủ. */
  basketDo: (what: unknown) => {
    const store = ctx.store, q = ctx.queue, was = heldWords(), set = (l: Held[]) => store.setSetting('ro', JSON.stringify(l)), had = new Set(store.keywords().map(k => k.id)); let ids: number[] = []
    if (what === 'quet') { ids = q.put(was.map((h): Query => ({ terms: { [h.country || ANY]: h.text }, days: 30, durations: ['medium', 'long'], order: 'viewCount' }))); void runQueue() } else for (const h of was) store.addKeyword(h.text, nation(h.country, ''), Date.now(), h.set)
    const mine = store.keywords().filter(k => !had.has(k.id)).map(k => k.id); set([]); return { added: what === 'quet' ? ids.length : mine.length, undo: undoable(() => { if (ids.length) q.remove(ids); store.deleteKeywords(mine); set(was) }) }
  },
  /** Trả lời một ngách AI đưa ra. Giữ thì các từ khóa của nó vào bộ cùng tên trong Của bạn, bỏ thì AI không gợi ý lại. */
  judge: (country: string, p: Find, keep: unknown) => {
    const c = nation(country), name = clean(String(p?.name ?? '')).slice(0, 60); if (!name) throw new AppError('input', tr('Đặt tên cho ngách.')); const store = ctx.store, d = hunted(), had = new Set(store.keywords().map(k => k.id))
    if (keep === true) for (const w of (p.words ?? []).slice(0, 12)) { const t = clean(String(w?.text ?? '')).slice(0, 200); if (t) store.addKeyword(t, c, Date.now(), name) }
    const mine = store.keywords().filter(k => !had.has(k.id)).map(k => k.id); setHunted({ ...d, said: { ...d.said, [name]: keep === true ? 'giu' : 'bo' } })
    return { said: hunted().said, undo: undoable(() => { store.deleteKeywords(mine); const n = hunted(), { [name]: _, ...said } = n.said; setHunted({ ...n, said }) }) }
  },
  /** Biến một cụm thành ngách đã lưu: từ đầu tiên là lần quét của ngách, cả cụm nằm trong ghi chú và trong Từ khóa. scan: đưa cả cụm vào Danh sách chờ. */
  nicheFrom: (x: { name: string; words: string[]; country: string; scan?: boolean; basket?: boolean; channel?: string }) => {
    const name = clean(String(x?.name ?? '')).slice(0, 100), words = cleanHeld((Array.isArray(x?.words) ? x.words : []).map(text => ({ text }))).map(h => h.text).slice(0, 30), where = nation(x?.country, ''); if (!name) throw new AppError('input', tr('Đặt tên cho ngách.')); if (!words.length) throw new AppError('input', tr('Chọn ít nhất một từ khóa.'))
    const store = ctx.store, q = ctx.queue, now = Date.now(), made = store.createNiche(name, now), ask = (t: string): Query => ({ terms: { [where || ANY]: t }, days: 30, durations: ['medium', 'long'], order: 'viewCount' }), had = new Set(store.keywords().map(k => k.id))
    store.saveNiche({ ...made, query: ask(words[0]!), notes: `${tr('Từ khóa:')}\n${words.map(w => `- ${w}`).join('\n')}` }); for (const w of words) store.addKeyword(w, where, now, name)
    if (x.channel) store.addItem(made.id, 'channel', channelId(x.channel)) // ngách làm từ một kênh thì kênh đó là mẫu đầu tiên
    const mine = store.keywords().filter(k => !had.has(k.id)).map(k => k.id), ids = x.scan === true ? q.put(words.map(ask), { group: name.slice(0, 60) }) : []; if (ids.length) void runQueue()
    const bag = heldWords(), put = (l: Held[]) => store.setSetting('ro', JSON.stringify(l)); if (x.basket === true) put([]) // ngách làm từ cả rổ thì rổ trống lại
    return { id: made.id, queued: ids.length, undo: undoable(() => { if (x.basket === true) put(bag); if (ids.length) q.remove(ids); store.deleteKeywords(mine); store.deleteNiche(made.id) }) }
  },
  putSets: (sets: { name: string; ids: number[] }[]) => undoable(ctx.store.putSets((Array.isArray(sets) ? sets : []).map(s => ({ name: clean(String(s.name ?? '')).slice(0, 60), ids: (s.ids ?? []).map(Number) })))),
  /** Từ lưu lâu mà chưa đụng tới, mỗi ngày nhiều nhất một từ. */
  nudge: (keep: unknown) => {
    const store = ctx.store, day = dayOf(Date.now()), now = Date.now(), n = { day: '', id: 0, kept: {}, ...parsed<Partial<Nudged>>(store.setting('nhactu'), {}) }, p = placesNow(); if (typeof keep === 'number') n.kept = { ...n.kept, [keep]: now }
    const word: Keyword | null = forgotten(p.keywords, trailsOf(p.keywords.map(k => k.text), p), n, day, now); if (word || typeof keep === 'number') store.setSetting('nhactu', JSON.stringify({ ...n, day, id: word?.id ?? n.id })); return word
  },
  addKeyword: (text: string, country: string, set?: string) => {
    const t = clean(String(text)).slice(0, 200); if (!t) throw new AppError('input', tr('Nhập từ khóa cần lưu.'))
    return ctx.store.addKeyword(t, nation(country, ''), Date.now(), clean(String(set ?? '')).slice(0, 60))
  },
  /** Lưu nhiều từ một lần. Trả về số từ vừa thêm và mã để bỏ chúng đi. */
  addKeywords: (list: Held[]) => { const store = ctx.store, had = new Set(store.keywords().map(k => k.id)); for (const h of cleanHeld(list)) store.addKeyword(h.text, nation(h.country, ''), Date.now(), h.set); const mine = store.keywords().filter(k => !had.has(k.id)).map(k => k.id); return { added: mine.length, undo: mine.length ? undoable(() => { store.deleteKeywords(mine) }) : 0 } },
  deleteKeywords: (ids: number[]) => undoable(ctx.store.deleteKeywords((Array.isArray(ids) ? ids : []).map(Number))),
  imports: () => prefs.imports(),
  importCsv,
  setImportSource: (id: number, s: Source) => { if (Object.hasOwn(SOURCES, s)) prefs.setImportSource(id, s) },
  deleteImport: (id: number) => prefs.deleteImport(id),
  filters: savedFilters,
  saveFilter: (name: string, f: Filter) => {
    const n = clean(String(name)).slice(0, 60); if (!n) throw new AppError('input', tr('Đặt tên cho bộ lọc.'))
    const l = [...rawFilters().filter(x => x.name !== n), { name: n, filter: packFilter(f, Date.now()) }].sort((a, b) => a.name.localeCompare(b.name, locale()))
    prefs.setSetting('filters', JSON.stringify(l)); return savedFilters()
  },
  deleteFilter: (name: string) => { prefs.setSetting('filters', JSON.stringify(rawFilters().filter(x => x.name !== name))); return savedFilters() },
  wikiSearch: (text: string, lang: string) => wiki.search(String(text), String(lang)),
  wikiTopic: topicReads,
  wikiRelated: (t: Topic) => kept(`gan:${t.lang}:${t.title}`, () => wiki.related({ lang: String(t.lang), title: String(t.title), about: '' }), v => v.list.length > 0),
  wikiDays: topicDays,
  wikiRising: (lang: string) => risingOf(String(lang)),
  /** Chủ đề đang theo dõi. */
  topics: watched,
  followTopic: async (t: Topic) => {
    const had = watched(); if (had.some(w => sameTopic(w, t))) return { list: had, undo: 0 }; if (had.length >= MAX_WATCHED) throw new AppError('input', tr`Theo dõi được tối đa ${MAX_WATCHED} chủ đề. Bỏ bớt một chủ đề rồi thử lại.`)
    const d = await topicReads(t), w = watch(d.topic, d.months, d.total, Date.now()); return { list: setWatched([w, ...watched()]), undo: undoable(() => setWatched(watched().filter(x => !sameTopic(x, w)))) }
  },
  unfollowTopic: (t: Topic) => { const l = watched(), at = l.findIndex(w => sameTopic(w, t)), w = l[at]; return { list: setWatched(l.filter(x => x !== w)), undo: w ? undoable(() => setWatched(watched().toSpliced(at, 0, w))) : 0 } },
  /** Nhờ AI một việc ở trang Độ bền chủ đề. App tự lấy số của từng chủ đề, giao diện chỉ gửi tên. */
  topicAsk: (job: Job, w: Which, again: unknown) => {
    const which: Which = { topics: (Array.isArray(w?.topics) ? w.topics : []).slice(0, 20), ...(w?.month && { month: String(w.month) }), ...(w?.rise && { rise: { lang: String(w.rise.lang) } }) }, id = adviceKey(job, which)
    return share<Answer>(id, async () => {
      const topics: Reads[] = []; for (const t of which.topics) topics.push(await topicReads(t.topic))
      const days = job === 'dinh' && /^\d{4}-\d\d$/.test(which.month ?? '') ? await topicDays(topics[0]!.topic, ...monthSpan(which.month!)).catch(() => []) : []
      return ask(prefs, asker('gợi ý'), job, { topics, month: which.month, days, own: ctx.store.ideas().map(i => i.title), ...(which.rise && { rise: { lang: which.rise.lang, ...await risingOf(which.rise.lang) } }) }, lastMonth(Date.now()), { again: again === true, show: live(id) })
    })
  },
  /** Câu AI đã trả lời trong tháng, không hỏi lại. going: đang trả lời dở. */
  topicAsked: (job: Job, w: Which) => ({ answer: asked(prefs, job, w, lastMonth(Date.now())), going: going.has(adviceKey(job, w)) }),
  /** Ghi kết quả vào ghi chú của ngách. rating: điểm mục Độ bền, chỉ có khi người dùng đồng ý. */
  attachTopic: async (id: number, t: Topic, rating: number | null) => {
    const note = noteOf(await topicReads(t)), old = niche(id), notes = old.notes.trim() ? `${old.notes.trimEnd()}\n\n${note}` : note, rate = Number.isInteger(rating) && rating! >= 1 && rating! <= 5
    ctx.store.saveNiche({ ...old, notes, ...(rate && { ratings: { ...old.ratings, doben: rating! } }), updatedAt: Date.now() })
    return undoable(() => { const n = niche(id), { doben: _, ...rest } = n.ratings; ctx.store.saveNiche({ ...n, notes: n.notes === notes ? old.notes : n.notes.replace(note, '').trimEnd(), ...(rate && n.ratings.doben === rating && { ratings: old.ratings.doben ? { ...rest, doben: old.ratings.doben } : rest }) }) })
  },
  exportTopic: async (t: Topic, kind: 'png' | 'pdf' | 'xlsx') => {
    const d = await topicReads(t), name = `${d.topic.title} - ${tr('Độ bền chủ đề')}`
    return kind === 'xlsx' ? save(name, 'xlsx', () => topicToExcel(d)) : kind === 'pdf' ? save(name, 'pdf', () => pdf(topicToHtml(d, Date.now()))) : save(name, 'png', () => picture(topicToHtml(d, Date.now())))
  },
  wikiOthers: (t: Topic) => kept(`tieng:${t.lang}:${t.title}`, () => wiki.others({ lang: String(t.lang), title: String(t.title), about: String(t.about ?? '') }), () => true),
  backups,
  backupDir: async () => {
    const r = await dialog.showOpenDialog(win!, { title: tr('Chọn thư mục sao lưu'), defaultPath: keep().dir ?? process.env.OneDrive ?? app.getPath('documents'), properties: ['openDirectory', 'createDirectory'] }), dir = r.filePaths[0]
    if (r.canceled || !dir) return null
    setKeep({ dir, last: null, error: null }); if (worthSaving(snapshot())) backupTo(dir); return backups()
  },
  backupOff: () => { setKeep({ dir: null, last: null, error: null }); return backups() },
  backupNow: async () => {
    const k = keep(); if (k.dir) { backupTo(k.dir); return join(k.dir, fileName(Date.now())) }
    const r = await dialog.showSaveDialog(win!, { defaultPath: join(app.getPath('documents'), fileName(Date.now())), filters: [{ name: tr('Bản sao lưu'), extensions: ['json'] }] }); if (r.canceled || !r.filePath) return null
    try { writeSafe(r.filePath, snapshot()) } catch { throw new AppError('other', tr('Không ghi được file ở chỗ này. Chọn thư mục khác.')) } return r.filePath
  },
  backupPick: async () => {
    const r = await dialog.showOpenDialog(win!, { title: tr('Chọn bản sao lưu'), defaultPath: keep().dir ?? app.getPath('documents'), properties: ['openFile'], filters: [{ name: tr('Bản sao lưu'), extensions: ['json'] }] }); return r.canceled || !r.filePaths[0] ? null : readBackup(r.filePaths[0])
  },
  backupUndo: () => readBackup(undoFile),
  backupRestore: restore,
  setKey: async (k: KeyName, value: string) => {
    const v = String(value).trim()
    if (k !== 'youtube' && k !== 'cloud' && !AIS.includes(k)) throw new AppError('input', tr('Loại key không đúng.'))
    if (!/^[\x21-\x7e]{20,}$/.test(v)) throw new AppError('input', tr('Key này không đúng dạng. Sao chép lại toàn bộ key.'))
    if (k !== 'youtube' && keysOf(k).includes(v)) throw new AppError('input', tr('Key này đã có trong danh sách rồi.'))
    if (k === 'youtube') await new YouTubeApi(v, http).check()
    if (k === 'gemini') await checkGemini(v, http)
    if (k === 'cloud') { meter.add('OK'); await checkCloud(v, http) }
    if (k === 'chatgpt') await checkChatgpt(v, http, personal().models.chatgpt)
    storeKeys(k, k === 'youtube' || k === 'cloud' ? [v] : [...keysOf(k).filter(x => x !== v), v]); spares.forget(v); if (k === 'youtube') { open(); if (!ctx.queue.paused) ctx.queue.pause(false); void runQueue() } return boot()
  },
  /** at: thứ tự của key cần xóa, 0 là key chính. Xóa key chính thì key dự phòng đầu tiên lên thay. */
  clearKey: (k: KeyName, at: unknown = 0) => { if (k === 'youtube') { storeKeys(k, []); open() } else if (k === 'cloud') storeKeys(k, []); else if (AIS.includes(k)) storeKeys(k, keysOf(k).filter((_, i) => i !== at)); return boot() },
  agree: () => { prefs.setSetting('dongy', JSON.stringify({ v: TERMS, at: Date.now() })); void runQueue(); setTimeout(daily, 15_000); return boot() },
  leave: () => { quitting = true; app.quit() },
  /** Tắt hẳn rồi mở lại, để Windows đưa phông vừa cài cho app. Bỏ tham số chạy ẩn, không thì app mở lại mà không thấy cửa sổ. */
  reopen: () => { app.relaunch({ args: process.argv.slice(1).filter(a => !HIDDEN.includes(a)) }); quitting = true; app.quit() },
  fault: (m: string) => faults.note('window', String(m), Date.now()),
  report: (said: string, s: Pick<Scene, 'page' | 'size' | 'zoom'>) => {
    const { ai, models } = personal(); return report(String(said ?? '').slice(0, 5000), { version: app.getVersion(), windows: process.getSystemVersion(), page: String(s?.page), size: String(s?.size), zoom: Number(s?.zoom) || 100, sample: ctx.sample, ai: AI_NAME[ai], model: modelOf(ai, models[ai]).name, hasKey: keysOf(ai).length > 0, faults: faults.list() })
  },
  setBackground: (on: boolean) => {
    prefs.setSetting('background', on ? '1' : '0')
    autoStart(on)
    makeTray(); return boot()
  },
  setTheme: (t: string) => { if (['auto', 'light', 'dark'].includes(t)) { prefs.setSetting('theme', t); applyTheme() } return boot() },
  setPrefs: async (p: Partial<Prefs>) => { const was = lang(), size = personal().fontSize; prefs.setSetting('canhan', JSON.stringify(cleanPrefs({ ...personal(), ...p }))); speak(); deliver(); if (size !== personal().fontSize) fitText(); if (ctx.sample && was !== lang()) await ctx.service.relabel(); return boot() },
  update: () => { const said = risen; risen = null; return { status: updates.status, said } },
  updateCheck: () => { void updates.check() },
  updateInstall: () => updates.install(),
  tryNotice: () => pop({ title: 'Creator Manager', body: tr('Thông báo của app sẽ hiện như thế này.'), page: 'caidat', at: Date.now() }),
  openLink: (url: string) => { const u = new URL(url); if (u.protocol === 'https:' && LINKS.includes(u.hostname)) return shell.openExternal(u.href) },
}
ipcMain.handle('api', async (e, name: string, args: unknown[]) => {
  if (e.sender !== win?.webContents || !Object.hasOwn(handlers, name)) return { ok: false, code: 'other', message: tr('Lệnh không hợp lệ.') }
  try { const data = await handlers[name]!(...args); for (const [deed, ref] of DEED_OF[name]?.(args, data) ?? []) log(deed, ref); return { ok: true, data } }
  catch (err) {
    if (!(err instanceof AppError) || err.code !== 'input') faults.note(name, err instanceof AppError ? err.message : `${(err as Error)?.name}: ${(err as Error)?.message}`, Date.now()) // nhập sai thì app đã chỉ cách sửa, không phải lỗi
    if (err instanceof AppError) return { ok: false, code: err.code, message: err.message, rest: err.rest }
    console.error(name, (err as Error)?.message); return { ok: false, code: 'other', message: tr('Có lỗi trong app. Thử lại; nếu vẫn lỗi, mở lại app.') }
  }
})

// Thông báo tới trong giờ yên tĩnh được giữ lại, kể cả khi tắt app, hết giờ mới hiện.
/** about: loại tin, để tắt báo loại nào thì tin đang chờ loại đó cũng thôi. Tin cũ không ghi là tin chạm mốc. */
interface Note { title: string; body: string; page: Page; at: number; about?: 'goal' | 'topic' | 'queue' | 'follow' }
const held = (): { notes: Note[]; news: boolean } => { try { return { notes: [], news: false, ...JSON.parse(prefs.setting('chobao') ?? '{}') } } catch { return { notes: [], news: false } } }
const shown: Notification[] = [] // giữ lại để bấm trong Trung tâm thông báo vẫn mở được app
function pop(n: Note) {
  const x = new Notification({ title: n.title, body: n.body }); shown.push(x); if (shown.length > 30) shown.shift()
  x.on('click', () => { show(); win?.webContents.send('go', n.page) }); x.show()
}
function deliver() {
  const h = held(), t = personal().tell; if ((!h.notes.length && !h.news) || isQuiet(t, new Date().getHours())) return
  prefs.setSetting('chobao', '{}')
  h.notes.filter(n => t[n.about ?? 'goal'] && Date.now() - n.at < 7 * DAY).forEach(pop)
  const u = h.news && !ctx.sample ? ctx.store.unseen() : null, body = u && newsText(u, { ...t, follow: false }) // video chạm mốc của kênh theo dõi có tin riêng
  if (body) pop({ title: tr('Có video mới'), body, page: 'luu', at: Date.now() })
}
function tell(notes: Note[], news = false) { if (!notes.length && !news) return; const h = held(); prefs.setSetting('chobao', JSON.stringify({ notes: [...h.notes, ...notes], news: h.news || news })); deliver() }
function goals(fired: { title: string; value: number; alert: { metric: string; target: number } }[]) {
  if (personal().tell.goal) tell(fired.map(f => ({ title: tr('Đã chạm mốc bạn đặt'), body: tr`${f.title}: ${f.value.toLocaleString(locale())} ${f.alert.metric === 'views' ? tr('view') : tr('sub')} (mốc ${f.alert.target.toLocaleString(locale())})`, page: 'luu', at: Date.now() })))
}
async function daily() {
  if (busy || ctx.sample || !consent()) return
  busy = true
  const store = ctx.store, before = store.unseen()
  try {
    const r = await runDaily(store, ctx.yt, ctx.service, Date.now())
    if (r.ran && store === ctx.store) {
      const now = store.unseen(), text = newsText(now); goals(r.fired)
      if (!win?.isFocused()) { const t = personal().tell, at = Date.now(); tell(t.follow ? notices(r.struck, cleanNotes(parsed(store.setting('kenhghi'), {}))).map(n => ({ ...n, page: 'theodoi' as const, at, about: 'follow' as const })) : [], hasNews(before, now, { ...t, follow: false })) } // đang nhìn app thì chỉ cần dòng báo trong app
      win?.webContents.send('changed', r.scanErrors[0] ?? (text && tr`Tin mới: ${text}.`) ?? (r.refreshed ? tr`Đã cập nhật ${r.refreshed} mục đang theo dõi.` : null))
    }
  } catch (e) { win?.webContents.send('changed', e instanceof AppError ? tr`Chưa cập nhật được hằng ngày. ${e.message}` : null) }
  finally { busy = false }
}
function show() { if (!win) createWindow(); else { if (win.isMinimized()) win.restore(); if (wide) { wide = false; win.maximize() } win.show(); win.focus() } }
function makeTray() {
  if (!background()) { tray?.destroy(); tray = null; return }
  if (tray) return
  tray = new Tray(nativeImage.createFromPath(join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }))
  tray.setToolTip('Creator Manager'); tray.on('click', show); trayMenu()
}
/** Đổi ngôn ngữ thì menu ở khay hệ thống viết lại theo. */
const trayMenu = () => {
  tray?.setContextMenu(Menu.buildFromTemplate([{ label: tr('Mở Creator Manager'), click: show }, { label: tr('Thoát'), click: () => { quitting = true; app.quit() } }]))
}
/** Chỗ đặt cửa sổ là chuyện riêng của từng máy nên không vào bản sao lưu. wide: lần trước đang phóng to, chờ hiện ra thì phóng to lại. */
let wide = false, moving: NodeJS.Timeout | undefined
function keepPlace() { if (win && !win.isDestroyed() && !win.isMinimized()) prefs.setSetting('cuaso', JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() || wide })) }
function createWindow(hidden = false) {
  const last = (() => { try { return JSON.parse(prefs.setting('cuaso') ?? 'null') } catch { return null } })(), main = screen.getPrimaryDisplay()
  wide = last?.max === true
  win = new BrowserWindow({ ...place(last, [main, ...screen.getAllDisplays().filter(d => d.id !== main.id)].map(d => d.workArea)), minWidth: 900, minHeight: 600, show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c2227' : '#eaf2f8', titleBarStyle: 'hidden', titleBarOverlay: overlay(), title: 'Creator Manager', icon: join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, zoomFactor: zoomOf(personal().fontSize) } })
  win.setMenu(null); win.webContents.on('did-finish-load', fitText)
  if (!hidden) win.once('ready-to-show', show)
  for (const e of ['resize', 'move', 'maximize', 'unmaximize'] as const) win.on(e as 'resize', () => { clearTimeout(moving); moving = setTimeout(keepPlace, 400) })
  const web = win.webContents
  web.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' } }) // chỉ trình phát YouTube mới mở link kiểu này
  web.on('will-navigate', e => e.preventDefault())
  // Bấm vào video rồi thì phím bấm đi vào trình phát, trang của app không nghe thấy Esc nữa nên phải báo từ đây. Đang toàn màn hình thì Windows giữ Esc lại để thoát toàn màn hình, không tới chỗ này.
  web.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && i.key === 'Escape' && !i.isAutoRepeat && web.focusedFrame && web.focusedFrame !== web.mainFrame) web.send('leavePlayer') })
  win.on('close', e => { clearTimeout(moving); keepPlace(); if (background() && !quitting) { e.preventDefault(); win?.hide() } })
  win.on('closed', () => { win = null })
  void win.loadFile(join(__dirname, 'index.html'))
}
/** Báo tên app cho trình phát YouTube, và chỉ cho nó dùng toàn màn hình với sao chép link. */
function playerRules() {
  const s = session.defaultSession
  s.webRequest.onBeforeSendHeaders({ urls: [`${PLAYER}/embed/*`] }, (d, cb) => cb({ requestHeaders: { ...d.requestHeaders, Referer: APP_REFERER } }))
  s.setPermissionRequestHandler((_w, what, cb, d) => cb(d.requestingUrl.startsWith('file:') || what === 'fullscreen' || what === 'clipboard-sanitized-write'))
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => app.quit())
  void app.whenReady().then(() => {
    playerRules()
    prefs = new Store(join(dataDir, 'prefs.db')); room = new Room(prefs); applyTheme(); speak(); nativeTheme.on('updated', () => win?.setTitleBarOverlay(overlay())); noteVersion(); open(); makeTray(); repairAutoStart(); createWindow(process.argv.includes('--hidden') && background() && consent())
    setTimeout(runQueue, 15_000); setInterval(runQueue, 60_000)
    setTimeout(daily, 15_000); setInterval(daily, 30 * 60_000); setTimeout(checkTopics, 40_000); setInterval(checkTopics, 3 * 3_600_000)
    setTimeout(deliver, 10_000); setInterval(deliver, 60_000)
    const look = () => { if (personal().update) void updates.due() }; setTimeout(look, 5_000); setInterval(look, 30 * 60_000)
    setTimeout(weekly, 20_000); setInterval(weekly, 30 * 60_000)
  })
}

