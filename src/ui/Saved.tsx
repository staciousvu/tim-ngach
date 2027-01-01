import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { countryName } from '../core/places.ts'
import { CHECKLIST, ownIncome, ownScore, PRESETS, STATUS } from '../core/review.ts'
import type { Idea, News, Niche, NicheItem, RatingKey, Row, Status } from '../core/types.ts'
import { STAGES } from './Ideas.tsx'
import { SaveButton } from './Marks.tsx'
import { Menu } from './Menu.tsx'
import { SendNiche, useGift } from './Gift.tsx'
import { rowActions, VideoCard } from './Results.tsx'
import { AI_NAME } from '../core/prefs.ts'
import { call, callLive, date, dateTime, Dialog, fmt, Icon, Link, Num, parseNum, useAi, useApp, useVisible, Switch } from './lib.tsx'
import { lang, locale, tr, trs } from '../core/lang.ts'

const one = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 })
/** first: ngách cần mở ngay, khi đi tới từ hộp Đi nhanh. */
export function Saved({ first, onOpened }: { first: number | null; onOpened(): void }) {
  const app = useApp(), [list, setList] = useState<Niche[] | null>(null), [id, setId] = useState<number | null>(null), [st, setSt] = useState<Status | ''>(''), [name, setName] = useState(''), [busy, setBusy] = useState(false), [turn, setTurn] = useState(0)
  /** Lưu nốt những gì vừa sửa ở ngách đang mở, để danh sách và file xuất không lấy bản cũ. */
  const save = useRef<() => Promise<void>>(async () => {})
  const load = () => app.run(async () => { await save.current(); const l = await call<Niche[]>('niches'); setList(l); setId(i => l.some(n => n.id === i) ? i : l[0]?.id ?? null); setTurn(t => t + 1) })
  useEffect(() => { void load() }, [app.changed, app.boot.sample])
  useEffect(() => { if (first === null) return; setSt(''); setId(first); onOpened() }, [first])
  const create = () => app.run(async () => { const n = await call<Niche>('createNiche', name); setName(''); setSt(''); setId(n.id); setList(l => [n, ...(l ?? [])]) })
  const gift = useGift(id => { setSt(''); setId(id); return load() })
  const shown = list?.filter(n => !st || n.status === st) ?? []
  return <><header className="head"><h1>{tr('Ngách đã lưu')}</h1><div className="acts"><button onClick={gift.receive}><Icon n="import" />{tr('Mở ngách được gửi')}</button><button disabled={busy || !list?.length} onClick={async () => { setBusy(true); const n = await app.run(async () => { await save.current(); return call<number>('refreshNow') }); setBusy(false); if (n !== undefined) { app.toast(n ? tr`Đã cập nhật ${n} mục.` : tr('Chưa có kênh hoặc video mẫu để cập nhật.')); app.reload(true) } }}><Icon n="refresh" />{busy ? tr('Đang cập nhật…') : tr('Cập nhật số liệu')}</button>
    <button disabled={!list?.length} onClick={() => app.run(async () => { await save.current(); if (await call('exportNiches') as unknown) app.toast(tr('Đã lưu file Excel.')) })}><Icon n="out" />{tr('Xuất Excel')}</button></div></header>
    <div className="saved"><aside>
      <form className="join" onSubmit={e => { e.preventDefault(); if (name.trim()) void create() }}><input aria-label={tr('Tên ngách mới')} value={name} onChange={e => setName(e.target.value)} placeholder={tr('Tên ngách mới')} maxLength={120} /><button disabled={!name.trim()}><Icon n="add" />{tr('Thêm')}</button></form>
      <label className="inline">{tr('Trạng thái')}<select value={st} onChange={e => setSt(e.target.value as Status | '')}><option value="">{tr('Tất cả')}</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
      <ul>{shown.map(n => { const s = ownScore(n.ratings, n.weights); return <li key={n.id}><button aria-current={n.id === id} onClick={() => setId(n.id)}><b>{n.name}</b><span>{tr(STATUS[n.status])}{!!app.unseen.niches[n.id] && <em>{tr`${fmt(app.unseen.niches[n.id])} video mới`}</em>}{s.score !== null && <mark title={tr`Điểm bạn tự chấm, đã chấm ${s.rated} trong ${s.total} mục`}>{one(s.score)}/5{s.rated < s.total && tr` (${s.rated}/${s.total} mục)`}</mark>}</span></button></li> })}</ul>
      {list && !shown.length && <p className="muted">{list.length ? tr('Không có ngách ở trạng thái này.') : tr('Chưa có ngách nào. Đặt tên ở trên, hoặc bấm Lưu ở một video bạn tìm được.')}</p>}
    </aside>{id !== null && list ? <Detail key={id} id={id} turn={turn} save={save} onChange={n => setList(l => l!.map(x => x.id === n.id ? n : x))} onDelete={back => { setId(null); void load(); app.undo(tr('Đã xóa ngách.'), back, tr('Đã lấy lại ngách.'), () => setId(id)) }} /> : <div />}</div>
    {gift.box}</>
}

