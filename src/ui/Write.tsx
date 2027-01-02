import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { ANGLES, change, type Change, checks, type Draft, googleFor, LENGTHS, minutesOf, nextId, type Part, ready, resume, secondsOf, sections, stale, type Step, TONES, type Tone, whole, type Written } from '../core/draft.ts'
import { COUNTRIES } from '../core/places.ts'
import { AI_NAME } from '../core/prefs.ts'
import { isMold, type Mold } from '../core/chanai.ts'
import type { Telling } from '../core/telling.ts'
import type { Idea, Rest, Video } from '../core/types.ts'
import { tongue } from '../core/tongue.ts'
import { OPENS } from '../core/write.ts'
import { How, useHow } from './How.tsx'
import { Swap } from './Swap.tsx'
import { call, callLive, Dialog, failed, fmt, Icon, type IconName, useAi, useApp } from './lib.tsx'
import { Blank } from './Split.tsx'
import { lang, tr } from '../core/lang.ts'

interface Loaded { idea: Idea & { videos: (Video | null)[] }; draft: Draft; tellings: Record<string, Telling>; molds: Pick<Mold, 'id' | 'name' | 'channel'>[]; going: string[] }
type Done = { change?: Change; changes?: Change[]; undo?: number; error?: string; rest?: Rest }
/** Nút xanh ở đáy trang: việc nên làm tiếp. */
interface Next { text: string; icon?: IconName; off?: boolean; why?: string; run(): void }
const TARGETS = [...new Set(COUNTRIES.map(c => c.lang))], HANDLER: Record<string, string> = { mo: 'writeOpenings', dany: 'writeOutline', doan: 'writePart', dich: 'translateDraft' }
const readFor = (text: string, l: string) => { const s = secondsOf(text, l); return s === null || !s ? '' : s < 55 ? tr`đọc khoảng ${Math.max(5, Math.round(s / 5) * 5)} giây` : tr`đọc khoảng ${Math.round(s / 60)} phút` }
const words = (t: string) => t.match(/\S+/g)?.length ?? 0

