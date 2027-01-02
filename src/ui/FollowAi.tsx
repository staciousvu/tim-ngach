import { useEffect, useRef, useState } from 'react'
import { DECIDE, type Duel, type FollowAnswer, type FollowJob, followKey, type Gist, type Roundup, SPANS } from '../core/followai.ts'
import type { Row, Video } from '../core/types.ts'
import { AskButton, AskState, type How, useAsking } from './Asking.tsx'
import { call, dur, Dialog, Icon, useAi, useApp } from './lib.tsx'
import { PullState, usePull } from './Pull.tsx'
import { Blank } from './Split.tsx'
import { useKeep } from './TodayAi.tsx'
import { tr } from '../core/lang.ts'

interface Ask { job: FollowJob; videos: string[]; again?: boolean }
const WAY: How<Ask> = { memo: 'theodoi', long: 1800, key: x => followKey(x.job, x.videos), cmd: 'followAsk', args: x => [x.job, x.videos, x.again === true] }
interface Work { scripts: string[]; said: Record<string, { at: number; got: FollowAnswer }> }
/** Việc đang mở. rows: các video được chọn từ trong đó, picked: những video chọn sẵn. */
export interface Asking { job: FollowJob; rows: Row[]; picked: string[] }
const TITLE: Record<FollowJob, string> = { tom: 'Tóm tắt và có nên làm', tin: 'Bản tin video mới', so: 'So hai kênh cùng đề tài' }
const Thumb = ({ v }: { v: Video }) => v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg" />
/** Nhờ AI đọc lời nói của video vừa chọn. Bấm một video là đọc luôn, việc cần nhiều video thì chọn rồi bấm nút. */
export function FollowAsk({ x, done, topic, onClose }: { x: Asking; /** Đánh dấu đã xử lý. */ done(ids: string[]): void; topic(r: Row): void; onClose(): void }) {
  const app = useApp(), { name: who } = useAi(), a = useAsking<Ask, FollowAnswer>(`theodoi:${x.job}`, WAY), pull = usePull(), turn = useRef(0), [least, most] = SPANS[x.job], [on, setOn] = useState(x.picked), [work, setWork] = useState<Work | null>(null), [deep, setDeep] = useState<Row | null>(null)
  const chosen = on.flatMap(id => x.rows.find(r => r.video.id === id) ?? []), ids = on, key = followKey(x.job, ids), order = [...chosen].sort((p, q) => p.video.id < q.video.id ? -1 : 1), ok = on.length >= least && on.length <= most && (x.job !== 'so' || new Set(chosen.map(r => r.video.channelId)).size === 2)
  const asked = !!a.x && followKey(x.job, a.x.videos) === key, busy = !!pull.prep || (a.busy && asked), shown = (asked ? a.shown : null) ?? work?.said[key]?.got ?? null, label = { tom: tr('Tóm tắt'), tin: tr('Viết bản tin'), so: tr('So hai video') }[x.job]
  const read = () => app.run(async () => setWork(await call<Work>('followWork', x.rows.map(r => r.video.id))))
  const run = async (again = false) => { const t = ++turn.current, videos = order.map(r => r.video); if (!await pull.get(videos) || t !== turn.current) return; void read(); await a.ask({ job: x.job, videos: videos.map(v => v.id), again }) }
  useEffect(() => { void read(); return () => { turn.current++ } }, [app.changed]); useEffect(() => { turn.current++; pull.clear() }, [key])
  // Tóm tắt một video thì bấm nút là đã muốn hỏi, không bắt bấm thêm lần nữa.
  useEffect(() => { if (x.job === 'tom' && who && work && !shown && !busy && !asked && !pull.lack.length && !pull.bad) void run() }, [!work, who])
  const flip = (id: string) => setOn(l => l.includes(id) ? l.filter(i => i !== id) : [...l, id].slice(-most))
  if (deep) return <FollowAsk key={deep.video.id} x={{ job: 'tom', rows: [deep], picked: [deep.video.id] }} done={done} topic={topic} onClose={() => setDeep(null)} />
  return <Dialog title={tr(TITLE[x.job])} big onClose={onClose}><div className="aibox fask">
    {x.job === 'tom' ? <div className="fone"><Thumb v={order[0]!.video} /><div><b>{order[0]!.video.title}</b><small>{order[0]!.video.channelTitle}</small></div></div>
      : <details className="fpick" open={!shown && !busy}><summary>{x.job === 'so' ? tr`Chọn 2 video của hai kênh khác nhau (${on.length}/2)` : tr`Chọn ${least} đến ${most} video (${on.length}/${most})`}</summary><ul>{x.rows.map(({ video: v }) => <li key={v.id}><label><input type="checkbox" checked={on.includes(v.id)} disabled={busy} onChange={() => flip(v.id)} /><Thumb v={v} /><span><b>{v.title}</b><small>{v.channelTitle}, {dur(v.durationSec)}{work?.scripts.includes(v.id) && <em><Icon n="check" />{tr('Có kịch bản')}</em>}</small></span></label></li>)}</ul></details>}
    <PullState p={pull} videos={order.map(r => r.video)} label={label} again={() => void run()} />
    {asked && <AskState a={a} sent={tr`Đã gửi lời của ${ids.length} video cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang viết…`} />}
    <div className="aibox-body" aria-busy={busy}>{shown ? x.job === 'tom' ? <One g={shown as Gist} busy={busy} /> : x.job === 'tin' ? <News n={shown as Roundup} rows={order} busy={busy} open={setDeep} /> : <Two d={shown as Duel} rows={order} busy={busy} /> : busy ? <Blank n={5} two />
      : <p className="muted">{x.job === 'so' ? tr('AI đọc lời của hai video rồi chỉ ra mỗi bên kể khác nhau chỗ nào và cả hai bỏ trống điều gì.') : x.job === 'tin' ? tr('AI đọc các video bạn chọn rồi viết một trang tin ngắn, khỏi phải xem từng cái.') : tr('AI đọc lời nói trong video, tóm lại rồi nói có nên làm đề tài này không.')}</p>}</div>
    <div className="acts">{x.job === 'tom' && <><button type="button" onClick={() => { done(on); onClose() }}><Icon n="check" />{tr('Đánh dấu đã xử lý')}</button><button type="button" onClick={() => topic(order[0]!)}><Icon n="doben" />{tr('Kiểm tra đề tài')}</button></>}<span className="grow" /><AskButton main={!shown} leave={onClose} text={shown ? tr('Làm lại') : label} off={!ok || busy} sends={tr`Gửi lời nói của các video và phần Về bạn cho ${who ?? 'AI'}, không gửi tên và số liệu.`} run={() => void run(!!shown)} /><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button></div></div></Dialog>
}
/** Một video nên làm, đi tiếp được ngay. */
function Idea({ title, why, angle, busy }: { title: string; why?: string; angle?: string; busy: boolean }) {
  const app = useApp(), k = useKeep(), p = { title, why: why ?? '', angle, keyword: '' }; if (!title) return null
  return <li><div><b className={busy && !angle && !why ? 'typing' : undefined}>{title}</b>{(angle || why) && <p className={busy ? 'typing' : undefined}>{angle || why}</p>}</div><div className="rowacts"><button type="button" disabled={busy || k.has(p)} onClick={() => void k.keep(p)}><Icon n={k.has(p) ? 'check' : 'ytuong'} />{k.has(p) ? tr('Đã lưu') : tr('Lưu ý tưởng')}</button><button type="button" disabled={busy} onClick={() => k.write(p)}><Icon n="sua" />{tr('Viết kịch bản')}</button><button type="button" className="only ghost" disabled={busy} aria-label={tr`Thử ảnh bìa cho ${title}`} title={tr('Thử ảnh bìa')} onClick={() => app.tryThumb(title)}><Icon n="thuanh" /></button></div></li>
}
function One({ g, busy }: { g: Gist; busy: boolean }) {
  return <><p className={`lead${busy && !g.points.length ? ' typing' : ''}`}>{g.say}</p>{g.points.length > 0 && <ul className="fpoints">{g.points.map((p, i) => <li key={i} className={busy && !g.lean && i === g.points.length - 1 ? 'typing' : undefined}>{p}</li>)}</ul>}
    {g.lean && <div className="fwhether" data-lean={g.lean}><b><Icon n={g.lean === 'nen' ? 'check' : g.lean === 'can' ? 'canhbao' : 'clear'} />{tr(DECIDE[g.lean])}</b><p className={busy && !g.title ? 'typing' : undefined}>{g.why}</p></div>}
    {g.title && <><h3>{tr('Nếu làm thì làm video này')}</h3><ul className="aideas"><Idea title={g.title} why={g.why} angle={g.angle} busy={busy} /></ul></>}</>
}
function News({ n, rows, busy, open }: { n: Roundup; rows: Row[]; busy: boolean; open(r: Row): void }) {
  return <><p className={`lead${busy && !n.videos.length ? ' typing' : ''}`}>{n.say}</p><ul className="fnewsrow">{n.videos.map((x, i) => { const r = rows[x.n - 1]; return r && <li key={x.n}><Thumb v={r.video} /><div><b>{r.video.title}</b><small>{r.video.channelTitle}</small><p className={busy && !n.ideas.length && i === n.videos.length - 1 ? 'typing' : undefined}>{x.say}</p>{x.use && <p className="fuse"><Icon n="ytuong" />{x.use}</p>}</div><button type="button" disabled={busy} onClick={() => open(r)}><Icon n="ai" />{tr('Có nên làm?')}</button></li> })}</ul>
    {n.ideas.length > 0 && <><h3>{tr('Nên làm gì sau bản tin này')}</h3><ul className="aideas">{n.ideas.map((p, i) => <Idea key={i} title={p.title} why={p.why} busy={busy && i === n.ideas.length - 1} />)}</ul></>}</>
}
function Two({ d, rows, busy }: { d: Duel; rows: Row[]; busy: boolean }) {
  return <><p className={`lead${busy && !d.rows.length ? ' typing' : ''}`}>{d.say}</p>{d.rows.length > 0 && <div className="fduel"><table><thead><tr><th><span className="sr">{tr('Điểm so sánh')}</span></th>{rows.map(r => <th key={r.video.id}><b>{r.video.channelTitle}</b><small>{r.video.title}</small></th>)}</tr></thead><tbody>{d.rows.map((x, i) => <tr key={i}><th>{x.what}</th><td>{x.a}</td><td className={busy && !d.gap.length && i === d.rows.length - 1 ? 'typing' : undefined}>{x.b}</td></tr>)}</tbody></table></div>}
    {d.gap.length > 0 && <><h3>{tr('Cả hai đều bỏ trống')}</h3><ul className="fpoints">{d.gap.map((g, i) => <li key={i}>{g}</li>)}</ul></>}{d.title && <><h3>{tr('Video nên làm')}</h3><ul className="aideas"><Idea title={d.title} angle={d.angle} busy={busy} /></ul></>}</>
}
