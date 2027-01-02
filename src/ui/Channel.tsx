import { type ClipboardEvent, type FormEvent, useEffect, useMemo, useState } from 'react'
import { type Card, linksIn, markFor } from '../core/channel.ts'
import type { Channel, Video } from '../core/types.ts'
import { ChanAi } from './ChanAi.tsx'
import { ChanHome, Many, Versus } from './ChanCards.tsx'
import { Overview, Ways } from './ChanHow.tsx'
import { Narrow, Tiles } from './ChanNumbers.tsx'
import { call, date, dateTime, Dialog, fmt, Icon, Link, useApp } from './lib.tsx'
import { SaveButton } from './Marks.tsx'
import type { Ticked } from './Pick.tsx'
import { Results } from './Results.tsx'
import { useVerdict, Said, Verdict } from './Verdict.tsx'
import { Waiting } from './Waiting.tsx'
import { tr, trs } from '../core/lang.ts'

interface Opened { channel: Channel; videos: Video[]; whole: boolean; seq: number }
type Tab = 'chung' | 'cach' | 'video' | 'ai'
const TABS: [Tab, string][] = [['chung', 'Tổng quan'], ['cach', 'Cách họ làm'], ['video', 'Video'], ['ai', 'AI']]
/** Chữ này là link hoặc @tên, không phải tên kênh để tìm. */
const isLink = (s: string) => /^(https?:\/\/|www\.|m\.youtube|youtube\.com|youtu\.be|@)/i.test(s) || /^UC[\w-]{22}$/.test(s)
export function ChannelPage({ target, on }: { target: { id: string; seq: number } | null; on: boolean }) {
  const app = useApp(), [text, setText] = useState(''), [busy, setBusy] = useState(false), [d, setD] = useState<Opened | null>(null), [many, setMany] = useState<{ links: string[]; seq: number } | null>(null), [so, setSo] = useState<string[] | null>(null), [name, setName] = useState(''), [adding, setAdding] = useState(false), ticked: Ticked = useState<ReadonlySet<string>>(new Set())
  const t = text.trim(), links = useMemo(() => linksIn(t), [t]), home = () => { setD(null); setMany(null); setSo(null); setName(''); setText('') }
  async function load(l: string) { setBusy(true); setName(''); setMany(null); setSo(null); setD(null); await app.run(async () => { const p = await call<Omit<Opened, 'seq'>>('profile', l); setD(o => ({ ...p, seq: (o?.seq ?? 0) + 1 })) }); setBusy(false); app.reload() }
  useEffect(() => { if (target) { setText(''); void load(target.id) } }, [target])
  const submit = (e: FormEvent) => { e.preventDefault(); if (!t || busy) return; if (links.length > 1) { setD(null); setSo(null); setName(''); setMany(m => ({ links, seq: (m?.seq ?? 0) + 1 })) } else if (links.length || isLink(t)) void load(links[0] ?? t); else setName(t) }
  // Ô một dòng làm mất dấu xuống dòng, nên nhiều link dán cùng lúc phải tự tách ra.
  const paste = (e: ClipboardEvent<HTMLInputElement>) => { const l = linksIn(e.clipboardData.getData('text/plain')); if (l.length > 1) { e.preventDefault(); setText(l.join(' ')) } }
  const versus = (ids: string[]) => { ticked[1](new Set()); setD(null); setMany(null); setName(''); setSo(ids) }, apart = !!(d || many || so || name || busy)
  return <><header className="head"><h1>{tr('Soi kênh')}</h1><p>{tr('Xem một kênh có đáng học theo không, họ làm kiểu gì, rồi biến thành video của bạn.')}</p>{apart && <div className="acts"><button type="button" onClick={home}><Icon n="lichsu" />{tr('Kênh vừa soi')}</button></div>}</header>
    <form className="join wide" onSubmit={submit}><input aria-label={tr('Link kênh')} value={text} onChange={e => setText(e.target.value)} onPaste={paste} placeholder={tr('Dán một hay nhiều link kênh, hoặc gõ tên kênh')} /><button className="primary" disabled={!t || busy}><Icon n={links.length > 1 || links.length === 1 || !t || isLink(t) ? 'kenh' : 'tim'} />{busy ? tr('Đang đọc…') : links.length > 1 ? tr`Đọc ${links.length} kênh` : !t || links.length || isLink(t) ? tr('Soi kênh') : tr('Tìm kênh')}</button></form>
    {busy && <Waiting text={tr('Đang đọc kênh…')} look="luoi" />}
    {name && <Names key={name} name={name} />}{many && <Many key={many.seq} links={many.links} versus={versus} />}{so && <Versus ids={so} drop={id => setSo(l => l!.filter(i => i !== id))} add={() => setAdding(true)} />}
    {d && !busy && <One key={d.seq} d={d} versus={() => setAdding(true)} />}
    <div hidden={apart}><ChanHome on={on && !apart} ticked={ticked} versus={versus} /></div>
    {adding && <AddDialog had={so ?? (d ? [d.channel.id] : [])} onClose={() => setAdding(false)} add={ids => { setAdding(false); versus(ids) }} />}</>
}
/** Tìm kênh theo tên: kênh trong máy hiện ngay, muốn tìm rộng hơn thì bấm hỏi YouTube. */
function Names({ name }: { name: string }) {
  const app = useApp(), [here, setHere] = useState<Channel[] | null>(null), [far, setFar] = useState<Channel[] | null>(null), [busy, setBusy] = useState(false)
  const look = async () => { setBusy(true); const l = await app.run(() => call<Channel[]>('chanSearch', name)); if (l) setFar(l); setBusy(false) }
  useEffect(() => { let live = true; void app.run(async () => { const l = await call<Channel[]>('chanNamed', name); if (!live) return; setHere(l); if (!l.length) void look() }); return () => { live = false } }, [])
  const had = new Set(here?.map(c => c.id)), list = (l: Channel[]) => <ul className="namelist">{l.map(c => <li key={c.id}><button type="button" onClick={() => app.openChannel(c.id)}>{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<span><b>{c.title}</b><small>{[c.handle, c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`, tr`${fmt(c.videoCount)} video`].filter(Boolean).join(', ')}</small></span><Said id={c.id} /><Icon n="right" /></button></li>)}</ul>, more = far?.filter(c => !had.has(c.id))
  return <section className="part" aria-label={tr('Kênh tìm được')}><div className="part-head"><h2>{tr`Kênh tên "${name}"`}</h2></div>{!!here?.length && <><h3>{tr('Trong máy')}</h3>{list(here)}</>}
    {busy ? <Waiting text={tr('Đang tìm trên YouTube…')} look="dong" /> : more ? <><h3>{tr('Trên YouTube')}</h3>{more.length ? list(more) : <p className="muted">{tr('YouTube không có thêm kênh nào tên như vậy.')}</p>}</> : here && <button type="button" className="more" title={tr('Dùng lượt tìm của YouTube')} onClick={() => void look()}><Icon n="tim" />{tr('Tìm thêm trên YouTube')}</button>}</section>
}
/** Một kênh đang mở: kết luận ở trên, chi tiết trong các thẻ. */
function One({ d, versus }: { d: Opened; versus(): void }) {
  const app = useApp(), put = useVerdict(), { channel: c, whole } = d, list = useMemo(() => d.videos.filter(v => v.durationSec > 180), [d]), [tab, setTab] = useState<Tab>('chung'), [hide, setHide] = useState(true), [part, setPart] = useState<{ name: string; ids: string[] } | null>(null), mark = app.verdicts[c.id]?.mark ?? markFor(c.subs), followed = app.follows.includes(c.id)
  const show = (name: string, ids: string[]) => { setPart({ name, ids }); setTab('video') }, x = { c, list, whole, mark, show }, rows = useMemo(() => (part ? d.videos.filter(v => part.ids.includes(v.id)) : hide ? list : d.videos).map(video => ({ country: '', video, channel: c })), [d, part, hide])
  return <><section className="profile">{c.thumb && <img src={c.thumb} alt="" />}<div><h2><Link href={`https://www.youtube.com/channel/${c.id}`}>{c.title}</Link></h2><p className="muted">{c.handle}</p></div>
      <dl><div><dt>{tr('Sub')}</dt><dd>{fmt(c.subs)}</dd></div><div><dt>{tr('Tổng view')}</dt><dd>{fmt(c.totalViews)}</dd></div><div><dt>{tr('Số video')}</dt><dd>{fmt(c.videoCount)}</dd></div><div><dt>{tr('Tạo kênh')}</dt><dd>{date(c.createdAt)}</dd></div></dl>
      <div className="headacts"><SaveButton kind="channel" id={c.id} title={c.title} text={tr('Lưu kênh')} className="soft" /><button type="button" className="soft" aria-pressed={followed} onClick={() => app.follow(c.id, c.title)}><Icon n={followed ? 'check' : 'theodoi'} />{followed ? tr('Đang theo dõi') : tr('Theo dõi kênh')}</button><button type="button" className="soft" onClick={versus}><Icon n="doi" />{tr('So với kênh khác')}</button></div><Verdict id={c.id} title={c.title} /></section>
    {list.length ? <><Tiles c={c} list={list} whole={whole} mark={mark} setMark={m => void put(c.id, c.title, { mark: m })} show={show} />
      <div className="tabs ktabs" role="group" aria-label={tr('Phần xem')}>{TABS.map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{k === 'video' ? tr`Video (${fmt(list.length)})` : trs(n)}</button>)}</div>
      {tab === 'chung' ? <Overview {...x} /> : tab === 'cach' ? <Ways {...x} /> : tab === 'ai' ? <ChanAi c={c} list={list} /> : <>{part ? <Narrow name={part.name} n={rows.length} clear={() => setPart(null)} /> : <div className="bar"><label className="inline"><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} />{tr('Ẩn video từ 3 phút trở xuống')}</label></div>}<Results key={part ? part.name : 'het'} hideCountry rows={rows} /></>}
      <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu') : tr('Số liệu từ YouTube')}, lấy lúc ${dateTime(c.fetchedAt)}.`} {whole ? tr`App đã đọc hết ${fmt(d.videos.length)} video của kênh.` : tr`App đọc ${fmt(d.videos.length)} video gần nhất của kênh.`}</p></> : <p className="empty">{tr('Kênh này chưa có video dài nào trong phần app đọc được.')}</p>}</>
}
/** Chọn thêm kênh để so, từ các kênh máy đã biết. */
function AddDialog({ had, add, onClose }: { had: string[]; add(ids: string[]): void; onClose(): void }) {
  const app = useApp(), [all, setAll] = useState<Card[] | null>(null), [on, setOn] = useState<string[]>([]), [q, setQ] = useState(''), [found, setFound] = useState<Channel[]>([]), room = 4 - had.length
  useEffect(() => { void app.run(async () => { const h = await call<Record<'peeks' | 'follows' | 'learn', Card[]>>('chanStart'); setAll([...new Map([...h.peeks, ...h.learn, ...h.follows].map(c => [c.channel.id, c])).values()].filter(c => !had.includes(c.channel.id))) }) }, [])
  useEffect(() => { if (!q.trim()) return setFound([]); let live = true; const t = setTimeout(() => void app.run(async () => { const l = await call<Channel[]>('chanNamed', q); if (live) setFound(l.filter(c => !had.includes(c.id))) }), 200); return () => { live = false; clearTimeout(t) } }, [q])
  const list = q.trim() ? found : all?.map(c => c.channel) ?? [], enough = on.length + had.length >= 2
  return <Dialog title={tr('So với kênh khác')} wide onClose={onClose}><input aria-label={tr('Tìm kênh trong máy')} autoFocus value={q} placeholder={tr('Gõ tên kênh đã có trong máy')} onChange={e => setQ(e.target.value)} />
    {list.length ? <ul className="versuspick">{list.map(c => <li key={c.id}><label><input type="checkbox" checked={on.includes(c.id)} disabled={!on.includes(c.id) && on.length >= room} onChange={() => setOn(l => l.includes(c.id) ? l.filter(i => i !== c.id) : [...l, c.id])} />{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<span><b>{c.title}</b><small>{c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`}</small></span><Said id={c.id} /></label></li>)}</ul> : <p className="empty">{all === null ? tr('Đang mở…') : q.trim() ? tr('Máy chưa có kênh nào tên như vậy. Soi kênh đó một lần rồi quay lại đây.') : tr('Máy chưa biết kênh nào khác. Soi thêm một kênh rồi quay lại đây.')}</p>}
    <div className="acts"><p className="muted" role="status">{tr`Đã chọn ${on.length}, thêm được tối đa ${room} kênh`}</p><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button type="button" className="primary" disabled={!on.length || !enough} onClick={() => add([...had, ...on])}><Icon n="doi" />{tr('So cạnh nhau')}</button></div></Dialog>
}
