import { type FormEvent, useEffect, useRef, useState } from 'react'
import { type Aim, AIM_MAX, AIMS, type Job, type WeekDay } from '../core/today.ts'
import type { Brief } from '../core/follow.ts'
import type { Subject } from '../core/todayai.ts'
import { PAID } from '../core/prefs.ts'
import type { Fresh, Recent } from '../core/types.ts'
import { AskButton, AskState } from './Asking.tsx'
import { type Boot, call, dateTime, Dialog, fmt, Icon, type IconName, Switch, useAi, useApp } from './lib.tsx'
import { wordsOf } from './Recent.tsx'
import { Blank } from './Split.tsx'
import { useDay, useKeep, useSends } from './TodayAi.tsx'
import { locale, tr } from '../core/lang.ts'

type Half = { id: number; title: string; done: number; of: number }
/** Phần của riêng người dùng ở trang Dành cho bạn, do lệnh today trả về. */
export interface Board { news: Fresh[]; /** Điểm tin của các kênh theo dõi, tối đa 12 video chạm mốc trong tổng số all. */ told: Brief & { all: number }; draft: Half | null; idea: { id: number; title: string } | null; recent: Recent | null; jobs: (Job & { done: boolean })[]; got: number; week: WeekDay[]; chain: { days: number; today: boolean; rest: number }; topic: Subject | null; /** Chủ đề hôm nay đã nằm trong Ý tưởng video. */ kept: boolean }

/** Ô hỏi ở đầu trang. Câu trả lời mở ra hộp riêng cho thoáng. */
export function AskBar({ onAsk }: { onAsk(text: string): void }) {
  const app = useApp(), { name, want } = useAi(), sends = useSends(), [text, setText] = useState(''), send = (e: FormEvent) => { e.preventDefault(); if (!name) return app.go('caidat', 'key', want); if (text.trim()) { onAsk(text.trim()); setText('') } }
  return <div className="askrow"><form className="askbar" onSubmit={send}><Icon n="ai" /><input value={text} maxLength={500} aria-label={tr('Hỏi AI')} placeholder={tr('Hỏi AI: hôm nay nên làm video gì?')} title={sends} onChange={e => setText(e.target.value)} /><button className="primary" disabled={!!name && !text.trim()} title={name ? sends : undefined}><Icon n={name ? 'gui' : 'chiakhoa'} />{name ? tr('Hỏi') : tr('Thêm key')}</button></form>
    {name && <div className="chips">{[tr('Chủ đề nào dễ cho người mới?'), tr('Từ nào đang lên hợp kênh tôi?')].map(t => <button type="button" key={t} onClick={() => onAsk(t)}>{t}</button>)}</div>}</div>
}
// Mỗi lần mở app chỉ tự hỏi một lần cho mỗi nước, hỏng thì để người dùng bấm lại.
const tried = new Set<string>()
/** Một chủ đề cho hôm nay. AI miễn phí thì tự chọn khi mở trang, AI tính tiền thì đợi người dùng bấm. */
export function TopicCard({ board, country, on, saved }: { board: Board; country: string; on: boolean; saved(): void }) {
  const app = useApp(), { name, who } = useAi(), a = useDay<Subject>('chude', `chude:${country}`), sends = useSends(), k = useKeep(saved), t = a.shown ?? (a.busy ? null : board.topic), run = (again = false) => void a.ask({ x: { country }, again }), kept = !!t && (k.has(t) || board.kept && board.topic?.title === t.title), day = `${country}|${new Date().toDateString()}|${app.boot.prefs.lang}`
  useEffect(() => { if (!on || !who || PAID[who] || board.topic || a.busy || a.got || tried.has(day)) return; tried.add(day); run() }, [on, who, day])
  return <section className="tile topic-day" aria-label={tr('Chủ đề hôm nay')} aria-busy={a.busy}><h2><Icon n="ai" />{tr('Chủ đề hôm nay')}</h2>
    {t ? <><h3 className={a.busy && !t.why ? 'typing' : undefined}>{t.title}</h3>{t.why && <p className={a.busy && !t.angle ? 'typing' : undefined}>{t.why}</p>}{t.angle && <p className={`soft-text${a.busy ? ' typing' : ''}`}><b>{tr('Góc kể:')}</b> {t.angle}</p>}</>
      : a.busy ? <Blank n={2} two /> : !a.error && <p className="soft-text">{name ? tr`${name} đọc phần Về bạn và các từ đang lên, rồi chọn một chủ đề hợp kênh bạn.` : tr('Mỗi ngày AI chọn sẵn một chủ đề hợp kênh bạn, kèm lý do và góc kể.')}</p>}
    <AskState a={a} sent={tr('Đã gửi từ đang lên và phần Về bạn')} now={tr('Đang viết chủ đề cho bạn…')} />
    <div className="acts">{t && <><button type="button" className="primary" disabled={a.busy} onClick={() => k.write(t)}><Icon n="sua" />{tr('Viết kịch bản')}</button>{t.keyword && <button type="button" disabled={a.busy} title={tr`Tìm trên YouTube: ${t.keyword}`} onClick={() => app.fillSearch(t.keyword, country)}><Icon n="tim" />{tr('Tìm video')}</button>}<button type="button" disabled={a.busy || kept} className={kept ? 'kept' : undefined} onClick={() => void k.keep(t)}><Icon n={kept ? 'check' : 'ytuong'} />{kept ? tr('Đã lưu') : tr('Lưu ý tưởng')}</button></>}
      <AskButton text={t ? tr('Ý khác') : tr('Chọn chủ đề')} main={!t} off={a.busy} sends={sends} run={() => run(!!t)} />{!app.boot.prefs.me.about.trim() && <button type="button" className="ghost" onClick={() => app.go('caidat', 'veban')}><Icon n="toi" />{tr('Kể về kênh của bạn để AI chọn sát hơn')}</button>}</div></section>
}

