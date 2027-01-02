import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import './style.css'
import { catLine } from '../core/lineup.ts'
import type { Notes } from '../core/channel.ts'
import type { Niche, Query, QueueItem, QueueStatus, Row, ScanResult, Unseen, Video } from '../core/types.ts'
import { helpTitle } from '../core/guide.ts'
import { rights } from '../core/health.ts'
import { GIVER_NAME, PAGE_NAME } from '../core/prefs.ts'
import { pageText } from '../core/rich.ts'
import type { Ref } from '../core/typing.ts'
import type { UpdateStatus } from '../core/update.ts'
import { Comments } from './Comments.tsx'
import { type Showing, Viewer } from './Cover.tsx'
import { Durable } from './Durable.tsx'
import { Follow } from './Follow.tsx'
import { ForYou } from './ForYou.tsx'
import { Helper, type News } from './Helper.tsx'
import { IdeaDialog, Ideas } from './Ideas.tsx'
import { Jump, useKeyboard } from './Jump.tsx'
import { BasketHome } from './Basket.tsx'
import { Keywords } from './Keywords.tsx'
import { type AppCtx, type Boot, call, Ctx, Dialog, fmt, Icon, type Item, type KeyKind, NAV, type Offer, type Page, type SettingsPart, useApp } from './lib.tsx'
import { moving, useMotion, useSlide } from './motion.ts'
import { Online } from './Online.tsx'
import { Backdrop, useScene } from './Scene.tsx'
import { Clock } from './Clock.tsx'
import { useBanter } from './banter.ts'
import { type Live, SCENE } from '../core/scene.ts'
import { ChannelPage } from './Channel.tsx'
import { Lands } from './Lands.tsx'
import { pickedText } from './Pick.tsx'
import { PitchDialog, type PitchReq } from './Pitch.tsx'
import { QueuePage } from './Queue.tsx'
import { ReportDialog } from './Report.tsx'
import { Saved } from './Saved.tsx'
import { type Preset, Search } from './Search.tsx'
import { ScriptPanel } from './Script.tsx'
import { Settings } from './Settings.tsx'
import { type Near, SimilarPage } from './Similar.tsx'
import { Swap } from './Swap.tsx'
import { Stock } from './Stock.tsx'
import { TalkPage } from './Talk.tsx'
import { ThumbTest } from './ThumbTest.tsx'
import { UpdateButton, UpdateDialog } from './Update.tsx'
import { FontOffer, shouldOffer } from './Fonts.tsx'
import { Guard } from './Guard.tsx'
import { Welcome } from './Welcome.tsx'
import { WritePage } from './Write.tsx'
import { locale, setLang, tr, trs } from '../core/lang.ts'

