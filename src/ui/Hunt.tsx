import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { bunch, type Cluster, fold, hotClusters, junk, lasting, rank, type Signal, type Term } from '../core/hunt.ts'
import { type Found, type Grown, type Way, WAYS } from '../core/huntai.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import type { Query, ScanResult } from '../core/types.ts'
import { type Topic, wikiLang } from '../core/wiki.ts'
import { suggestions } from '../core/words.ts'
import { AskState } from './Asking.tsx'
import { nudgeCat, useBasket, Word } from './Basket.tsx'
import { Cat } from './Cat.tsx'
import { Spark } from './Chart.tsx'
import { gaugeFor, useGauges, useMeasuring } from './gauges.ts'
import { call, Dialog, fmt, Icon, Nation, useAi, useApp } from './lib.tsx'
import { moving } from './motion.ts'
import { moveText, Picks, useFound, useHot, useHunt } from './Picks.tsx'
import { DIR, type Look, Probe } from './Probe.tsx'
import { Blank } from './Split.tsx'
import { tr } from '../core/lang.ts'

type Show = 'tat' | 'len' | 'ben' | 'quet'
const FIRST = 12
// Chỗ đang xem, nhớ tới khi tắt app để sang trang khác rồi quay lại vẫn đúng chỗ cũ.
const spot: { show: Show; table: boolean; look: Look | null; text: string; max: number } = { show: 'tat', table: false, look: null, text: '', max: FIRST }
/** Mỗi lần mở app mèo chỉ chạy tới cụm đáng xem một lần cho mỗi nước. */
const ran = new Set<string>()
const lead = (c: Cluster) => c.terms.find(t => t.topic) ?? c.terms[0]!

