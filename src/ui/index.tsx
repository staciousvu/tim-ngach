import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import type { ItemKind, Niche, Query, QueueStatus, ScanResult, Unseen, Video } from '../core/types.ts'
import type { UpdateStatus } from '../core/update.ts'
import { Comments } from './Comments.tsx'
import { type Showing, Viewer } from './Cover.tsx'
import { Durable } from './Durable.tsx'
import { Follow } from './Follow.tsx'
import { ForYou } from './ForYou.tsx'
import { IdeaDialog, Ideas } from './Ideas.tsx'
import { Keywords } from './Keywords.tsx'
import { type AppCtx, type Boot, call, Ctx, Dialog, Icon, type KeyKind, NAV, type Page, type SettingsPart, useApp } from './lib.tsx'
import { moving, useMotion, useSlide } from './motion.ts'
import { ChannelPage, Compare, Locked } from './Other.tsx'
import { QueuePage } from './Queue.tsx'
import { Saved } from './Saved.tsx'
import { type Preset, Search } from './Search.tsx'
import { Settings } from './Settings.tsx'
import { type Near, SimilarPage } from './Similar.tsx'
import { Stock } from './Stock.tsx'
import { ThumbTest } from './ThumbTest.tsx'
import { UpdateButton, UpdateDialog } from './Update.tsx'
import { locale, setLang, tr, trs } from '../core/lang.ts'