const ICON: Record<Job['kind'], IconName> = { moi: 'moi', viet: 'sua', batdau: 'kichban', quet: 'tim', ytuong: 'ytuong', theo: 'theodoi', luu: 'luu', duyet: 'tukhoa' }
const jobText = (t: Job) => t.kind === 'moi' ? tr`Xem ${t.n} video mới` : t.kind === 'viet' ? tr`Viết tiếp “${t.title}”` : t.kind === 'batdau' ? tr`Bắt đầu viết “${t.title}”` : { quet: tr('Quét một từ khóa'), ytuong: tr('Lưu một ý tưởng mới'), theo: tr('Theo dõi một kênh cùng ngách'), luu: tr('Lưu ngách đầu tiên'), duyet: tr('Duyệt một ngách đáng xem') }[t.kind]
/** Ba việc nhỏ cho hôm nay. Làm xong ở đâu trong app cũng tự được đánh dấu. */
export function JobsCard({ board }: { board: Board }) {
  const app = useApp(), done = board.jobs.filter(t => t.done).length, all = done === board.jobs.length, was = useRef(done), [party, setParty] = useState(0)
  useEffect(() => { const more = done > was.current; was.current = done; if (!more) return; app.mew(all ? tr('Xong hết việc hôm nay! Nghỉ tay thôi bạn ơi.') : tr('Xong một việc, giỏi ghê!')); if (all) setParty(n => n + 1) }, [done])
  const run = (t: Job) => t.kind === 'moi' ? t.where ? app.openNiche(t.where) : app.go('theodoi') : t.kind === 'viet' || t.kind === 'batdau' ? app.write(t.id) : app.go(({ quet: 'tim', ytuong: 'ytuong', theo: 'kho', luu: 'tim', duyet: 'tukhoa' } as const)[t.kind])
  return <section className="tile" aria-label={tr('Việc hôm nay')}><h2><Icon n="check" />{tr('Việc hôm nay')}<span>{tr`${done} trong ${board.jobs.length}`}</span></h2>
    <ul className="jobs">{board.jobs.map((t, i) => <li key={i} className={t.done ? 'did-it' : undefined}><button type="button" aria-label={t.done ? tr`Đã xong: ${jobText(t)}` : undefined} title={jobText(t)} onClick={() => run(t)}><i aria-hidden="true">{t.done && <Icon n="check" />}</i><span>{jobText(t)}</span><Icon n={ICON[t.kind]} /></button></li>)}</ul>{all && <p className="soft-text">{tr('Xong hết rồi, mai có việc mới.')}</p>}{party > 0 && <Burst key={party} />}</section>
}
/** Pháo hoa nhỏ trong thẻ khi đạt được việc gì đó. Tắt hiệu ứng thì không có. */
const Burst = () => <div className="burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
const Ring = ({ part }: { part: number }) => <svg className="aimring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" /><circle cx="22" cy="22" r="18" pathLength={100} strokeDasharray={`${Math.min(1, part) * 100} 100`} /></svg>
/** Mục tiêu và các ngày đã làm trong tuần. */
export function WeekCard({ board }: { board: Board }) {
  const app = useApp(), aim = app.boot.prefs.aim, hit = aim.n > 0 && board.got >= aim.n, was = useRef(hit), [editing, setEditing] = useState(false), [party, setParty] = useState(0), { days, rest, today } = board.chain
  useEffect(() => { const now = hit && !was.current; was.current = hit; if (now) { setParty(n => n + 1); app.mew(tr('Đạt mục tiêu tuần này rồi, xuất sắc!')) } }, [hit])
  return <section className="tile" aria-label={tr('Tuần này')}><h2><Icon n="co" />{tr('Tuần này')}<button type="button" className="only ghost" aria-label={tr('Đặt mục tiêu tuần')} title={tr('Đặt mục tiêu tuần')} onClick={() => setEditing(true)}><Icon n="caidat" /></button></h2>
    {aim.n > 0 ? <div className="aim"><Ring part={board.got / aim.n} /><div><b>{tr`${board.got} trong ${aim.n}`}</b><p>{hit ? tr('Đạt mục tiêu rồi!') : tr(AIMS[aim.what])}</p></div></div> : <div className="aim"><p className="soft-text">{tr('Đặt một mục tiêu nhỏ, ví dụ 2 kịch bản mỗi tuần.')}</p><button type="button" onClick={() => setEditing(true)}><Icon n="co" />{tr('Đặt mục tiêu')}</button></div>}
    {aim.chain && <><ol className="week">{board.week.map(d => <li key={d.day} data-on={d.on || undefined} data-today={d.today || undefined} data-later={d.later || undefined} title={d.on ? tr('Có làm') : d.later ? undefined : tr('Nghỉ')}><i>{d.on && <Icon n="check" />}</i><small>{new Date(d.at).toLocaleDateString(locale(), { weekday: 'narrow' })}</small><span className="sr">{d.on ? tr('Có làm') : ''}</span></li>)}</ol>
      <p className="soft-text">{!days ? tr('Làm một việc bất kỳ cho kênh để bắt đầu chuỗi ngày.') : today ? tr`Chuỗi ${days} ngày làm kênh.` : rest > 0 ? tr`Chuỗi ${days} ngày, còn nghỉ được ${rest} ngày.` : tr`Chuỗi ${days} ngày, hôm nay làm một việc để giữ.`}</p></>}
    {party > 0 && <Burst key={party} />}{editing && <AimDialog onClose={() => setEditing(false)} />}</section>
}
function AimDialog({ onClose }: { onClose(): void }) {
  const app = useApp(), [a, setA] = useState<Aim>(app.boot.prefs.aim.n ? app.boot.prefs.aim : { ...app.boot.prefs.aim, n: 2 })
  const save = (aim: Aim) => void app.run(() => call<Boot>('setPrefs', { aim })).then(b => { if (b) { app.setBoot(b); app.reload(true); onClose() } })
  return <Dialog title={tr('Mục tiêu tuần')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); save(a) }}><div className="join wide"><label>{tr('Việc cần đếm')}<select value={a.what} onChange={e => setA({ ...a, what: e.target.value as Aim['what'] })}>{Object.entries(AIMS).map(([k, t]) => <option key={k} value={k}>{tr(t)}</option>)}</select></label>
      <label>{tr('Mỗi tuần')}<select value={a.n} onChange={e => setA({ ...a, n: +e.target.value })}>{Array.from({ length: AIM_MAX }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label></div>
    <Switch on={a.chain} set={chain => setA({ ...a, chain })}><span>{tr('Hiện chuỗi ngày làm kênh')}<small>{tr('Nghỉ tối đa hai ngày liền thì chuỗi vẫn còn.')}</small></span></Switch>
    <div className="acts">{app.boot.prefs.aim.n > 0 && <button type="button" className="ghost" onClick={() => save({ ...a, n: 0 })}><Icon n="del" />{tr('Bỏ mục tiêu')}</button>}<span className="grow" /><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary"><Icon n="check" />{tr('Lưu')}</button></div></form></Dialog>
}
/** Mở lại đúng chỗ đang làm dở. Không có gì dở thì không chiếm chỗ. */
export function Resume({ board }: { board: Board }) {
  const app = useApp(), { draft: d, idea, recent: q } = board; if (!d && !idea && !q) return null
  const card = (icon: IconName, name: string, title: string, note: string, run: () => void) => <li><button type="button" title={title} onClick={run}><Icon n={icon} /><span><small>{name}</small><b>{title}</b><small>{note}</small></span><Icon n="right" /></button></li>
  return <section className="part" aria-label={tr('Làm tiếp')}><div className="part-head"><h2>{tr('Làm tiếp')}</h2></div><ul className="resume">
    {d && card('sua', tr('Viết tiếp kịch bản'), d.title, d.of ? tr`Xong ${d.done} trong ${d.of} đoạn` : tr('Đang ở phần mở đầu'), () => app.write(d.id))}{q && card('lichsu', tr('Xem lại lần quét gần nhất'), wordsOf(q.query) || tr('Mọi chủ đề'), dateTime(q.at), () => app.openQuery(q.query, true))}{idea && card('ytuong', tr('Ý tưởng chưa viết'), idea.title, tr('Bấm để bắt đầu kịch bản'), () => app.write(idea.id))}</ul></section>
}
/** Câu tóm tắt dưới lời chào: có gì mới ở chỗ của người dùng. */
export function newsLine(news: Fresh[]): string {
  const follow = news.find(f => !f.niche)?.count ?? 0, mine = news.filter(f => f.niche).reduce((n, f) => n + f.count, 0)
  return follow && mine ? tr`Có ${fmt(follow)} video mới ở kênh theo dõi và ${fmt(mine)} ở ngách đã lưu.` : follow ? tr`Có ${fmt(follow)} video mới ở kênh theo dõi.` : mine ? tr`Có ${fmt(mine)} video mới ở ngách đã lưu.` : tr('Xu hướng mới, không cần tìm.')
}
