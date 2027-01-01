import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lengthGuess, MAX_ASK, type Read, type Talk, type Turn } from '../core/assistant.ts'
import { ACCEPT, MAX_BYTES, MAX_FILES, takes } from '../core/attach.ts'
import { locked } from '../core/choice.ts'
import { matcher } from '../core/filters.ts'
import { modelOf } from '../core/models.ts'
import { AI_NAME } from '../core/prefs.ts'
import { plainOf } from '../core/rich.ts'
import type { Adding, Part } from '../core/room.ts'
import type { Idea, Niche } from '../core/types.ts'
import { Brain, whyText } from './Brain.tsx'
import { Doing } from './Doing.tsx'
import { call, callLive, dateTime, Dialog, Icon, trouble, useAi, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { moving } from './motion.ts'
import { type Fresh, openFile, Paper } from './Papers.tsx'
import { Say, useCopy } from './Rich.tsx'
import { better, nowOf, Trade } from './Swap.tsx'
import { tr } from '../core/lang.ts'

interface Head { id: number; title: string; at: number }
/** Câu đang được trả lời. read: app đã đọc gì để gửi kèm, null là còn đang tìm. text: phần AI đã viết. */
interface Run { read: Read[] | null; text: string; since: number; model: string; size: number }
/** Chữ và tệp đang soạn dở, nhớ riêng cho từng cuộc trò chuyện. */
interface Note { text: string; files: Fresh[] }
const BLANK: Note = { text: '', files: [] }
/** Ít hơn chừng này cuộc trò chuyện thì nhìn là thấy, chưa cần ô tìm. */
const FEW = 8
/** Chia danh sách theo lần nhắn gần nhất, để tìm lại cho nhanh. */
function ages(l: Head[]): [string, Head[]][] {
  const day = new Date().setHours(0, 0, 0, 0), of = (h: Head) => h.at >= day ? 0 : h.at >= day - 6 * 86_400_000 ? 1 : 2
  return [tr('Hôm nay'), tr('7 ngày qua'), tr('Cũ hơn')].map((t, i): [string, Head[]] => [t, l.filter(h => of(h) === i)]).filter(([, x]) => x.length)
}

/** Tên những thứ trợ lý đã đọc, gộp lại thành các cụm ngắn. */
function readText(list: Read[]): string[] {
  const of = (k: Read['kind']) => list.filter(r => r.kind === k).map(r => `"${r.title}"`), help = of('huongdan'), niches = of('ngach'), ideas = of('ytuong'), files = of('tep')
  return [help.length && tr`hướng dẫn ${help.join(', ')}`, list.some(r => r.kind === 'chung') && tr('danh sách ngách và ý tưởng của bạn'), niches.length && tr`ngách ${niches.join(', ')}`, ideas.length && tr`ý tưởng ${ideas.join(', ')}`, files.length && tr`tệp ${files.join(', ')}`].filter(x => typeof x === 'string')
}
/** Từng việc app đang làm cho câu hỏi này. Chỉ ghi việc đã làm thật: đọc gì, gửi cho AI nào, AI đã viết tới đâu. */
function Steps({ run }: { run: Run }) {
  const reads = readText(run.read ?? []), words = run.text.trim() ? run.text.trim().split(/\s+/).length : 0
  return <Doing since={run.since} at={run.text.length} total={Math.max(run.size, run.text.length * 1.1)} done={[...reads.map(t => tr`Đã đọc ${t}`), !!words && tr`${run.model} đã nhận câu hỏi`]}
    now={words ? tr`${run.model} đang viết câu trả lời, được ${words} chữ` : run.read ? tr`${run.model} đang đọc câu hỏi và suy nghĩ` : tr('Đang tìm thông tin liên quan trong app')} />
}

/** question: câu hỏi điền sẵn khi mở từ con mèo hỗ trợ.
 * Chat với AI: hỏi cách dùng app, hỏi về ngách và ý tưởng của mình, hoặc hỏi bất kỳ điều gì. Trang luôn còn đó khi chuyển sang trang khác, nên câu đang trả lời vẫn chạy tiếp. */
export function TalkPage({ on, question }: { on: boolean; question: { text: string; seq: number } | null }) {
  const app = useApp(), b = app.boot, { ai, models, me } = b.prefs, model = modelOf(ai, models[ai]), { fee } = useAi(), copy = useCopy()
  const [heads, setHeads] = useState<Head[]>([]), [id, setId] = useState<number | null>(null), [talks, setTalks] = useState<Record<number, Talk>>({}), [runs, setRuns] = useState<Record<number, Run>>({}), [errors, setErrors] = useState<Record<number, string>>({})
  const [notes, setNotes] = useState<Record<number, Note>>({}), [refused, setRefused] = useState<{ files: string; models: string[] }>({ files: '', models: [] }), [edit, setEdit] = useState(false), [side, setSide] = useState(false), [over, setOver] = useState(false), [naming, setNaming] = useState<Head | null>(null), [find, setFind] = useState(''), [up, setUp] = useState(false), [putting, setPutting] = useState(false), [, tick] = useState(0)
  const box = useRef<HTMLTextAreaElement>(null), picker = useRef<HTMLInputElement>(null), says = useRef<HTMLDivElement>(null), tail = useRef(true), shown = useRef(on), spot = id ?? 0
  shown.current = on
  const talk = id === null ? null : talks[id] ?? null, run = id === null ? undefined : runs[id], error = id === null ? '' : errors[id] ?? '', note = notes[spot] ?? BLANK, kept = talk?.keep ?? [], mark = [...kept.map(f => f.id), ...note.files.map(f => `m${f.key}`)].join()
  const setNote = (x: Partial<Note>, at = spot) => setNotes(n => ({ ...n, [at]: { ...(n[at] ?? BLANK), ...x } }))
  const kinds = [...kept, ...note.files].map(f => f.kind), now = nowOf(b, kinds, refused.files === mark ? refused.models : []), why = locked(now, ai, model.id), list = better(b, now), rest = b.down[model.id]
  const last = talk?.list.at(-1), ready = (note.text.trim() || note.files.length) && !run && !putting && why !== 'key' && why !== 'tep'

  // Câu hỏi từ nơi khác đưa sang: mở cuộc mới, điền sẵn để người dùng xem rồi tự gửi. Chữ đang soạn dở thì giữ lại.
  useEffect(() => { if (!question) return; show(null); setNotes(n => { const old = n[0] ?? BLANK; return { ...n, 0: { ...old, text: !old.text.trim() ? question.text : old.text.includes(question.text) ? old.text : `${old.text}\n${question.text}` } } }); box.current?.focus({ preventScroll: true }) }, [question])
  const load = () => app.run(async () => setHeads(await call('talks')))
  useEffect(() => { void load() }, [])
  useEffect(() => { if (on) { box.current?.focus({ preventScroll: true }) } }, [on, id])
  useEffect(() => { if (!rest) return; const t = setTimeout(() => tick(n => n + 1), Math.min(2 ** 31 - 1, Math.max(1000, rest.until - Date.now() + 500))); return () => clearTimeout(t) }, [rest?.until]) // tới giờ dùng lại được thì tự mở khóa
  useLayoutEffect(() => { tail.current = true }, [id, talk?.list.length])
  useLayoutEffect(() => { const e = says.current; if (e && tail.current) e.scrollTop = e.scrollHeight }, [id, talk, run, error, why, on, mark])

  const show = (to: number | null) => { setSide(false); setEdit(false); setId(to); if (to !== null && !talks[to]) void app.run(async () => { const t = await call<Talk | null>('talk', to); if (t) setTalks(l => ({ ...l, [to]: l[to] ?? t })); else { setId(null); void load() } }) }
  async function answer(t: Talk) {
    const at = t.id, name = model.name; tail.current = true; setErrors(e => ({ ...e, [at]: '' })); setRuns(r => ({ ...r, [at]: { since: Date.now(), model: name, size: lengthGuess(t.list, me.size), read: null, text: '' } }))
    try { const r = await callLive<Talk | null, Part>(`chat:${at}`, part => setRuns(l => l[at] ? { ...l, [at]: { ...l[at], ...part } } : l), 'chatRun', at); if (r) setTalks(l => ({ ...l, [at]: r })); if (r?.list.at(-1)?.say && !shown.current) app.toast(tr('AI đã trả lời xong ở trang Chat với AI.')) }
    catch (e) { const m = (e as Error).message; setErrors(l => ({ ...l, [at]: m })); if (trouble(m) === 'tep') setRefused(r => { const files = (t.keep ?? []).map(f => f.id).join(); return { files, models: [...(r.files === files ? r.models : []), model.id] } }) }
    setRuns(({ [at]: _, ...l }) => l); void load()
  }
  async function send(text: string, files = note.files) {
    const ask = text.trim() || tr('Xem giúp tôi tệp này.'); setPutting(true)
    const t = await app.run(() => call<Talk>('chatPut', id, ask, [...kept.map(f => f.id), ...files.map((f): Adding => ({ name: f.name, bytes: f.bytes }))], edit)); setPutting(false); if (!t) return
    setNote(BLANK); setEdit(false); setTalks(l => ({ ...l, [t.id]: t })); setId(t.id); void load(); void answer(t)
  }
  const again = () => { if (talk) void answer(talk) }
  async function add(list: Iterable<File>) {
    const got: Fresh[] = []; for (const f of list) { const x = await app.run(() => openFile(f)); if (x) got.push(x) } if (!got.length) return
    setNotes(n => {
      const old = n[spot] ?? BLANK, all = [...old.files, ...got], size = [...kept, ...all].reduce((a, f) => a + f.size, 0)
      if (kept.length + all.length > MAX_FILES) { app.toast(tr`Mỗi câu hỏi gửi kèm được tối đa ${MAX_FILES} tệp.`, true); return n }
      if (size > MAX_BYTES) { app.toast(tr('Các tệp gửi cùng một câu hỏi được tối đa 12 MB. Bỏ bớt tệp rồi gửi lại.'), true); return n }
      return { ...n, [spot]: { ...old, files: all } }
    }); box.current?.focus()
  }
  const drop = (file: number) => talk && app.run(async () => { const t = await call<Talk>('chatHold', talk.id, kept.filter(f => f.id !== file).map(f => f.id)); setTalks(l => ({ ...l, [t.id]: t })) })
  const remove = (h: Head) => app.run(async () => { const undo = await call<number>('deleteTalk', h.id); setTalks(({ [h.id]: _, ...l }) => l); if (id === h.id) setId(null); await load(); app.undo(tr`Đã xóa "${h.title}".`, undo, tr`Đã lấy lại "${h.title}".`, load) })
  const ring = (w: typeof why): ReactNode => !w ? null : <div className="note lock" role="status"><Icon n="lock" /><span><b>{model.name}</b> {tr`chưa dùng được. ${whyText(w, ai, b.down[model.id]?.until)}`}</span>{w === 'key' && <button type="button" className={list.length ? undefined : 'primary'} onClick={() => app.go('caidat', 'key', ai)}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[ai]}`}</button>}<Trade list={list} again={name => app.toast(tr`Đã đổi sang ${name}.`)} /></div>

  return <div className="room" data-side={side || undefined} onKeyDown={e => { if (e.key === 'Escape' && side) setSide(false) }} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }} onDrop={e => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files) }}>
    <aside className="rooms"><button type="button" className="primary" onClick={() => show(null)}><Icon n="add" />{tr('Cuộc trò chuyện mới')}</button>
      {heads.length > FEW && <label className="seekin"><Icon n="tim" /><input type="search" data-find value={find} placeholder={tr('Tìm cuộc trò chuyện')} aria-label={tr('Tìm cuộc trò chuyện')} onChange={e => setFind(e.target.value)} /></label>}
      {heads.length ? <div className="past">{ages(heads.filter(h => matcher(find)(h.title))).map(([age, l]) => <section key={age} aria-label={age}><h2>{age}</h2><ul>{l.map(h => <li key={h.id} aria-current={h.id === id || undefined}><button type="button" title={`${h.title}\n${dateTime(h.at)}`} onClick={() => show(h.id)}><span>{h.title}</span>{runs[h.id] && <i className="spin" aria-label={tr('Đang trả lời')} />}</button>
        <Menu label={tr`Thao tác với ${h.title}`} items={[{ icon: 'sua', text: tr('Đổi tên'), run: () => setNaming(h) }, { icon: 'del', text: tr('Xóa'), run: () => void remove(h) }]} /></li>)}</ul></section>)}{find && !heads.some(h => matcher(find)(h.title)) && <p className="muted">{tr('Không có cuộc trò chuyện nào khớp.')}</p>}</div> : <p className="muted">{tr('Các câu bạn hỏi được lưu ở đây, chỉ trên máy này.')}</p>}</aside>
    {side && <div className="veil" onClick={() => setSide(false)} />}
    <section className="hall">
      <header><button type="button" className="toggle" aria-expanded={side} onClick={() => setSide(!side)}><Icon n="lichsu" />{tr('Các cuộc trò chuyện')}</button><h1>{talk?.title ?? tr('Chat với AI')}</h1>{talk && <button type="button" className="toggle" onClick={() => show(null)}><Icon n="add" />{tr('Cuộc mới')}</button>}</header>
      <div className="says" ref={says} onScroll={() => { const e = says.current; if (!e) return; const gap = e.scrollHeight - e.scrollTop - e.clientHeight; tail.current = gap < 60; setUp(gap > 200) }}>
        {id === null ? <Greet on={on} send={t => void send(t, [])} off={why === 'key' || putting} /> : talk?.list.map((c, i) => <Exchange key={i} c={c} run={c === last ? run : undefined}>
          {c === last && !run && (error ? <div className="warn flat" role="alert"><p>{error}</p><div className="swap"><button type="button" onClick={again}><Icon n="refresh" />{tr('Hỏi lại')}</button>{why && <Trade list={list} again={again} />}</div></div>
            : !c.say ? <div className="note"><p>{tr('Câu này chưa được trả lời.')}</p><button type="button" onClick={again}><Icon n="refresh" />{tr('Hỏi lại')}</button></div> : null)}
          {c !== last && !c.say && <p className="muted">{tr('Câu này chưa được trả lời.')}</p>}
          {!(run && c === last) && (c.say || c === last) && <p className="tail">{c.say && <button type="button" className="ghost" onClick={() => copy(plainOf(c.say))}><Icon n="chep" />{tr('Sao chép')}</button>}{c === last && !run && <>{c.say && <button type="button" className="ghost" onClick={again}><Icon n="refresh" />{tr('Trả lời lại')}</button>}<button type="button" className="ghost" onClick={() => { setEdit(true); setNote({ text: c.ask }); box.current?.focus() }}><Icon n="sua" />{tr('Sửa câu hỏi')}</button></>}</p>}</Exchange>)}</div>
      {up && <div className="lower"><button type="button" aria-label={tr('Xuống cuối cuộc trò chuyện')} title={tr('Xuống cuối cuộc trò chuyện')} onClick={() => { const e = says.current!; tail.current = true; e.scrollTo({ top: e.scrollHeight, behavior: moving() ? 'smooth' : 'auto' }) }}><Icon n="down" /></button></div>}
      {!(error && trouble(error)) && ring(why)}
      <form className="compose" data-over={over || undefined} onSubmit={e => { e.preventDefault(); if (ready) void send(note.text) }}>
        {edit && <p className="editing"><Icon n="sua" />{tr('Đang sửa câu hỏi gần nhất. Gửi đi thì câu trả lời cũ được thay.')}<button type="button" className="text" onClick={() => { setEdit(false); setNote({ text: '' }) }}>{tr('Thôi, không sửa')}</button></p>}
        {kinds.length > 0 && <><ul className="slips" aria-label={tr('Tệp gửi kèm')}>{kept.map(f => <Paper key={f.id} file={f} bad={!takes(ai, f.kind)} drop={() => void drop(f.id)} />)}{note.files.map(f => <Paper key={`m${f.key}`} file={{ name: f.name, kind: f.kind, size: f.size }} thumb={f.thumb} bad={!takes(ai, f.kind)} drop={() => setNote({ files: note.files.filter(x => x !== f) })} />)}</ul>
          <small className="muted">{tr('Các tệp này được gửi kèm mọi câu hỏi cho tới khi bạn bỏ ra.')}</small></>}
        <textarea ref={box} rows={1} value={note.text} maxLength={MAX_ASK} aria-label={tr('Câu hỏi cho AI')} placeholder={over ? tr('Thả tệp vào đây') : tr('Hỏi cách dùng app, hỏi về ngách của bạn, hoặc hỏi bất kỳ điều gì')} onChange={e => setNote({ text: e.target.value })}
          onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files) } }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) void send(note.text) } }} />
        <div className="tray"><input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={e => { void add([...e.target.files ?? []]); e.target.value = '' }} />
          <button type="button" title={tr('Thêm ảnh, PDF, Word, Excel, PowerPoint hoặc tệp chữ, tối đa 12 MB. Kéo thả hoặc dán vào cũng được.')} onClick={() => picker.current?.click()}><Icon n="ghim" />{tr('Thêm tệp')}</button><Brain now={now} off={!!run} />
          <button type="button" className="reading" aria-pressed={me.read} title={me.read ? tr('AI đang được đọc ngách, ý tưởng và bài viết của bạn trong app. Bấm để tắt.') : tr('AI không được đọc ngách, ý tưởng và bài viết của bạn. Bấm để bật.')} onClick={() => void app.run(async () => app.setBoot(await call('setPrefs', { me: { ...me, read: !me.read } })))}><Icon n={me.read ? 'mat' : 'khien'} /><span>{me.read ? tr('Đọc ngách, ý tưởng') : tr('Không đọc ngách, ý tưởng')}</span></button>
          {run ? <button type="button" className="send" onClick={() => void app.run(() => call('chatStop', talk!.id))}><Icon n="dung" />{tr('Dừng')}</button> : <button className="primary send" disabled={!ready}><Icon n="gui" />{tr('Gửi')}</button>}</div></form>
      <p className="muted fine">{tr('AI có thể trả lời sai, điều quan trọng nên kiểm tra lại.')}{fee}</p></section>
    {naming && <Rename h={naming} onClose={() => setNaming(null)} onDone={t => { setTalks(l => l[t.id] ? { ...l, [t.id]: { ...l[t.id]!, title: t.title } } : l); void load() }} />}</div>
}
/** Một câu hỏi và câu trả lời. run: đang được trả lời lại hoặc trả lời lần đầu. */
function Exchange({ c, run, children }: { c: Turn; run?: Run; children?: ReactNode }) {
  const reads = readText(c.read ?? [])
  return <article className="turn"><div className="bubble">{c.files && <ul className="slips">{c.files.map((f, i) => <Paper key={i} file={f} />)}</ul>}<p>{c.ask}</p></div>
    {run ? <>{run.text && <Say text={run.text} live />}<Steps run={run} /></> : c.say && <><Say text={c.say} />{c.cut && <p className="muted">{tr('Bạn đã dừng câu này giữa chừng.')}</p>}<p className="muted basis">{c.by && <b>{c.by}</b>}{reads.length > 0 && <span>{tr`Đã đọc ${reads.join('; ')}.`}</span>}</p></>}{children}</article>
}
/** Chưa hỏi gì: vài câu bấm là hỏi được ngay, lấy theo những gì người dùng đang có trong app. */
function Greet({ on, send, off }: { on: boolean; send(t: string): void; off: boolean }) {
  const app = useApp(), { me } = app.boot.prefs, [mine, setMine] = useState<{ niche?: string; idea?: string; draft?: string }>({}), blank = !me.name.trim() && !me.about.trim() && !me.how.trim()
  useEffect(() => { if (on) void app.run(async () => { const [n, i] = await Promise.all([call<Niche[]>('niches'), call<Idea[]>('ideas')]), draft = i.find(x => x.draft?.opening.text.trim() || x.draft?.parts.length); setMine({ niche: n[0]?.name, draft: draft?.title, idea: i.find(x => x !== draft)?.title }) }) }, [on, app.changed])
  const asks = [app.boot.sample && tr('Làm sao lấy key YouTube miễn phí?'), !mine.niche && tr('Tôi mới bắt đầu, nên làm gì trước trong app?'), me.read && mine.draft && tr`Góp ý phần mở đầu của bài "${mine.draft}"`, me.read && mine.niche && tr`Nghĩ 5 ý tưởng video dài cho ngách "${mine.niche}"`, me.read && mine.idea && tr`Ý tưởng "${mine.idea}" nên kể theo góc nào?`, tr('Làm sao biết một ngách có đáng làm không?'), tr('App này làm được những gì?')].filter(x => typeof x === 'string').slice(0, 5)
  return <div className="greet"><Icon n="hoi" /><h2>{me.name.trim() ? tr`Chào ${me.name.trim()}, bạn muốn hỏi gì?` : tr('Bạn muốn hỏi gì?')}</h2><p className="muted">{tr('Hỏi cách dùng app, nhờ góp ý ngách và bài viết của bạn, hoặc hỏi bất kỳ điều gì. Bạn đính kèm được ảnh và tệp. App không gửi view, sub, kênh hay video của YouTube cho AI.')}</p>
    <ul>{asks.map(t => <li key={t}><button type="button" disabled={off} onClick={() => send(t)}><Icon n="binhluan" />{t}</button></li>)}</ul>
    {blank && <p className="muted"><button type="button" className="ghost" onClick={() => app.go('caidat', 'veban')}><Icon n="toi" />{tr('Cho AI biết về bạn để câu trả lời hợp hơn')}</button></p>}</div>
}
function Rename({ h, onClose, onDone }: { h: Head; onClose(): void; onDone(t: Talk): void }) {
  const app = useApp(), [name, setName] = useState(h.title)
  return <Dialog title={tr('Đổi tên cuộc trò chuyện')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim()) void app.run(async () => { onDone(await call('renameTalk', h.id, name)); onClose() }) }}>
    <label className="block">{tr('Tên mới')}<input autoFocus value={name} maxLength={120} onFocus={e => e.target.select()} onChange={e => setName(e.target.value)} /></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!name.trim()}><Icon n="save" />{tr('Lưu')}</button></div></form></Dialog>
}