/** turn: tăng lên mỗi lần danh sách vừa đọc lại. Ngách mất rồi thì danh sách đã bỏ trang này đi trước, nên không đọc nhầm một ngách vừa bị xóa. */
function Detail({ id, turn, save, onChange, onDelete }: { id: number; turn: number; save: { current: () => Promise<void> }; onChange(n: Niche): void; onDelete(back: number): void }) {
  const app = useApp(), { name: ai, want } = useAi(), [n, setN] = useState<Niche | null>(null), [items, setItems] = useState<NicheItem[]>([]), [ideas, setIdeas] = useState<Idea[]>([]), [news, setNews] = useState<News | null>(null), seen = useVisible(), [idea, setIdea] = useState(''), [ask, setAsk] = useState<'delete' | 'ai' | 'send' | null>(null), [preview, setPreview] = useState(''), [busy, setBusy] = useState(false), [draft, setDraft] = useState(''), [tags, setTags] = useState('')
  // AI viết thêm thì trang đi theo chữ mới, trừ khi người dùng đã cuộn lên đọc phần trên.
  const tip = useRef<HTMLParagraphElement>(null), tall = useRef(0)
  useLayoutEffect(() => { const m = busy && tip.current?.closest('main'); if (!m) return; if (!draft || tall.current - m.scrollTop - m.clientHeight < 48) m.scrollTop = m.scrollHeight; tall.current = m.scrollHeight }, [draft, busy])
  const pending = useRef<Partial<Niche>>({}), timer = useRef(0)
  const flush = async () => { clearTimeout(timer.current); const p = pending.current; if (Object.keys(p).length) { pending.current = {}; await app.run(() => call('patchNiche', id, p)) } }
  const load = () => app.run(async () => { const d = await call<{ niche: Niche; items: NicheItem[]; ideas: Idea[]; news: News }>('niche', id, document.visibilityState === 'visible'); const cur = { ...d.niche, ...pending.current }; setNews(d.news); app.readUnseen(); setN(cur); setItems(d.items); setIdeas(d.ideas); return cur })
  useEffect(() => { void load().then(d => d && setTags(d.tags.join(', '))) }, [turn])
  useEffect(() => { if (seen && n) void load() }, [seen]) // mở lại cửa sổ thì mới tính là đang xem
  useEffect(() => { save.current = flush; const f = () => { void flush() }; window.addEventListener('blur', f); window.addEventListener('beforeunload', f); return () => { window.removeEventListener('blur', f); window.removeEventListener('beforeunload', f); void flush() } }, [])
  if (!n) return <div />
  const patch = (p: Partial<Niche>) => { const x = { ...n, ...p }; setN(x); onChange(x); Object.assign(pending.current, p); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400) }
  const places = Object.entries(n.query?.terms ?? {}).filter(([, t]) => t.trim()).map(([c]) => c)
  const s = ownScore(n.ratings, n.weights), inc = ownIncome(n.targetViews, n.rpmLow, n.rpmHigh)
  const rules = (page: string) => app.web(`https://support.google.com/youtube/answer/${page}?hl=${lang()}`), scan = (small = false) => n.query ? app.openQuery(n.query, false, small) : app.fillSearch(n.name, ''), pitch = () => app.pitch({ topic: n.name, country: places.length === 1 ? places[0] : undefined, niche: id })
  /** Mỗi mục tự chấm có một nút dẫn tới chỗ có câu trả lời. */
  const help: Record<RatingKey, [string, () => void]> = { antoan: [tr('Đọc quy định kiếm tiền của YouTube'), () => rules('1311392')], nhucau: [n.query ? tr('Quét lại ngách này') : tr('Quét thử ngách này'), () => scan()], doben: [tr('Xem lượt đọc trên Wikipedia'), () => app.topic(n.name)],
    canhtranh: [n.query ? tr('Quét và chỉ xem kênh mới, nhỏ') : tr('Quét thử ngách này'), () => scan(true)], bkt: [tr('Xem điều kiện bật kiếm tiền'), () => rules('72851')], khonglomat: [tr('Xem 10 video dễ làm trước'), pitch] }
  return <article className="detail">
    <div className="top"><input className="name" aria-label={tr('Tên ngách')} value={n.name} maxLength={120} onChange={e => patch({ name: e.target.value })} /><div className="acts"><button onClick={() => void flush().then(() => app.ask(tr`Ngách @${n.name} nên làm tiếp điều gì?`, { kind: 'ngach', id, title: n.name }))}><Icon n="hoi" />{tr('Hỏi AI')}</button><button onClick={() => void flush().then(() => setAsk('send'))}><Icon n="gui" />{tr('Gửi ngách')}</button><button onClick={() => app.run(async () => { await flush(); if (await call('exportPdf', id) as unknown) app.toast(tr('Đã lưu file PDF.')) })}><Icon n="pdf" />{tr('Xuất PDF')}</button><button onClick={() => setAsk('delete')}><Icon n="del" />{tr('Xóa ngách')}</button></div></div>
    <div className="tabs" role="group" aria-label={tr('Trạng thái')}>{(Object.keys(STATUS) as Status[]).map(k => <button key={k} aria-pressed={n.status === k} onClick={() => patch({ status: k })}>{tr(STATUS[k])}</button>)}</div>
    <label className="block">{tr('Nhãn, cách nhau bằng dấu phẩy')}<input value={tags} onChange={e => { setTags(e.target.value); patch({ tags: [...new Set(e.target.value.split(',').map(t => t.trim()).filter(Boolean))] }) }} /></label>

    {news && news.rows.length > 0 && <Appeared news={news} query={n.query} />}
    <section className="mine"><div className="mine-head"><h2>{tr('Bạn tự chấm')}</h2><p>{tr('Đánh giá của bạn, không phải từ YouTube')}</p><strong>{s.score === null ? tr('Chưa chấm') : `${one(s.score)}/5`}</strong></div>
      {CHECKLIST.map(c => <div className="rate" key={c.key}><div><h3>{tr(c.label)}</h3><ul>{c.hints.map(h => <li key={h}>{tr(h)}</li>)}</ul><button className="text" onClick={help[c.key][1]}>{help[c.key][0]}</button></div>
        <fieldset><legend className="sr">{tr(c.label)}</legend><div className="stops">{[1, 2, 3, 4, 5].map(v => <label key={v}><input type="radio" name={c.key} checked={n.ratings[c.key] === v} onChange={() => patch({ ratings: { ...n.ratings, [c.key]: v } })} onClick={() => { if (n.ratings[c.key] === v) { const r = { ...n.ratings }; delete r[c.key]; patch({ ratings: r }) } }} /><span>{v}</span></label>)}</div><p><span>{tr(c.low)}</span><span>{tr(c.high)}</span></p></fieldset></div>)}
      <div className="weights"><label className="inline">{tr('Mẫu trọng số')}<select value={n.preset} onChange={e => { const p = PRESETS[e.target.value]; patch(p ? { preset: e.target.value, weights: { ...p.weights } } : { preset: e.target.value }) }}>{Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{tr(p.label)}</option>)}<option value="rieng">{tr('Tự chỉnh')}</option></select></label><span className="muted">{tr`Đã chấm ${s.rated}/${s.total} mục`}</span>
        <details><summary>{tr('Chỉnh trọng số')}</summary><div className="sliders">{CHECKLIST.map(c => <label key={c.key}>{tr(c.label)}<input type="range" min={1} max={5} value={n.weights[c.key]} onChange={e => patch({ preset: 'rieng', weights: { ...n.weights, [c.key as RatingKey]: +e.target.value } })} /><output>{n.weights[c.key]}</output></label>)}</div></details></div>
      <div className="income"><h3>{tr('Tính thử thu nhập')}</h3><p className="muted">{tr('Nhập số bạn tự đặt ra. App không lấy view từ YouTube để điền vào.')}</p><div className="filters"><label>{tr('View mục tiêu mỗi tháng')}<Num value={n.targetViews} onChange={v => patch({ targetViews: v })} /></label><Rpm label={tr('RPM thấp ($)')} value={n.rpmLow} onChange={v => patch({ rpmLow: v })} /><Rpm label={tr('RPM cao ($)')} value={n.rpmHigh} onChange={v => patch({ rpmHigh: v })} /></div>{inc && <p className="sum">{tr`Khoảng $${fmt(Math.round(inc[0]))} đến $${fmt(Math.round(inc[1]))} mỗi tháng`}</p>}</div>
    </section>

    <label className="block">{tr('Ghi chú')}<textarea rows={4} value={n.notes} onChange={e => patch({ notes: e.target.value })} placeholder={tr('Vì sao bạn quan tâm ngách này? Còn điều gì chưa chắc?')} /></label>
    <section><div className="part-head own"><h2>{tr('Ý tưởng video')}</h2><button onClick={() => void flush().then(pitch)}><Icon n="ytuong" />{tr('Gợi ý 10 video')}</button></div>{ideas.length > 0 && <ul className="linked">{ideas.map(i => <li key={i.id}><button className="asbtn title" onClick={() => app.openIdea(i.id)}>{i.title}</button><span>{trs(STAGES.find(([k]) => k === i.stage)![1], 'bước')}</span></li>)}</ul>}
      <form className="join wide flat" onSubmit={e => { e.preventDefault(); if (idea.trim()) void app.run(async () => { await call('addIdea', { title: idea, niche: id }); setIdea(''); await load() }) }}><input aria-label={tr('Ý tưởng mới cho ngách này')} value={idea} maxLength={200} onChange={e => setIdea(e.target.value)} placeholder={tr('Thêm một ý tưởng')} /><button disabled={!idea.trim()}><Icon n="add" />{tr('Thêm')}</button></form>
      {n.ideas.trim() ? <label className="block wide">{tr('Ý tưởng ghi trước đây')}<textarea rows={4} value={n.ideas} onChange={e => patch({ ideas: e.target.value })} /></label> : null}
      {n.ideas.trim() ? <button className="soft" onClick={() => app.run(async () => { await flush(); const c = await call<number>('splitIdeas', id); await load(); app.toast(tr`Đã chuyển ${c} dòng thành ý tưởng.`) })}><Icon n="ytuong" />{tr('Chuyển mỗi dòng thành một ý tưởng')}</button> : null}</section>

    <section><h2>{tr('Kênh và video mẫu')}</h2>{items.length ? <><p className="source-note">{app.boot.sample ? tr('Số liệu mẫu. ') : tr('Số liệu từ YouTube. ')}{n.status === 'bo' ? tr('Ngách này ở trạng thái Bỏ nên app không cập nhật và không báo mốc nữa.') : app.boot.sample ? tr('Với key thật, app cập nhật mỗi ngày khi đang chạy.') : tr('Cập nhật mỗi ngày khi app chạy.')}</p><ul className="items">{items.map(i => <Item key={i.kind + i.ref} i={i} niche={id} country={places.length === 1 ? places[0]! : ''} reload={load} />)}</ul></> : <p className="muted">{tr('Chưa có mẫu. Bấm Lưu ở một video trong Tìm ngách, hoặc Lưu kênh trong Soi kênh.')}</p>}</section>

    {n.query && <section><h2>{tr('Lần quét đã lưu')}</h2><p>{Object.entries(n.query.terms).filter(([, t]) => t).map(([c, t]) => `${countryName(c)}: ${t}`).join('; ')}</p><div className="acts"><button onClick={() => app.openQuery(n.query!)}><Icon n="list" />{tr('Mở kết quả')}</button></div>
      <Switch on={n.autoScan} disabled={n.status === 'bo'} set={autoScan => patch({ autoScan })}>{tr('Tự quét lại mỗi ngày')}</Switch>{n.status === 'bo' && n.autoScan && <p className="muted">{tr('Đang tạm ngưng vì ngách ở trạng thái Bỏ.')}</p>}<p className="muted">{!n.autoScan ? tr('Bật để app quét mỗi ngày và chỉ ra video nào mới xuất hiện.') : `${n.lastAutoScan ? tr`Tự quét gần nhất: ${dateTime(n.lastAutoScan)}.` : tr('Chưa tự quét lần nào.')}${news?.rows.length ? '' : tr(' Chưa có video nào mới xuất hiện trong 7 ngày qua.')}`}</p></section>}

    <section><h2>{tr('Góp ý từ AI')}</h2>{ai ? <button disabled={busy} onClick={() => app.run(async () => { await flush(); setPreview(await call<string>('aiPreview', id)); setAsk('ai') })}><Icon n="mat" />{busy ? tr`${ai} đang trả lời…` : tr('Xem trước nội dung gửi')}</button> : <p className="muted">{tr('Đang tắt.')} <button className="text" onClick={() => app.go('caidat', 'key', want)}>{tr`Thêm key ${AI_NAME[want]}`}</button> {tr('để dùng.')}</p>}{busy ? <p className="ai" aria-busy="true" ref={tip}><span className="typing">{draft || tr`${ai} đang đọc ghi chú của bạn… `}</span></p> : n.aiText && <p className="ai">{n.aiText}</p>}</section>

    {ask === 'send' && <SendNiche n={n} items={items} ideas={ideas} onClose={() => setAsk(null)} />}
    {ask === 'delete' && <Dialog title={tr('Xóa ngách này?')} onClose={() => setAsk(null)}><p>{tr`Ghi chú, điểm tự chấm, mẫu và mốc báo của "${n.name}" sẽ bị xóa. Lỡ tay thì bấm Hoàn tác ngay sau đó.`}{ideas.length > 0 && tr(' Các ý tưởng vẫn còn ở trang Ý tưởng video.')}</p><div className="acts"><button autoFocus onClick={() => setAsk(null)}><Icon n="back" />{tr('Giữ lại')}</button><button className="danger" onClick={() => app.run(async () => { await flush(); onDelete(await call<number>('deleteNiche', id)) })}><Icon n="del" />{tr('Xóa ngách')}</button></div></Dialog>}
    {ask === 'ai' && <Dialog title={tr`Gửi nội dung này cho ${ai}?`} onClose={() => setAsk(null)}><p>{tr`Chỉ có chữ và điểm bạn tự nhập. Kiểm tra để chắc rằng bạn không dán số liệu YouTube vào ghi chú.${ai === 'Gemini' ? tr(' Với key miễn phí, Google có thể dùng nội dung này để cải thiện sản phẩm của họ.') : tr(' Lượt gửi này có tính phí.')}`}</p><pre>{preview}</pre><div className="acts"><button onClick={() => setAsk(null)}><Icon n="clear" />{tr('Không gửi')}</button><button className="primary" onClick={async () => { setAsk(null); setDraft(''); setBusy(true); const t = await app.run(() => callLive<string, string>(`gopy:${id}`, setDraft, 'aiAsk', id, preview)); setBusy(false); if (t) setN(x => x && { ...x, aiText: t }) }}><Icon n="ai" />{tr('Gửi')}</button></div></Dialog>}
  </article>
}
/** Video chưa từng có trong kết quả của ngách, do app thấy khi tự quét. */
function Appeared({ news, query }: { news: News; query: Niche['query'] }) {
  const app = useApp(), [all, setAll] = useState(false), FEW = 3
  return <section className="appeared"><div className="part-head"><h2>{tr('Video mới xuất hiện')}</h2><p className="source-note">{tr`Chưa từng có ở các lần quét trước của ngách này. ${app.boot.sample ? tr('Số liệu mẫu') : tr('Số liệu từ YouTube')}${news.fetchedAt ? tr`, lấy lúc ${dateTime(news.fetchedAt)}` : ''}.`}</p></div>
    <ul className="cards">{news.rows.slice(0, all ? undefined : FEW).map(r => <VideoCard key={r.video.id} r={r} rows={news.rows} spotted buttons={<div className="rowacts"><SaveButton kind="video" id={r.video.id} title={r.video.title} q={query} /><Menu label={tr`Thao tác khác với ${r.video.title}`} items={rowActions(app, r, false, news.rows)} /></div>} />)}</ul>
    {news.rows.length > FEW && <button className="more" onClick={() => setAll(!all)}><Icon n={all ? 'up' : 'down'} />{all ? tr('Thu gọn') : tr`Xem cả ${fmt(news.rows.length)} video`}</button>}</section>
}
/** RPM có phần thập phân; chấp nhận cả dấu phẩy và dấu chấm. */
function Rpm({ label, value, onChange }: { label: string; value: number | null; onChange(v: number | null): void }) {
  const [t, setT] = useState(value == null ? '' : lang() === 'vi' ? String(value).replace('.', ',') : String(value))
  return <label>{label}<input inputMode="decimal" className="num" value={t} onChange={e => { const x = e.target.value.replace(/[^\d.,]/g, ''); setT(x); const v = parseFloat(x.replace(',', '.')); onChange(Number.isFinite(v) ? v : null) }} /></label>
}
/** country: nước của lần quét đã lưu, để tìm video tương tự ở đúng nước đó. */
function Item({ i, niche, country, reload }: { i: NicheItem; niche: number; country: string; reload(): void }) {
  const app = useApp(), [t, setT] = useState(''), d = i.video ?? i.channel, v = i.video ? i.video.views : i.channel?.subs, unit = i.kind === 'video' ? tr('view') : tr('sub')
  const act = (...a: [string, ...unknown[]]) => app.run(async () => { await call(...a); reload() })
  return <li><div className="what">{d ? <Link href={i.kind === 'video' ? `https://www.youtube.com/watch?v=${i.ref}` : `https://www.youtube.com/channel/${i.ref}`} className="title">{d.title}</Link> : <span>{tr('Không còn dữ liệu. Nội dung đã bị gỡ hoặc số liệu quá 30 ngày; bấm Cập nhật số liệu để thử lại.')}</span>}<span className="muted">{i.kind === 'video' ? 'Video' : tr('Kênh')}</span></div>
    {d && <dl>{i.previous && <div><dt>{date(i.previous.at)}</dt><dd>{fmt(i.previous.value)}</dd></div>}<div><dt>{date(d.fetchedAt)}</dt><dd><b>{fmt(v)}</b> {unit}</dd></div></dl>}
    <div className="alerts">{i.alerts.map(a => <span key={a.id} className={a.firedAt ? 'hit' : ''}>{a.firedAt ? tr`Đã chạm ${fmt(a.target)} ngày ${date(a.firedAt)}` : tr`Báo khi đạt ${fmt(a.target)} ${unit}`}<button aria-label={tr`Bỏ mốc ${fmt(a.target)}`} onClick={() => act('deleteAlert', a.id)}>×</button></span>)}
      <form className="join" onSubmit={e => { e.preventDefault(); const n = parseNum(t); if (n) { setT(''); void act('addAlert', i.kind, i.ref, i.kind === 'video' ? 'views' : 'subs', n) } }}><Num aria-label={tr`Mốc ${unit} cần báo`} value={parseNum(t)} onChange={x => setT(String(x ?? ''))} placeholder={tr`Mốc ${unit}`} /><button disabled={!parseNum(t)}><Icon n="co" />{tr('Đặt mốc')}</button></form></div>
    <div className="rowacts"><button onClick={() => app.run(async () => { app.undo(tr('Đã bỏ mẫu.'), await call<number>('removeItem', niche, i.kind, i.ref), tr('Đã lấy lại mẫu.')); reload() })}><Icon n="clear" />{tr('Bỏ mẫu')}</button>{i.video && <Menu label={tr`Thao tác khác với ${i.video.title}`} items={rowActions(app, { country, video: i.video, channel: i.channel })} />}</div></li>
}