const HINT: Record<Page, string> = { danhcho: 'Bấm vào tên kênh để soi kênh, bấm Tìm để quét một từ khóa.', tim: 'Nhập từ khóa để bắt đầu. Không chọn nước thì tìm ở mọi nước.', tukhoa: 'Bấm Tìm để đưa từ khóa vào ô tìm.', nuoc: 'So kết quả của lần quét gần nhất.', kenh: 'Dán link kênh để xem các video dài gần nhất.', theodoi: 'Nhãn Mới là video app thấy sau lần xem trước của bạn.', kho: 'Bấm Kênh để lọc theo sub và ngày tạo kênh.', hangcho: 'App phải đang mở hoặc chạy nền thì mới quét.', luu: 'Thay đổi được lưu tự động.', ytuong: 'Bấm vào tên ý tưởng để viết dàn ý.', khoa: 'Đang khóa theo chính sách của YouTube.', caidat: 'Thay đổi được lưu tự động.', doben: 'Rê chuột trên biểu đồ để xem số từng tháng.', thuanh: 'Ảnh bạn chọn không được gửi đi đâu.' }
/** Tích xanh cạnh tên người làm app. */
const Verified = () => <svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="tich" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4cb8ff" /><stop offset="1" stopColor="#0067c0" /></linearGradient></defs><path fill="url(#tich)" d="M9.03 2.87A3.4 3.4 0 0 1 14.97 2.87A3.4 3.4 0 0 1 19.77 6.36A3.4 3.4 0 0 1 21.60 12.00A3.4 3.4 0 0 1 19.77 17.64A3.4 3.4 0 0 1 14.97 21.13A3.4 3.4 0 0 1 9.03 21.13A3.4 3.4 0 0 1 4.23 17.64A3.4 3.4 0 0 1 2.40 12.00A3.4 3.4 0 0 1 4.23 6.36A3.4 3.4 0 0 1 9.03 2.87Z" /><path fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="M7.8 12.4l2.9 2.9 5.6-6.1" /></svg>
type SaveReq = { item: { kind: ItemKind; ref: string; title: string }; q: Query | null }
function App() {
  const [boot, setBoot] = useState<Boot | null>(null), [page, setPage] = useState<Page>('danhcho'), [part, setPart] = useState<SettingsPart>('chung'), [need, setNeed] = useState<KeyKind | null>(null), [toast, setToast] = useState<{ m: string; bad: boolean; n: number; out?: boolean } | null>(null), [changed, setChanged] = useState(0)
  const [result, setResult] = useState<{ data: ScanResult; query: Query | null; seq: number } | null>(null), [target, setTarget] = useState<{ id: string; seq: number } | null>(null), [preset, setPreset] = useState<Preset | null>(null)
  const [follows, setFollows] = useState<string[]>([]), [talk, setTalk] = useState<Pick<Video, 'id' | 'title'> | null>(null)
  const [topic, setTopic] = useState<{ text: string; seq: number } | null>(null), [thumb, setThumb] = useState<{ text: string; seq: number } | null>(null), [ideaId, setIdeaId] = useState<number | null>(null)
  const [queue, setQueue] = useState<QueueStatus | null>(null), [idea, setIdea] = useState<Pick<Video, 'id' | 'title'> | null>(null)
  const [unseen, setUnseen] = useState<Unseen>({ follow: 0, niches: {} })
  const [update, setUpdate] = useState<UpdateStatus | null>(null), [asking, setAsking] = useState(false)
  /** Các trang Video tương tự đang mở chồng lên nhau. Trang bên dưới vẫn còn nguyên nên quay lại là về đúng chỗ. */
  const [near, setNear] = useState<Near[]>([])
  const [showing, setShowing] = useState<Showing | null>(null), [saving, setSaving] = useState<SaveReq | null>(null), [slim, setSlim] = useState(localStorage.slim === '1'), timer = useRef(0), seq = useRef(0), begun = useRef(false)
  const hush = useCallback(() => { clearTimeout(timer.current); if (!moving()) return setToast(null); setToast(t => t && { ...t, out: true }); timer.current = window.setTimeout(() => setToast(null), 180) }, [])
  const say = useCallback((m: string, bad = false) => { setToast({ m, bad, n: ++seq.current }); clearTimeout(timer.current); timer.current = window.setTimeout(hush, bad ? 9000 : 4000) }, [])
  const run: AppCtx['run'] = useCallback(async f => { try { return await f() } catch (e) { say((e as Error).message, true); return undefined } }, [say])
  const reload = useCallback((data?: unknown) => { void call<Boot>('boot').then(b => { if (!begun.current) { begun.current = true; setPage(b.prefs.start) } setBoot(b) }); if (data) setChanged(c => c + 1) }, [])
  const open = (p: Page) => { setNear([]); setNeed(null); setPage(p) }, back = () => { const from = near.at(-1)?.from; setNear(l => l.slice(0, -1)); requestAnimationFrame(() => { if (from instanceof HTMLElement) from.focus({ preventScroll: true }) }) }
  useEffect(() => { reload(); window.api.onGo(open); window.api.onChanged(m => { reload(true); if (m) say(m) }); const told = sessionStorage.told; if (told) { sessionStorage.removeItem('told'); say(told) }
    window.api.onUpdate(s => { setUpdate(s); if (s.state !== 'ready') setAsking(false) }); void run(async () => { const r = await call<{ status: UpdateStatus; said: string | null }>('update'); setUpdate(r.status); if (r.said) say(r.said) }) }, [])
  const readQueue = useCallback(() => { void run(async () => setQueue(await call('queue'))) }, [run])
  useEffect(() => window.api.onQueue(readQueue), [])
  useEffect(() => { if (boot) { readQueue(); void run(async () => setFollows(await call('follows'))) } }, [boot?.sample])
  const readUnseen = useCallback(() => { void run(async () => setUnseen(await call('unseen'))) }, [run])
  useEffect(() => { if (boot) readUnseen() }, [boot?.sample, changed, follows])
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [page])
  const menu = useRef<HTMLElement>(null); useMotion(boot?.prefs.motion ?? true); useSlide(menu, '[aria-current]', boot && page + boot.prefs.lang); useEffect(() => { if (boot) document.documentElement.lang = boot.prefs.lang }, [boot?.prefs.lang])
  if (!boot) return null
  setLang(boot.prefs.lang) // trước khi vẽ bất cứ chữ nào, và mỗi lần đổi trong Cài đặt
  const change = (b: Boot) => { if (b.sample !== boot.sample) { setResult(null); setTarget(null); setPreset(null); setChanged(c => c + 1) } setBoot(b) }
  const ctx: AppCtx = { boot, setBoot: change, reload, update, askUpdate: () => setAsking(true), unseen, readUnseen, go: (p, x, k) => { if (x) setPart(x); open(p); setNeed(k ?? null) }, toast: say, run, changed,
    follows, setFollows, comments: setTalk, follow: (id, title) => { const on = !follows.includes(id); void run(async () => { setFollows(await call('follow', id, on)); say(on ? tr`Đã theo dõi ${title}.` : tr`Đã bỏ theo dõi ${title}.`) }) },
    save: (item, q = null) => setSaving({ item, q }), openChannel: id => { setTarget({ id, seq: ++seq.current }); open('kenh') }, openQuery: (q, old) => { setPreset({ q, old, seq: ++seq.current }); open('tim') }, spark: () => { setPreset({ spark: true, seq: ++seq.current }); open('tim') },
    similar: (video, country) => { const from = document.activeElement; setNear(l => [...l.slice(-9), { seq: ++seq.current, video, country, from }]) }, covered: near.length > 0, cover: (r, rows = [r], o = {}) => { const list = [...new Map(rows.filter(x => x.video.thumb).map(x => [x.video.id, x])).values()], at = list.findIndex(x => x.video.id === r.video.id); if (at < 0) return setShowing({ rows: [r], at: 0, ...o }); list[at] = r; setShowing({ rows: list, at, ...o }) }, idea: setIdea, openIdea: id => { setIdeaId(id); open('ytuong') }, topic: text => { setTopic({ text, seq: ++seq.current }); open('doben') }, tryThumb: text => { setThumb({ text, seq: ++seq.current }); open('thuanh') }, queue, enqueue: async list => { const n = await run(() => call<number>('queueAdd', list)); if (n === undefined) return false; say(n ? tr`Đã thêm ${n} mục vào danh sách chờ.` : tr('Các mục này đã có trong danh sách chờ.')); return true },
    fillSearch: (term, country) => { setPreset({ term, country, seq: ++seq.current }); open('tim') } }
  const waiting = queue?.items.filter(i => i.state === 'cho').length ?? 0
  const count: Partial<Record<Page, [number, string]>> = { hangcho: [waiting, tr('mục đang chờ')], theodoi: [unseen.follow, tr('video mới chưa xem')], luu: [Object.values(unseen.niches).reduce((a, b) => a + b, 0), tr('video mới chưa xem')] }
  return <Ctx.Provider value={ctx}><div className="titlebar"><button aria-label={slim ? tr('Mở rộng menu') : tr('Thu gọn menu')} aria-expanded={!slim} onClick={() => { localStorage.slim = slim ? '0' : '1'; setSlim(!slim) }}><Icon n="menu" /></button><img src="icon.png" alt="" /><span>Creator Manager</span></div>
    <nav ref={menu} className={slim ? 'slim' : ''}>{NAV.map(g => ({ ...g, items: g.items.filter(([p]) => p === page || !boot.prefs.hidden.includes(p)) })).filter(g => g.items.length).map(g => <Fragment key={g.title}>{g.title && <h2>{tr(g.title)}</h2>}<ul>{!g.title && <UpdateButton slim={slim} />}{g.items.map(([p, vn]) => { const t = trs(vn); return <li key={p}><button aria-label={t} title={count[p]?.[0] ? `${t}: ${count[p][0]} ${count[p][1]}` : slim ? t : undefined} aria-current={page === p ? 'page' : undefined} onClick={() => open(p)}><Icon n={p} /><span className="t">{t}</span>{!!count[p]?.[0] && <span className="badge t" aria-hidden="true">{count[p][0] > 99 ? '99+' : count[p][0]}</span>}{p === 'khoa' && <span className="ic lock" title={tr('Đang khóa')}>{'\ue72e'}</span>}</button></li> })}</ul></Fragment>)}<p className="by" title="Created by vunb"><span className="t">Created by <b>vunb</b></span><Verified /></p></nav>
    <main inert={near.length > 0}>{boot.sample && <p className="sample"><Icon n="info" /><b>{tr('Dữ liệu mẫu.')}</b> {tr('Kênh, video và số liệu đều là giả.')} <button className="text" onClick={() => ctx.go('caidat', 'key', 'youtube')}>{tr('Thêm API key để quét thật')}</button></p>}
      <div hidden={page !== 'danhcho'} key={boot.sample ? 'ds' : 'dr'}><ForYou on={page === 'danhcho'} /></div>
      <div hidden={page !== 'tim'} key={boot.sample ? 's' : 'r'}><Search result={result} preset={preset} setResult={(data, query, keep) => setResult({ data, query, seq: keep && result ? result.seq : ++seq.current })} /></div>
      {page === 'tukhoa' && <Keywords result={result} />}{page === 'nuoc' && <Compare result={result} />}<div hidden={page !== 'kenh'} key={boot.sample ? 'ks' : 'kr'}><ChannelPage target={target} /></div><div hidden={page !== 'theodoi'} key={boot.sample ? 'ts' : 'tr'}><Follow on={page === 'theodoi'} /></div><div hidden={page !== 'kho'} key={boot.sample ? 'os' : 'or'}><Stock on={page === 'kho'} /></div>{page === 'hangcho' && <QueuePage key={boot.sample ? 'qs' : 'qr'} />}{page === 'luu' && <Saved />}{page === 'ytuong' && <Ideas first={ideaId} onOpened={() => setIdeaId(null)} />}<div hidden={page !== 'doben'}><Durable target={topic} /></div><div hidden={page !== 'thuanh'} key={boot.sample ? 'as' : 'ar'}><ThumbTest on={page === 'thuanh'} result={result} target={thumb} /></div>{page === 'khoa' && <Locked />}{page === 'caidat' && <Settings part={part} setPart={p => { setPart(p); setNeed(null) }} need={need} />}</main>
    {near.map((n, i) => <main key={n.seq} inert={i < near.length - 1}><SimilarPage near={n} onBack={back} /></main>)}
    <footer className="status"><span>{near.length ? tr('Bấm Quay lại để về đúng chỗ vừa xem.') : result && page === 'tim' ? tr`Đã quét ${result.data.rows.length.toLocaleString(locale())} video.` : tr(HINT[page])}</span></footer>
    {talk && <Comments video={talk} onClose={() => setTalk(null)} />}
    {idea && <IdeaDialog video={idea} onClose={() => setIdea(null)} />}
    {asking && update?.state === 'ready' && <UpdateDialog u={update} onClose={() => setAsking(false)} />}
    {showing && <Viewer show={showing} onClose={() => setShowing(null)} />}
    {saving && <SaveDialog req={saving} onClose={() => setSaving(null)} />}
    {!boot.askedBackground && <Dialog title={tr('Theo dõi ngách hằng ngày?')} onClose={() => run(async () => setBoot(await call('setBackground', false)))}><p>{tr('App có thể khởi động cùng Windows, chạy nền và cập nhật các kênh, video bạn đã lưu mỗi ngày một lần. Bạn đổi được trong Cài đặt.')}</p><div className="acts"><button onClick={() => run(async () => setBoot(await call('setBackground', false)))}>{tr('Không chạy nền')}</button><button className="primary" onClick={() => run(async () => setBoot(await call('setBackground', true)))}>{tr('Bật chạy nền')}</button></div></Dialog>}
    <div className={`toast ${toast?.bad ? 'bad' : ''}`} role={toast?.bad ? 'alert' : 'status'}>{toast && <p key={toast.n} className={toast.out ? 'out' : undefined}>{toast.m}<button aria-label={tr('Đóng thông báo')} onClick={hush}>×</button></p>}</div></Ctx.Provider>
}

