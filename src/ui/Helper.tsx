import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lookup, readable, type Section, under } from '../core/guide.ts'
import type { Live } from '../core/scene.ts'
import type { Channel, Idea, Row } from '../core/types.ts'
import type { Change } from '../core/update.ts'
import { Cat } from './Cat.tsx'
import { useGift } from './Gift.tsx'
import { useHat } from './landstore.ts'
import { call, Icon, type IconName, type Offer, useApp } from './lib.tsx'
import { moving } from './motion.ts'
import { rowActions } from './Results.tsx'
import { Say } from './Rich.tsx'
import { lang, tr, trs } from '../core/lang.ts'

/** Các màn hình con của khung hỗ trợ. tat: mọi hướng dẫn, doc: đọc một mục, link: dán link, ghi: ghi nhanh ý tưởng, moi: có gì mới. */
type View = { k: 'tat' } | { k: 'doc'; title: string; book?: number } | { k: 'link' } | { k: 'ghi' } | { k: 'moi' }
/** Tên từng cuốn hướng dẫn, theo thứ tự của GUIDES. */
const BOOKS = ['Bắt đầu và cài đặt', 'Dùng từng trang', 'Khi gặp lỗi']
/** Các việc làm được với video vừa dán link, lấy từ menu ba chấm để cùng một việc thì cùng một tên. */
const LINKED: IconName[] = ['kichban', 'anh', 'kenh', 'ytuong']

/** Một dòng bấm được. next: bấm vào thì sang màn hình con. */
const Line = ({ icon, text, note, tag, next, run }: { icon: IconName; text: string; note?: string; tag?: string; next?: boolean; run(): void }) =>
  <li><button type="button" onClick={run}><Icon n={icon} /><span><b>{text}</b>{note && <small>{note}</small>}</span>{tag && <em>{tag}</em>}{next && <Icon n="right" />}</button></li>

/** stay: giữ câu đó tới khi có câu khác, dùng lúc người dùng đi vắng. act: mèo mời làm một việc, bấm nút là làm. */
export interface News { m: string; n: number; stay?: boolean; act?: Offer }
/** Câu mèo nói khi app vừa làm xong một việc. Vài giây sau tự ẩn, bấm vào cũng ẩn. */
function Mew({ news }: { news: News }) {
  const [state, setState] = useState<'' | 'out' | 'gone'>('')
  useEffect(() => { if (news.stay) return; const long = news.act ? 16_000 : 6000, a = setTimeout(() => setState('out'), long), b = setTimeout(() => setState('gone'), moving() ? long + 200 : long); return () => { clearTimeout(a); clearTimeout(b) } }, [])
  const { act } = news; if (state === 'gone') return null
  return act ? <div className={`mew asks ${state}`} role="status"><p>{news.m}</p><div><button type="button" className="primary" onClick={() => { setState('gone'); act.run() }}><Icon n={act.icon} />{act.text}</button><button type="button" className="ghost" onClick={() => setState('gone')}><Icon n="clear" />{tr('Để sau')}</button></div></div>
    : <p className={`mew ${state}`} role="status" onClick={() => setState('gone')}>{news.m}</p>
}
/** Con mèo ở góc màn hình và khung hỗ trợ của nó. news: câu vừa muốn nói. topic: tên mục hướng dẫn của trang đang mở, name: tên trang đó. */
export function Helper({ topic, name, news, wear }: { topic: string; name: string; news: News | null; wear: Live | null }) {
  const [open, setOpen] = useState(false), [kept, setKept] = useState(false), box = useRef<HTMLDivElement>(null), cat = useRef<HTMLButtonElement>(null), sticky = useRef(false), turn = useRef(0), app = useApp(), hat = useHat()
  const gift = useGift(id => { app.reload(true); app.openNiche(id) })
  useEffect(() => { if (open || !kept) return; const t = setTimeout(() => setKept(false), moving() ? 160 : 0); return () => clearTimeout(t) }, [open, kept]) // giữ khung thêm một chút để nó kịp thu lại
  // Bấm ra ngoài thì khung đóng. Riêng lúc đang đọc hướng dẫn thì để yên, cho người dùng vừa đọc vừa làm theo.
  useEffect(() => { if (!open) return; const out = (e: PointerEvent) => { if (!sticky.current && !box.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('pointerdown', out, true); return () => document.removeEventListener('pointerdown', out, true) }, [open])
  const close = () => { setOpen(false); cat.current?.focus({ preventScroll: true }) }, leave = (f: () => void) => { close(); f() }
  return <><div className="pal" ref={box} data-open={open || undefined} onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close() } }}>
    <button ref={cat} type="button" aria-label={tr('Cần giúp gì?')} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? 'aid' : undefined} onClick={() => { if (open) return close(); turn.current++; setOpen(true); setKept(true) }}><Cat open={open} wear={wear} hat={hat} /></button>
    <span className="hi" aria-hidden="true">{tr('Cần giúp gì?')}</span>{news && !open && <Mew key={news.n} news={news} />}
    {kept && <Panel key={turn.current} out={!open} topic={topic} name={name} leave={leave} close={close} receive={() => leave(gift.receive)} hold={on => { sticky.current = on }} />}</div>{gift.box}</>
}

