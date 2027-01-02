import { useEffect, useMemo, useRef, useState } from 'react'
import { ABLE, type ChanAnswer, type ChanJob, FACE, type Hard, type MoldAnswer, needs, workKey } from '../core/chanai.ts'
import { LEVELS, type Pitch } from '../core/pitch.ts'
import type { Telling } from '../core/telling.ts'
import type { Channel, Video } from '../core/types.ts'
import { AskButton, AskState, type How as Way, useAsking } from './Asking.tsx'
import { Doing } from './Doing.tsx'
import { How, howText, useHow } from './How.tsx'
import { call, date, Dialog, dur, fmt, Icon, type IconName, useAi, useApp } from './lib.tsx'
import { PullState, usePull } from './Pull.tsx'
import { Blank } from './Split.tsx'
import { Swap } from './Swap.tsx'
import { useKeep } from './TodayAi.tsx'
import { useVerdict } from './Verdict.tsx'
import { tr } from '../core/lang.ts'

type Job = ChanJob | 'moxe'
const JOBS: [Job, IconName, string, string][] = [['moxe', 'phantich', 'Mổ xẻ một video', 'Mở đầu ra sao, chỗ nào giữ người xem, chỗ nào dài dòng, học được gì.'], ['khuon', 'kichban', 'Rút khuôn kịch bản', 'Tìm khuôn kể chung của 2 đến 3 video, dùng được ngay ở Viết kịch bản.'], ['ytuong', 'ytuong', '10 ý tưởng khác góc', 'Cùng ngách với kênh này nhưng khác góc, chọn theo phần Về bạn.'], ['kho', 'khien', 'Khó làm theo tới đâu', 'Cần những gì, có phải lộ mặt không, phần nào AI làm thay được.']]
interface Ask { job: ChanJob; channel: string; videos: string[]; again?: boolean }
const WAY: Way<Ask> = { memo: 'soikenh', long: 2600, key: x => workKey(x.job, x.videos), cmd: 'chanAsk', args: x => [x.job, x.channel, x.videos, x.again === true] }
interface Work { scripts: string[]; told: string[]; said: { key: string; at: number; got: ChanAnswer }[] }
const MOST = 3
/** Tab AI: chọn video rồi nhờ AI đọc kịch bản của các video đó. AI không nhận tên hay số liệu YouTube. */
export function ChanAi({ c, list }: { c: Channel; list: Video[] }) {
  const app = useApp(), tops = useMemo(() => [...list].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)), [list]), [job, setJob] = useState<Job>('moxe'), [on, setOn] = useState<string[]>(() => tops.slice(0, 2).map(v => v.id)), [work, setWork] = useState<Work | null>(null), [max, setMax] = useState(20)
  const read = () => app.run(async () => setWork(await call<Work>('chanWork', c.id, tops.map(v => v.id)))); useEffect(() => { void read() }, [c.id, app.changed])
  const picked = on.flatMap(id => tops.find(v => v.id === id) ?? []), flip = (id: string) => setOn(l => l.includes(id) ? l.filter(x => x !== id) : [...l, id].slice(-MOST)), x = { c, picked, work, reread: () => void read(), pick: setOn, all: tops }
  return <div className="kai"><section className="kpane kpick" aria-label={tr('Chọn video để AI đọc')}><h3>{tr`Chọn video để AI đọc (${on.length}/${MOST})`}</h3><ul>{tops.slice(0, max).map(v => <li key={v.id}><label>{<input type="checkbox" checked={on.includes(v.id)} onChange={() => flip(v.id)} />}{v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<span><b>{v.title}</b><small>{tr`${fmt(v.views)} view, ${dur(v.durationSec)}`}{work?.scripts.includes(v.id) && <em><Icon n="check" />{tr('Có kịch bản')}</em>}</small></span></label></li>)}</ul>{tops.length > max && <button type="button" className="more" onClick={() => setMax(max + 30)}><Icon n="down" />{tr('Hiện thêm video')}</button>}</section>
    <div className="kjob"><div className="kjobs" role="group" aria-label={tr('Việc nhờ AI')}>{JOBS.map(([k, icon, name, note]) => <button key={k} type="button" aria-pressed={job === k} onClick={() => setJob(k)}><Icon n={icon} /><span><b>{tr(name)}</b><small>{tr(note)}</small></span></button>)}</div>
      {job === 'moxe' ? <Dissect key="moxe" {...x} /> : <Together key={job} job={job} {...x} />}</div></div>
}
interface Part { c: Channel; picked: Video[]; work: Work | null; reread(): void; pick(ids: string[]): void; all: Video[] }
/** Mổ xẻ một trong các video đã chọn. Bản phân tích dùng chung với hộp Kịch bản. */
function Dissect({ picked, work, reread }: Part) {
  const [id, setId] = useState(''), v = picked.find(p => p.id === id) ?? picked[0]
  return <section className="kpane kout" aria-label={tr('Mổ xẻ một video')}>{v ? <>{picked.length > 1 && <div className="chips">{picked.map(p => <button key={p.id} type="button" aria-pressed={p.id === v.id} onClick={() => setId(p.id)}>{p.title}</button>)}</div>}<One key={v.id} v={v} told={!!work?.told.includes(v.id)} reread={reread} /></> : <p className="muted">{tr('Chọn ít nhất một video ở danh sách bên cạnh.')}</p>}</section>
}
function One({ v, told, reread }: { v: Video; told: boolean; reread(): void }) {
  const app = useApp(), { want, name: who } = useAi(), [had, setHad] = useState<Telling | null>(null), how = useHow(v.id, had, t => { setHad(t); reread() }), [naming, setNaming] = useState(false)
  useEffect(() => { if (told && !had) void app.run(async () => setHad(await call<Telling | null>('telling', v.id))) }, [told])
  return <><div className="kouthead"><h3>{v.title}</h3><div className="acts">{how.shown && !how.busy && <><button type="button" onClick={() => setNaming(true)}><Icon n="sua" />{tr('Viết theo cách kể này')}</button><CopyButton text={howText(how.shown)} /></>}<AskButton main={!how.shown} off={!!how.busy} text={how.shown ? tr('Mổ xẻ lại') : tr('Mổ xẻ video này')} sends={tr`Gửi lời nói của video cho ${who ?? 'AI'}, không gửi tên và số liệu.`} run={() => void how.run(!!how.shown)} /></div></div>
    {how.busy && <Doing done={how.busy === 'doc' ? [tr('Đã có kịch bản của video')] : []} now={how.busy === 'lay' ? tr('Gemini đang lấy lời của video…') : how.part ? tr`${who ?? 'AI'} đang viết…` : tr`${who ?? 'AI'} đang đọc kịch bản…`} at={how.part ? JSON.stringify(how.part).length : 0} total={2400} since={how.since} />}
    {how.error && <p className="warn" role="alert">{how.error} {want !== 'gemini' && how.stage === 'lay' && <><button type="button" className="text" onClick={() => app.script(v)}>{tr('Mở hộp Kịch bản')}</button> </>}<button type="button" className="text" onClick={() => void how.run()}>{tr('Thử lại')}</button><Swap error={how.error} link={how.stage === 'lay'} again={() => void how.run()} /></p>}
    {how.shown ? <How t={how.shown} busy={!!how.busy} /> : how.busy ? <Blank n={6} /> : !how.error && <p className="muted">{tr('AI đọc lời nói trong video rồi chỉ ra cách kể, không chép lời. Chưa có kịch bản thì Gemini lấy giúp, AI khác thì bạn dán vào.')}</p>}
    {naming && <NewVideo make={title => call<number>('retell', v.id, title)} onClose={() => setNaming(false)} />}</>
}
/** Các việc đọc nhiều video cùng lúc: rút khuôn, mười ý tưởng, độ khó. */
function Together({ job, c, picked, work, reread, pick, all }: Part & { job: ChanJob }) {
  const app = useApp(), { want, name: who } = useAi(), a = useAsking<Ask, ChanAnswer>(`soikenh:${c.id}:${job}`, WAY), pull = usePull(), { prep, bad } = pull, turn = useRef(0), ids = picked.map(v => v.id), key = workKey(job, ids), ok = needs(job, ids.length)
  useEffect(() => () => { turn.current++ }, []); useEffect(() => { turn.current++; pull.clear() }, [key])
  const asked = a.x && workKey(job, a.x.videos) === key, busy = !!prep || (a.busy && !!asked), had = work?.said.find(s => s.key === key)?.got ?? null, shown = (asked ? a.shown : null) ?? had, [, , title] = JOBS.find(j => j[0] === job)!, older = work?.said.filter(s => s.key !== key && s.key.startsWith(workKey(job, []))) ?? []
  const run = async () => {
    const t = ++turn.current, videos = picked, again = !!shown; if (!await pull.get(videos) || t !== turn.current) return; reread()
    if (await a.ask({ job, channel: c.id, videos: videos.map(v => v.id), again })) reread()
  }
  const label = { khuon: tr('Rút khuôn'), ytuong: tr('Gợi ý 10 video'), kho: tr('Xem độ khó') }[job]
  return <section className="kpane kout" aria-label={tr(title)}><div className="kouthead"><h3>{ids.length ? tr`${tr(title)}, đọc ${ids.length} video` : tr(title)}</h3><div className="acts"><AskButton main={!shown} off={!ok || busy} text={shown ? tr('Làm lại') : label} sends={job === 'khuon' ? tr`Gửi lời nói của các video cho ${who ?? 'AI'}, không gửi tên và số liệu.` : tr`Gửi lời nói của các video và phần Về bạn cho ${who ?? 'AI'}, không gửi tên và số liệu.`} run={() => void run()} /></div></div>
    {!ok && <p className="note">{job === 'khuon' ? tr('Chọn 2 đến 3 video cùng kiểu để AI tìm khuôn chung.') : tr('Chọn ít nhất một video ở danh sách bên cạnh.')}</p>}
    <PullState p={pull} videos={picked} label={label} again={() => void run()} />
    {asked && <AskState a={a} sent={tr`Đã gửi lời của ${ids.length} video cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang viết…`} />}
    {shown ? job === 'khuon' ? <Mold t={shown as MoldAnswer} ids={ids} busy={busy} /> : job === 'ytuong' ? <Ideas l={shown as Pitch[]} busy={busy} /> : <Hardness h={shown as Hard} c={c} busy={busy} /> : busy && !prep ? <Blank n={6} /> : !busy && !bad && ok && <p className="muted">{job === 'kho' ? tr('AI chỉ đọc được lời nói, không thấy hình, nên phần hình ảnh là phỏng đoán.') : job === 'khuon' ? tr('Khuôn rút xong được lưu lại, chọn được ở mục Học cách kể trong Viết kịch bản.') : tr('Không lặp lại chuyện đã kể trong các video này và các ý bạn đã có.')}</p>}
    {older.length > 0 && <div className="kolder"><h4>{tr('Lần trước')}</h4><div className="chips">{older.slice(0, 6).map(s => { const v = s.key.slice(workKey(job, []).length).split(','); return <button key={s.key} type="button" disabled={busy} title={v.map(i => all.find(x => x.id === i)?.title).filter(Boolean).join('\n')} onClick={() => pick(v.filter(i => all.some(x => x.id === i)))}><Icon n="lichsu" />{'name' in s.got ? s.got.name : tr`${v.length} video, ${date(s.at)}`}</button> })}</div></div>}</section>
}
function CopyButton({ text }: { text: string }) {
  const app = useApp(); return <button type="button" onClick={() => navigator.clipboard.writeText(text).then(() => app.toast(tr('Đã sao chép.')), () => app.toast(tr('Không sao chép được. Bấm vào app rồi thử lại.'), true))}><Icon n="chep" />{tr('Sao chép')}</button>
}
function Mold({ t, ids, busy }: { t: MoldAnswer; ids: string[]; busy: boolean }) {
  const [naming, setNaming] = useState(false)
  return <><div className="kouthead"><h4 className="kname">{t.name}</h4>{!busy && <div className="acts"><button type="button" className="primary" onClick={() => setNaming(true)}><Icon n="sua" />{tr('Viết theo khuôn này')}</button><CopyButton text={`${t.name}\n\n${howText(t)}`} /></div>}</div><How t={t} busy={busy} />{naming && <NewVideo make={title => call<number>('moldWrite', ids, title)} onClose={() => setNaming(false)} />}</>
}
function Ideas({ l, busy }: { l: Pitch[]; busy: boolean }) {
  const app = useApp(), k = useKeep()
  return <ol className="kideas">{l.map((p, i) => { const half = busy && i === l.length - 1, w = { ...p, keyword: '' }; return <li key={i}><div><b className={half && !p.angle ? 'typing' : undefined}>{p.title}</b>{p.angle && <p className={half ? 'typing' : undefined}>{p.angle}</p>}{p.why && <small><em data-level={p.level}>{tr(LEVELS[p.level])}</em>{p.why}</small>}</div><div className="rowacts"><button type="button" disabled={half || k.has(w)} onClick={() => void k.keep(w)}><Icon n={k.has(w) ? 'check' : 'ytuong'} />{k.has(w) ? tr('Đã lưu') : tr('Lưu ý tưởng')}</button><button type="button" disabled={half} onClick={() => k.write(w)}><Icon n="sua" />{tr('Viết kịch bản')}</button><button type="button" className="only ghost" disabled={half} aria-label={tr`Thử ảnh bìa cho ${p.title}`} title={tr('Thử ảnh bìa')} onClick={() => app.tryThumb(p.title)}><Icon n="thuanh" /></button></div></li> })}</ol>
}
function Hardness({ h, c, busy }: { h: Hard; c: Channel; busy: boolean }) {
  const note = useApp().verdicts[c.id], put = useVerdict()
  return <div className="khard"><p className="kline">{h.lean && <em data-level={h.lean}>{tr(LEVELS[h.lean])}</em>}<b className={busy && !h.face ? 'typing' : undefined}>{h.line}</b></p>{h.face && <p><Icon n="nguoi" /><b>{tr(FACE[h.face])}.</b> {h.faceWhy}</p>}
    {h.need.length > 0 && <><h4>{tr('Cần có')}</h4><ul className="kneed">{h.need.map((n, i) => <li key={i}><div><b>{n.what}</b><p className={busy && i === h.need.length - 1 && !h.first.length ? 'typing' : undefined}>{n.how}</p></div><em data-able={n.ai}>{tr(ABLE[n.ai])}</em></li>)}</ul></>}
    {h.first.length > 0 && <><h4>{tr('Làm thử trước')}</h4><ol>{h.first.map((f, i) => <li key={i}>{f}</li>)}</ol></>}
    {!busy && h.line && <button type="button" disabled={note?.why === h.line} onClick={() => void put(c.id, c.title, { say: note?.say ?? 'xem', why: h.line })}><Icon n={note?.why === h.line ? 'check' : 'save'} />{note?.why === h.line ? tr('Đã ghi vào kết luận') : tr('Ghi câu này vào kết luận')}</button>}</div>
}
/** Đặt tên cho video mới rồi mở Viết kịch bản. */
function NewVideo({ make, onClose }: { make(title: string): Promise<number>; onClose(): void }) {
  const app = useApp(), [title, setTitle] = useState(''), [busy, setBusy] = useState(false)
  return <Dialog title={tr('Viết video mới theo cách kể này')} onClose={onClose}><form onSubmit={async e => { e.preventDefault(); setBusy(true); const id = await app.run(() => make(title)); setBusy(false); if (id) { onClose(); app.write(id) } }}><label className="block">{tr('Tên video của bạn')}<input autoFocus value={title} maxLength={200} placeholder={tr('Ví dụ: Vì sao thành phố này bị bỏ hoang')} onChange={e => setTitle(e.target.value)} /></label><p className="muted">{tr('App chỉ mượn cách sắp xếp và cách giữ người xem, chủ đề và lời kể là của bạn.')}</p><div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary" disabled={busy || !title.trim()}><Icon n="sua" />{tr('Bắt đầu viết')}</button></div></form></Dialog>
}
