import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/700.css'
import './style.css'
import type { ItemKind, Niche, Query, ScanResult } from '../core/types.ts'
import { type AppCtx, type Boot, call, Ctx, Dialog, type Page, useApp } from './lib.tsx'
import { ChannelPage, Compare, Locked, Settings } from './Other.tsx'
import { Saved } from './Saved.tsx'
import { Search } from './Search.tsx'

const NAV: [Page, string][] = [['tim', 'Tìm ngách'], ['nuoc', 'So nước'], ['kenh', 'Soi kênh'], ['luu', 'Ngách đã lưu'], ['khoa', 'Chấm điểm tự động'], ['caidat', 'Cài đặt']]
type SaveReq = { item: { kind: ItemKind; ref: string; title: string }; q: Query | null }
function App() {
  const [boot, setBoot] = useState<Boot | null>(null), [page, setPage] = useState<Page>('tim'), [toast, setToast] = useState<{ m: string; bad: boolean } | null>(null), [changed, setChanged] = useState(0)
  const [result, setResult] = useState<{ data: ScanResult; query: Query | null; seq: number } | null>(null), [target, setTarget] = useState<{ id: string; seq: number } | null>(null), [preset, setPreset] = useState<{ q: Query; seq: number } | null>(null)
  const [saving, setSaving] = useState<SaveReq | null>(null), [theme, setThemeState] = useState(localStorage.theme ?? 'auto'), timer = useRef(0), seq = useRef(0)
  const say = useCallback((m: string, bad = false) => { setToast({ m, bad }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(null), bad ? 9000 : 4000) }, [])
  const run: AppCtx['run'] = useCallback(async f => { try { return await f() } catch (e) { say((e as Error).message, true); return undefined } }, [say])
  const reload = useCallback((data?: unknown) => { void call<Boot>('boot').then(setBoot); if (data) setChanged(c => c + 1) }, [])
  useEffect(() => { reload(); window.api.onChanged(m => { reload(true); if (m) say(m) }) }, [])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [page])
  if (!boot) return null
  const change = (b: Boot) => { if (b.sample !== boot.sample) { setResult(null); setTarget(null); setPreset(null); setChanged(c => c + 1) } setBoot(b) }
  const ctx: AppCtx = { boot, setBoot: change, reload, go: setPage, toast: say, run, changed,
    save: (item, q = null) => setSaving({ item, q }), openChannel: id => { setTarget({ id, seq: ++seq.current }); setPage('kenh') }, openQuery: q => { setPreset({ q, seq: ++seq.current }); setPage('tim') } }
  const q = boot.quota
  return <Ctx.Provider value={ctx}><nav><p className="brand">Tìm Ngách</p><ul>{NAV.map(([p, t]) => <li key={p}><button aria-current={page === p ? 'page' : undefined} onClick={() => setPage(p)}>{t}{p === 'khoa' && <span>Khóa</span>}</button></li>)}</ul>
    <div className="meter"><p>Lượt tìm còn lại hôm nay</p><strong>{q.searchLimit - q.searches}</strong><progress max={q.searchLimit} value={q.searchLimit - q.searches} aria-label="Lượt tìm còn lại" /></div></nav>
    <main>{boot.sample && <p className="sample"><b>Dữ liệu mẫu.</b> Kênh, video và số liệu đều là giả. <button className="text" onClick={() => setPage('caidat')}>Thêm API key để quét thật</button></p>}
      <div hidden={page !== 'tim'} key={boot.sample ? 's' : 'r'}><Search result={result} preset={preset} setResult={(data, query) => setResult({ data, query, seq: ++seq.current })} /></div>
      {page === 'nuoc' && <Compare result={result} />}<div hidden={page !== 'kenh'} key={boot.sample ? 'ks' : 'kr'}><ChannelPage target={target} /></div>{page === 'luu' && <Saved />}{page === 'khoa' && <Locked />}{page === 'caidat' && <Settings theme={theme} setTheme={t => { localStorage.theme = t; setThemeState(t) }} />}</main>
    {saving && <SaveDialog req={saving} onClose={() => setSaving(null)} />}
    {!boot.askedBackground && <Dialog title="Theo dõi ngách hằng ngày?" onClose={() => run(async () => setBoot(await call('setBackground', false)))}><p>App có thể khởi động cùng Windows, chạy nền và cập nhật các kênh, video bạn đã lưu mỗi ngày một lần. Bạn đổi được trong Cài đặt.</p><div className="acts"><button onClick={() => run(async () => setBoot(await call('setBackground', false)))}>Không chạy nền</button><button className="primary" onClick={() => run(async () => setBoot(await call('setBackground', true)))}>Bật chạy nền</button></div></Dialog>}
    <div className={`toast ${toast?.bad ? 'bad' : ''}`} role={toast?.bad ? 'alert' : 'status'}>{toast && <p>{toast.m}<button aria-label="Đóng thông báo" onClick={() => setToast(null)}>×</button></p>}</div></Ctx.Provider>
}

function SaveDialog({ req, onClose }: { req: SaveReq; onClose(): void }) {
  const { run, toast: say, reload } = useApp()
  const [list, setList] = useState<Niche[] | null>(null), [pick, setPick] = useState('moi'), [name, setName] = useState('')
  useEffect(() => { void run(async () => { const l = await call<Niche[]>('niches'); setList(l); if (l[0]) setPick(String(l[0].id)) }) }, [])
  const ok = () => run(async () => {
    const n = pick === 'moi' ? await call<Niche>('createNiche', name) : list!.find(x => String(x.id) === pick)!
    await call('addItem', n.id, req.item.kind, req.item.ref)
    if (req.q && !n.query) await call('patchNiche', n.id, { query: req.q })
    reload(true); say(`Đã lưu vào "${n.name}".`); onClose()
  })
  return <Dialog title="Lưu vào ngách" onClose={onClose}><p className="muted">{req.item.title}</p>{list && <form onSubmit={e => { e.preventDefault(); if (pick !== 'moi' || name.trim()) void ok() }}>
    {list.length > 0 && <label className="block">Ngách<select value={pick} onChange={e => setPick(e.target.value)}>{list.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="moi">Tạo ngách mới</option></select></label>}
    {pick === 'moi' && <label className="block">Tên ngách mới<input autoFocus value={name} maxLength={120} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Lịch sử kể bằng bản đồ" /></label>}
    <div className="acts"><button type="button" onClick={onClose}>Đóng</button><button className="primary" disabled={pick === 'moi' && !name.trim()}>Lưu</button></div></form>}</Dialog>
}
createRoot(document.getElementById('root')!).render(<App />)