/** Tab Khám phá: mở rộng một chủ đề, ba ngách trong ngày, bản đồ cụm và thẻ chi tiết. */
export function Hunt({ result, table, saved }: { result: { data: ScanResult; query: Query | null } | null; /** Bảng đầy đủ các từ của lần quét gần nhất. */ table: ReactNode; saved(): void }) {
  const app = useApp(), b = useBasket(), [country, setPlace] = useState(() => { const c = localStorage.hunt || app.boot.prefs.scan.countries[0]; return COUNTRIES.some(x => x.code === c) ? c as string : 'US' }), h = useHot(country, true), a = useFound(country), found: Found | null = a.got ?? h.hot?.found ?? null
  const [, draw] = useReducer((n: number) => n + 1, 0), put = (p: Partial<typeof spot>) => { Object.assign(spot, p); draw() }, [opening, setOpening] = useState(false), box = useRef<HTMLUListElement>(null), n = useGauges(), { show } = spot, tongue = wikiLang(country)
  const gone = useMemo(() => new Set(h.hot?.hidden ?? []), [h.hot?.hidden]), scanned = useMemo(() => result ? suggestions(result.data.rows) : [], [result]), names = useMemo(() => new Set(result?.data.rows.map(r => fold(r.video.channelTitle)) ?? []), [result])
  const out = (t: Term, n?: ReadonlySet<string>) => gone.has(fold(t.text)) || junk(t.text, n)
  const hot = useMemo(() => hotClusters(h.hot?.terms ?? [], found?.groups, found?.skip).map(c => ({ ...c, terms: c.terms.filter(t => !out(t)) })).filter(c => c.terms.length), [h.hot?.terms, found, gone])
  const fromScan = useMemo(() => bunch(scanned.map(s => ({ text: s.text })).filter(t => !out(t, names)).slice(0, 400), 3).clusters, [scanned, names, gone])
  const dropped = useMemo(() => { const skip = new Set(found?.skip ?? []); return (h.hot?.terms ?? []).flatMap((t, i): { t: Term; why: 'ban' | 'ai' | 'chung' }[] => gone.has(fold(t.text)) ? [{ t, why: 'ban' }] : skip.has(i + 1) ? [{ t, why: 'ai' }] : junk(t.text) ? [{ t, why: 'chung' }] : []) }, [h.hot?.terms, found, gone])
  const m = useMeasuring(hot.slice(0, 24).map(lead), tongue, !a.busy && !!h.hot && show !== 'quet')
  // Chỉ xếp lại khi đã đo xong cả lượt, để thẻ không nhảy lung tung lúc đang đọc.
  const settled = !m.at && !a.busy, order = useRef<string[]>([]), sorted = useMemo(() => { const at = (c: Cluster) => gaugeFor(tongue, lead(c)); if (settled) order.current = [...hot].map((c, i) => ({ c, i, r: rank(at(c)) })).sort((x, y) => y.r - x.r || x.i - y.i).map(x => x.c.id); const pos = new Map(order.current.map((id, i) => [id, i])); return [...hot].sort((x, y) => (pos.get(x.id) ?? 999) - (pos.get(y.id) ?? 999)) }, [hot, settled, settled && n, tongue])
  const like = fold(spot.text), list = (show === 'quet' ? fromScan : sorted).filter(c => { const s = gaugeFor(tongue, lead(c)); return (show !== 'len' || s?.dir === 'len') && (show !== 'ben' || !!s && lasting(s)) && (!like || fold(`${c.name} ${c.vi ?? ''} ${c.terms.map(t => t.text).join(' ')}`).includes(like)) })
  const best = settled && show !== 'quet' ? sorted.find(c => { const s = gaugeFor(tongue, lead(c)); return !!s && s.dir === 'len' && lasting(s) }) : undefined
  const look = spot.look && spot.look.from !== 'go' ? (spot.look.from === 'quet' ? fromScan : hot).some(c => c.id === spot.look!.id) && spot.look.country === country ? spot.look : null : spot.look, first = list[0], shown: Look | null = look ?? (first ? { ...first, from: show === 'quet' ? 'quet' : 'nong', lang: tongue, country } : null), see = (c: Cluster, from: Look['from'] = show === 'quet' ? 'quet' : 'nong') => put({ look: { ...c, from, lang: tongue, country } })
  const load = () => h.again(), hide = (words: string[], at?: Element | null) => void app.run(async () => {
    bat(at); const r = await call<{ hidden: string[]; undo: number }>('hideWords', words); h.set({ hidden: r.hidden }); if (words.some(w => fold(w) === fold(spot.look?.terms[0]?.text ?? ''))) put({ look: null })
    app.undo(words.length > 1 ? tr`Đã ẩn ${words.length} từ, lần sau tự ẩn.` : tr`Đã ẩn "${words[0]!}", lần sau tự ẩn.`, r.undo, tr('Đã hiện lại.')); app.mew(tr('Bép! Bay luôn.'))
  })
  useSlideIn(box, list.map(c => c.id).join('|'))
  const chip = (k: Show, text: string, count?: number) => <button type="button" aria-pressed={show === k} onClick={() => put({ show: k, look: null, max: FIRST })}>{text}{count !== undefined && ` (${fmt(count)})`}</button>
  return <><Grow country={country} setCountry={c => { localStorage.hunt = c; setPlace(c); put({ look: null, max: FIRST }) }} see={see} />
    <Picks country={country} on h={h} />
    <section className="part" aria-label={tr('Bản đồ cụm')}><div className="part-head"><h2>{show === 'quet' ? tr('Từ của lần quét gần nhất') : tr`Đang nóng ở ${countryName(country)}`}</h2><p className="source-note">{show === 'quet' ? tr`${app.boot.sample ? tr('Chữ mẫu, không phải từ YouTube') : tr('Chữ lấy từ thẻ và tiêu đề video trên YouTube')}, gom theo chữ chung.` : tr('Google Trends hôm nay và bài Wikipedia được đọc nhiều lên, gom thành cụm.')}</p></div>
      <div className="mapbar"><div className="chips" role="group" aria-label={tr('Lọc cụm')}>{chip('tat', tr('Tất cả'), sorted.length)}{chip('len', tr('Đang lên'))}{chip('ben', tr('Bền nhiều năm'))}{result && chip('quet', tr('Vừa quét'), fromScan.length)}</div>
        <input data-find value={spot.text} placeholder={tr('Có chữ… (Ctrl+F)')} aria-label={tr('Có chữ')} onChange={e => put({ text: e.target.value })} />
        {dropped.length > 0 && show !== 'quet' && <button type="button" className="ghost" onClick={() => setOpening(true)}><Icon n="khuat" />{tr`Đã ẩn ${dropped.length} từ`}</button>}
        <button type="button" className="only" aria-pressed={spot.table} aria-label={spot.table ? tr('Xem dạng cụm') : tr('Xem dạng bảng')} title={spot.table ? tr('Xem dạng cụm') : tr('Xem dạng bảng')} onClick={() => put({ table: !spot.table })}><Icon n={spot.table ? 'grid' : 'list'} /></button></div>
      {m.at && show !== 'quet' && <p className="sniffing" role="status"><i className="spin" aria-hidden="true" />{tr`Đang đọc số nhiều năm của "${m.at.text}", ${m.at.n} trong ${m.at.of} cụm…`}</p>}{m.error && <p className="warn" role="alert">{m.error} <button type="button" onClick={m.again}><Icon n="refresh" />{tr('Đo tiếp')}</button></p>}{h.hot?.off.map(e => <p className="soft-text" key={e}>{e}</p>)}
      {show === 'quet' && spot.table ? table : !h.hot && h.busy && show !== 'quet' ? <Blank n={6} two /> : h.error && !h.hot ? <div className="empty"><p>{h.error}</p><button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></div>
        : spot.table ? <HotTable list={list} lang={tongue} country={country} see={see} /> : !list.length ? <p className="empty">{show === 'quet' ? tr('Lần quét này chưa đủ từ giống nhau để gom thành cụm. Bấm nút bảng bên phải để xem từng từ.') : show !== 'tat' || like ? m.at ? tr('Chưa đo xong, đợi một chút.') : tr('Không có cụm nào khớp. Chọn Tất cả để xem lại.') : tr('Chưa có chủ đề đang nóng nào ở nước này. Thử đổi nước.')}</p>
        : <div className="huntmap"><div><ul className="clusters" ref={box}>{list.slice(0, spot.max).map(c => { const t = lead(c), s = show === 'quet' ? undefined : gaugeFor(tongue, t), win = c.id === best?.id; return <li key={c.id} data-id={c.id} className="cluster" data-on={shown?.id === c.id || undefined} data-best={win || undefined}>
              <button type="button" className="clname" aria-pressed={shown?.id === c.id} onClick={() => see(c)}><b>{c.name}</b><small>{c.vi || (c.terms.length === 1 ? t.about || t.news : '') || tr`${c.terms.length} từ`}</small>
                {s ? <span className="pulse"><span className="move" data-dir={s.dir}><Icon n={DIR[s.dir]} />{moveText(s)}</span><Spark values={s.spark} /></span> : t.hot && <span className="pulse"><span className="move"><Icon n="hieuung" />{t.hot === '+' ? tr('Đang lên trên Google') : tr`${t.hot} lượt tìm trên Google`}</span></span>}</button>
              {win && s && <p className="because" data-cat={app.boot.prefs.cat || undefined}><Icon n="check" /><span>{app.boot.prefs.cat ? tr`Mèo chọn: đang lên, ${firm(s)}.` : tr`Đáng xem nhất: đang lên, ${firm(s)}.`}</span><Perch id={`${country}|${c.id}`} /></p>}
              <div className="wordrow">{c.terms.slice(0, 4).map(w => <Word key={w.text} h={{ text: w.text, country: show === 'quet' ? '' : country, ...(c.terms.length > 1 && { set: c.name }) }} />)}{c.terms.length > 4 && <button type="button" className="ghost" onClick={() => see(c)}><Icon n="more" />{tr`và ${c.terms.length - 4} từ`}</button>}</div>
              <button type="button" className="only ghost swat" aria-label={tr`Ẩn cụm ${c.name}`} title={tr('Ẩn, lần sau tự ẩn')} onClick={e => hide(c.terms.map(w => w.text), e.currentTarget.closest('li'))}><Icon n="khuat" /></button></li> })}</ul>
            {list.length > spot.max && <button type="button" className="more" onClick={() => put({ max: spot.max + 12 })}><Icon n="down" />{tr`Hiện thêm ${Math.min(12, list.length - spot.max)} cụm`}</button>}</div>
          {shown && <Probe x={shown} saved={saved} hide={w => hide(w, document.querySelector(`.cluster[data-id="${CSS.escape(shown.id)}"]`))} close={shown.from === 'go' ? () => put({ look: null }) : undefined} />}</div>}</section>
    {opening && <Dialog title={tr`Đã ẩn ${dropped.length} từ`} wide onClose={() => setOpening(false)}><p className="soft-text">{tr('Các từ này khó làm thành video dài nên app cất đi. Vẫn bỏ vào rổ được nếu bạn muốn dùng.')}</p>
      {([['ban', tr('Bạn đã ẩn')], ['ai', tr('AI thấy khó làm video dài')], ['chung', tr('Từ quá chung')]] as const).map(([k, name]) => { const l = dropped.filter(d => d.why === k); return l.length > 0 && <section key={k}><h3>{name}</h3><div className="wordrow">{l.map(d => <Word key={d.t.text} h={{ text: d.t.text, country }} />)}{k === 'ban' && <button type="button" onClick={() => void app.run(async () => { const r = await call<{ hidden: string[] }>('hideWords', l.map(d => d.t.text), false); h.set({ hidden: r.hidden }); setOpening(false) })}><Icon n="mat" />{tr('Hiện lại các từ này')}</button>}</div></section> })}
      <div className="acts"><button type="button" onClick={() => setOpening(false)}><Icon n="clear" />{tr('Đóng')}</button></div></Dialog>}</>
}
/** Gõ một chủ đề, AI tách ra các ngách nhỏ theo từng hướng. Chưa có key thì lấy các bài liên quan của Wikipedia. */
function Grow({ country, setCountry, see }: { country: string; setCountry(c: string): void; see(c: Cluster, from: 'go'): void }) {
  const app = useApp(), b = useBasket(), { name, fee } = useAi(), a = useHunt<Grown>('moc'), [text, setText] = useState(a.x?.x.text ?? ''), [rel, setRel] = useState<{ text: string; list: string[]; busy: boolean; error: string } | null>(null)
  const word = text.trim(), open = !!a.x || !!rel, topic = a.x?.x.text ?? rel?.text ?? '', land = a.x?.x.country ?? country
  const go = (again = false) => { if (!word) return; if (name) { setRel(null); return void a.ask({ x: { country, text: word }, again }) }
    setRel({ text: word, list: [], busy: true, error: '' }); void (async () => { const t = (await call<Topic[]>('wikiSearch', word, wikiLang(country)))[0]; if (!t) throw new Error(tr('Wikipedia chưa có bài nào về chủ đề này. Thử gõ bằng tiếng của nước đang chọn.')); return (await call<{ list: Topic[] }>('wikiRelated', t)).list.map(x => x.title) })().then(list => setRel({ text: word, list, busy: false, error: '' }), e => setRel({ text: word, list: [], busy: false, error: (e as Error).message })) }
  const words = (a.shown ?? []).flatMap(g => g.words), last = a.shown?.at(-1)?.way, branch = (key: string, title: string, list: { text: string; vi?: string }[], busy: boolean) => <section key={key}><h3>{title}<button type="button" className="ghost" disabled={busy} title={tr('Bỏ cả hướng này vào rổ')} onClick={e => b.add(list.map(w => ({ text: w.text, country: land, set: topic })), e.currentTarget)}><Icon n="ro" />{tr('Lấy cả')}</button></h3><div className="wordrow">{list.map((w, i) => <Word key={w.text} h={{ text: w.text, country: land, set: topic }} vi={w.vi} off={busy && i === list.length - 1} look={() => see({ id: `go:${fold(w.text)}`, name: w.text, terms: [{ text: w.text, ...(w.vi && { vi: w.vi }) }] }, 'go')} />)}</div></section>
  return <section className="grow-box" aria-label={tr('Mở rộng một chủ đề')}><form className="askbar" onSubmit={(e: FormEvent) => { e.preventDefault(); go() }}><label className="askfield"><Icon n="tim" /><input value={text} maxLength={200} aria-label={tr('Chủ đề muốn mở rộng')} placeholder={tr('Gõ một chủ đề, ví dụ: đế chế La Mã')} onChange={e => setText(e.target.value)} /></label>
      <select aria-label={tr('Nước')} title={tr('Nước của chủ đề đang nóng và tiếng của từ khóa')} value={country} onChange={e => setCountry(e.target.value)}>{COUNTRIES.filter(c => c.code !== ANY).map(c => <Nation key={c.code} c={c.code} />)}</select>
      <button className="primary" disabled={!word || a.busy || rel?.busy} title={name ? tr`Chỉ gửi từ khóa và tên nước cho ${name}.${fee}` : tr('Lấy các bài liên quan trên Wikipedia')}><Icon n={name ? 'ai' : 'list'} />{tr('Mở rộng')}</button></form>
    {open && <div className="grown" aria-busy={a.busy || rel?.busy}><header><h2>{tr`Ngách nhỏ của "${topic}"`}</h2>{words.length > 0 && !a.busy && <button type="button" onClick={e => b.add(words.map(w => ({ text: w.text, country: land, set: topic })), e.currentTarget)}><Icon n="ro" />{tr`Bỏ cả ${words.length} từ vào rổ`}</button>}{!a.busy && <button type="button" title={tr('Xem chủ đề này đang lên hay xuống')} onClick={() => see({ id: `go:${fold(topic)}`, name: topic, terms: [{ text: topic }] }, 'go')}><Icon n="doben" />{tr('Soi chủ đề')}</button>}{a.got && !a.busy && <button type="button" onClick={() => go(true)}><Icon n="refresh" />{tr('Gợi ý khác')}</button>}<button type="button" className="only ghost" aria-label={tr('Đóng')} title={tr('Đóng')} onClick={() => { a.clear(); setRel(null) }}><Icon n="clear" /></button></header>
      {a.x && <AskState a={a} sent={tr('Đã gửi chủ đề và tên nước')} now={last ? tr`Đang viết hướng ${tr(WAYS[last])}, được ${words.length} từ…` : tr('Đang chia hướng…')} />}{rel?.error && <p className="warn" role="alert">{rel.error}</p>}
      {a.busy && !a.shown || rel?.busy ? <Blank n={4} two /> : <div className="branches">{(a.shown ?? []).map(g => branch(g.way, tr(WAYS[g.way as Way]), g.words, a.busy && g.way === last))}{!!rel?.list.length && branch('wiki', tr('Bài liên quan trên Wikipedia'), rel.list.map(text => ({ text })), false)}</div>}
      {rel && !rel.busy && !rel.error && <p className="soft-text">{tr('Thêm key AI trong Cài đặt thì app tách được theo nhân vật, mốc thời gian, câu hỏi và góc hẹp.')} <button type="button" className="ghost" onClick={() => app.go('caidat', 'key')}><Icon n="chiakhoa" />{tr('Thêm key')}</button></p>}</div>}</section>
}
/** Cũng những từ đó, xếp thành bảng. */
function HotTable({ list, lang, country, see }: { list: Cluster[]; lang: string; country: string; see(c: Cluster): void }) {
  const [max, setMax] = useState(100), rows = list.flatMap(c => c.terms.map(t => ({ c, t, s: gaugeFor(lang, t) }))); return <><div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th>{tr('Cụm')}</th><th className="r">{tr('Lượt tìm trên Google')}</th><th>{tr('So với năm trước')}</th><th>{tr('Độ bền')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
    <tbody>{rows.slice(0, max).map(({ c, t, s }) => <tr key={t.text}><td><Word h={{ text: t.text, country }} /></td><td>{c.terms.length > 1 ? c.name : ''}</td><td className="r">{t.hot === '+' ? '' : t.hot}</td><td>{s ? moveText(s) : ''}</td><td>{s?.label}</td><td><div className="rowacts"><button type="button" onClick={() => see({ id: `${c.id}`, name: c.name, ...(c.vi && { vi: c.vi }), terms: [t, ...c.terms.filter(x => x !== t)] })}><Icon n="right" />{tr('Xem kỹ')}</button></div></td></tr>)}</tbody></table></div>
    {rows.length > max && <button type="button" className="more" onClick={() => setMax(max + 200)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(200, rows.length - max))} từ`}</button>}</>
}
/** Thẻ đổi chỗ thì trượt tới chỗ mới thay vì nhảy. */
function useSlideIn(box: React.RefObject<HTMLElement | null>, key: string) {
  const was = useRef(new Map<string, DOMRect>())
  useLayoutEffect(() => {
    const now = new Map<string, DOMRect>(); for (const e of box.current?.querySelectorAll<HTMLElement>('[data-id]') ?? []) { const r = e.getBoundingClientRect(), o = was.current.get(e.dataset.id!); now.set(e.dataset.id!, r); if (o && moving() && (Math.abs(o.left - r.left) > 2 || Math.abs(o.top - r.top) > 2) && Math.abs(o.top - r.top) < 900) e.animate([{ translate: `${o.left - r.left}px ${o.top - r.top}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,0,0,1)' }) }
    was.current = now
  }, [key])
}
/** Mèo tát một thẻ bay đi. Bản bay chỉ là hình, thẻ thật đã được ẩn. */
function bat(at?: Element | null) {
  nudgeCat('flick', 700); if (!at || !moving()) return; const r = at.getBoundingClientRect(), e = at.cloneNode(true) as HTMLElement; e.classList.add('batted'); e.inert = true; e.ariaHidden = 'true'; e.popover = 'manual'; Object.assign(e.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); document.body.append(e); e.showPopover()
  e.animate([{ transform: 'none' }, { transform: 'translate(-16px,4px) rotate(-3deg)', offset: .25 }, { transform: 'translate(46vw,-30vh) rotate(38deg) scale(.6)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).finished.catch(() => {}).finally(() => e.remove())
}
/** Vì sao từ này làm được lâu, nói tiếp sau chữ đang lên. */
const firm = (s: Signal) => s.kind === 'tang' ? tr('mấy năm nay tăng dần') : s.kind === 'mua' ? tr('năm nào cũng có mùa') : tr('nhiều năm nay vẫn bền')
/** Mèo chạy từ góc tới cụm đáng xem nhất, ngồi một lúc rồi về chỗ cũ. Thẻ ở ngoài màn hình thì đợi người dùng cuộn tới. */
function Perch({ id }: { id: string }) {
  const app = useApp(), ref = useRef<HTMLSpanElement>(null), [on, setOn] = useState(() => app.boot.prefs.cat && moving() && !ran.has(id))
  useLayoutEffect(() => {
    const e = ref.current, pal = document.querySelector<HTMLElement>('.pal'); if (!on || !e || !pal) return; let timer = 0, run: Animation | null = null, live = true
    const far = () => { const p = pal.getBoundingClientRect(), r = e.getBoundingClientRect(); return `translate(${p.left - r.left}px,${p.top - r.top}px) scale(${p.width / (r.width || 1)})` }, end = () => { pal.removeAttribute('data-away'); if (live) setOn(false) }
    const see = new IntersectionObserver(l => { if (!l[0]?.isIntersecting) return; see.disconnect(); ran.add(id); const from = far(); pal.dataset.away = ''; e.style.visibility = 'visible'
      run = e.animate([{ transform: from }, { transform: 'translate(-8px,-18px)', offset: .82 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.3,.1,.3,1)' })
      timer = window.setTimeout(() => { run = e.animate([{ transform: 'none' }, { transform: far() }], { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }); run.finished.then(end, () => {}) }, 9000) }, { threshold: .9 })
    see.observe(e); return () => { live = false; see.disconnect(); clearTimeout(timer); run?.cancel(); pal.removeAttribute('data-away') }
  }, [on])
  return on ? <span className="perch" ref={ref} aria-hidden="true"><Cat open={false} /></span> : null
}
