import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type Hit, lengthGuess, type Talk } from '../core/assistant.ts'
import { ACCEPT, MAX_BYTES, MAX_FILES, takes } from '../core/attach.ts'
import { locked } from '../core/choice.ts'
import { modelOf } from '../core/models.ts'
import { type Ai, AI_NAME } from '../core/prefs.ts'
import { plainOf } from '../core/rich.ts'
import type { Adding, Part } from '../core/room.ts'
import { named, type Ref } from '../core/typing.ts'
import type { Idea, Niche } from '../core/types.ts'
import { AskBox, Sayings } from './AskBox.tsx'
import { Brain, whyText } from './Brain.tsx'
import { Keep } from './Keep.tsx'
import { call, callLive, dateTime, Dialog, Icon, trouble, useAi, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { moving } from './motion.ts'
import { type Fresh, openFile, Paper } from './Papers.tsx'
import { useCopy } from './Rich.tsx'
import { better, nowOf, Trade } from './Swap.tsx'
import { Exchange, type Run, Tool } from './Turn.tsx'
import { tr } from '../core/lang.ts'

interface Head { id: number; title: string; at: number; pin: boolean }
/** Chữ, tệp và mục được nhắc đang soạn dở, nhớ riêng cho từng cuộc trò chuyện. */
interface Note { text: string; files: Fresh[]; refs: Ref[] }
const BLANK: Note = { text: '', files: [], refs: [] }
/** Ít hơn chừng này cuộc trò chuyện thì nhìn là thấy, chưa cần ô tìm. */
const FEW = 3
/** Chia danh sách: cuộc đã ghim đứng đầu, còn lại theo lần nhắn gần nhất. */
function ages(l: Head[]): [string, Head[]][] {
  const day = new Date().setHours(0, 0, 0, 0), of = (h: Head) => h.pin ? 0 : h.at >= day ? 1 : h.at >= day - 6 * 86_400_000 ? 2 : 3
  return [tr('Đã ghim'), tr('Hôm nay'), tr('7 ngày qua'), tr('Cũ hơn')].map((t, i): [string, Head[]] => [t, l.filter(h => of(h) === i)]).filter(([, x]) => x.length)
}

/** question: câu hỏi điền sẵn khi mở từ con mèo hỗ trợ hay từ nút Hỏi AI ở trang khác.
 * Chat với AI: hỏi bất kỳ điều gì, trong đó có cách dùng app, ngách và ý tưởng của mình. Trang luôn còn đó khi chuyển sang trang khác, nên câu đang trả lời vẫn chạy tiếp. */
export function TalkPage({ on, question }: { on: boolean; question: { text: string; ref?: Ref; seq: number } | null }) {
  const app = useApp(), b = app.boot, { ai, models, me } = b.prefs, model = modelOf(ai, models[ai]), { fee } = useAi(), copy = useCopy()
  const [heads, setHeads] = useState<Head[]>([]), [id, setId] = useState<number | null>(null), [talks, setTalks] = useState<Record<number, Talk>>({}), [runs, setRuns] = useState<Record<number, Run>>({}), [errors, setErrors] = useState<Record<number, string>>({})
  const [notes, setNotes] = useState<Record<number, Note>>({}), [refused, setRefused] = useState<{ files: string; models: string[] }>({ files: '', models: [] }), [edit, setEdit] = useState<{ at: number; draft: Note } | null>(null), [side, setSide] = useState(false), [thin, setThin] = useState(localStorage.rooms === '1'), [over, setOver] = useState(false), [naming, setNaming] = useState<Head | null>(null), [find, setFind] = useState(''), [hits, setHits] = useState<Hit[] | null>(null), [lit, setLit] = useState<number | null>(null), [up, setUp] = useState(false), [putting, setPutting] = useState(false), [picks, setPicks] = useState(false), [sayings, setSayings] = useState(false), [, tick] = useState(0)
  const room = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), picker = useRef<HTMLInputElement>(null), says = useRef<HTMLDivElement>(null), tail = useRef(true), shown = useRef(on), spot = id ?? 0, goal = useRef<{ id: number; at: number } | null>(null)
  shown.current = on
  const talk = id === null ? null : talks[id] ?? null, run = id === null ? undefined : runs[id], error = id === null ? '' : errors[id] ?? '', note = notes[spot] ?? BLANK, kept = talk?.keep ?? [], mark = [...kept.map(f => f.id), ...note.files.map(f => `m${f.key}`)].join()
  const setNote = (x: Partial<Note>, at = spot) => setNotes(n => ({ ...n, [at]: { ...(n[at] ?? BLANK), ...x } })), setTalk = (t: Talk) => setTalks(l => ({ ...l, [t.id]: t }))
  const kinds = [...kept, ...note.files].map(f => f.kind), now = nowOf(b, kinds, refused.files === mark ? refused.models : []), why = locked(now, ai, model.id), list = better(b, now), rest = b.down[model.id]
  const last = talk?.list.at(-1), ready = (note.text.trim() || note.files.length) && !run && !putting && why !== 'key' && why !== 'tep'

  // Câu hỏi từ nơi khác đưa sang: mở cuộc mới, điền sẵn để người dùng xem rồi tự gửi. Chữ đang soạn dở thì giữ lại.
  useEffect(() => { if (!question) return; show(null); setNotes(n => { const old = n[0] ?? BLANK; return { ...n, 0: { ...old, refs: question.ref ? [...old.refs, question.ref] : old.refs, text: !old.text.trim() ? question.text : old.text.includes(question.text) ? old.text : `${old.text}\n${question.text}` } } }); box.current?.focus({ preventScroll: true }) }, [question])
  const load = () => app.run(async () => setHeads(await call('talks')))
  useEffect(() => { void load() }, [])
  useEffect(() => { if (on) { box.current?.focus({ preventScroll: true }) } }, [on, id])
  useEffect(() => { if (!rest) return; const t = setTimeout(() => tick(n => n + 1), Math.min(2 ** 31 - 1, Math.max(1000, rest.until - Date.now() + 500))); return () => clearTimeout(t) }, [rest?.until]) // tới giờ dùng lại được thì tự mở khóa
  // Tìm cả trong nội dung. Gõ liên tục thì đợi ngừng tay mới tìm, kết quả tới muộn của chữ cũ thì bỏ.
  useEffect(() => { if (!find.trim()) { setHits(null); return } let mine = true; const t = setTimeout(() => void app.run(async () => { const l = await call<Hit[]>('findTalks', find); if (mine) setHits(l) }), 150); return () => { mine = false; clearTimeout(t) } }, [find, heads])
  useEffect(() => { if (lit === null) return; const t = setTimeout(() => setLit(null), 2000); return () => clearTimeout(t) }, [lit])
  useLayoutEffect(() => { tail.current = true }, [id, talk?.list.length])
  useLayoutEffect(() => {
    const e = says.current, to = goal.current; if (!e) return
    if (to && to.id === id && talk) { goal.current = null; const t = e.querySelectorAll('.turn')[to.at]; if (t) { tail.current = false; e.scrollTop += t.getBoundingClientRect().top - e.getBoundingClientRect().top - 12; setLit(to.at); return } }
    if (tail.current) e.scrollTop = e.querySelector('.greet') ? 0 : e.scrollHeight // chưa có câu nào thì đang hiện lời chào, phải thấy từ đầu
  }, [id, talk, run, error, why, on, mark])

  const unedit = () => { if (edit) setNote(edit.draft); setEdit(null) }
  const open = (to: number) => app.run(async () => { const t = await call<Talk | null>('talk', to); if (t) setTalk(t); else { setId(null); void load() } })
  /** at: lượt hỏi cần cuộn tới, khi mở từ ô tìm. */
  const show = (to: number | null, at: number | null = null) => { setSide(false); unedit(); goal.current = to !== null && at !== null ? { id: to, at } : null; setId(to); if (to !== null && (!talks[to] || at !== null)) void open(to) }
  /** as: model người dùng chọn cho riêng lần này. Không có thì dùng model trong Cài đặt. */
  async function answer(t: Talk, as?: { ai: Ai; model: string }) {
    const at = t.id, used = as ? modelOf(as.ai, as.model) : model; tail.current = true; setErrors(e => ({ ...e, [at]: '' })); setRuns(r => ({ ...r, [at]: { since: Date.now(), model: used.name, size: lengthGuess(t.list), read: null, text: '', more: false } }))
    try { const r = await callLive<Talk | null, Part>(`chat:${at}`, part => setRuns(l => l[at] ? { ...l, [at]: { ...l[at], ...part } } : l), 'chatRun', at, as); if (r) setTalk(r); if (r?.list.at(-1)?.say && !shown.current) app.toast(tr('AI đã trả lời xong ở trang Chat với AI.')) }
    catch (e) { const m = (e as Error).message; setErrors(l => ({ ...l, [at]: m })); if (trouble(m) === 'tep') setRefused(r => { const files = (t.keep ?? []).map(f => f.id).join(); return { files, models: [...(r.files === files ? r.models : []), used.id] } }) }
    setRuns(({ [at]: _, ...l }) => l); void load()
  }
  /** quick: bấm một câu gợi ý, chữ và tệp đang soạn dở thì để yên. */
  async function send(text: string, quick = false) {
    const ask = text.trim() || tr('Xem giúp tôi tệp này.'), files = quick ? [] : note.files, gone = edit && talk ? talk.list.length - edit.at - 1 : 0; setPutting(true)
    const r = await app.run(() => call<{ talk: Talk; undo: number }>('chatPut', id, ask, [...kept.map(f => f.id), ...files.map((f): Adding => ({ name: f.name, bytes: f.bytes }))], edit?.at ?? null, quick ? [] : named(ask, note.refs))); setPutting(false); if (!r) return
    const t = r.talk; if (!quick) setNote(edit ? edit.draft : BLANK); setEdit(null); setTalk(t); setId(t.id); void load(); void answer(t)
    if (r.undo) app.undo(gone ? tr`Đã sửa câu hỏi và bỏ ${gone} câu sau nó.` : tr('Đã sửa câu hỏi.'), r.undo, tr('Đã lấy lại cuộc trò chuyện như trước khi sửa.'), async () => { setErrors(l => ({ ...l, [t.id]: '' })); await open(t.id); void load() })
  }
  const again = (who?: Ai, model?: string) => { if (talk) void answer(talk, who && model ? { ai: who, model } : undefined) }
  /** Sửa câu hỏi thứ at. Tệp của câu đó đã bỏ ra thì gắn lại, để câu sửa vẫn có đủ thứ nó hỏi. */
  const change = (at: number) => { const c = talk?.list[at]; if (!c || !talk) return; setEdit({ at, draft: edit?.draft ?? note }); setNote({ text: c.ask, refs: c.refs ?? [] }); box.current?.focus(); const lost = (c.files ?? []).flatMap(f => f.id !== undefined && !kept.some(k => k.id === f.id) ? [f.id] : []); if (lost.length) void app.run(async () => setTalk(await call('chatHold', talk.id, [...kept.map(f => f.id), ...lost]))) }
  async function add(list: Iterable<File>) {
    const got: Fresh[] = []; for (const f of list) { const x = await app.run(() => openFile(f)); if (x) got.push(x) } if (!got.length) return
    setNotes(n => {
      const old = n[spot] ?? BLANK, all = [...old.files, ...got], size = [...kept, ...all].reduce((a, f) => a + f.size, 0)
      if (kept.length + all.length > MAX_FILES) { app.toast(tr`Mỗi câu hỏi gửi kèm được tối đa ${MAX_FILES} tệp.`, true); return n }
      if (size > MAX_BYTES) { app.toast(tr('Các tệp gửi cùng một câu hỏi được tối đa 12 MB. Bỏ bớt tệp rồi gửi lại.'), true); return n }
      return { ...n, [spot]: { ...old, files: all } }
    }); box.current?.focus()
  }
  const drop = (file: number) => talk && app.run(async () => setTalk(await call('chatHold', talk.id, kept.filter(f => f.id !== file).map(f => f.id))))
  const remove = (h: Head) => app.run(async () => { const undo = await call<number>('deleteTalk', h.id); setTalks(({ [h.id]: _, ...l }) => l); if (id === h.id) setId(null); await load(); app.undo(tr`Đã xóa "${h.title}".`, undo, tr`Đã lấy lại "${h.title}".`, load) })
  const pin = (h: Head) => app.run(async () => { await call('pinTalk', h.id, !h.pin); await load() }), flip = (at: number, to: number) => talk && app.run(async () => setTalk(await call('chatPick', talk.id, at, to)))
  /** Cửa sổ rộng thì cột trái nằm cạnh và thu gọn được. Cửa sổ hẹp thì nó trượt ra đè lên. */
  const fold = (on: boolean) => { localStorage.rooms = on ? '1' : '0'; setThin(on) }, rooms = () => { if (thin && (room.current?.clientWidth ?? 0) > 760) fold(false); else setSide(!side) }
  const ring = (w: typeof why): ReactNode => !w ? null : <div className="note lock" role="status"><Icon n="lock" /><span><b>{model.name}</b> {tr`chưa dùng được. ${whyText(w, ai, b.down[model.id]?.until)}`}</span>{w === 'key' && <button type="button" className={list.length ? undefined : 'primary'} onClick={() => app.go('caidat', 'key', ai)}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[ai]}`}</button>}<Trade list={list} again={name => app.toast(tr`Đã đổi sang ${name}.`)} /></div>
  const line = (h: Head, hit?: Hit) => <li key={h.id} aria-current={h.id === id || undefined}><button type="button" title={`${h.title}\n${dateTime(h.at)}`} onClick={() => show(h.id, hit?.at ?? null)}>{h.pin && <Icon n="dinh" />}<span>{h.title}{hit?.bit && <small>{hit.bit[0]}<mark>{hit.bit[1]}</mark>{hit.bit[2]}</small>}</span>{runs[h.id] && <i className="spin" aria-label={tr('Đang trả lời')} />}</button>
    <Menu label={tr`Thao tác với ${h.title}`} items={[{ icon: h.pin ? 'bodinh' : 'dinh', text: h.pin ? tr('Bỏ ghim') : tr('Ghim lên đầu'), run: () => void pin(h) }, { icon: 'sua', text: tr('Đổi tên'), run: () => setNaming(h) }, { icon: 'del', text: tr('Xóa'), run: () => void remove(h) }]} /></li>
  const found = hits?.flatMap(x => { const h = heads.find(h => h.id === x.id); return h ? [line(h, x)] : [] })

  return <div className="room" ref={room} data-side={side || undefined} data-thin={thin || undefined} onKeyDown={e => { if (e.key === 'Escape' && side) setSide(false) }} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }} onDrop={e => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files) }}>
    <aside className="rooms"><div className="rooms-top"><button type="button" className="primary" onClick={() => show(null)}><Icon n="add" />{tr('Cuộc trò chuyện mới')}</button><Tool icon="thugon" name={tr('Thu gọn danh sách')} run={() => side ? setSide(false) : fold(true)} /></div>
      {heads.length > FEW && <label className="seekin"><Icon n="tim" /><input type="search" data-find value={find} placeholder={tr('Tìm cuộc trò chuyện')} title={tr('Tìm cả trong tên và nội dung')} aria-label={tr('Tìm trong các cuộc trò chuyện')} onChange={e => setFind(e.target.value)} /></label>}
      {heads.length ? <div className="past">{found ? found.length ? <section aria-label={tr('Kết quả tìm')}><h2>{tr`${found.length} cuộc trò chuyện khớp`}</h2><ul>{found}</ul></section> : <p className="muted">{tr('Không có cuộc trò chuyện nào khớp.')}</p> : ages(heads).map(([age, l]) => <section key={age} aria-label={age}><h2>{age}</h2><ul>{l.map(h => line(h))}</ul></section>)}</div> : <p className="muted">{tr('Các câu bạn hỏi được lưu ở đây, chỉ trên máy này.')}</p>}</aside>
    {side && <div className="veil" onClick={() => setSide(false)} />}
    <section className="hall">
      <header><button type="button" className="toggle" aria-expanded={side} title={tr('Các cuộc trò chuyện')} onClick={rooms}><Icon n="moray" /><span>{tr('Các cuộc trò chuyện')}</span></button><h1>{talk?.title ?? tr('Chat với AI')}</h1>{talk && <button type="button" className="toggle" onClick={() => show(null)}><Icon n="add" />{tr('Cuộc mới')}</button>}</header>
      <div className="says" ref={says} onScroll={() => { const e = says.current; if (!e) return; const gap = e.scrollHeight - e.scrollTop - e.clientHeight; tail.current = gap < 60; setUp(gap > 200) }}>
        {id === null ? <Greet on={on} send={t => void send(t, true)} off={why === 'key' || putting} /> : talk?.list.map((c, i) => <Exchange key={i} c={c} run={c === last ? run : undefined} lost={!!edit && i > edit.at} lit={lit === i} pick={to => void flip(i, to)}>
          {c === last && !run && (error ? <div className="warn flat" role="alert"><p>{error}</p><div className="swap"><button type="button" onClick={() => again()}><Icon n="refresh" />{tr('Hỏi lại')}</button>{why && <Trade list={list} again={() => again()} />}</div></div>
            : !c.say ? <div className="note"><p>{tr('Câu này chưa được trả lời.')}</p><button type="button" onClick={() => again()}><Icon n="refresh" />{tr('Hỏi lại')}</button></div> : null)}
          {c !== last && !c.say && <p className="muted">{tr('Câu này chưa được trả lời.')}</p>}
          {!(run && c === last) && <div className="deeds" role="group" aria-label={tr('Thao tác với câu này')}>{c.say && <Tool icon="chep" name={tr('Sao chép')} run={() => copy(plainOf(c.say))} />}{c.say && c === last && <Brain now={now} again={again} />}<Tool icon="sua" name={tr('Sửa câu hỏi')} off={!!run} run={() => change(i)} />{c.say && <Keep c={c} />}</div>}
          {c === last && !run && !error && !edit && !!c.next?.length && <ul className="ahead" aria-label={tr('Hỏi tiếp')}>{c.next.map(t => <li key={t}><button type="button" disabled={why === 'key' || putting} onClick={() => void send(t, true)}><Icon n="binhluan" />{t}</button></li>)}</ul>}</Exchange>)}</div>
      {up && <div className="lower"><button type="button" aria-label={tr('Xuống cuối cuộc trò chuyện')} title={tr('Xuống cuối cuộc trò chuyện')} onClick={() => { const e = says.current!; tail.current = true; e.scrollTo({ top: e.scrollHeight, behavior: moving() ? 'smooth' : 'auto' }) }}><Icon n="down" /></button></div>}
      {!(error && trouble(error)) && ring(why)}
      <form className="compose" data-over={over || undefined} onSubmit={e => { e.preventDefault(); if (ready) void send(note.text) }}>
        {edit && talk && <p className="editing"><Icon n="sua" />{edit.at === talk.list.length - 1 ? tr('Đang sửa câu hỏi gần nhất. Gửi đi thì câu trả lời cũ được thay.') : tr`Đang sửa một câu hỏi cũ. Gửi đi thì ${talk.list.length - 1 - edit.at} câu sau nó bị bỏ, bạn vẫn hoàn tác được.`}<button type="button" className="text" onClick={unedit}>{tr('Thôi, không sửa')}</button></p>}
        {kinds.length > 0 && <><ul className="slips" aria-label={tr('Tệp gửi kèm')}>{kept.map(f => <Paper key={f.id} file={f} bad={!takes(ai, f.kind)} drop={() => void drop(f.id)} />)}{note.files.map(f => <Paper key={`m${f.key}`} file={{ name: f.name, kind: f.kind, size: f.size }} thumb={f.thumb} bad={!takes(ai, f.kind)} drop={() => setNote({ files: note.files.filter(x => x !== f) })} />)}</ul>
          <small className="muted">{tr('Các tệp này được gửi kèm mọi câu hỏi cho tới khi bạn bỏ ra.')}</small></>}
        <AskBox box={box} text={note.text} refs={note.refs} label={tr('Câu hỏi cho AI')} hint={over ? tr('Thả tệp vào đây') : tr('Hỏi bất kỳ điều gì, gõ @ để nhắc tới ngách hoặc ý tưởng')} change={(text, ref) => setNote({ text, ...(ref && { refs: [...note.refs, ref] }) })} send={() => { if (ready) void send(note.text) }} paste={e => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files) } }} menu={picks} setMenu={setPicks} manage={() => setSayings(true)} />
        <div className="tray"><input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={e => { void add([...e.target.files ?? []]); e.target.value = '' }} />
          <button type="button" className="tool" aria-label={tr('Thêm tệp')} title={tr('Thêm ảnh, PDF, Word, Excel, PowerPoint hoặc tệp chữ, tối đa 12 MB. Kéo thả hoặc dán vào cũng được.')} onClick={() => picker.current?.click()}><Icon n="ghim" /></button>
          <button type="button" className="tool" aria-label={tr('Cho AI đọc ngách, ý tưởng')} aria-pressed={me.read} title={me.read ? tr('AI đang được đọc ngách, ý tưởng và bài viết của bạn trong app. Bấm để tắt.') : tr('AI chỉ đọc mục bạn nhắc bằng @, không đọc ngách, ý tưởng và bài viết khác. Bấm để bật.')} onClick={() => void app.run(async () => { app.setBoot(await call('setPrefs', { me: { ...me, read: !me.read } })); app.toast(me.read ? tr('AI chỉ còn đọc mục bạn nhắc bằng @.') : tr('AI được đọc ngách, ý tưởng và bài viết của bạn.')) })}><Icon n={me.read ? 'mat' : 'khuat'} /></button>
          <button type="button" className="tool" aria-label={tr('Câu dặn mẫu')} title={tr('Câu dặn mẫu, hoặc gõ / ở đầu câu')} aria-expanded={picks} onMouseDown={e => e.preventDefault()} onClick={() => { box.current?.focus(); setPicks(!picks) }}><Icon n="dan" /></button>
          <Brain now={now} off={!!run} />
          {run ? <button type="button" className="send" aria-label={tr('Dừng')} title={tr('Dừng')} onClick={() => void app.run(() => call('chatStop', talk!.id))}><Icon n="dung" /></button> : <button className="primary send" aria-label={edit ? tr('Gửi câu đã sửa') : tr('Gửi')} title={tr('Gửi')} disabled={!ready}><Icon n="gui" /></button>}</div></form>
      <p className="muted fine">{tr('AI có thể trả lời sai, điều quan trọng nên kiểm tra lại.')}{fee}</p></section>
    {sayings && <Sayings start={note.text} onClose={() => setSayings(false)} />}
    {naming && <Rename h={naming} onClose={() => setNaming(null)} onDone={t => { setTalks(l => l[t.id] ? { ...l, [t.id]: { ...l[t.id]!, title: t.title } } : l); void load() }} />}</div>
}
/** Câu gợi ý ngoài chuyện làm kênh, để người dùng thấy hỏi gì cũng được. */
const ANY = ['Lên thực đơn 3 ngày, mỗi bữa nấu dưới 30 phút', 'Giải thích lạm phát cho người mới', 'Viết giúp tôi email xin nghỉ phép một ngày']
/** Chưa hỏi gì: vài câu bấm là hỏi được ngay. Ba câu đầu theo những gì người dùng đang có trong app, ba câu sau là chuyện bất kỳ. */
function Greet({ on, send, off }: { on: boolean; send(t: string): void; off: boolean }) {
  const app = useApp(), { me } = app.boot.prefs, [mine, setMine] = useState<{ niche?: string; idea?: string; draft?: string }>({}), blank = !me.name.trim() && !me.about.trim() && !me.how.trim()
  useEffect(() => { if (on) void app.run(async () => { const [n, i] = await Promise.all([call<Niche[]>('niches'), call<Idea[]>('ideas')]), draft = i.find(x => x.draft?.opening.text.trim() || x.draft?.parts.length); setMine({ niche: n[0]?.name, draft: draft?.title, idea: i.find(x => x !== draft)?.title }) }) }, [on, app.changed])
  const asks = [app.boot.sample && tr('Làm sao lấy key YouTube miễn phí?'), !mine.niche && tr('Tôi mới bắt đầu, nên làm gì trước trong app?'), me.read && mine.draft && tr`Góp ý phần mở đầu của bài "${mine.draft}"`, me.read && mine.niche && tr`Nghĩ 5 ý tưởng video dài cho ngách "${mine.niche}"`, me.read && mine.idea && tr`Ý tưởng "${mine.idea}" nên kể theo góc nào?`, tr('Làm sao biết một ngách có đáng làm không?'), tr('App này làm được những gì?')].filter(x => typeof x === 'string').slice(0, 3).concat(ANY.map(t => tr(t)))
  return <div className="greet"><Icon n="hoi" /><h2>{me.name.trim() ? tr`Chào ${me.name.trim()}, bạn muốn hỏi gì?` : tr('Bạn muốn hỏi gì?')}</h2><p className="muted">{tr('Chủ đề nào cũng được: học hành, công việc, đời sống, viết lách, lập trình, hay chuyện làm kênh và cách dùng app. Bạn đính kèm được ảnh và tệp. App không gửi view, sub, kênh hay video của YouTube cho AI.')}</p>
    <ul>{asks.map(t => <li key={t}><button type="button" disabled={off} onClick={() => send(t)}><Icon n="binhluan" />{t}</button></li>)}</ul>
    {blank && <p className="muted"><button type="button" className="ghost" onClick={() => app.go('caidat', 'veban')}><Icon n="toi" />{tr('Cho AI biết về bạn để câu trả lời hợp hơn')}</button></p>}</div>
}
function Rename({ h, onClose, onDone }: { h: Head; onClose(): void; onDone(t: Talk): void }) {
  const app = useApp(), [name, setName] = useState(h.title)
  return <Dialog title={tr('Đổi tên cuộc trò chuyện')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim()) void app.run(async () => { onDone(await call('renameTalk', h.id, name)); onClose() }) }}>
    <label className="block">{tr('Tên mới')}<input autoFocus value={name} maxLength={120} onFocus={e => e.target.select()} onChange={e => setName(e.target.value)} /></label>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={!name.trim()}><Icon n="save" />{tr('Lưu')}</button></div></form></Dialog>
}
