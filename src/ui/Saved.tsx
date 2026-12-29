import { useEffect, useRef, useState } from 'react'
import { countryName } from '../core/places.ts'
import { CHECKLIST, ownIncome, ownScore, PRESETS, STATUS } from '../core/review.ts'
import type { Niche, NicheItem, RatingKey, Status } from '../core/types.ts'
import { call, date, dateTime, Dialog, fmt, Link, Num, parseNum, useApp } from './lib.tsx'

const one = (v: number) => v.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
export function Saved() {
  const app = useApp(), [list, setList] = useState<Niche[] | null>(null), [id, setId] = useState<number | null>(null), [st, setSt] = useState<Status | ''>(''), [name, setName] = useState(''), [busy, setBusy] = useState(false)
  const load = () => app.run(async () => { const l = await call<Niche[]>('niches'); setList(l); setId(i => l.some(n => n.id === i) ? i : l[0]?.id ?? null) })
  useEffect(() => { void load() }, [app.changed, app.boot.sample])
  const create = () => app.run(async () => { const n = await call<Niche>('createNiche', name); setName(''); setSt(''); setId(n.id); setList(l => [n, ...(l ?? [])]) })
  const shown = list?.filter(n => !st || n.status === st) ?? []
  return <><header className="head"><h1>Ngách đã lưu</h1><div className="acts"><button disabled={busy || !list?.length} onClick={async () => { setBusy(true); const n = await app.run(() => call<number>('refreshNow')); setBusy(false); if (n !== undefined) { app.toast(n ? `Đã cập nhật ${n} mục.` : 'Chưa có kênh hoặc video mẫu để cập nhật.'); app.reload(true) } }}>{busy ? 'Đang cập nhật…' : 'Cập nhật số liệu'}</button>
    <button disabled={!list?.length} onClick={() => app.run(async () => { if (await call('exportNiches') as unknown) app.toast('Đã lưu file Excel.') })}>Xuất Excel</button></div></header>
    <div className="saved"><aside>
      <form className="join" onSubmit={e => { e.preventDefault(); if (name.trim()) void create() }}><input aria-label="Tên ngách mới" value={name} onChange={e => setName(e.target.value)} placeholder="Tên ngách mới" maxLength={120} /><button disabled={!name.trim()}>Thêm</button></form>
      <label className="inline">Trạng thái<select value={st} onChange={e => setSt(e.target.value as Status | '')}><option value="">Tất cả</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <ul>{shown.map(n => { const s = ownScore(n.ratings, n.weights); return <li key={n.id}><button aria-current={n.id === id} onClick={() => setId(n.id)}><b>{n.name}</b><span>{STATUS[n.status]}{s.score !== null && <mark title="Điểm bạn tự chấm">{one(s.score)}/5</mark>}</span></button></li> })}</ul>
      {list && !shown.length && <p className="muted">{list.length ? 'Không có ngách ở trạng thái này.' : 'Chưa có ngách nào. Đặt tên ở trên, hoặc bấm Lưu ở một video bạn tìm được.'}</p>}
    </aside>{id !== null && list ? <Detail key={id} id={id} onChange={n => setList(l => l!.map(x => x.id === n.id ? n : x))} onDelete={() => { setId(null); void load() }} /> : <div />}</div></>
}

