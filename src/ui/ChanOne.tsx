import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { bands, bestBand, markFor } from '../core/channel.ts'
import { type Fact, facts } from '../core/chanhow.ts'
import type { Channel, Video } from '../core/types.ts'
import { ChanAi } from './ChanAi.tsx'
import { Overview, Ways } from './ChanHow.tsx'
import { ChanMap, FactList, type Lit } from './ChanMap.tsx'
import { useNote } from './ChanNote.tsx'
import { Narrow } from './ChanNumbers.tsx'
import { type AskAbout, ChanTalk } from './ChanTalk.tsx'
import { date, dateTime, fmt, Icon, Link, useAi, useApp } from './lib.tsx'
import { SaveButton } from './Marks.tsx'
import { Results } from './Results.tsx'
import { tr, trs } from '../core/lang.ts'

export interface Opened { channel: Channel; videos: Video[]; whole: boolean; seq: number }
type Tab = 'chung' | 'cach' | 'video' | 'ai'
const TABS: [Tab, string][] = [['chung', 'Tổng quan'], ['cach', 'Cách họ làm'], ['video', 'Video'], ['ai', 'Nhờ AI làm']]
/** Con mèo đã mời gì rồi thì thôi, và hai lần mời cách nhau ít nhất một lúc để khỏi làm phiền. */
const offered = new Set<string>(), REST = 40_000; let last = 0
/** Một kênh đang mở: kênh làm thế nào và bản đồ video ở trên, chi tiết trong các thẻ, cột AI ở bên phải. */
export function One({ d, versus }: { d: Opened; versus(): void }) {
  const app = useApp(), put = useNote(), { name: ai } = useAi(), { channel: c, whole } = d, list = useMemo(() => d.videos.filter(v => v.durationSec > 180), [d]), mark = app.notes[c.id]?.mark ?? markFor(c.subs), [m, setM] = useState(mark), slow = useDeferredValue(m), told = useMemo(() => facts(c, list, slow, whole), [c, list, slow, whole]), followed = app.follows.includes(c.id)
  const [tab, setTab] = useState<Tab>('chung'), [hide, setHide] = useState(true), [part, setPart] = useState<Lit | null>(null), [lit, setLit] = useState<Lit | null>(null), [aside, setAside] = useState(false), about = useRef<AskAbout | null>(null), tabs = useRef<HTMLDivElement>(null), plan = useRef<HTMLElement>(null)
  useEffect(() => setM(mark), [mark])
  const inviting = useRef(false); useEffect(() => () => { if (inviting.current) app.mew('') }, []) // sang kênh khác thì lời mời về kênh này không còn đúng
  /** Mèo hỏi ngược lại đúng lúc người dùng vừa thấy một nhóm đáng để ý. Bấm là AI đọc video cao nhất của nhóm đó. */
  const wonder = (key: string, l: Video[], text: string) => {
    const top = [...l].sort((a, b) => (b.views ?? -1) - (a.views ?? -1))[0], k = `${c.id}:${key}`; if (!ai || !top || offered.has(k) || Date.now() - last < REST) return; offered.add(k); last = Date.now(); inviting.current = true
    app.mew(text, { icon: 'ai', text: tr('Đọc thử xem'), run: () => { setAside(true); about.current?.(top, tr('Video 1 mở đầu, dẫn chuyện và giữ người xem ra sao? Khác gì các video còn lại?')) } })
  }
  const settle = (v: number) => {
    if (v === mark) return; void put(c.id, { mark: v }); const b = bestBand(bands(list, v)); if (!b) return
    wonder(`moc:${b.from}`, list.filter(x => b.ids.includes(x.id)), b.to === null ? tr`Ở mốc ${fmt(v)} view, video trên ${b.from} phút chạm mốc nhiều nhất. Để AI đọc video cao nhất xem họ kể thế nào nhé?` : tr`Ở mốc ${fmt(v)} view, video ${b.from} đến ${b.to} phút chạm mốc nhiều nhất. Để AI đọc video cao nhất xem họ kể thế nào nhé?`)
  }
  const show = (name: string, ids: string[]) => {
    setPart({ name, ids }); setTab('video'); requestAnimationFrame(() => tabs.current?.scrollIntoView({ block: 'start' })); const l = list.filter(v => ids.includes(v.id)), hit = l.filter(v => (v.views ?? 0) >= mark).length
    if (l.length > 2 && hit) wonder(`nhom:${name}`, l, tr`Nhóm "${name}" có ${hit} video chạm mốc. Để AI đọc video cao nhất xem họ kể khác gì nhé?`)
  }
  const light = (f: Fact | null) => { setLit(f && { name: f.say, ids: f.ids }); if (f) plan.current?.scrollIntoView({ block: 'nearest' }) }, x = { c, list, whole, mark, show }, rows = useMemo(() => (part ? d.videos.filter(v => part.ids.includes(v.id)) : hide ? list : d.videos).map(video => ({ country: '', video, channel: c })), [d, part, hide])
  return <div className="kdesk"><div className="kleft"><section className="profile">{c.thumb ? <img src={c.thumb} alt="" /> : <span className="noimg" />}<div><h2><Link href={`https://www.youtube.com/channel/${c.id}`}>{c.title}</Link></h2><p className="muted">{[c.handle, tr`tạo ngày ${date(c.createdAt)}`].filter(Boolean).join(', ')}</p>
        <dl><div><dd>{c.subs == null ? tr('Ẩn') : fmt(c.subs)}</dd><dt>{tr('sub')}</dt></div><div><dd>{fmt(c.totalViews)}</dd><dt>{tr('tổng view')}</dt></div><div><dd>{fmt(c.videoCount)}</dd><dt>{tr('video')}</dt></div></dl></div>
      <div className="headacts"><button type="button" className="soft" aria-pressed={followed} onClick={() => app.follow(c.id, c.title)}><Icon n={followed ? 'check' : 'theodoi'} />{followed ? tr('Đang theo dõi') : tr('Theo dõi kênh')}</button><SaveButton kind="channel" id={c.id} title={c.title} text={tr('Lưu kênh')} className="soft" /><button type="button" className="soft" onClick={versus}><Icon n="doi" />{tr('So với kênh khác')}</button><button type="button" className="primary kcall" onClick={() => setAside(true)}><Icon n="ai" />{tr('Hỏi AI về kênh')}</button></div></section>
    {list.length ? <><section ref={plan} className="kpane khow" aria-label={tr('Kênh này làm thế nào')}><h3>{tr('Kênh này làm thế nào')}</h3><FactList list={told} lit={lit} light={light} /><ChanMap c={c} list={list} mark={mark} m={m} set={setM} settle={settle} lit={lit} clear={() => setLit(null)} show={show} /></section>
      <div ref={tabs} className="tabs ktabs" role="group" aria-label={tr('Phần xem')}>{TABS.map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{k === 'video' ? tr`Video (${fmt(list.length)})` : trs(n)}</button>)}</div>
      {tab === 'chung' ? <Overview {...x} /> : tab === 'cach' ? <Ways {...x} /> : tab === 'ai' ? <ChanAi c={c} list={list} /> : <>{part ? <Narrow name={part.name} n={rows.length} clear={() => setPart(null)} /> : <div className="bar"><label className="inline"><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} />{tr('Ẩn video từ 3 phút trở xuống')}</label></div>}<Results key={part ? part.name : 'het'} hideCountry rows={rows} /></>}
      <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu') : tr('Số liệu từ YouTube')}, lấy lúc ${dateTime(c.fetchedAt)}.`} {whole ? tr`App đã đọc hết ${fmt(d.videos.length)} video của kênh.` : tr`App đọc ${fmt(d.videos.length)} video gần nhất của kênh.`}</p></> : <p className="empty">{tr('Kênh này chưa có video dài nào trong phần app đọc được.')}</p>}</div>
    {list.length > 0 && <ChanTalk c={c} list={list} part={tab} told={told} light={light} open={aside} close={() => setAside(false)} about={about} />}</div>
}