const HINT: Record<Page, string> = { danhcho: 'Bấm vào tên kênh để soi kênh, bấm Tìm để quét một từ khóa.', tim: 'Nhập từ khóa để bắt đầu. Không chọn nước thì tìm ở mọi nước.', tukhoa: 'Bấm vào một từ để bỏ vào rổ, bấm vào cụm để xem kỹ.', nuoc: 'Gõ một chủ đề để xem nên làm ở nước nào.', kenh: 'Dán link kênh để xem các video dài gần nhất.', theodoi: 'Nhãn Mới là video app thấy sau lần xem trước của bạn.', kho: 'Bấm Kênh để lọc theo sub và ngày tạo kênh.', hangcho: 'App phải đang mở hoặc chạy nền thì mới quét.', luu: 'Thay đổi được lưu tự động.', ytuong: 'Bấm Viết kịch bản ở một thẻ để AI viết cùng bạn.', hoi: 'Enter để gửi, Shift+Enter để xuống dòng.', caidat: 'Thay đổi được lưu tự động.', doben: 'Gõ một chủ đề, hoặc bấm một chủ đề đang lên để xem nó có bền không.', thuanh: 'Ảnh bạn chọn không được gửi đi đâu.' }
/** Tích xanh cạnh tên người làm app. */
const Verified = () => { const id = useId(); return <svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4cb8ff" /><stop offset="1" stopColor="#0067c0" /></linearGradient></defs><path fill={`url(#${id})`} d="M9.03 2.87A3.4 3.4 0 0 1 14.97 2.87A3.4 3.4 0 0 1 19.77 6.36A3.4 3.4 0 0 1 21.60 12.00A3.4 3.4 0 0 1 19.77 17.64A3.4 3.4 0 0 1 14.97 21.13A3.4 3.4 0 0 1 9.03 21.13A3.4 3.4 0 0 1 4.23 17.64A3.4 3.4 0 0 1 2.40 12.00A3.4 3.4 0 0 1 4.23 6.36A3.4 3.4 0 0 1 9.03 2.87Z" /><path fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="M7.8 12.4l2.9 2.9 5.6-6.1" /></svg> }
type SaveReq = { items: Item[]; q: Query | null; saved?(): void }
type IdeaReq = { videos: Pick<Video, 'id' | 'title'>[]; saved?(): void }
/** Phần sau của một lời báo có nút Hoàn tác. */
type Back = { id: number; done: string; after?(): unknown }
function App() {
  const [boot, setBoot] = useState<Boot | null>(null), [page, setPage] = useState<Page>('danhcho'), [part, setPart] = useState<SettingsPart>('chung'), [need, setNeed] = useState<KeyKind | null>(null), [toast, setToast] = useState<{ m: string; bad: boolean; n: number; out?: boolean; back?: Back } | null>(null), [changed, setChanged] = useState(0)
  const [result, setResult] = useState<{ data: ScanResult; query: Query | null; seq: number } | null>(null), [target, setTarget] = useState<{ id: string; seq: number } | null>(null), [preset, setPreset] = useState<Preset | null>(null)
  const [chanNotes, setChanNotes] = useState<Notes>({}), [follows, setFollows] = useState<string[]>([]), [talk, setTalk] = useState<Pick<Video, 'id' | 'title'> | null>(null), [script, setScript] = useState<Video | null>(null)
  const [topic, setTopic] = useState<{ text: string; seq: number } | null>(null), [land, setLand] = useState<{ text: string; seq: number } | null>(null), [thumb, setThumb] = useState<{ text: string; rows?: Row[]; seq: number } | null>(null), [ideaId, setIdeaId] = useState<number | null>(null), [nicheId, setNicheId] = useState<number | null>(null), [jump, setJump] = useState(false)
  const [queue, setQueue] = useState<QueueStatus | null>(null), [idea, setIdea] = useState<IdeaReq | null>(null)
  const [unseen, setUnseen] = useState<Unseen>({ follow: 0, niches: {} }), [marks, setMarks] = useState<{ saved: AppCtx['saved']; seen: AppCtx['seen'] }>({ saved: {}, seen: new Set() })
  const [update, setUpdate] = useState<UpdateStatus | null>(null), [asking, setAsking] = useState(false), [telling, setTelling] = useState(false), [question, setQuestion] = useState<{ text: string; ref?: Ref; seq: number } | null>(null)
  /** Các trang Video tương tự đang mở chồng lên nhau. Trang bên dưới vẫn còn nguyên nên quay lại là về đúng chỗ. */
  const [near, setNear] = useState<Near[]>([])
  /** Trang Viết kịch bản đang mở, luôn nằm trên cùng. pitch: hộp gợi ý 10 video. */
  const [writing, setWriting] = useState<{ id: number; seq: number; from: Element | null } | null>(null), [pitch, setPitch] = useState<(PitchReq & { seq: number }) | null>(null)
  const [showing, setShowing] = useState<Showing | null>(null), [saving, setSaving] = useState<SaveReq | null>(null), [slim, setSlim] = useState(localStorage.slim === '1'), timer = useRef(0), seq = useRef(0), begun = useRef(false)
  const was = useRef<QueueItem[] | null>(null), [news, setNews] = useState<News | null>(null), mew = useCallback((m: string, act?: Offer) => setNews(m ? { m, n: ++seq.current, ...(act && { act }) } : null), [])
  const scene = useScene(boot?.prefs.scene ?? SCENE, boot?.prefs.motion ?? false), banter = useBanter(!!boot?.prefs.banter && boot.prefs.cat && boot.agreed && boot.askedBackground, boot?.prefs.me.name ?? '', (m, stay) => setNews(m === null ? null : { m, n: ++seq.current, stay })), seenScene = useRef<Live | null | undefined>(undefined)
  useEffect(() => { if (!boot) return; const old = seenScene.current; seenScene.current = scene; if (scene && old !== undefined && old !== scene) banter(scene, true) }, [scene, !boot]) // vừa chọn cảnh mới thì mèo reo lên
  useEffect(() => { if (!toast?.bad || toast.out) return; const t = setTimeout(() => banter('loi'), 1200); return () => clearTimeout(t) }, [toast?.n])
  // Tin chạy nền không được đè lên dòng báo đang có nút Hoàn tác: giữ lại, dòng kia tắt rồi mới hiện.
  const undoing = useRef(false), later = useRef('')
  const hush = useCallback(() => { clearTimeout(timer.current); undoing.current = false; if (!moving()) return setToast(null); setToast(t => t && { ...t, out: true }); timer.current = window.setTimeout(() => setToast(null), 180) }, [])
  const fade = useCallback((ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(hush, ms) }, [])
  const say = useCallback((m: string, bad = false, back?: Back) => { undoing.current = !!back; setToast({ m, bad, n: ++seq.current, back }); fade(back ? 10_000 : bad ? 9000 : 4000) }, [])
  useEffect(() => { if (!toast && later.current) { const m = later.current; later.current = ''; say(m) } }, [toast])
  const run: AppCtx['run'] = useCallback(async f => { try { return await f() } catch (e) { say((e as Error).message, true); return undefined } }, [say])
  const reload = useCallback((data?: unknown) => { void call<Boot>('boot').then(b => { if (!begun.current) { begun.current = true; setPage(b.prefs.start) } setBoot(b) }); if (data) setChanged(c => c + 1) }, [])
  const open = (p: Page) => { setNear([]); setWriting(null); setNeed(null); setPage(p) }, back = () => { const from = near.at(-1)?.from; setNear(l => l.slice(0, -1)); requestAnimationFrame(() => { if (from instanceof HTMLElement) from.focus({ preventScroll: true }) }) }
  const stop = () => { const from = writing?.from; setWriting(null); setChanged(c => c + 1); requestAnimationFrame(() => { if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true }) }) }
  useEffect(() => { reload(); window.api.onGo(open); window.api.onChanged(m => { reload(true); if (m && undoing.current) later.current = m; else if (m) say(m) }); const told = sessionStorage.told; if (told) { sessionStorage.removeItem('told'); say(told) }
    window.api.onKey(m => { reload(); if (!m || m.why === 'phut') return
      const tell = () => document.querySelector('dialog[open]') ? void setTimeout(tell, 400) : say( // hộp thoại đang mở che mất dòng báo, nên đợi đóng hộp
        m.why === 'ngay' ? tr`Một key ${GIVER_NAME[m.ai]} đã hết lượt hôm nay. App đang dùng key dự phòng ${m.to}.` : m.why === 'tien' ? tr`Một key ${GIVER_NAME[m.ai]} đã hết tiền hoặc chưa bật thanh toán. App đang dùng key dự phòng ${m.to}.` : m.why === 'model' ? tr`Một key ${GIVER_NAME[m.ai]} chưa dùng được model đang chọn. App đang dùng key dự phòng ${m.to}.` : tr`Một key ${GIVER_NAME[m.ai]} bị từ chối. App đang dùng key dự phòng ${m.to}.`); tell() })
    window.addEventListener('error', e => void call('fault', e.message).catch(() => {})); window.addEventListener('unhandledrejection', e => void call('fault', String(e.reason)).catch(() => {}))
    window.api.onUpdate(s => { setUpdate(s); if (s.state !== 'ready') setAsking(false) }); void run(async () => { const r = await call<{ status: UpdateStatus; said: string | null }>('update'); setUpdate(r.status); if (r.said) say(r.said) }) }, [])
  const readQueue = useCallback(() => { void run(async () => { const now = await call<QueueStatus>('queue'), line = was.current && catLine(was.current, now.items); was.current = now.items; setQueue(now); if (line) mew(line) }) }, [run])
  useEffect(() => window.api.onQueue(readQueue), [])
  useEffect(() => { was.current = null; if (boot) { readQueue(); void run(async () => setFollows(await call('follows'))); void run(async () => setChanNotes(await call('chanNotes'))) } }, [boot?.sample])
  const readUnseen = useCallback(() => { void run(async () => setUnseen(await call('unseen'))) }, [run])
  useEffect(() => { if (boot) readUnseen() }, [boot?.sample, changed, follows])
  // Đọc lại khi đổi trang, vì ở Ngách đã lưu người dùng có thể vừa bỏ bớt hoặc đổi tên ngách.
  useEffect(() => { if (boot) void run(async () => { const m = await call<{ saved: AppCtx['saved']; seen: string[] }>('marks'); setMarks({ saved: m.saved, seen: new Set(m.seen) }) }) }, [boot?.sample, changed, page])
  const see: AppCtx['see'] = (id, on = true) => { setMarks(m => { if (m.seen.has(id) === on) return m; const seen = new Set(m.seen); if (on) seen.add(id); else seen.delete(id); return { ...m, seen } }); void run(() => call('see', id, on)) }
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [page])
  useKeyboard(setJump, () => say(tr('Trang này không có ô lọc. Bấm Ctrl+K để đi tới trang khác.')))
  const undo = (b: Back) => { hush(); void run(async () => { await call('undo', b.id); await b.after?.(); reload(true); say(b.done) }) }
  const menu = useRef<HTMLElement>(null); useMotion(boot?.prefs.motion ?? true); useSlide(menu, '[aria-current]', boot && page + boot.prefs.lang); useEffect(() => { if (boot) document.documentElement.lang = boot.prefs.lang }, [boot?.prefs.lang])
  const font = boot?.prefs.font; useLayoutEffect(() => { const { style } = document.documentElement; if (font) style.setProperty('--font', `"${font}"`); else style.removeProperty('--font') }, [font])
  const ready = !!boot?.agreed && boot.askedBackground, [offer, setOffer] = useState(false); useEffect(() => { if (ready && shouldOffer(font ?? '')) setOffer(true) }, [ready]) // qua màn hình chào rồi mới nhắc cài phông
  if (!boot) return null
  setLang(boot.prefs.lang) // trước khi vẽ bất cứ chữ nào, và mỗi lần đổi trong Cài đặt
  const fresh = !boot.agreed || !boot.askedBackground // chưa qua màn hình chào
  const change = (b: Boot) => { if (b.sample !== boot.sample) { setResult(null); setTarget(null); setPreset(null); setChanged(c => c + 1) } setBoot(b) }
  const ctx: AppCtx = { boot, setBoot: change, reload, update, askUpdate: () => setAsking(true), report: () => setTelling(true), ask: (text, ref) => { setQuestion({ text, ref, seq: ++seq.current }); open('hoi') }, unseen, readUnseen, go: (p, x, k) => { if (x) setPart(x); open(p); setNeed(k ?? null) }, toast: say, undo: (m, id, done, after) => say(m, false, id ? { id, done, after } : undefined), run, mew, changed,
    notes: chanNotes, setNotes: setChanNotes, follows, setFollows, comments: setTalk, script: setScript, follow: (id, title) => { const on = !follows.includes(id); void run(async () => { setFollows(await call('follow', id, on)); say(on ? tr`Đã theo dõi ${title}.` : tr`Đã bỏ theo dõi ${title}.`) }) },
    ...marks, see, web: href => { void call('openLink', href); const id = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)$/.exec(href)?.[1]; if (id) see(id) },
    save: (x, q = null, saved) => setSaving({ items: [x].flat(), q, saved }), openNiche: id => { setNicheId(id); open('luu') }, openChannel: id => { setTarget({ id, seq: ++seq.current }); open('kenh') }, openQuery: (q, old, small) => { setPreset({ q, old, small, seq: ++seq.current }); open('tim') }, spark: () => { setPreset({ spark: true, seq: ++seq.current }); open('tim') },
    similar: (video, country) => { const from = document.activeElement; setNear(l => [...l.slice(-9), { seq: ++seq.current, video, country, from }]) }, covered: near.length > 0 || !!writing, write: id => { hush(); setWriting({ id, seq: ++seq.current, from: document.activeElement }) }, pitch: o => setPitch({ ...o, seq: ++seq.current }), cover: (r, rows = [r], o = {}) => { const list = [...new Map(rows.filter(x => x.video.thumb).map(x => [x.video.id, x])).values()], at = list.findIndex(x => x.video.id === r.video.id); if (at < 0) return setShowing({ rows: [r], at: 0, ...o }); list[at] = r; setShowing({ rows: list, at, ...o }) }, idea: (v, saved) => setIdea({ videos: [v].flat(), saved }), openIdea: id => { setIdeaId(id); open('ytuong') }, topic: text => { setTopic({ text, seq: ++seq.current }); open('doben') }, tryThumb: (text, rows) => { setThumb({ text, rows, seq: ++seq.current }); open('thuanh') }, queue, enqueue: async list => { const n = await run(() => call<number>('queueAdd', list)); if (n === undefined) return false; say(n ? tr`Đã thêm ${n} mục vào danh sách chờ.` : tr('Các mục này đã có trong danh sách chờ.')); return true },
    lands: text => { setLand({ text, seq: ++seq.current }); open('nuoc') }, fillSearch: (term, country) => { setPreset({ term, country, seq: ++seq.current }); open('tim') } }
  const over = writing ? tr('Viết kịch bản') : near.length ? tr('Video tương tự') : '' // trang đang đè lên trang chọn ở menu
  const waiting = queue?.items.filter(i => i.state === 'cho').length ?? 0
  const count: Partial<Record<Page, [number, string]>> = { hangcho: [waiting, tr('mục đang chờ')], theodoi: [unseen.follow, tr('video chạm mốc chưa xem')], luu: [Object.values(unseen.niches).reduce((a, b) => a + b, 0), tr('video mới chưa xem')] }
  const item = ([p, vn]: [Page, string]) => { const t = trs(vn), n = count[p]?.[0]; return <li key={p}><button aria-label={t} title={n ? `${t}: ${n} ${count[p]![1]}` : slim ? t : undefined} aria-current={page === p ? 'page' : undefined} onClick={() => open(p)}><Icon n={p} /><span className="t">{t}</span>{!!n && <span className="badge t" aria-hidden="true">{n > 99 ? '99+' : n}</span>}</button></li> }
  const notes = <div className={`toast ${toast?.bad ? 'bad' : ''}`} role={toast?.bad ? 'alert' : 'status'}>{toast && <p key={toast.n} className={toast.out ? 'out' : undefined} onMouseEnter={() => { if (!toast.out) clearTimeout(timer.current) }} onMouseLeave={() => { if (!toast.out) fade(4000) }}><span>{toast.m}</span>{toast.bad && <Swap error={toast.m} again={name => say(tr`Đã đổi sang ${name}. Bấm lại việc vừa rồi.`)} />}{toast.bad && !fresh && toast.m === tr('Có lỗi trong app. Thử lại; nếu vẫn lỗi, mở lại app.') && <button className="undo" onClick={() => { hush(); setTelling(true) }}><Icon n="loi" />{tr('Báo lỗi')}</button>}{toast.back && <button className="undo" onClick={() => undo(toast.back!)}><Icon n="hoantac" />{tr('Hoàn tác')}</button>}<button aria-label={tr('Đóng thông báo')} onClick={hush}>×</button></p>}</div>
  if (fresh) return <Ctx.Provider value={ctx}><div className="titlebar"><span /></div><Welcome onDone={next => { setJump(false); next?.() }} />{notes}</Ctx.Provider>
  return <Ctx.Provider value={ctx}><div className="titlebar"><button aria-label={slim ? tr('Mở rộng menu') : tr('Thu gọn menu')} aria-expanded={!slim} onClick={() => { localStorage.slim = slim ? '0' : '1'; setSlim(!slim) }}><Icon n="menu" /></button><img src="icon.png" alt="" /><span>Creator Manager</span>
      <button className="seek" onClick={() => setJump(true)}><Icon n="tim" /><span>{tr('Đi nhanh tới…')}</span><kbd>Ctrl+K</kbd></button><div className="ends">{boot.prefs.clock.on && <Clock />}<Online /></div></div>{scene && <Backdrop kind={scene} level={boot.prefs.scene.level} />}
    <nav ref={menu} className={slim ? 'slim' : ''}><div className="pages">{NAV.filter(g => g.title).map(g => ({ ...g, items: g.items.filter(([p]) => p === page || !boot.prefs.hidden.includes(p)) })).filter(g => g.items.length).map(g => <Fragment key={g.title}><h2>{tr(g.title)}</h2><ul>{g.items.map(item)}</ul></Fragment>)}</div>
      <ul><UpdateButton slim={slim} />{NAV.filter(g => !g.title).flatMap(g => g.items).filter(([p]) => p === page || !boot.prefs.hidden.includes(p)).map(item)}</ul><p className="by" title="Created by vunb"><span className="t">Created by <b>vunb</b></span><Verified /></p></nav>
    <main inert={near.length > 0 || !!writing}>{boot.sample && <p className="sample"><Icon n="info" /><b>{tr('Dữ liệu mẫu.')}</b> {tr('Kênh, video và số liệu đều là giả.')} <button className="text" onClick={() => ctx.go('caidat', 'key', 'youtube')}>{tr('Thêm API key để quét thật')}</button></p>}
      <div hidden={page !== 'danhcho'} key={boot.sample ? 'ds' : 'dr'}><Guard at={page} report={ctx.report}><ForYou on={page === 'danhcho'} /></Guard></div>
      <div hidden={page !== 'tim'} key={boot.sample ? 's' : 'r'}><Guard at={page} report={ctx.report}><Search result={result} preset={preset} setResult={(data, query, keep) => setResult({ data, query, seq: keep && result ? result.seq : ++seq.current })} /></Guard></div>
      {page === 'tukhoa' && <Guard at={page} report={ctx.report}><Keywords result={result} /></Guard>}{page === 'nuoc' && <Guard at={page} report={ctx.report}><Lands key={boot.sample ? 'ms' : 'mr'} result={result} target={land} /></Guard>}<div hidden={page !== 'kenh'} key={boot.sample ? 'ks' : 'kr'}><Guard at={page} report={ctx.report}><ChannelPage target={target} on={page === 'kenh'} /></Guard></div><div hidden={page !== 'theodoi'} key={boot.sample ? 'ts' : 'tr'}><Guard at={page} report={ctx.report}><Follow on={page === 'theodoi'} /></Guard></div><div hidden={page !== 'kho'} key={boot.sample ? 'os' : 'or'}><Guard at={page} report={ctx.report}><Stock on={page === 'kho'} /></Guard></div>{page === 'hangcho' && <Guard at={page} report={ctx.report}><QueuePage key={boot.sample ? 'qs' : 'qr'} /></Guard>}{page === 'luu' && <Guard at={page} report={ctx.report}><Saved first={nicheId} onOpened={() => setNicheId(null)} /></Guard>}{page === 'ytuong' && <Guard at={page} report={ctx.report}><Ideas first={ideaId} onOpened={() => setIdeaId(null)} /></Guard>}<div hidden={page !== 'doben'}><Guard at={page} report={ctx.report}><Durable target={topic} on={page === 'doben'} /></Guard></div><div hidden={page !== 'thuanh'} key={boot.sample ? 'as' : 'ar'}><Guard at={page} report={ctx.report}><ThumbTest on={page === 'thuanh'} result={result} target={thumb} /></Guard></div><div hidden={page !== 'hoi'}><Guard at={page} report={ctx.report}><TalkPage on={page === 'hoi'} question={question} /></Guard></div>{page === 'caidat' && <Guard at={page} report={ctx.report}><Settings part={part} setPart={p => { setPart(p); setNeed(null) }} need={need} /></Guard>}</main>
    {near.map((n, i) => <main key={n.seq} inert={i < near.length - 1 || !!writing}><Guard report={ctx.report}><SimilarPage near={n} onBack={back} /></Guard></main>)}
    {writing && <main key={writing.seq}><Guard report={ctx.report}><WritePage id={writing.id} onBack={stop} /></Guard></main>}
    <footer className="status"><span>{writing ? tr('Bấm một bước bên trái để xem lại hoặc sửa.') : near.length ? tr('Bấm Quay lại để về đúng chỗ vừa xem.') : result && page === 'tim' ? tr`Đã quét ${result.data.rows.length.toLocaleString(locale())} video.` : tr(HINT[page])}</span><p className="rights"><span>Copyright</span> {rights(Date.now())}<Verified /><small>v{boot.version}</small></p><button onClick={() => setTelling(true)}><Icon n="loi" />{tr('Báo lỗi')}</button></footer>
    <BasketHome full={page === 'tukhoa' && !over} />{boot.prefs.cat && <Guard quiet at={page}><Helper news={news} wear={scene} topic={writing ? 'Viết kịch bản' : near.length ? 'Video tương tự' : helpTitle(page, part)} name={over || pageText(page, page === 'caidat' ? part : undefined)} /></Guard>}
    {telling && <ReportDialog page={over || trs(PAGE_NAME[page])} onClose={() => setTelling(false)} />}
    {offer && <FontOffer onClose={() => setOffer(false)} />}
    {jump && <Jump onClose={() => setJump(false)} />}
    {talk && <Comments video={talk} onClose={() => setTalk(null)} />}
    {script && <ScriptPanel key={script.id} video={script} onClose={() => setScript(null)} onOpen={() => ctx.web(`https://www.youtube.com/watch?v=${script.id}`)} onKey={k => { flushSync(() => setScript(null)); ctx.go('caidat', 'key', k) }} onWrite={id => { flushSync(() => setScript(null)); ctx.write(id) }} />}
    {pitch && <PitchDialog key={pitch.seq} req={pitch} onClose={() => setPitch(null)} />}
    {idea && <IdeaDialog {...idea} onClose={() => setIdea(null)} />}
    {asking && update?.state === 'ready' && <UpdateDialog u={update} onClose={() => setAsking(false)} />}
    {showing && <Viewer show={showing} onClose={() => setShowing(null)} />}
    {saving && <SaveDialog req={saving} onClose={() => setSaving(null)} />}
    {notes}</Ctx.Provider>
}

