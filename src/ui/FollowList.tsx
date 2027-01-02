import { useEffect, useMemo, useState } from 'react'
import type { Card } from '../core/channel.ts'
import type { ChannelRow } from '../core/filters.ts'
import { type Group, groupsOf, type Watch } from '../core/follow.ts'
import type { Channel } from '../core/types.ts'
import { ChanCard } from './ChanCards.tsx'
import { MarkDial } from './ChanNumbers.tsx'
import { Channels, type ChannelView } from './Channels.tsx'
import { call, Dialog, fmt, Icon, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { useVerdict, Verdict } from './Verdict.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

/** Việc làm với một kênh đang theo dõi, trang giữ để ô điểm tin và danh sách kênh dùng chung. */
export interface Care { pin(c: Channel): void; pause(c: Channel): void; drop(c: Channel): void }
const nameOf = (g: Group) => g.kind === 'ngach' ? g.name : g.kind === 'chua' ? tr('Chưa xếp vào ngách nào') : tr('Đang tạm ngưng')
/** Mọi kênh đang theo dõi, xếp theo ngách đã lưu. owners: video của kênh nào, để biết kênh nằm ở ngách nào. */
export function FollowList({ watch, owners, act }: { watch: Watch; owners: ReadonlyMap<string, string>; act: Care }) {
  const app = useApp(), [cards, setCards] = useState<Card[] | null>(null), [table, setTable] = useState(localStorage.theodoi === 'bang'), [text, setText] = useState(''), [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['subs', true] }), [dial, setDial] = useState<Card | null>(null), [why, setWhy] = useState<Channel | null>(null)
  useEffect(() => { let live = true; void app.run(async () => { const l = await call<Card[]>('followCards'); if (live) setCards(l) }); return () => { live = false } }, [app.follows, app.changed, app.verdicts, owners])
  const at = useMemo(() => new Map((cards ?? []).map(c => [c.channel.id, c])), [cards]), mine = useMemo(() => (cards ?? []).map(c => c.channel).filter(c => c.title.toLowerCase().includes(text.trim().toLowerCase())), [cards, text]), groups = useMemo(() => groupsOf(mine, app.saved, owners, watch), [mine, app.saved, owners, watch]), rows = useMemo<ChannelRow[]>(() => (cards ?? []).map(c => ({ channel: c.channel, countries: [] })), [cards])
  const show = (t: boolean) => { localStorage.theodoi = t ? 'bang' : 'the'; setTable(t) }; if (!cards) return <Waiting text={tr('Đang mở…')} look="kenh" />
  const foot = ({ channel: c }: Card) => { const care = watch.care[c.id], note = app.verdicts[c.id]; return <><p className="fwhy">{note?.why ? <span title={note.why}>{note.why}</span> : <button type="button" className="text" onClick={() => setWhy(c)}>{tr('Ghi lý do theo dõi')}</button>}</p><div className="rowacts">
    <button type="button" className="only" aria-pressed={!!care?.pin} aria-label={care?.pin ? tr`Bỏ ghim ${c.title}` : tr`Ghim ${c.title}`} title={care?.pin ? tr('Bỏ ghim') : tr('Ghim lên đầu')} onClick={() => act.pin(c)}><Icon n={care?.pin ? 'bodinh' : 'dinh'} /></button>
    <button type="button" className="only" aria-pressed={!!care?.off} aria-label={care?.off ? tr`Theo dõi lại ${c.title}` : tr`Tạm ngưng ${c.title}`} title={care?.off ? tr('Theo dõi lại') : tr('Tạm ngưng, không đọc video mới')} onClick={() => act.pause(c)}><Icon n={care?.off ? 'play' : 'pause'} /></button>
    <Menu label={tr`Thao tác khác với kênh ${c.title}`} items={[{ icon: 'co', text: tr('Đổi mốc view'), run: () => setDial(at.get(c.id)!) }, { icon: 'sua', text: tr('Sửa lý do theo dõi'), run: () => setWhy(c) }, { icon: 'save', text: tr('Xếp vào ngách'), run: () => app.save({ kind: 'channel', ref: c.id, title: c.title }) }, { icon: 'open', text: tr('Mở trên YouTube'), run: () => app.web(`https://www.youtube.com/channel/${c.id}`) }, { icon: 'del', text: tr('Bỏ theo dõi'), run: () => act.drop(c) }]} /></div></> }
  return <><div className="bar">{!table && <label className="seekin"><Icon n="tim" /><input type="search" data-find aria-label={tr('Tên kênh')} placeholder={`${tr('Tên kênh')} (Ctrl+F)`} value={text} onChange={e => setText(e.target.value)} /></label>}<span className="grow" /><div className="switch" role="group" aria-label={tr('Cách xem')}><button type="button" aria-label={tr('Dạng bảng')} title={tr('Dạng bảng')} aria-pressed={table} onClick={() => show(true)}><Icon n="list" /></button><button type="button" aria-label={tr('Dạng thẻ')} title={tr('Dạng thẻ, xếp theo ngách')} aria-pressed={!table} onClick={() => show(false)}><Icon n="grid" /></button></div></div>
    {table ? <Channels list={rows} view={cv} setView={setCv} /> : groups.length ? groups.map(g => <section key={g.kind + g.name} className="part" data-off={g.kind === 'ngung' || undefined} aria-label={nameOf(g)}><div className="part-head"><h2>{nameOf(g)}</h2><p className="source-note">{tr`${fmt(g.ids.length)} kênh`}{g.kind === 'ngung' && `. ${tr('App không đọc video mới và không báo tin của các kênh này.')}`}{g.kind === 'chua' && `. ${tr('Lưu kênh vào một ngách để xếp nhóm.')}`}</p></div>
      <ul className="kcards">{g.ids.flatMap(i => at.get(i) ?? []).map(x => <ChanCard key={x.channel.id} x={x} foot={foot(x)} />)}</ul></section>) : <p className="empty">{text ? tr('Không có kênh nào khớp.') : tr('App chưa đọc được kênh nào. Bấm Cập nhật để thử lại.')}</p>}
    {dial && <MarkAsk x={dial} onClose={() => setDial(null)} />}
    {why && <Dialog title={tr`Vì sao theo dõi ${why.title}`} onClose={() => setWhy(null)}><Verdict id={why.id} title={why.title} /><div className="acts"><button type="button" onClick={() => setWhy(null)}><Icon n="check" />{tr('Xong')}</button></div></Dialog>}</>
}
/** Đổi mốc view của một kênh. Video từ mốc này trở lên mới lên điểm tin và mới được báo. */
function MarkAsk({ x, onClose }: { x: Card; onClose(): void }) {
  const put = useVerdict(), [mark, setMark] = useState(x.mark)
  return <Dialog title={tr`Mốc view của ${x.channel.title}`} onClose={onClose}><p className="muted">{tr`Video từ mốc này trở lên mới lên điểm tin và được báo. Hiện có ${x.hit} trong ${x.of} video đạt ${fmt(x.mark)} view.`}</p><MarkDial mark={mark} set={setMark} />
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button type="button" className="primary" disabled={mark === x.mark} onClick={() => { void put(x.channel.id, x.channel.title, { mark }); onClose() }}><Icon n="save" />{tr('Lưu')}</button></div></Dialog>
}
interface Hinted { learn: Card[]; near: { card: Card; names: string[] }[] }
/** Kênh nên theo dõi: kênh bạn đã kết luận Học theo, và kênh có mặt trong ngách đã lưu. Không có gì thì nói cách để có. */
export function FollowHints({ quiet }: { /** Chưa có gợi ý nào thì không hiện gì. */ quiet?: boolean }) {
  const app = useApp(), [x, setX] = useState<Hinted | null>(null), [added, setAdded] = useState<Hinted>({ learn: [], near: [] })
  // Vừa bấm Theo dõi thì dòng đó ở lại với dấu đã thêm, để danh sách không nhảy chỗ dưới con trỏ.
  useEffect(() => { let live = true; void app.run(async () => { const h = await call<Hinted>('followHints'); if (!live) return; setAdded(o => ({ learn: [...o.learn, ...h.learn.filter(c => !o.learn.some(y => y.channel.id === c.channel.id))], near: [...o.near, ...h.near.filter(c => !o.near.some(y => y.card.channel.id === c.card.channel.id) && !o.learn.some(y => y.channel.id === c.card.channel.id))] })); setX(h) }); return () => { live = false } }, [app.follows, app.verdicts, app.saved])
  const line = (c: Card, why: string) => { const on = app.follows.includes(c.channel.id), { id, title, thumb, subs } = c.channel; return <li key={id}>{thumb ? <img className="ava" src={thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button type="button" className="title asbtn" title={tr('Soi kênh này')} onClick={() => app.openChannel(id)}>{title}</button><small>{subs == null ? tr('Ẩn số sub') : tr`${fmt(subs)} sub`}</small><small title={why}>{why}</small></div><button type="button" disabled={on} aria-label={tr`Theo dõi ${title}`} onClick={() => app.follow(id, title)}><Icon n={on ? 'check' : 'add'} />{on ? tr('Đang theo dõi') : tr('Theo dõi')}</button></li> }
  if (!x) return quiet ? null : <Waiting text={tr('Đang mở…')} look="dong" />; if (!added.learn.length && !added.near.length) return quiet ? null : <p className="empty">{tr('Chưa có gợi ý. Soi một kênh rồi chọn Học theo, hoặc lưu video và kênh vào một ngách, app sẽ nhắc ở đây.')}</p>
  return <div className="fhints">{added.learn.length > 0 && <section><h3>{tr('Bạn đã chọn Học theo')}</h3><ul>{added.learn.map(c => line(c, app.verdicts[c.channel.id]?.why || tr('Bạn kết luận Học theo ở trang Soi kênh')))}</ul></section>}{added.near.length > 0 && <section><h3>{tr('Có trong ngách đã lưu')}</h3><ul>{added.near.map(n => line(n.card, tr`Ngách: ${n.names.join(', ')}`))}</ul></section>}</div>
}