function Detail({ id, onChange, onDelete }: { id: number; onChange(n: Niche): void; onDelete(): void }) {
  const app = useApp(), [n, setN] = useState<Niche | null>(null), [items, setItems] = useState<NicheItem[]>([]), [ask, setAsk] = useState<'delete' | 'ai' | null>(null), [preview, setPreview] = useState(''), [busy, setBusy] = useState(false), [tags, setTags] = useState('')
  const pending = useRef<Partial<Niche>>({}), timer = useRef(0)
  const flush = async () => { clearTimeout(timer.current); const p = pending.current; if (Object.keys(p).length) { pending.current = {}; await app.run(() => call('patchNiche', id, p)) } }
  const load = () => app.run(async () => { const d = await call<{ niche: Niche; items: NicheItem[] }>('niche', id); setN({ ...d.niche, ...pending.current }); setItems(d.items); return d })
  useEffect(() => { void load().then(d => d && setTags(d.niche.tags.join(', '))) }, [app.changed])
  useEffect(() => { const f = () => { void flush() }; window.addEventListener('blur', f); window.addEventListener('beforeunload', f); return () => { window.removeEventListener('blur', f); window.removeEventListener('beforeunload', f); void flush() } }, [])
  if (!n) return <div />
  const patch = (p: Partial<Niche>) => { const x = { ...n, ...p }; setN(x); onChange(x); Object.assign(pending.current, p); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400) }
  const s = ownScore(n.ratings, n.weights), inc = ownIncome(n.targetViews, n.rpmLow, n.rpmHigh)
  return <article className="detail">
    <div className="top"><input className="name" aria-label="Tên ngách" value={n.name} maxLength={120} onChange={e => patch({ name: e.target.value })} /><button onClick={() => app.run(async () => { await flush(); if (await call('exportPdf', id) as unknown) app.toast('Đã lưu file PDF.') })}>Xuất PDF</button><button onClick={() => setAsk('delete')}>Xóa ngách</button></div>
    <div className="tabs" role="group" aria-label="Trạng thái">{(Object.keys(STATUS) as Status[]).map(k => <button key={k} aria-pressed={n.status === k} onClick={() => patch({ status: k })}>{STATUS[k]}</button>)}</div>
    <label className="block">Nhãn, cách nhau bằng dấu phẩy<input value={tags} onChange={e => { setTags(e.target.value); patch({ tags: [...new Set(e.target.value.split(',').map(t => t.trim()).filter(Boolean))] }) }} /></label>

    <section className="mine"><div className="mine-head"><h2>Bạn tự chấm</h2><p>Đánh giá của bạn, không phải từ YouTube</p><strong>{s.score === null ? 'Chưa chấm' : `${one(s.score)}/5`}</strong></div>
      {CHECKLIST.map(c => <div className="rate" key={c.key}><div><h3>{c.label}</h3><ul>{c.hints.map(h => <li key={h}>{h}</li>)}</ul></div>
        <fieldset><legend className="sr">{c.label}</legend><div className="stops">{[1, 2, 3, 4, 5].map(v => <label key={v}><input type="radio" name={c.key} checked={n.ratings[c.key] === v} onChange={() => patch({ ratings: { ...n.ratings, [c.key]: v } })} onClick={() => { if (n.ratings[c.key] === v) { const r = { ...n.ratings }; delete r[c.key]; patch({ ratings: r }) } }} /><span>{v}</span></label>)}</div><p><span>{c.low}</span><span>{c.high}</span></p></fieldset></div>)}
      <div className="weights"><label className="inline">Mẫu trọng số<select value={n.preset} onChange={e => { const p = PRESETS[e.target.value]; patch(p ? { preset: e.target.value, weights: { ...p.weights } } : { preset: e.target.value }) }}>{Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}<option value="rieng">Tự chỉnh</option></select></label><span className="muted">Đã chấm {s.rated}/{s.total} mục</span>
        <details><summary>Chỉnh trọng số</summary><div className="sliders">{CHECKLIST.map(c => <label key={c.key}>{c.label}<input type="range" min={1} max={5} value={n.weights[c.key]} onChange={e => patch({ preset: 'rieng', weights: { ...n.weights, [c.key as RatingKey]: +e.target.value } })} /><output>{n.weights[c.key]}</output></label>)}</div></details></div>
      <div className="income"><h3>Tính thử thu nhập</h3><p className="muted">Nhập số bạn tự đặt ra. App không lấy view từ YouTube để điền vào.</p><div className="filters"><label>View mục tiêu mỗi tháng<Num value={n.targetViews} onChange={v => patch({ targetViews: v })} /></label><Rpm label="RPM thấp ($)" value={n.rpmLow} onChange={v => patch({ rpmLow: v })} /><Rpm label="RPM cao ($)" value={n.rpmHigh} onChange={v => patch({ rpmHigh: v })} /></div>{inc && <p className="sum">Khoảng ${fmt(Math.round(inc[0]))} đến ${fmt(Math.round(inc[1]))} mỗi tháng</p>}</div>
    </section>

    <label className="block">Ghi chú<textarea rows={4} value={n.notes} onChange={e => patch({ notes: e.target.value })} placeholder="Vì sao bạn quan tâm ngách này? Còn điều gì chưa chắc?" /></label>
    <label className="block">Ý tưởng video<textarea rows={4} value={n.ideas} onChange={e => patch({ ideas: e.target.value })} /></label>

    <section><h2>Kênh và video mẫu</h2>{items.length ? <><p className="source-note">{app.boot.sample ? 'Số liệu mẫu. Với key thật, app cập nhật mỗi ngày khi đang chạy.' : 'Số liệu từ YouTube. Cập nhật mỗi ngày khi app chạy.'}</p><ul className="items">{items.map(i => <Item key={i.kind + i.ref} i={i} niche={id} reload={load} />)}</ul></> : <p className="muted">Chưa có mẫu. Bấm Lưu ở một video trong Tìm ngách, hoặc Lưu kênh trong Soi kênh.</p>}</section>

    {n.query && <section><h2>Lần quét đã lưu</h2><p>{Object.entries(n.query.terms).filter(([, t]) => t).map(([c, t]) => `${countryName(c)}: ${t}`).join('; ')}</p><div className="acts"><button onClick={() => app.openQuery(n.query!)}>Mở kết quả</button></div>
      <label className="inline"><input type="checkbox" checked={n.autoScan} onChange={e => patch({ autoScan: e.target.checked })} />Tự quét lại mỗi ngày, tốn {Object.values(n.query.terms).filter(Boolean).length * n.query.durations.length} lượt tìm</label>{n.lastAutoScan && <p className="muted">Tự quét gần nhất: {dateTime(n.lastAutoScan)}</p>}</section>}

    <section><h2>Góp ý từ Claude</h2>{app.boot.hasClaude ? <button disabled={busy} onClick={() => app.run(async () => { await flush(); setPreview(await call<string>('aiPreview', id)); setAsk('ai') })}>{busy ? 'Claude đang trả lời…' : 'Xem trước nội dung gửi'}</button> : <p className="muted">Đang tắt. <button className="text" onClick={() => app.go('caidat')}>Thêm API key trong Cài đặt</button> để dùng.</p>}{n.aiText && <p className="ai">{n.aiText}</p>}</section>

    {ask === 'delete' && <Dialog title="Xóa ngách này?" onClose={() => setAsk(null)}><p>Ghi chú, điểm tự chấm, mẫu và mốc báo của "{n.name}" sẽ mất và không lấy lại được.</p><div className="acts"><button autoFocus onClick={() => setAsk(null)}>Giữ lại</button><button className="danger" onClick={() => app.run(async () => { clearTimeout(timer.current); pending.current = {}; await call('deleteNiche', id); app.toast('Đã xóa ngách.'); onDelete() })}>Xóa ngách</button></div></Dialog>}
    {ask === 'ai' && <Dialog title="Gửi nội dung này cho Claude?" onClose={() => setAsk(null)}><p>Chỉ có chữ và điểm bạn tự nhập. Kiểm tra để chắc rằng bạn không dán số liệu YouTube vào ghi chú. Lượt gửi này có tính phí.</p><pre>{preview}</pre><div className="acts"><button onClick={() => setAsk(null)}>Không gửi</button><button className="primary" onClick={async () => { setAsk(null); setBusy(true); const t = await app.run(() => call<string>('aiAsk', id, preview)); setBusy(false); if (t) setN(x => x && { ...x, aiText: t }) }}>Gửi</button></div></Dialog>}
  </article>
}
/** RPM có phần thập phân; chấp nhận cả dấu phẩy và dấu chấm. */
function Rpm({ label, value, onChange }: { label: string; value: number | null; onChange(v: number | null): void }) {
  const [t, setT] = useState(value == null ? '' : String(value).replace('.', ','))
  return <label>{label}<input inputMode="decimal" className="num" value={t} onChange={e => { const x = e.target.value.replace(/[^\d.,]/g, ''); setT(x); const v = parseFloat(x.replace(',', '.')); onChange(Number.isFinite(v) ? v : null) }} /></label>
}
function Item({ i, niche, reload }: { i: NicheItem; niche: number; reload(): void }) {
  const app = useApp(), [t, setT] = useState(''), d = i.video ?? i.channel, v = i.video ? i.video.views : i.channel?.subs, unit = i.kind === 'video' ? 'view' : 'sub'
  const act = (...a: [string, ...unknown[]]) => app.run(async () => { await call(...a); reload() })
  return <li><div className="what">{d ? <Link href={i.kind === 'video' ? `https://www.youtube.com/watch?v=${i.ref}` : `https://www.youtube.com/channel/${i.ref}`} className="title">{d.title}</Link> : <span>Không còn dữ liệu. Nội dung đã bị gỡ hoặc số liệu quá 30 ngày; bấm Cập nhật số liệu để thử lại.</span>}<span className="muted">{i.kind === 'video' ? 'Video' : 'Kênh'}</span></div>
    {d && <dl>{i.previous && <div><dt>{date(i.previous.at)}</dt><dd>{fmt(i.previous.value)}</dd></div>}<div><dt>{date(d.fetchedAt)}</dt><dd><b>{fmt(v)}</b> {unit}</dd></div></dl>}
    <div className="alerts">{i.alerts.map(a => <span key={a.id} className={a.firedAt ? 'hit' : ''}>{a.firedAt ? `Đã chạm ${fmt(a.target)} ngày ${date(a.firedAt)}` : `Báo khi đạt ${fmt(a.target)} ${unit}`}<button aria-label={`Bỏ mốc ${fmt(a.target)}`} onClick={() => act('deleteAlert', a.id)}>×</button></span>)}
      <form className="join" onSubmit={e => { e.preventDefault(); const n = parseNum(t); if (n) { setT(''); void act('addAlert', i.kind, i.ref, i.kind === 'video' ? 'views' : 'subs', n) } }}><Num aria-label={`Mốc ${unit} cần báo`} value={parseNum(t)} onChange={x => setT(String(x ?? ''))} placeholder={`Mốc ${unit}`} /><button disabled={!parseNum(t)}>Đặt mốc</button></form></div>
    <button onClick={() => act('removeItem', niche, i.kind, i.ref)}>Bỏ mẫu</button></li>
}