/** Chọn một trong vài câu trả lời có sẵn. */
const One = <T extends string | number>({ title, all, now, set, children }: { title: string; all: [T, string][]; now: T | null; set(v: T): void; children?: ReactNode }) => <div className="ask" role="group" aria-label={title}><h3>{title}</h3><div className="chips">{all.map(([k, t]) => <button type="button" key={k} aria-pressed={now === k} onClick={() => set(k)}>{t}</button>)}</div>{children}</div>
/** Ô viết: chữ cần kiểm tra được tô nền ngay trong bài, danh sách bên cạnh có nút tìm Google. Lớp dưới giống hệt lớp chữ nên ô tự cao theo bài. */
function Editor({ p, source, lang: l, name, edit }: { p: Part; source: string; lang: string; name: string; edit(c: Change): void }) {
  const app = useApp(), list = useMemo(() => checks(p, source), [p, source]), left = list.filter(c => !c.ok).length; let at = 0
  return <div className="sheets"><div className="paper"><div className="ed"><div aria-hidden="true">{list.map(c => { const was = at; at = c.at + c.text.length; return <span key={c.at}>{p.text.slice(was, c.at)}{c.ok ? c.text : <i>{c.text}</i>}</span> })}{p.text.slice(at)}{'\n'}</div>
      <textarea aria-label={name} value={p.text} maxLength={20_000} spellCheck={false} placeholder={tr('Viết ở đây…')} onChange={e => edit({ at: p.id, text: e.target.value })} /></div>
      <p className="muted">{[tr`${fmt(words(p.text))} chữ`, readFor(p.text, l)].filter(Boolean).join(', ')}</p></div>
    {list.length > 0 && <section className="verify" aria-label={tr('Chỗ cần kiểm tra')}><h3>{left ? tr`${left} chỗ cần kiểm tra` : tr('Đã kiểm tra hết')}</h3>{left > 0 && <p className="muted">{tr('AI có thể nhớ nhầm. Bấm Google để xem nguồn, đúng rồi thì đánh dấu.')}</p>}
      <ul>{list.map(c => <li key={c.at}><label><input type="checkbox" checked={c.ok} onChange={() => edit(c.ok ? { at: p.id, unok: c.text } : { at: p.id, ok: c.text })} /><b>{c.text}</b></label><button aria-label={tr`Tìm ${c.text} trên Google`} title={c.find} onClick={() => app.web(googleFor(c.find))}><Icon n="tim" />Google</button></li>)}</ul></section>}</div>
}
/** Trang Viết kịch bản, đè lên trang đang xem. AI viết từng phần, xong phần nào lưu phần đó kể cả khi bạn đã rời trang. */
export function WritePage({ id, onBack }: { id: number; onBack(): void }) {
  const app = useApp(), { who, name: ai, fee, want } = useAi(), [x, setX] = useState<Loaded['idea'] | null>(null), [d, setD] = useState<Draft | null>(null), [hows, setHows] = useState<Record<string, Telling>>({}), [molds, setMolds] = useState<Loaded['molds']>([]), [step, setStep] = useState<Step>('goc')
  const [jobs, setJobs] = useState<Record<string, unknown>>({}), [errors, setErrors] = useState<Record<string, string>>({}), [self, setSelf] = useState<Step | null>(null), [ask, setAsk] = useState(false), [seen, setSeen] = useState('')
  const queue = useRef<Change[]>([]), named = useRef<string | null>(null), timer = useRef(0), live = useRef(true), begun = useRef(false), top = useRef<HTMLDivElement>(null)

  /** Lưu mọi thứ vừa sửa. Không lưu được thì giữ lại để lần sau lưu tiếp. */
  const flush = async () => {
    clearTimeout(timer.current); const l = queue.current, title = named.current; queue.current = []; named.current = null
    if (title?.trim()) await app.run(() => call('patchIdea', id, { title }))
    if (l.length && !await app.run(() => call<{ undo: number }>('editDraft', id, l))) queue.current = [...l, ...queue.current]
  }
  const later = () => { clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400) }
  const edit = (c: Change) => {
    setD(o => o && change(o, c)); const q = queue.current, last = q.at(-1) // gõ liên tục vào một chỗ thì chỉ lưu bản cuối
    if (last && 'ask' in last && 'ask' in c) q[q.length - 1] = { ask: { ...last.ask, ...c.ask } }; else if (last && (('outline' in last && 'outline' in c) || ('text' in last && 'text' in c && last.at === c.at))) q[q.length - 1] = c; else q.push(c)
    later()
  }
  const load = async () => { await flush(); const r = await call<Loaded>('draft', id); if (!live.current) return null; setX(r.idea); setD(r.draft); setHows(r.tellings); setMolds(r.molds); return r }
  async function work(job: string, ...a: unknown[]) {
    setErrors(({ [job]: _, ...e }) => e); setJobs(j => ({ ...j, [job]: null }))
    try {
      await flush(); const r = await callLive<Done, unknown>(`viet:${id}:${job}`, p => { if (live.current) setJobs(j => job in j ? { ...j, [job]: p } : j) }, HANDLER[job.split(':')[0]!]!, id, ...a); if (!live.current) return
      const l = r.changes ?? (r.change ? [r.change] : []); setD(o => o && l.reduce(change, o)); if (r.undo) app.undo(tr('Đã lập dàn ý mới.'), r.undo, tr('Đã lấy lại dàn ý cũ.')); if (r.error) throw failed(r.error, r.rest)
    } catch (e) { if (live.current) setErrors(o => ({ ...o, [job]: (e as Error).message })) }
    if (live.current) setJobs(({ [job]: _, ...j }) => j)
  }
  useEffect(() => {
    live.current = true; void call<Loaded>('draft', id).then(r => {
      if (!live.current) return; begun.current = true; setX(r.idea); setD(r.draft); setHows(r.tellings); setMolds(r.molds); setStep(resume(r.draft))
      for (const g of r.going) { const [k, v] = g.split(':'); void work(g, ...(k === 'doan' ? [Number(v), 'moi'] : v ? [v] : [])) } // AI còn đang viết từ lần mở trước thì đợi tiếp
    }, e => { app.toast((e as Error).message, true); onBack() })
    const f = () => { void flush() }; window.addEventListener('blur', f); window.addEventListener('beforeunload', f); return () => { live.current = false; window.removeEventListener('blur', f); window.removeEventListener('beforeunload', f); void flush() }
  }, [])
  useEffect(() => { if (begun.current) void app.run(load) }, [app.changed])
  if (!x || !d) return null

  const go = (s: Step) => { setStep(s); setSelf(null); top.current?.closest('main')?.scrollTo(0, 0) }, all = sections(d), at = typeof step === 'number' ? d.parts.findIndex(p => p.id === step) : -1, part = d.parts[at], ahead = d.parts[at + 1]
  const busy = (k: string) => k in jobs, writing = Object.keys(jobs).some(k => k.startsWith('doan:')), key: Next = { text: tr`Thêm key ${AI_NAME[want]}`, icon: 'chiakhoa', run: () => app.go('caidat', 'key', want) }
  const open = () => { go('mo'); void work('mo') }, plan = () => { go('dany'); void work('dany') }, compose = (p: Part, how: 'moi' | 'lai' | 'ngan' = 'moi') => { if (step !== p.id) go(p.id); void work(`doan:${p.id}`, p.id, how) }
  const nth = (p: Part) => d.parts.indexOf(p) + 1, todo = d.parts.find(p => !p.text.trim()), unsure = all.map(p => ({ p, n: checks(p, d.source).filter(c => !c.ok).length })).filter(u => u.n), doubt = unsure.reduce((a, u) => a + u.n, 0), any = all.some(p => p.text.trim())
  /** Tới một đoạn: chưa viết thì nhờ AI viết luôn. */
  const toPart = (p: Part): Next => p.text.trim() || !who ? { text: tr`Đoạn ${nth(p)}: ${p.title}`, icon: 'right', run: () => go(p.id) } : { text: tr`Viết đoạn ${nth(p)}`, icon: 'ai', off: writing, run: () => compose(p) }
  const toPlan = (): Next => d.parts.length || !who ? { text: tr('Tiếp: Dàn ý'), icon: 'right', run: () => go('dany') } : { text: tr('Lập dàn ý'), icon: 'ai', off: busy('dany'), run: plan }
  const next = ((): Next | null => {
    if (step === 'goc') return { ...(d.openings.length || d.opening.text || !who ? { text: tr('Tiếp: Mở đầu'), icon: 'right', run: () => go('mo') } : { text: tr('Viết 3 cách mở đầu'), icon: 'ai', run: open }), ...(!ready(d) && { off: true, why: tr('Chọn một góc kể, hoặc viết điều bạn muốn người xem nhớ.') }) } as Next
    if (step === 'mo') return busy('mo') ? { text: tr('Đang viết…'), off: true, run() {} } : d.opening.text.trim() ? toPlan() : d.openings.length ? { ...toPlan(), off: true, why: tr('Chọn một cách mở đầu ở trên.') } : who ? { text: tr('Viết 3 cách mở đầu'), icon: 'ai', run: open } : key
    if (step === 'dany') return busy('dany') ? { text: tr('Đang lập…'), off: true, run() {} } : d.parts.length ? todo ? toPart(todo) : { text: tr('Đọc lại cả bài'), icon: 'right', run: () => go('doc') } : who ? { text: tr('Lập dàn ý'), icon: 'ai', run: plan } : key
    if (part) return busy(`doan:${part.id}`) ? { text: tr('Đang viết…'), off: true, run() {} } : !part.text.trim() ? who ? { text: tr('Viết đoạn này'), icon: 'ai', off: writing, why: writing ? tr('Đợi đoạn đang viết xong đã.') : '', run: () => compose(part) } : key : ahead ? toPart(ahead) : { text: tr('Đọc lại cả bài'), icon: 'right', run: () => go('doc') }
    return step === 'doc' && any && (x.stage === 'ytuong' || x.stage === 'kichban') ? { text: tr('Xong, sang bước Dựng'), icon: 'check', run: () => void app.run(async () => { await flush(); await call('patchIdea', id, { stage: 'dung' }); app.toast(tr`Đã chuyển "${x.title}" sang bước Dựng.`); onBack() }) } : null
  })()
  const error = errors[step === 'goc' ? '' : typeof step === 'number' ? `doan:${step}` : step === 'doc' ? `dich:${seen}` : step], total = minutesOf(all.map(p => p.text).join(' '), d.lang), goal = LENGTHS.find(([m]) => m === d.minutes)?.[1]
  const outline = (parts: { id?: number; title: string; gist: string }[]) => edit({ outline: parts.map(({ id, title, gist }) => ({ id, title, gist })) }), bend = (p: Part, c: Partial<Part>) => outline(d.parts.map(o => o === p ? { ...o, ...c } : o))
  const swap = (i: number, j: number) => { const l = [...d.parts]; [l[i], l[j]] = [l[j]!, l[i]!]; outline(l) }
  /** Bỏ một đoạn đã viết thì lưu ngay để có nút Hoàn tác. */
  const cut = (p: Part) => { const c: Change = { outline: d.parts.filter(o => o !== p).map(({ id, title, gist }) => ({ id, title, gist })) }; if (!p.text.trim()) return edit(c); void app.run(async () => { await flush(); const { undo } = await call<{ undo: number }>('editDraft', id, [c]); setD(o => o && change(o, c)); app.undo(tr`Đã bỏ đoạn "${p.title}".`, undo, tr('Đã lấy lại đoạn vừa bỏ.')) }) }
  const line = (s: Step, n: ReactNode, text: string, done: boolean, off = false, why = '') => <button key={s} aria-pressed={step === s} disabled={off} title={off ? why : undefined} onClick={() => go(s)}><i data-done={done || undefined}>{done ? <Icon n="check" /> : n}</i><span className={busy(typeof s === 'number' ? `doan:${s}` : s) ? 'typing' : undefined}>{text}</span></button>
  const lost = tr('Chọn góc kể ở bước 1 trước.'), tools = (p: Part) => <div className="bar pick"><button disabled={!who || writing} onClick={() => compose(p, 'lai')}><Icon n="refresh" />{tr('Viết lại')}</button><button disabled={!who || writing || words(p.text) < 40} onClick={() => compose(p, 'ngan')}><Icon n="thunho" />{tr('Ngắn hơn')}</button>{p.old && <button className="ghost" onClick={() => edit({ at: p.id, back: true })}><Icon n="hoantac" />{tr('Đổi về bản trước')}</button>}</div>
  /** Một đoạn: đang viết thì chữ hiện dần, viết xong thì thành ô sửa được. */
  const sheet = (p: Part, name: string) => { const k = `doan:${p.id}`, half = (jobs[k] as Written | null)?.text; return busy(k) ? half ? <div className="paper"><div className="ed"><div className="typing">{half}</div></div></div> : <div className="paper" role="status"><p className="muted">{tr`${ai} đang viết…`}</p><Blank n={6} /></div> : <>{p.text.trim() && tools(p)}<Editor key={p.id} p={p} source={d.source} lang={d.lang} name={name} edit={edit} /></> }

  return <><header className="head"><button className="back" onClick={() => void flush().then(onBack)}><Icon n="back" />{tr('Quay lại')}</button><h1>{x.title}</h1><div className="along"><p>{[goal && tr(goal), !!total && tr`đã viết khoảng ${total} phút`].filter(Boolean).join(', ')}</p><div className="acts"><button onClick={() => void flush().then(() => app.ask(tr`Góp ý cho bài @${x.title}: chỗ nào chưa cuốn, nên sửa thế nào?`, { kind: 'ytuong', id, title: x.title }))}><Icon n="hoi" />{tr('Hỏi AI')}</button></div></div></header>
    <div className="write" ref={top}><div className="side" role="navigation" aria-label={tr('Các bước viết kịch bản')}>
        {line('goc', 1, tr('Góc nhìn'), ready(d))}{line('mo', 2, tr('Mở đầu'), !!d.opening.text.trim(), !ready(d) && !d.opening.text, lost)}{line('dany', 3, tr('Dàn ý'), d.parts.length > 0, !ready(d) && !d.parts.length, lost)}
        {d.parts.length > 0 ? <ol aria-label={tr('Các đoạn')}>{d.parts.map((p, i) => <li key={p.id}>{line(p.id, i + 1, p.title || tr`Đoạn ${i + 1}`, !!p.text.trim())}</li>)}</ol> : line(-1, 4, tr('Viết từng đoạn'), false, true, tr('Lập dàn ý trước.'))}
        {line('doc', d.parts.length > 0 ? <Icon n="kichban" /> : 5, tr('Đọc lại và dịch'), false, !any, tr('Chưa có chữ nào để đọc.'))}</div>
      <div className="work" key={step}>{error && <p className="warn" role="alert">{error}<Swap error={error} again={name => { setErrors({}); app.toast(tr`Đã đổi sang ${name}. Bấm lại việc vừa rồi.`) }} /></p>}
        {step === 'goc' && <Angle x={x} d={d} hows={hows} molds={molds} edit={edit} rename={title => { setX({ ...x, title }); named.current = title; later() }} learned={(v, t) => setHows(h => ({ ...h, [v]: t }))} />}
        {step === 'mo' && <><div className="lead"><h2>{tr('Mở đầu video thế nào?')}</h2><p className="muted">{tr('Khoảng 25 giây đầu tiên. Chọn một cách, rồi sửa lại theo ý bạn.')}</p></div>
          {busy('mo') && !(jobs.mo as Written[] | null)?.length ? <div className="paper" role="status"><p className="muted">{tr`${ai} đang viết 3 cách mở đầu…`}</p><Blank n={6} /></div> : <Openings list={busy('mo') ? jobs.mo as Written[] : d.openings} busy={busy('mo')} now={d.opening.text} pick={i => edit({ choose: i })} />}
          {!busy('mo') && (d.opening.text || self === 'mo' ? <><h3>{tr('Mở đầu của bạn')}</h3>{sheet(d.opening, tr('Mở đầu của bạn'))}</> : !d.openings.length && <Start text={who ? tr`${ai} viết 3 cách khác nhau theo góc nhìn của bạn để bạn chọn.` : tr('Cần một key AI để viết giúp. Không có key thì bạn vẫn tự viết được.')} write={() => setSelf('mo')} />)}
          {!busy('mo') && d.openings.length > 0 && who && <button className="ghost again" onClick={open}><Icon n="refresh" />{tr('Viết 3 cách khác')}</button>}</>}
        {step === 'dany' && <><div className="lead"><h2>{tr('Video gồm những đoạn nào?')}</h2><p className="muted">{tr('Mỗi đoạn kể một chuyện và dẫn sang đoạn sau. Sửa, thêm, bớt hay đổi chỗ tùy bạn.')}</p></div>
          {busy('dany') ? (jobs.dany as Part[] | null)?.length ? <ol className="plan">{(jobs.dany as Part[]).map((p, i, l) => <li key={i}><i>{i + 1}</i><div><b className={i === l.length - 1 && !p.gist ? 'typing' : undefined}>{p.title}</b>{p.gist && <p className={i === l.length - 1 ? 'typing muted' : 'muted'}>{p.gist}</p>}</div></li>)}</ol> : <div className="paper" role="status"><p className="muted">{tr`${ai} đang lập dàn ý…`}</p><Blank n={6} two /></div>
            : d.parts.length ? <ol className="plan">{d.parts.map((p, i, l) => <li key={p.id}><i>{i + 1}</i><div><input aria-label={tr`Tên đoạn ${i + 1}`} value={p.title} maxLength={200} placeholder={tr('Tên đoạn')} onChange={e => bend(p, { title: e.target.value })} /><textarea aria-label={tr`Đoạn ${i + 1} kể gì`} value={p.gist} maxLength={2000} placeholder={tr('Đoạn này kể gì?')} onChange={e => bend(p, { gist: e.target.value })} /></div>
              <div className="rowacts"><button className="quiet" aria-label={tr`Đưa đoạn ${i + 1} lên trên`} title={tr('Lên trên')} disabled={!i} onClick={() => swap(i, i - 1)}><Icon n="up" /></button><button className="quiet" aria-label={tr`Đưa đoạn ${i + 1} xuống dưới`} title={tr('Xuống dưới')} disabled={i === l.length - 1} onClick={() => swap(i, i + 1)}><Icon n="down" /></button><button className="quiet" aria-label={tr`Bỏ đoạn ${i + 1}`} title={tr('Bỏ đoạn này')} onClick={() => cut(p)}><Icon n="del" /></button></div></li>)}</ol>
            : <Start text={who ? tr`${ai} chia video thành các đoạn theo góc nhìn và cách mở đầu bạn chọn.` : tr('Cần một key AI để lập giúp. Không có key thì bạn vẫn tự thêm từng đoạn được.')} />}
          {!busy('dany') && <div className="acts"><button onClick={() => outline([...d.parts, { id: nextId(d), title: '', gist: '' }])}><Icon n="add" />{tr('Thêm đoạn')}</button>{who && d.parts.length > 0 && <button className="ghost" onClick={() => d.parts.some(p => p.text.trim()) ? setAsk(true) : plan()}><Icon n="refresh" />{tr('Lập dàn ý khác')}</button>}</div>}</>}
        {part && <><div className="lead"><h2>{tr`Đoạn ${at + 1} trong ${d.parts.length}: ${part.title}`}</h2>{part.gist && <p className="muted">{part.gist}</p>}</div>
          {part.text || busy(`doan:${part.id}`) || self === step ? sheet(part, tr`Lời đọc đoạn ${at + 1}`) : <Start text={who ? tr`${ai} viết theo dàn ý và nối tiếp đoạn trước. Viết xong bạn sửa thoải mái.` : tr('Cần một key AI để viết giúp. Không có key thì bạn vẫn tự viết được.')} write={() => setSelf(step)} />}</>}
        {step === 'doc' && <Reading x={x} d={d} seen={seen} setSeen={setSeen} jobs={jobs} translate={to => void work(`dich:${to}`, to)} doubt={doubt} todo={todo} go={p => go(p === d.opening ? 'mo' : p.id)} unsure={unsure[0]?.p} />}
        {next && <div className="write-go"><p className="muted" role="status">{next.why || (next.icon === 'ai' && step === 'goc' ? tr`Chỉ gửi những gì bạn nhập ở trang này cho ${ai}.${fee}` : tr('Bài viết được lưu tự động.'))}</p><button className="primary" disabled={next.off} onClick={next.run}>{next.icon && <Icon n={next.icon} />}<span>{next.text}</span></button></div>}</div></div>
    {ask && <Dialog title={tr('Lập dàn ý khác?')} onClose={() => setAsk(false)}><p>{tr('Các đoạn đã viết sẽ bị thay bằng dàn ý mới. Lỡ tay thì bấm Hoàn tác ngay sau đó.')}</p><div className="acts"><button autoFocus onClick={() => setAsk(false)}><Icon n="back" />{tr('Giữ lại')}</button><button className="primary" onClick={() => { setAsk(false); plan() }}><Icon n="refresh" />{tr('Lập dàn ý khác')}</button></div></Dialog>}</>
}
/** Bước chưa có gì: nói AI sẽ làm gì, nút xanh ở đáy là để bắt đầu. */
const Start = ({ text, write }: { text: string; write?(): void }) => <div className="empty begin"><p>{text}</p>{write && <button onClick={write}><Icon n="sua" />{tr('Tự viết')}</button>}</div>
function Openings({ list, busy, now, pick }: { list: Written[]; busy: boolean; now: string; pick(i: number): void }) {
  const [on, setOn] = useState(() => list.findIndex(o => o.text === now)); if (!list.length) return null
  return <ul className="openings">{list.map((o, i) => <li key={i}><button disabled={busy} aria-pressed={!busy && !!now && i === on} onClick={() => { setOn(i); pick(i) }}><b>{list.length <= OPENS.length ? tr(OPENS[i]![1]) : tr`Cách ${i + 1}`}</b><span className={busy && i === list.length - 1 ? 'typing' : undefined}>{o.text}</span></button></li>)}</ul>
}
/** Bước 1: phần của riêng người làm. AI viết theo những gì điền ở đây. */
function Angle({ x, d, hows, molds, edit, rename, learned }: { x: Loaded['idea']; d: Draft; hows: Record<string, Telling>; molds: Loaded['molds']; edit(c: Change): void; rename(t: string): void; learned(video: string, t: Telling): void }) {
  const app = useApp(), { who, name: ai, want } = useAi(), clip = x.videos[x.refs.indexOf(d.sample)], put = (ask: Extract<Change, { ask: unknown }>['ask']) => edit({ ask }), how = useHow(d.sample, hows[d.sample], t => learned(d.sample, t)), first = useRef(d.sample), notes = x.notes.trim()
  // Vừa chọn video mẫu thì phân tích luôn, không bắt bấm thêm nút.
  useEffect(() => { if (d.sample === first.current) return; first.current = d.sample; if (d.sample && !isMold(d.sample) && !hows[d.sample] && who) void how.run() }, [d.sample])
  return <><div className="lead"><h2>{tr('Bạn muốn kể video này thế nào?')}</h2><p className="muted">{tr('Đây là phần của riêng bạn, AI viết theo phần này. Thiếu góc nhìn riêng thì video dễ giống hàng loạt và khó được bật kiếm tiền.')}</p></div>
    <label className="ask"><h3>{tr('Tên video')}</h3><input value={x.title} maxLength={200} onChange={e => rename(e.target.value)} /></label>
    <One title={tr('Góc kể')} all={ANGLES.map(a => [tr(a), tr(a)])} now={d.angle} set={angle => put({ angle: angle === d.angle ? '' : angle })}><input aria-label={tr('Góc kể của bạn')} value={d.angle} maxLength={400} placeholder={tr('Chọn ở trên, hoặc tự viết góc kể của bạn')} onChange={e => put({ angle: e.target.value })} /></One>
    <label className="ask"><h3>{tr('Điều bạn muốn người xem nhớ')}</h3><textarea rows={2} value={d.point} maxLength={4000} placeholder={tr('Ví dụ: La Mã sụp vì hết tiền trước khi giặc tới')} onChange={e => put({ point: e.target.value })} /></label>
    <One title={tr('Giọng kể')} all={(Object.entries(TONES) as [Tone, string][]).map(([k, t]) => [k, tr(t)])} now={d.tone} set={tone => put({ tone })} />
    <One title={tr('Độ dài')} all={LENGTHS.map(([m, t]) => [m, tr(t)])} now={d.minutes} set={minutes => put({ minutes })} />
    <div className="ask"><h3>{tr('Học cách kể từ video mẫu')}</h3>{x.refs.length || molds.length || d.sample ? <><select aria-label={tr('Học cách kể từ video mẫu')} value={d.sample} onChange={e => put({ sample: e.target.value })}><option value="">{tr('Không dùng')}</option>{x.refs.map((r, i) => <option key={r} value={r}>{x.videos[i]?.title ?? tr`Video mẫu ${i + 1}`}</option>)}{molds.map(m => <option key={m.id} value={m.id}>{m.channel ? tr`Khuôn: ${m.name} (${m.channel})` : tr`Khuôn: ${m.name}`}</option>)}</select>
        {d.sample && (how.error ? <p className="warn" role="alert">{how.error} {clip && want !== 'gemini' && how.stage === 'lay' && <><button className="text" onClick={() => app.script(clip)}>{tr('Mở hộp Kịch bản')}</button> </>}<button className="text" onClick={() => void how.run()}>{tr('Thử lại')}</button><Swap error={how.error} link={how.stage === 'lay'} again={() => void how.run()} /></p> : how.busy && !how.shown ? <p className="muted" role="status"><span className="typing">{how.busy === 'lay' ? tr('Gemini đang lấy lời của video mẫu…') : tr`${ai} đang phân tích cách kể…`}</span></p> : how.shown ? <details open={!!how.busy || undefined}><summary>{isMold(d.sample) ? tr('Khuôn kịch bản này') : tr('Cách video này kể chuyện')}</summary><How t={how.shown} busy={!!how.busy} /></details> : isMold(d.sample) ? <p className="muted">{tr('Khuôn này không còn. Chọn mẫu khác.')}</p> : who ? <button className="own" onClick={() => void how.run()}><Icon n="phantich" />{tr('Phân tích cách kể')}</button> : <p className="muted">{tr('Cần một key AI để phân tích.')}</p>)}
        <p className="muted">{tr('App chỉ học cách sắp xếp và cách giữ người xem. Lời kể là viết mới, không chép.')}</p></>
      : <p className="muted">{tr('Chưa có video mẫu. Bấm dấu ba chấm cạnh một video rồi chọn Lưu thành ý tưởng để thêm vào đây.')}</p>}</div>
    <details className="ask" open={!!d.source || undefined}><summary>{tr('Tài liệu của bạn, có thì dán vào')}</summary><textarea aria-label={tr('Tài liệu của bạn')} rows={6} value={d.source} maxLength={100_000} placeholder={tr('Bài báo, trang sách, ghi chú… AI bám theo phần này trước, và những số có trong đây thì không bắt bạn kiểm tra lại.')} onChange={e => put({ source: e.target.value })} />
      {notes && !d.source.includes(notes) && <button className="own" onClick={() => put({ source: [d.source.trim(), notes].filter(Boolean).join('\n\n') })}><Icon n="add" />{tr('Thêm ghi chú của ý tưởng này vào')}</button>}</details></>
}
/** Bước cuối: đọc cả bài, sao chép, dịch. seen: tiếng đang xem, rỗng là bản gốc. */
function Reading({ x, d, seen, setSeen, jobs, translate, doubt, unsure, todo, go }: { x: Loaded['idea']; d: Draft; seen: string; setSeen(l: string): void; jobs: Record<string, unknown>; translate(to: string): void; doubt: number; unsure?: Part; todo?: Part; go(p: Part): void }) {
  const app = useApp(), { who, name: ai, fee } = useAi(), tongues = [...new Set([...Object.keys(d.said).filter(l => Object.keys(d.said[l]!).length), ...Object.keys(jobs).filter(k => k.startsWith('dich:')).map(k => k.slice(5))])], base = tongue(d.lang, lang()), name = (l: string) => { const s = tongue(l, lang()); return s[0]!.toUpperCase() + s.slice(1) }
  const others = TARGETS.filter(l => l !== d.lang && !tongues.includes(l)), [to, setTo] = useState(others.includes(localStorage.tongue) ? localStorage.tongue as string : others[0] ?? ''), busy = `dich:${seen}` in jobs, half = jobs[`dich:${seen}`] as Record<string, string> | null | undefined, old = seen ? stale(d, x.title, seen) : []
  const list = (seen ? ['t', ...sections(d).filter(p => p.text.trim()).map(p => p.id)] : sections(d).filter(p => p.text.trim()).map(p => p.id)).map(n => ({ n, title: n === 't' ? tr('Tên video') : d.parts.find(p => p.id === n)?.title ?? tr('Mở đầu'), text: seen ? half?.[n] ?? d.said[seen]?.[n]?.text ?? '' : sections(d).find(p => p.id === n)!.text, live: !!half?.[n] })), shown = list.filter(s => s.text.trim())
  const copy = () => navigator.clipboard.writeText(whole(d, x.title, seen || undefined)).then(() => app.toast(tr('Đã sao chép kịch bản.')), () => app.toast(tr('Không sao chép được. Bấm vào app rồi thử lại.'), true)), start = (l: string) => { localStorage.tongue = l; setSeen(l); translate(l) }
  return <><div className="lead"><h2>{tr('Đọc lại cả bài')}</h2><p className="muted">{tr('Đọc thành tiếng một lượt, chỗ nào vấp thì quay lại đoạn đó sửa cho ngắn.')}</p></div>
    {(doubt > 0 || todo) && <div className="note rest">{todo && <p>{tr`Còn ${d.parts.filter(p => !p.text.trim()).length} đoạn chưa viết.`} <button className="text" onClick={() => go(todo)}>{tr('Viết tiếp')}</button></p>}{doubt > 0 && <p>{tr`Còn ${doubt} chỗ chưa kiểm tra.`} <button className="text" onClick={() => go(unsure!)}>{tr('Xem chỗ đầu tiên')}</button></p>}</div>}
    <div className="bar pick">{tongues.length > 0 && <div className="tabs" role="group" aria-label={tr('Ngôn ngữ')}>{['', ...tongues].map(l => <button key={l} aria-pressed={seen === l} onClick={() => setSeen(l)}>{l ? name(l) : base[0]!.toUpperCase() + base.slice(1)}</button>)}</div>}<span className="grow" />
      {who && to && <div className="join"><select aria-label={tr('Dịch sang')} value={to} onChange={e => setTo(e.target.value)}>{others.map(l => <option key={l} value={l}>{name(l)}</option>)}</select><button disabled={Object.keys(jobs).some(k => k.startsWith('dich:'))} title={tr`Gửi kịch bản của bạn cho ${ai}.${fee}`} onClick={() => start(to)}><Icon n="dich" />{tr('Dịch')}</button></div>}<button disabled={busy || !shown.length} onClick={() => void copy()}><Icon n="chep" />{tr('Sao chép')}</button></div>
    {seen && !busy && old.length > 0 && who && <div className="note rest"><p>{tr`${old.length} phần chưa dịch, hoặc đã sửa sau lần dịch trước.`} <button className="text" onClick={() => translate(seen)}>{tr('Dịch phần còn thiếu')}</button></p></div>}
    <article className="paper read" lang={seen || d.lang} aria-busy={busy}>{shown.map((s, i) => <section key={s.n}><h3 lang={d.lang}>{s.title}</h3><p className={busy && s.live && i === shown.findLastIndex(o => o.live) ? 'typing' : undefined}>{s.text}</p></section>)}{busy && !half && <><p className="muted" role="status">{tr`${ai} đang dịch…`}</p><Blank n={6} /></>}</article></>
}