function SaveDialog({ req, onClose }: { req: SaveReq; onClose(): void }) {
  const { run, toast: say, undo, reload, saved } = useApp(), { items: [first], q } = req, kind = first!.kind, many = req.items.length, at = many === 1 && saved[`${kind}:${first!.ref}`]
  const [list, setList] = useState<Niche[] | null>(null), [pick, setPick] = useState('moi'), [name, setName] = useState(''), [swap, setSwap] = useState(false)
  const had = list?.find(x => String(x.id) === pick)?.query, other = !!q && !!had && JSON.stringify(had) !== JSON.stringify(q)
  useEffect(() => { void run(async () => { const l = await call<Niche[]>('niches'); setList(l); if (l[0]) setPick(String(l[0].id)) }) }, [])
  const ok = () => run(async () => {
    const n = pick === 'moi' ? await call<Niche>('createNiche', name) : list!.find(x => String(x.id) === pick)!
    const { added, undo: id } = await call<{ added: number; undo: number }>('addItems', n.id, kind, req.items.map(x => x.ref)), put = !!q && (!n.query || (other && swap))
    if (put) await call('patchNiche', n.id, { query: q })
    reload(true); req.saved?.(); onClose()
    if (!added) return say(tr`Đã có sẵn trong "${n.name}" từ trước.`)
    undo(many === 1 ? tr`Đã lưu vào "${n.name}".` : `${kind === 'video' ? tr`Đã lưu ${fmt(added)} video vào "${n.name}".` : tr`Đã lưu ${fmt(added)} kênh vào "${n.name}".`}${added < many ? ` ${tr`${fmt(many - added)} mục khác đã có sẵn từ trước.`}` : ''}`, id, tr`Đã bỏ phần vừa lưu khỏi "${n.name}".`, () => put && call('patchNiche', n.id, { query: n.query }))
  })
  return <Dialog title={tr('Lưu vào ngách')} onClose={onClose}><p className="muted">{many === 1 ? first!.title : pickedText(kind, many)}</p>{at && <p className="muted">{tr`Đang ở ngách ${at.map(n => `"${n}"`).join(', ')}.`}</p>}{list && <form onSubmit={e => { e.preventDefault(); if (pick !== 'moi' || name.trim()) void ok() }}>
    {list.length > 0 && <label className="block">{tr('Ngách')}<select value={pick} onChange={e => setPick(e.target.value)}>{list.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="moi">{tr('Tạo ngách mới')}</option></select></label>}
    {pick === 'moi' && <label className="block">{tr('Tên ngách mới')}<input autoFocus value={name} maxLength={120} onChange={e => setName(e.target.value)} placeholder={tr('Ví dụ: Lịch sử kể bằng bản đồ')} /></label>}
    {other && <label className="inline"><input type="checkbox" checked={swap} onChange={e => setSwap(e.target.checked)} />{tr('Thay lần quét đã lưu của ngách bằng lần quét này')}</label>}
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={pick === 'moi' && !name.trim()}><Icon n="save" />{tr('Lưu')}</button></div></form>}</Dialog>
}
createRoot(document.getElementById('root')!).render(<Guard whole><App /></Guard>)
