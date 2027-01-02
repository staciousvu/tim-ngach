import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Card, type Find, markFor } from '../core/channel.ts'
import type { Channel, Row, Video } from '../core/types.ts'
import { agoText, bandText, earlyText, MarkDial, recentText } from './ChanNumbers.tsx'
import { Sheet } from './Hold.tsx'
import { Peek } from './Cover.tsx'
import { call, date, fmt, Icon, useApp } from './lib.tsx'
import { SaveButton } from './Marks.tsx'
import { Batch, Tick, type Picks, type Ticked, usePicks } from './Pick.tsx'
import { Said, VerdictMenu } from './Verdict.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

const Face = ({ c }: { c: Channel }) => c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />, subText = (c: Channel) => c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`
const rowsOf = (c: Channel, l: Video[]): Row[] => l.map(video => ({ country: '', video, channel: c }))
/** Khung chung của một thẻ kênh: tên, số sub, ba ảnh bìa nhiều view nhất và vài dòng kết luận. */
function Frame({ c, tops, children, tick, drop, foot }: { c: Channel; tops: Video[]; children: ReactNode; tick?: ReactNode; drop?(): void; foot?: ReactNode }) {
  const app = useApp(), rows = rowsOf(c, tops)
  return <li><header><Face c={c} /><div><button type="button" className="title asbtn" title={tr('Soi kênh này')} onClick={() => app.openChannel(c.id)}>{c.title}</button><p>{tr`${subText(c)}, tạo ngày ${date(c.createdAt)}`}</p></div>{tick}{drop && <button type="button" className="quiet" aria-label={tr`Bỏ khỏi danh sách: ${c.title}`} title={tr('Bỏ khỏi danh sách')} onClick={drop}><Icon n="clear" /></button>}</header>
    {tops.length > 0 && <div className="ktops">{rows.map(r => <Peek key={r.video.id} r={r} rows={rows} />)}</div>}<div className="ksum">{children}<Said id={c.id} /></div>{foot && <footer>{foot}</footer>}</li>
}
/** Thẻ một kênh đã từng đọc. */
export function ChanCard({ x, picks, drop, foot }: { x: Card; picks?: Picks; drop?(): void; /** Hàng nút riêng của trang đang hiện thẻ. */ foot?: ReactNode }) {
  return <Frame c={x.channel} tops={x.tops} tick={picks && <Tick p={picks} id={x.channel.id} name={x.channel.title} />} drop={drop} foot={foot}>{x.of ? <><p><b>{`${x.hit}/${x.of}`}</b> {tr`video từ ${fmt(x.mark)} view`}</p><p>{tr`Đăng gần nhất: ${agoText(x.last)}`}</p></> : <p>{tr('Bấm vào tên để đọc các video của kênh.')}</p>}</Frame>
}
/** Thẻ một kênh gặp khi tìm, chưa đọc cả kênh. text: vì sao có mặt ở đây. */
export const FoundCard = ({ f, text, picks }: { f: Find; text: string; picks?: Picks }) => <Frame c={f.channel} tops={f.hits.slice(0, 3)} tick={picks && <Tick p={picks} id={f.channel.id} name={f.channel.title} />}><p>{text}</p></Frame>

interface Home { peeks: Card[]; follows: Card[]; learn: Card[]; finds: Find[] }
/** Trang lúc chưa mở kênh nào. ticked: các kênh đang chọn để so. */
export function ChanHome({ on, ticked, versus }: { on: boolean; ticked: Ticked; versus(ids: string[]): void }) {
  const app = useApp(), [x, setX] = useState<Home | null>(null), f = app.boot.prefs.fresh, list = () => app.run(async () => setX(await call<Home>('chanStart')))
  useEffect(() => { if (on) void list() }, [on, app.follows, app.changed, app.verdicts])
  const ids = x ? [...x.finds, ...x.peeks, ...x.learn, ...x.follows].map(c => c.channel.id) : [], picks = usePicks('channel', ids, ids, ticked)
  if (!x) return <Waiting text={tr('Đang mở…')} look="kenh" />
  const part = (title: string, cards: ReactNode, side?: ReactNode) => <section className="part" aria-label={title}><div className="part-head"><h2>{title}</h2>{side}</div><ul className="kcards">{cards}</ul></section>
  return <>{!ids.length ? <div className="empty"><p>{tr('Dán link kênh ở trên, gõ tên kênh, hoặc bấm vào tên kênh ở bất kỳ danh sách nào.')}</p><p>{tr('Kênh bạn soi sẽ hiện ở đây kèm vài con số để mở lại cho nhanh.')}</p></div> : <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}, từ lần gần nhất app đọc kênh đó. Chọn từ 2 đến 4 kênh để so cạnh nhau.`}</p>}
    {x.peeks.length > 0 && part(tr('Kênh vừa soi'), x.peeks.map(c => <ChanCard key={c.channel.id} x={c} picks={picks} drop={() => void app.run(() => call('dropPeek', c.channel.id)).then(list)} />))}
    {x.finds.length > 0 && part(tr('Kênh đáng soi trong máy'), x.finds.map(c => <FoundCard key={c.channel.id} f={c} picks={picks} text={tr`${c.hits.length} video từ ${fmt(f.views ?? 0)} view trong các lần quét của bạn`} />), <p className="source-note">{tr`Kênh tạo trong ${f.months} tháng gần đây${f.subs === null ? '' : tr`, tối đa ${fmt(f.subs)} sub`}, mà đã có video nhiều view.`} <button type="button" className="text" onClick={() => app.go('caidat', 'tim')}>{tr('Đổi mốc')}</button></p>)}
    {x.learn.length > 0 && part(tr('Kênh bạn muốn học theo'), x.learn.map(c => <ChanCard key={c.channel.id} x={c} picks={picks} />))}
    {x.follows.length > 0 && part(tr('Kênh theo dõi'), x.follows.map(c => <ChanCard key={c.channel.id} x={c} picks={picks} />), <><span className="grow" /><button type="button" className="soft" onClick={() => app.go('theodoi')}>{tr('Mở Kênh theo dõi')}<Icon n="right" /></button></>)}
    <VersusBar p={picks} versus={versus} /></>
}
const VersusBar = ({ p, versus }: { p: Picks; versus(ids: string[]): void }) => <Batch p={p}><button type="button" className="primary" disabled={p.on.length < 2 || p.on.length > 4} title={p.on.length > 4 ? tr('So được nhiều nhất 4 kênh một lần') : p.on.length < 2 ? tr('Chọn thêm ít nhất một kênh') : undefined} onClick={() => versus(p.on)}><Icon n="doi" />{tr('So cạnh nhau')}</button></Batch>