function SaveDialog({ req, onClose }: { req: SaveReq; onClose(): void }) {
  const { run, toast: say, reload } = useApp()
  const [list, setList] = useState<Niche[] | null>(null), [pick, setPick] = useState('moi'), [name, setName] = useState(''), [swap, setSwap] = useState(false)
  const had = list?.find(x => String(x.id) === pick)?.query, other = !!req.q && !!had && JSON.stringify(had) !== JSON.stringify(req.q)
  useEffect(() => { void run(async () => { const l = await call<Niche[]>('niches'); setList(l); if (l[0]) setPick(String(l[0].id)) }) }, [])
  const ok = () => run(async () => {
    const n = pick === 'moi' ? await call<Niche>('createNiche', name) : list!.find(x => String(x.id) === pick)!
    await call('addItem', n.id, req.item.kind, req.item.ref)
    if (req.q && (!n.query || (other && swap))) await call('patchNiche', n.id, { query: req.q })
    reload(true); say(tr`Đã lưu vào "${n.name}".`); onClose()
  })
  return <Dialog title={tr('Lưu vào ngách')} onClose={onClose}><p className="muted">{req.item.title}</p>{list && <form onSubmit={e => { e.preventDefault(); if (pick !== 'moi' || name.trim()) void ok() }}>
    {list.length > 0 && <label className="block">{tr('Ngách')}<select value={pick} onChange={e => setPick(e.target.value)}>{list.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="moi">{tr('Tạo ngách mới')}</option></select></label>}
    {pick === 'moi' && <label className="block">{tr('Tên ngách mới')}<input autoFocus value={name} maxLength={120} onChange={e => setName(e.target.value)} placeholder={tr('Ví dụ: Lịch sử kể bằng bản đồ')} /></label>}
    {other && <label className="inline"><input type="checkbox" checked={swap} onChange={e => setSwap(e.target.checked)} />{tr('Thay lần quét đã lưu của ngách bằng lần quét này')}</label>}
    <div className="acts"><button type="button" onClick={onClose}>{tr('Đóng')}</button><button className="primary" disabled={pick === 'moi' && !name.trim()}>{tr('Lưu')}</button></div></form>}</Dialog>
}
createRoot(document.getElementById('root')!).render(<App />)
