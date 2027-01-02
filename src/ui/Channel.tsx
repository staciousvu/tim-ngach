import { type ClipboardEvent, type FormEvent, useEffect, useMemo, useState } from 'react'
import { type Card, linksIn } from '../core/channel.ts'
import type { Channel } from '../core/types.ts'
import { ChanHome, Many, Versus } from './ChanCards.tsx'
import { One, type Opened } from './ChanOne.tsx'
import { SeekBox } from './ChanSeek.tsx'
import { call, Dialog, fmt, Icon, useApp } from './lib.tsx'
import type { Ticked } from './Pick.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

/** Chữ này là link hoặc @tên, không phải tên kênh để tìm. */
const isLink = (s: string) => /^(https?:\/\/|www\.|m\.youtube|youtube\.com|youtu\.be|@)/i.test(s) || /^UC[\w-]{22}$/.test(s)
export function ChannelPage({ target, on }: { target: { id: string; seq: number } | null; on: boolean }) {
  const app = useApp(), [text, setText] = useState(''), [busy, setBusy] = useState(false), [d, setD] = useState<Opened | null>(null), [many, setMany] = useState<{ links: string[]; seq: number } | null>(null), [so, setSo] = useState<string[] | null>(null), [name, setName] = useState<{ q: string; far: boolean } | null>(null), [adding, setAdding] = useState(false), ticked: Ticked = useState<ReadonlySet<string>>(new Set())
  const t = text.trim(), links = useMemo(() => linksIn(t), [t]), home = () => { setD(null); setMany(null); setSo(null); setName(null); setText('') }
  async function load(l: string) { setBusy(true); setName(null); setMany(null); setSo(null); setD(null); await app.run(async () => { const p = await call<Omit<Opened, 'seq'>>('profile', l); setD(o => ({ ...p, seq: (o?.seq ?? 0) + 1 })) }); setBusy(false); app.reload() }
  useEffect(() => { if (target) { setText(''); void load(target.id) } }, [target])
  const look = (q: string, far = false) => { setD(null); setMany(null); setSo(null); setName({ q, far }) }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!t || busy) return; if (links.length > 1) { setD(null); setSo(null); setName(null); setMany(m => ({ links, seq: (m?.seq ?? 0) + 1 })) } else if (links.length || isLink(t)) void load(links[0] ?? t); else look(t) }
  // Ô một dòng làm mất dấu xuống dòng, nên nhiều link dán cùng lúc phải tự tách ra.
  const paste = (e: ClipboardEvent<HTMLInputElement>) => { const l = linksIn(e.clipboardData.getData('text/plain')); if (l.length > 1) { e.preventDefault(); setText(l.join(' ')) } }
  const versus = (ids: string[]) => { ticked[1](new Set()); setD(null); setMany(null); setName(null); setSo(ids) }, apart = !!(d || many || so || name || busy)
  return <><header className="head"><h1>{tr('Soi kênh')}</h1><p>{tr('Xem một kênh làm video thế nào, nghe AI kể cách họ giữ người xem, rồi biến thành video của bạn.')}</p>{apart && <div className="acts"><button type="button" onClick={home}><Icon n="lichsu" />{tr('Kênh vừa soi')}</button></div>}</header>
    <form className="join wide" onSubmit={submit}><SeekBox value={text} link={links.length > 0 || isLink(t)} onChange={setText} onPaste={paste} open={app.openChannel} far={q => look(q, true)} /><button className="primary" disabled={!t || busy}><Icon n={links.length > 1 || links.length === 1 || !t || isLink(t) ? 'kenh' : 'tim'} />{busy ? tr('Đang đọc…') : links.length > 1 ? tr`Đọc ${links.length} kênh` : !t || links.length || isLink(t) ? tr('Soi kênh') : tr('Tìm kênh')}</button></form>
    {busy && <Waiting text={tr('Đang đọc kênh…')} look="luoi" />}
    {name && <Names key={`${name.q}${name.far}`} name={name.q} far={name.far} />}{many && <Many key={many.seq} links={many.links} versus={versus} />}{so && <Versus ids={so} drop={id => setSo(l => l!.filter(i => i !== id))} add={() => setAdding(true)} />}
    {d && !busy && <One key={d.seq} d={d} versus={() => setAdding(true)} />}
    <div hidden={apart}><ChanHome on={on && !apart} ticked={ticked} versus={versus} /></div>
    {adding && <AddDialog had={so ?? (d ? [d.channel.id] : [])} onClose={() => setAdding(false)} add={ids => { setAdding(false); versus(ids) }} />}</>
}
/** Tìm kênh theo tên: kênh trong máy hiện ngay, muốn tìm rộng hơn thì bấm hỏi YouTube. */
function Names({ name, far: wide }: { name: string; /** Tìm trên YouTube luôn, khỏi bấm thêm. */ far: boolean }) {
  const app = useApp(), [here, setHere] = useState<Channel[] | null>(null), [far, setFar] = useState<Channel[] | null>(null), [busy, setBusy] = useState(false)
  const look = async () => { setBusy(true); const l = await app.run(() => call<Channel[]>('chanSearch', name)); if (l) setFar(l); setBusy(false) }
  useEffect(() => { let live = true; void app.run(async () => { const l = await call<Channel[]>('chanNamed', name); if (!live) return; setHere(l); if (wide || !l.length) void look() }); return () => { live = false } }, [])
  const had = new Set(here?.map(c => c.id)), list = (l: Channel[]) => <ul className="namelist">{l.map(c => <li key={c.id}><button type="button" onClick={() => app.openChannel(c.id)}>{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<span><b>{c.title}</b><small>{[c.handle, c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`, tr`${fmt(c.videoCount)} video`].filter(Boolean).join(', ')}</small></span><Icon n="right" /></button></li>)}</ul>, more = far?.filter(c => !had.has(c.id))
  return <section className="part" aria-label={tr('Kênh tìm được')}><div className="part-head"><h2>{tr`Kênh tên "${name}"`}</h2></div>{!!here?.length && <><h3>{tr('Trong máy')}</h3>{list(here)}</>}
    {busy ? <Waiting text={tr('Đang tìm trên YouTube…')} look="dong" /> : more ? <><h3>{tr('Trên YouTube')}</h3>{more.length ? list(more) : <p className="muted">{tr('YouTube không có thêm kênh nào tên như vậy.')}</p>}</> : here && <button type="button" className="more" title={tr('Dùng lượt tìm của YouTube')} onClick={() => void look()}><Icon n="tim" />{tr('Tìm thêm trên YouTube')}</button>}</section>
}
/** Chọn thêm kênh để so, từ các kênh máy đã biết. */
function AddDialog({ had, add, onClose }: { had: string[]; add(ids: string[]): void; onClose(): void }) {
  const app = useApp(), [all, setAll] = useState<Card[] | null>(null), [on, setOn] = useState<string[]>([]), [q, setQ] = useState(''), [found, setFound] = useState<Channel[]>([]), room = 4 - had.length
  useEffect(() => { void app.run(async () => { const h = await call<Record<'peeks' | 'follows', Card[]>>('chanStart'); setAll([...new Map([...h.peeks, ...h.follows].map(c => [c.channel.id, c])).values()].filter(c => !had.includes(c.channel.id))) }) }, [])
  useEffect(() => { if (!q.trim()) return setFound([]); let live = true; const t = setTimeout(() => void app.run(async () => { const l = await call<Channel[]>('chanNamed', q); if (live) setFound(l.filter(c => !had.includes(c.id))) }), 200); return () => { live = false; clearTimeout(t) } }, [q])
  const list = q.trim() ? found : all?.map(c => c.channel) ?? [], enough = on.length + had.length >= 2
  return <Dialog title={tr('So với kênh khác')} wide onClose={onClose}><input aria-label={tr('Tìm kênh trong máy')} autoFocus value={q} placeholder={tr('Gõ tên kênh đã có trong máy')} onChange={e => setQ(e.target.value)} />
    {list.length ? <ul className="versuspick">{list.map(c => <li key={c.id}><label><input type="checkbox" checked={on.includes(c.id)} disabled={!on.includes(c.id) && on.length >= room} onChange={() => setOn(l => l.includes(c.id) ? l.filter(i => i !== c.id) : [...l, c.id])} />{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<span><b>{c.title}</b><small>{c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`}</small></span></label></li>)}</ul> : <p className="empty">{all === null ? tr('Đang mở…') : q.trim() ? tr('Máy chưa có kênh nào tên như vậy. Soi kênh đó một lần rồi quay lại đây.') : tr('Máy chưa biết kênh nào khác. Soi thêm một kênh rồi quay lại đây.')}</p>}
    <div className="acts"><p className="muted" role="status">{tr`Đã chọn ${on.length}, thêm được tối đa ${room} kênh`}</p><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button type="button" className="primary" disabled={!on.length || !enough} onClick={() => add([...had, ...on])}><Icon n="doi" />{tr('So cạnh nhau')}</button></div></Dialog>
}
