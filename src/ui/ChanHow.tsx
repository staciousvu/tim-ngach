import { useMemo, useState } from 'react'
import { calendar, type Find, series, titles, topics } from '../core/channel.ts'
import { ANY } from '../core/places.ts'
import type { Channel, Row, Video } from '../core/types.ts'
import { useBasket } from './Basket.tsx'
import { FoundCard } from './ChanCards.tsx'
import { agoText, type Show } from './ChanNumbers.tsx'
import { call, date, dur, fmt, Icon, useApp } from './lib.tsx'
import { NicheDialog } from './NicheDialog.tsx'
import { Waiting } from './Waiting.tsx'
import { lang, tr } from '../core/lang.ts'

const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
interface Part { c: Channel; list: Video[]; whole: boolean; mark: number; show: Show }
/** Tab Tổng quan: lịch đăng và việc làm tiếp với chủ đề của kênh. */
export function Overview(x: Part) {
  const { list, whole, show } = x, k = useMemo(() => calendar(list, Date.now(), whole), [list, whole]), most = <T extends { of: number }>(x: T | undefined) => x && x.of >= list.length / 4 ? x : null, day = most(k.days[0]), hour = most(k.hours[0]), last = list[0]
  return <div className="kover"><section className="kpane" aria-label={tr('Lịch đăng')}><h3>{tr('Lịch đăng 12 tuần qua')}</h3>
      <div className="kcal"><div aria-hidden="true">{[1, 2, 3, 4, 5, 6, 0].map(d => <span key={d}>{lang() === 'en' ? tr(DAYS[d]!).slice(0, 3) : d ? `T${d + 1}` : 'CN'}</span>)}</div>{k.weeks.map(w => <div key={w[0]!.day}>{w.map(d => { const say = d.state === 'chuatoi' ? '' : d.state === 'chuadoc' ? tr`${date(d.day)}: app chưa đọc tới` : d.ids.length ? tr`${date(d.day)}: ${d.ids.length} video` : tr`${date(d.day)}: không đăng`; return d.ids.length ? <button key={d.day} type="button" title={say} aria-label={say} onClick={() => show(date(d.day), d.ids)}>{d.ids.length}</button> : <i key={d.day} data-state={d.state || undefined} title={say || undefined} /> })}</div>)}</div>
      <dl className="kfacts"><div><dt>{tr('28 ngày qua')}</dt><dd>{tr`${k.month} video`}</dd></div><div><dt>{tr('Đăng gần nhất')}</dt><dd>{last ? agoText(last.publishedAt) : ''}</dd></div><div><dt>{tr('Hay đăng vào')}</dt><dd>{day ? tr(DAYS[day.day]!) : tr('Không cố định')}{day && <small>{tr`${day.of}/${list.length} video`}</small>}</dd></div><div><dt>{tr('Khung giờ')}</dt><dd>{hour ? tr`${hour.from} đến ${hour.from + 3} giờ` : tr('Không cố định')}{hour && <small>{tr`${hour.of}/${list.length} video`}</small>}</dd></div></dl>
      <p className="source-note">{tr`Giờ tính theo máy của bạn, đếm trên ${fmt(list.length)} video dài app đã đọc.`}</p></section>
    <Onward {...x} /></div>
}
/** Đem chủ đề của kênh đi tiếp: tạo ngách, tìm kênh giống vậy, xem ở nước khác. */
function Onward({ c, list }: Part) {
  const app = useApp(), b = useBasket(), words = useMemo(() => topics(list), [list]), [text, setText] = useState(words[0] ?? ''), [naming, setNaming] = useState(false), [kin, setKin] = useState<{ word: string; list: Find[] | null; error: string } | null>(null), t = text.trim(), held = b.has(t)
  const look = async () => { const word = t; setKin({ word, list: null, error: '' }); try { const l = await call<Find[]>('chanKin', [word], c.id, ANY); setKin(k => k?.word === word ? { word, list: l, error: '' } : k) } catch (e) { setKin(k => k?.word === word ? { word, list: [], error: (e as Error).message } : k) } }
  return <><section className="kpane" aria-label={tr('Đi tiếp với chủ đề của kênh')}><h3>{tr('Đi tiếp với chủ đề của kênh')}</h3><p className="muted">{words.length ? tr('Các cụm kênh này dùng đi dùng lại. Chọn một cụm hoặc tự sửa.') : tr('Kênh này không có cụm chữ nào lặp lại. Tự gõ chủ đề của kênh.')}</p>
    {words.length > 0 && <div className="chips">{words.map(w => <button key={w} type="button" aria-pressed={w === t} onClick={() => setText(w)}>{w}</button>)}</div>}
    <input aria-label={tr('Chủ đề của kênh')} value={text} maxLength={100} placeholder={tr('Ví dụ: các đế chế sụp đổ')} onChange={e => setText(e.target.value)} />
    <div className="konward"><button type="button" className="primary" disabled={!t} onClick={() => setNaming(true)}><Icon n="luu" />{tr('Biến kênh thành ngách')}</button><button type="button" disabled={!t || kin?.list === null} title={tr('Dùng lượt tìm của YouTube')} onClick={() => void look()}><Icon n="kenh" />{tr('Tìm kênh giống vậy')}</button><button type="button" disabled={!t} onClick={() => app.lands(t)}><Icon n="nuoc" />{tr('So các nước')}</button><button type="button" disabled={!t} onClick={() => app.topic(t)}><Icon n="doben" />{tr('Xem độ bền')}</button><button type="button" disabled={!t || held} onClick={e => b.add([{ text: t, country: '' }], e.currentTarget)}><Icon n={held ? 'check' : 'ro'} />{held ? tr('Đã ở trong rổ') : tr('Bỏ vào rổ')}</button></div>
    {naming && <NicheDialog name={t} words={[...new Set([t, ...words])]} country="" channel={{ id: c.id, title: c.title }} onClose={() => setNaming(false)} />}</section>
    {kin && <section className="kpane kkin" aria-live="polite" aria-label={tr('Tìm kênh giống vậy')}>{kin.list === null ? <Waiting text={tr`Đang tìm kênh làm về "${kin.word}"…`} look="dong" /> : kin.error ? <p className="warn" role="alert">{kin.error}</p> : kin.list.length ? <><h4>{tr`${kin.list.length} kênh khác có video về "${kin.word}"`}</h4><ul className="kcards">{kin.list.map(f => <FoundCard key={f.channel.id} f={f} text={tr`${f.hits.length} video cùng chủ đề`} />)}</ul></> : <p className="muted">{tr`Chưa thấy kênh nào khác làm về "${kin.word}". Thử cụm ngắn hơn.`}</p>}</section>}</>
}
/** Tab Cách họ làm: các loạt video, kiểu tiêu đề, tường ảnh bìa. */
export function Ways({ c, list, mark, show }: Part) {
  const app = useApp(), b = useBasket(), runs = useMemo(() => series(list, mark), [list, mark]), { styles, words } = useMemo(() => titles(list, mark), [list, mark]), [max, setMax] = useState(12), rows = useMemo(() => [...list].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).map((video): Row => ({ country: '', video, channel: c })), [list, c])
  return <><section className="kpane" aria-label={tr('Các loạt video')}><h3>{tr('Các loạt video')}</h3>{runs.length ? <ul className="kseries">{runs.map(s => <li key={s.name}>{s.top.thumb ? <img src={s.top.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<div><b>{s.name}</b><p>{tr`${s.of} video, ${s.hit} chạm mốc`}</p><small>{tr`Cao nhất ${fmt(s.top.views)} view: ${s.top.title}`}</small></div><button type="button" onClick={() => show(s.name, s.ids)}><Icon n="list" />{tr('Xem loạt này')}</button></li>)}</ul> : <p className="muted">{tr('Không thấy loạt nào: tên các video không có phần nào lặp lại từ ba lần trở lên.')}</p>}</section>
    <section className="kpane" aria-label={tr('Kiểu tiêu đề')}><h3>{tr('Kiểu tiêu đề')}</h3><div className="kstyles">{styles.map(s => <button key={s.key} type="button" disabled={!s.of} title={tr('Xem các video này')} onClick={() => show(tr(s.label), s.ids)}><b>{s.of}</b><span>{tr(s.label)}</span><small>{tr`${s.hit} chạm mốc`}</small></button>)}</div>
      {words.length > 0 && <><h4>{tr('Cụm chữ kênh dùng đi dùng lại')}</h4><ul className="kwords">{words.map(w => { const on = b.has(w.text); return <li key={w.text}><button type="button" title={tr('Xem các video này')} onClick={() => show(w.text, w.ids)}><b>{w.text}</b><small>{tr`${w.of} video, ${w.hit} chạm mốc`}</small></button><button type="button" className="only ghost" aria-label={on ? tr`Bỏ ${w.text} ra khỏi rổ` : tr`Bỏ ${w.text} vào rổ`} title={on ? tr('Bỏ ra khỏi rổ') : tr('Bỏ vào rổ')} onClick={e => on ? b.drop(w.text) : b.add([{ text: w.text, country: '' }], e.currentTarget)}><Icon n={on ? 'check' : 'ro'} /></button></li> })}</ul></>}</section>
    <section className="kpane" aria-label={tr('Tường ảnh bìa')}><h3>{tr('Tường ảnh bìa')}</h3><p className="muted">{tr('Nhiều view nhất đứng trước. Nhìn một lượt để thấy màu, chữ và bố cục họ hay dùng.')}</p><ul className="kwall">{rows.slice(0, max).map(r => <li key={r.video.id}><button type="button" aria-label={tr`Xem ảnh bìa: ${r.video.title}`} title={r.video.title} onClick={() => app.cover(r, rows)}>{r.video.thumb ? <img src={r.video.big ?? r.video.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<span>{tr`${fmt(r.video.views)} view`}<small>{dur(r.video.durationSec)}</small></span></button></li>)}</ul>
      {rows.length > max && <button type="button" className="more" onClick={() => setMax(max + 24)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(24, rows.length - max))} ảnh`}</button>}</section></>
}