function Panel({ out, topic, name, leave, close, receive, hold }: { out: boolean; topic: string; name: string; leave(f: () => void): void; close(): void; receive(): void; hold(on: boolean): void }) {
  const app = useApp(), box = useRef<HTMLDivElement>(null), [trail, setTrail] = useState<View[]>([]), [text, setText] = useState(''), [guide, setGuide] = useState<Section[] | null>(null), at = trail.at(-1), q = text.trim(), english = lang() === 'en'
  useEffect(() => { void app.run(async () => setGuide(await call('manual'))) }, [])
  useLayoutEffect(() => { hold(at?.k === 'doc'); box.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }) }, [at]); useEffect(() => () => hold(false), [])
  const go = (v: View) => setTrail(l => [...l, v]), read = (g: Section) => go({ k: 'doc', title: g.title, book: g.book }), ask = (t: string) => leave(() => app.ask(t))
  const line = (g: Section, tag = false) => <Line key={`${g.book}${g.title}`} icon="huongdan" text={readable(g).title} tag={tag && g.book === 2 ? tr(BOOKS[2]!) : undefined} next run={() => read(g)} />
  const doc = at?.k === 'doc' ? guide?.find(g => g.title === at.title && (at.book === undefined || g.book === at.book)) : undefined, hits = q && guide ? lookup(guide, q) : []
  const title = !at ? '' : at.k === 'tat' ? tr('Tất cả hướng dẫn') : at.k === 'link' ? tr('Dán link video') : at.k === 'ghi' ? tr('Ghi nhanh ý tưởng') : at.k === 'moi' ? tr('Có gì mới') : doc ? readable(doc).title : ''
  /** Mũi tên lên xuống đi qua các dòng, Enter ở ô tìm thì mở dòng đầu tiên. */
  const keys = (e: React.KeyboardEvent) => {
    const l = [...box.current!.querySelectorAll<HTMLElement>('.tasks button')], i = l.indexOf(document.activeElement as HTMLElement); if (e.nativeEvent.isComposing || !l.length || at?.k === 'doc') return
    if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length]!.focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) l[i - 1]!.focus(); else (box.current!.querySelector<HTMLElement>('input') ?? l.at(-1)!).focus() }
  }
  return <div ref={box} id="aid" role="dialog" aria-label={title || tr('Cần giúp gì?')} className={`aid${out ? ' out' : ''}${at?.k === 'doc' || at?.k === 'moi' ? ' roomy' : ''}`} inert={out} onKeyDown={keys}>
    {at && <header><button type="button" className="ghost" aria-label={tr('Quay lại')} title={tr('Quay lại')} onClick={() => setTrail(l => l.slice(0, -1))}><Icon n="back" /></button><h2>{title}</h2><button type="button" className="ghost" aria-label={tr('Đóng')} title={tr('Đóng')} onClick={close}><Icon n="clear" /></button></header>}
    {!at && <label className="ask-in"><Icon n="tim" /><input data-first value={text} maxLength={200} placeholder={tr('Bạn cần làm gì?')} aria-label={tr('Tìm trong hướng dẫn')} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && q) { e.preventDefault(); if (hits[0]) read(hits[0]); else ask(q) } }} /></label>}
    <div className="aid-body" key={at ? `${at.k}${at.k === 'doc' ? at.title : ''}` : q ? 'tim' : 'nha'} {...(at && at.k !== 'link' && at.k !== 'ghi' && { 'data-first': true, tabIndex: -1 })}>
      {!at && (q ? <ul className="tasks">{hits.map(g => line(g, true))}{guide && !hits.length && <li><p className="muted">{tr('Hướng dẫn chưa có mục nào khớp.')}</p></li>}<Line icon="hoi" text={tr('Hỏi AI câu này')} note={q} run={() => ask(q)} /></ul>
        : <><h3>{tr('Hướng dẫn')}</h3><ul className="tasks"><Line icon="cachdung" text={tr`Cách dùng trang ${name}`} next run={() => go({ k: 'doc', title: topic })} /><Line icon="huongdan" text={tr('Tất cả hướng dẫn')} next run={() => go({ k: 'tat' })} /><Line icon="hoi" text={tr('Hỏi AI về trang này')} run={() => ask(tr`Trang ${name} dùng thế nào?`)} /></ul>
          <h3>{tr('Làm nhanh')}</h3><ul className="tasks"><Line icon="lienket" text={tr('Dán link video')} note={tr('Lấy kịch bản, ảnh bìa, soi kênh')} next run={() => go({ k: 'link' })} /><Line icon="ytuong" text={tr('Ghi nhanh ý tưởng')} next run={() => go({ k: 'ghi' })} /><Line icon="import" text={tr('Mở ngách được gửi')} run={receive} /></ul></>)}
      {at?.k === 'tat' && guide && BOOKS.map((b, i) => <section key={b}><h3>{tr(b)}</h3><ul className="tasks">{guide.filter(g => g.book === i && !g.title.includes(': ')).map(g => line(g))}</ul></section>)}
      {at?.k === 'doc' && guide && (doc ? <>{english && <p className="muted">{tr('Hướng dẫn hiện chỉ có tiếng Việt. Bấm Hỏi AI để được giải thích bằng tiếng Anh.')}</p>}<Say text={readable(doc).text} />{under(guide, doc.title).length > 0 && <ul className="tasks">{under(guide, doc.title).map(g => line(g))}</ul>}
        <p><button type="button" onClick={() => ask(tr`Giải thích kỹ hơn cho tôi mục "${readable(doc).title}" trong hướng dẫn của app.`)}><Icon n="hoi" />{tr('Chưa rõ, hỏi AI')}</button></p></> : <p className="muted">{tr('Chưa có hướng dẫn cho phần này.')}</p>)}
      {at?.k === 'moi' && <News />}{at?.k === 'link' && <Linked leave={leave} />}{at?.k === 'ghi' && <Jot leave={leave} />}</div>
    {!at && !q && <footer><button type="button" className="ghost" onClick={() => go({ k: 'doc', title: 'Phím tắt' })}><Icon n="banphim" />{trs('Phím tắt', 'gon')}</button><button type="button" className="ghost" onClick={() => go({ k: 'moi' })}><Icon n="moi" />{tr('Có gì mới')}</button><button type="button" className="ghost" onClick={() => leave(app.report)}><Icon n="loi" />{tr('Báo lỗi')}</button></footer>}</div>
}
/** Dán một link YouTube rồi chọn việc muốn làm với nó, khỏi phải đi tìm video đó trong app. */
function Linked({ leave }: { leave(f: () => void): void }) {
  const app = useApp(), [link, setLink] = useState(''), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [got, setGot] = useState<{ row: Row | null; channel: Channel | null } | null>(null), turn = useRef(0)
  async function read(l: string) {
    const mine = ++turn.current; setGot(null); setWrong(''); if (!l.trim()) return setWrong(tr('Dán link một video YouTube trước đã.')); setBusy(true)
    try { const r = await call<{ row: Row | null; channel: Channel | null }>('byLink', l); if (mine === turn.current) setGot(r) } catch (e) { if (mine === turn.current) setWrong((e as Error).message) }
    if (mine === turn.current) setBusy(false)
  }
  if (app.boot.sample) return <><p>{tr('Bạn đang dùng dữ liệu mẫu nên app chưa đọc được link thật. Thêm key YouTube miễn phí là dùng được.')}</p><p><button type="button" className="primary" data-first onClick={() => leave(() => app.go('caidat', 'key', 'youtube'))}><Icon n="chiakhoa" />{tr('Thêm key YouTube')}</button></p></>
  const row = got?.row, todo = row ? rowActions(app, row).filter(a => LINKED.includes(a.icon)).sort((a, b) => LINKED.indexOf(a.icon) - LINKED.indexOf(b.icon)) : []
  return <><form className="join" onSubmit={e => { e.preventDefault(); void read(link) }}><input data-first value={link} maxLength={500} aria-label={tr('Link video hoặc kênh YouTube')} aria-invalid={!!wrong} placeholder="https://www.youtube.com/watch?v=…" onChange={e => { setLink(e.target.value); setWrong('') }}
      onPaste={e => { const l = e.clipboardData.getData('text').trim(); if (/^https?:\/\/\S+$/.test(l)) { e.preventDefault(); setLink(l); void read(l) } }} /><button className="primary" disabled={busy}><Icon n="check" />{tr('Đọc')}</button></form>
    <div role="status">{busy && <p className="muted"><i className="spin" /> {tr('Đang đọc link…')}</p>}{!busy && !got && !wrong && <p className="muted">{tr('Dán vào là app đọc ngay. Link kênh cũng được.')}</p>}</div>{wrong && <p className="wrong" role="alert">{wrong}</p>}
    {row && <><div className="got">{row.video.thumb && <img src={row.video.thumb} alt="" />}<div><b className="title">{row.video.title}</b><small>{row.video.channelTitle}</small></div></div><ul className="tasks">{todo.map(a => <Line key={a.icon} icon={a.icon} text={a.text} run={() => leave(a.run)} />)}</ul></>}
    {got?.channel && <><div className="got">{got.channel.thumb && <img src={got.channel.thumb} alt="" className="ava" />}<div><b className="title">{got.channel.title}</b><small>{got.channel.handle}</small></div></div><ul className="tasks"><Line icon="kenh" text={tr('Soi kênh này')} run={() => leave(() => app.openChannel(got.channel!.id))} /></ul></>}</>
}
/** Ghi một ý tưởng vừa nảy ra mà không phải rời trang đang xem. Lưu xong ô trống lại để ghi tiếp. */
function Jot({ leave }: { leave(f: () => void): void }) {
  const app = useApp(), box = useRef<HTMLInputElement>(null), [text, setText] = useState(''), [done, setDone] = useState<Idea | null>(null), [busy, setBusy] = useState(false)
  const save = async () => { if (!text.trim() || busy) return box.current?.focus(); setBusy(true); const x = await app.run(() => call<Idea>('addIdea', { title: text })); setBusy(false); if (x) { setDone(x); setText(''); app.reload(true) } box.current?.focus() }
  return <><form className="join" onSubmit={e => { e.preventDefault(); void save() }}><input ref={box} data-first value={text} maxLength={200} aria-label={tr('Ý tưởng')} placeholder={tr('Ví dụ: Vì sao thành phố này chìm dưới nước')} onChange={e => setText(e.target.value)} /><button className="primary" disabled={!text.trim() || busy}><Icon n="save" />{tr('Lưu')}</button></form>
    <div role="status">{done ? <p className="saved-one"><Icon n="check" /><span>{tr`Đã lưu "${done.title}".`}</span></p> : <p className="muted">{tr('Gõ rồi bấm Enter. Ý tưởng nằm ở trang Ý tưởng video, trang đang xem vẫn giữ nguyên.')}</p>}</div>
    {done && <p><button type="button" onClick={() => leave(() => app.openIdea(done.id))}><Icon n="ytuong" />{tr('Mở Ý tưởng video')}</button></p>}</>
}
function News(): ReactNode {
  const app = useApp(), [list, setList] = useState<Change[] | null>(null); useEffect(() => { void app.run(async () => setList(await call('news'))) }, [])
  return list && (list.length ? list.map(n => <section key={n.version} className="fresh"><h3>{n.version === app.boot.version ? tr`Bản ${n.version}, bạn đang dùng` : tr`Bản ${n.version}`}</h3><ul>{(lang() === 'en' && n.en.length ? n.en : n.lines).map(l => <li key={l}>{l}</li>)}</ul></section>) : <p className="muted">{tr('Chưa đọc được danh sách thay đổi của bản này.')}</p>)
}