interface Line { link: string; state: 'cho' | 'doc' | 'xong' | 'loi'; card?: Card; error?: string }
/** Mốc chung điền sẵn: mốc của kênh đứng giữa, để kênh nhỏ và kênh lớn đều có số để so. */
const middle = (l: Card[]) => { const m = l.map(c => c.note?.mark ?? markFor(c.channel.subs)).sort((a, b) => a - b); return m[(m.length - 1) >> 1] ?? 10_000 }
/** Đổi mốc chung thì đếm lại từ số trong máy, không gọi YouTube. */
function useMark(cards: Card[], put: (l: Card[]) => void) {
  const app = useApp(), [own, setOwn] = useState(0), mark = own || middle(cards), ids = cards.map(c => c.channel.id).join()
  useEffect(() => { if (!ids || cards.every(c => c.mark === mark)) return; let live = true; void app.run(async () => { const l = await call<Card[]>('chanCards', ids.split(','), mark); if (live) put(l) }); return () => { live = false } }, [ids, mark])
  return { mark, set: setOwn }
}
/** Nhiều link dán một lúc: đọc lần lượt từng kênh vào một bảng. */
export function Many({ links, versus }: { links: string[]; versus(ids: string[]): void }) {
  const [lines, setLines] = useState<Line[]>(() => links.map(link => ({ link, state: 'cho' }))), live = useRef(true), ticked: Ticked = useState<ReadonlySet<string>>(new Set()), put = (i: number, p: Partial<Line>) => setLines(l => l.map((x, n) => n === i ? { ...x, ...p } : x))
  const read = async (i: number) => { put(i, { state: 'doc', error: undefined }); try { const card = await call<Card>('chanLine', links[i]!); if (live.current) put(i, { state: 'xong', card }) } catch (e) { if (live.current) put(i, { state: 'loi', error: (e as Error).message }) } }
  useEffect(() => { live.current = true; void (async () => { for (let i = 0; i < links.length && live.current; i++) await read(i) })(); return () => { live.current = false } }, [])
  const cards = lines.flatMap(l => l.card ?? []), done = lines.filter(l => l.state === 'xong' || l.state === 'loi').length, ids = [...new Set(cards.map(c => c.channel.id))], picks = usePicks('channel', ids, ids, ticked), m = useMark(cards, l => setLines(o => o.map(x => x.card ? { ...x, card: l.find(c => c.channel.id === x.card!.channel.id) ?? x.card } : x)))
  return <section className="part" aria-label={tr('Nhiều kênh một lúc')}><div className="part-head"><h2>{tr`${links.length} kênh bạn vừa dán`}</h2><p className="source-note" role="status">{done < links.length ? tr`Đã đọc ${done}/${links.length} kênh` : tr('Đọc xong. Chọn từ 2 đến 4 kênh để so cạnh nhau.')}</p></div>{done < links.length && <progress max={links.length} value={done} />}{cards.length > 0 && <MarkDial mark={m.mark} set={m.set} />}
    <Sheet><table className="kmany"><thead><tr><th>{tr('Kênh')}</th><th>{tr('Chạm mốc')}</th><th>{tr('Lúc đầu')}</th><th>{tr('10 video mới nhất')}</th><th>{tr('Độ dài hay chạm mốc')}</th><th>{tr('28 ngày qua')}</th><th>{tr('Kết luận')}</th></tr></thead><tbody>{lines.map((l, i) => l.card ? <Many1 key={l.link} x={l.card} picks={picks} /> : <tr key={l.link}><td colSpan={7}><div className="kwait">{l.state === 'doc' && <i className="spin" aria-hidden="true" />}<span>{l.link}</span>{l.state === 'loi' ? <><span className="warn" role="alert">{l.error}</span><button type="button" onClick={() => void read(i)}><Icon n="refresh" />{tr('Thử lại')}</button></> : <span className="muted">{l.state === 'doc' ? tr('Đang đọc…') : tr('Đang đợi tới lượt')}</span>}</div></td></tr>)}</tbody></table></Sheet><VersusBar p={picks} versus={versus} /></section>
}
function Many1({ x, picks }: { x: Card; picks: Picks }) {
  const app = useApp(), c = x.channel
  return <tr className={picks.has(c.id) ? 'on' : undefined}><td><div className="vid"><Tick p={picks} id={c.id} name={c.title} /><Face c={c} /><div><button type="button" className="title asbtn" title={tr('Soi kênh này')} onClick={() => app.openChannel(c.id)}>{c.title}</button><span className="muted">{subText(c)}</span></div></div></td><td className="strong">{`${x.hit}/${x.of}`}</td><td>{earlyText(x.early)}</td><td>{recentText(x.recent)}</td><td>{x.best ? bandText(x.best) : tr('Chưa có')}</td><td>{tr`${x.month} video`}</td><td><VerdictMenu id={c.id} title={c.title} /></td></tr>
}
/** Hai đến bốn kênh đặt cạnh nhau, cùng một mốc view. */
export function Versus({ ids, drop, add }: { ids: string[]; drop(id: string): void; add(): void }) {
  const app = useApp(), [cards, setCards] = useState<Card[] | null>(null), [going, setGoing] = useState(''), key = ids.join(), m = useMark(cards ?? [], setCards)
  useEffect(() => { let live = true; void app.run(async () => { const l = await call<Card[]>('chanCards', ids); if (!live) return; setCards(l)
    for (const id of ids) { const had = l.find(c => c.channel.id === id); if (had?.of || !live) continue; setGoing(had?.channel.title ?? id); const got = await call<Card>('chanLine', id); if (!live) return; setCards(o => [...(o ?? []).filter(c => c.channel.id !== id), got]) } }).then(() => { if (live) setGoing('') }); return () => { live = false } }, [key])
  const list = ids.flatMap(i => cards?.find(c => c.channel.id === i) ?? []); if (!cards) return <Waiting text={tr('Đang mở…')} look="kenh" />
  const rows: [string, (x: Card) => ReactNode][] = [[tr('Sub'), x => fmt(x.channel.subs)], [tr('Tạo kênh'), x => date(x.channel.createdAt)], [tr('Số video'), x => fmt(x.channel.videoCount)], [tr('Chạm mốc'), x => <b className="kvs-big">{`${x.hit}/${x.of}`}</b>], [tr('Lúc đầu'), x => earlyText(x.early)], [tr('10 video mới nhất'), x => recentText(x.recent)], [tr('Độ dài hay chạm mốc'), x => x.best ? `${bandText(x.best)} (${x.best.hit}/${x.best.of})` : tr('Chưa có')], [tr('28 ngày qua'), x => tr`${x.month} video`], [tr('Đăng gần nhất'), x => x.last && agoText(x.last)],
    [tr('Nhiều view nhất'), x => { const r = rowsOf(x.channel, x.tops); return <ul className="kvs-tops">{r.map(v => <li key={v.video.id}><Peek r={v} rows={r} /><div><span title={v.video.title}>{v.video.title}</span><small>{tr`${fmt(v.video.views)} view`}</small></div></li>)}</ul> }], [tr('Kết luận'), x => <VerdictMenu id={x.channel.id} title={x.channel.title} />]]
  return <section className="part" aria-label={tr('So các kênh')}><div className="part-head"><h2>{tr('So cạnh nhau')}</h2><p className="source-note">{tr('Mọi kênh dùng chung một mốc view. Kênh lâu năm có lợi hơn vì video có nhiều thời gian gom view.')}</p>{ids.length < 4 && <button type="button" className="soft" onClick={add}><Icon n="add" />{tr('Thêm kênh')}</button>}</div><MarkDial mark={m.mark} set={m.set} />{going && <p className="muted" role="status"><i className="spin" aria-hidden="true" /> {tr`Đang đọc ${going}…`}</p>}
    <div className="kvs"><table><thead><tr><td /><>{list.map(x => <th key={x.channel.id} scope="col"><div className="vid"><Face c={x.channel} /><button type="button" className="title asbtn" title={tr('Soi kênh này')} onClick={() => app.openChannel(x.channel.id)}>{x.channel.title}</button>{ids.length > 2 && <button type="button" className="quiet" aria-label={tr`Bỏ khỏi bảng so: ${x.channel.title}`} title={tr('Bỏ khỏi bảng so')} onClick={() => drop(x.channel.id)}><Icon n="clear" /></button>}</div></th>)}</></tr></thead><tbody>{rows.map(([name, f]) => <tr key={name}><th scope="row">{name}</th>{list.map(x => <td key={x.channel.id}>{f(x)}</td>)}</tr>)}</tbody></table></div>
    <div className="bar">{list.map(x => <SaveButton key={x.channel.id} kind="channel" id={x.channel.id} title={x.channel.title} text={tr`Lưu ${x.channel.title}`} label={tr`Lưu kênh ${x.channel.title}`} className="soft" />)}</div></section>
}
