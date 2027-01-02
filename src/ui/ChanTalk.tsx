import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Fact } from '../core/chanhow.ts'
import { ASKS, forReading, type Kept, MOST, refs, type Reply, type RowKey, ROWS, type Tale } from '../core/chantalk.ts'
import type { Channel, Row, Video } from '../core/types.ts'
import { AskButton, AskState, type How as Way, useAsking } from './Asking.tsx'
import { CopyButton, VideoPick } from './ChanAi.tsx'
import { call, Dialog, fmt, Icon, useAi, useApp } from './lib.tsx'
import { PullState, usePull } from './Pull.tsx'
import { Blank } from './Split.tsx'
import { tr } from '../core/lang.ts'

interface Hear { channel: string; videos: string[] }
const TELL: Way<Hear> = { memo: 'kenhke', long: 1300, key: x => `kenhke:${x.channel}`, cmd: 'chanTell', args: x => [x.channel, x.videos] }
const SAY: Way<Hear & { ask: string }> = { memo: 'kenhhoi', long: 800, key: x => `kenhhoi:${x.channel}`, cmd: 'chanSay', args: x => [x.channel, x.videos, x.ask] }
const KEYS = Object.keys(ROWS) as RowKey[]
/** Kênh đã tự kể một lần trong lần mở app này. Hỏng thì chờ người dùng bấm, không tự thử lại. */
const tried = new Set<string>()
/** Nhờ AI nghe thêm một video rồi trả lời câu này. Con mèo dùng để mời hỏi tiếp. */
export type AskAbout = (v: Video, ask: string) => void
/** Cột AI của trang Soi kênh: kể kênh làm thế nào, rồi trả lời mọi câu hỏi về kênh. part: phần đang xem, để gợi ý câu hỏi cho đúng. told: các điều app tự rút ra, hiện dưới câu trả lời khi câu hỏi chạm tới số liệu. */
export function ChanTalk({ c, list, part, told, light, open, close, about }: { c: Channel; list: Video[]; part: keyof typeof ASKS; told: Fact[]; light(f: Fact): void; open: boolean; close(): void; about: RefObject<AskAbout | null> }) {
  const app = useApp(), { who, name, payee } = useAi(), at = useMemo(() => new Map(list.map(v => [v.id, v])), [list]), tops = useMemo(() => [...list].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)), [list]), vids = (ids: string[]) => ids.flatMap(i => at.get(i) ?? [])
  const [kept, setKept] = useState<Kept | null | undefined>(undefined), [have, setHave] = useState<string[]>([]), [on, setOn] = useState<string[]>([]), [picks, setPicks] = useState<string[] | null>(null), [text, setText] = useState(''), [going, setGoing] = useState<'' | 'ke' | 'hoi'>(''), [job, setJob] = useState<'ke' | 'hoi'>('ke'), [asked, setAsked] = useState('')
  const tell = useAsking<Hear, Tale>(`kenhke:${c.id}`, TELL), say = useAsking<Hear & { ask: string }, Reply>(`kenhhoi:${c.id}`, SAY), pull = usePull(), live = useRef(true), turn = useRef(0), again = useRef(() => {}), box = useRef<HTMLElement>(null), log = useRef<HTMLDivElement>(null), tail = useRef(false)
  const read = async () => { const [k, w] = await Promise.all([call<Kept | null>('chanHeard', c.id), call<{ scripts: string[] }>('chanWork', c.id, tops.map(v => v.id))]); if (live.current) { setKept(k); setHave(w.scripts) } return { k, have: w.scripts } }
  /** Lấy đủ lời của các video rồi mới hỏi. */
  const run = async (what: 'ke' | 'hoi', ids: string[], f: () => Promise<unknown>) => {
    const t = ++turn.current; again.current = () => void run(what, ids, f); setJob(what); setGoing(what); const ok = await pull.get(vids(ids)); if (!live.current || t !== turn.current) return; setGoing(''); if (ok) await f()
  }
  const doTell = (ids: string[]) => { tail.current = false; say.clear(); setAsked(''); void run('ke', ids, () => tell.ask({ channel: c.id, videos: ids })) }, doAsk = (q: string, ids = on) => { const ask = q.trim(); if (!ask || busy || !ids.length) return; say.clear(); setAsked(ask); setText(''); tail.current = true; void run('hoi', ids, () => say.ask({ channel: c.id, videos: ids, ask })) }
  const busy = !!going || tell.busy || say.busy, stop = () => { turn.current++; pull.clear(); setGoing(''); if (tell.busy) tell.clear(); if (say.busy) say.clear(); setAsked('') }
  useEffect(() => { live.current = true; void app.run(async () => { const { k, have } = await read(), old = k?.tale?.videos.filter(i => at.has(i)) ?? [], ids = old.length ? old : forReading(list, new Set(have)); if (!live.current) return; setOn(ids)
    // AI miễn phí thì kể luôn khi vừa mở kênh. AI tính phí thì chờ người dùng bấm. Dữ liệu mẫu không có video thật để nghe, trừ khi máy đã có lời.
    if (!k?.tale && who && !payee && ids.length && !tell.busy && !tried.has(c.id) && (!app.boot.sample || ids.every(i => have.includes(i)))) { tried.add(c.id); doTell(ids) } }); return () => { live.current = false; turn.current++ } }, [])
  // Trả lời xong thì đọc lại từ máy rồi mới bỏ phần đang viết, kể cả khi câu hỏi được gửi từ lần mở trang trước.
  useEffect(() => { if (tell.got || say.got) void app.run(async () => { await read(); if (tell.got) tell.clear(); if (say.got) { say.clear(); setAsked('') } }) }, [tell.got, say.got])
  useEffect(() => { about.current = (v, ask) => { const ids = [v.id, ...on.filter(i => i !== v.id)].slice(0, 3); setOn(ids); doAsk(ask, ids) }; return () => { about.current = null } })
  // Cột luôn vừa tới đáy cửa sổ, chừa đúng khoảng trống đáy trang cho con mèo, để ô hỏi không bao giờ bị đẩy khỏi màn hình. Đo theo khung bao ngoài chứ không theo chính cột, kẻo cuộn tới cuối trang cột tự phình.
  useLayoutEffect(() => {
    const e = box.current!, desk = e.parentElement!, m = e.closest('main')!, fit = () => { const r = m.getBoundingClientRect(); e.style.setProperty('--tall', `${Math.max(320, Math.floor(r.bottom - parseFloat(getComputedStyle(m).paddingBottom) - Math.max(r.top, desk.getBoundingClientRect().top)))}px`) }, o = new ResizeObserver(fit)
    fit(); o.observe(m); o.observe(desk); m.addEventListener('scroll', fit, { passive: true }); return () => { o.disconnect(); m.removeEventListener('scroll', fit) }
  }, [app.boot.prefs.cat])
  useEffect(() => { const e = log.current; if (e && tail.current) e.scrollTop = e.scrollHeight })
  const tale = tell.shown ?? kept?.tale ?? null, talks = kept?.talks ?? [], now = asked || (say.busy || say.error ? say.x?.ask : '') || '', part1 = say.shown, had = new Set([...talks.map(t => t.ask), now]), chips = [...(talks.at(-1)?.next ?? []), ...ASKS[part].map(q => tr(q))].filter((q, i, l) => !had.has(q) && l.indexOf(q) === i).slice(0, 3), seconds = vids(on)
  const answer = (t: Reply, typing?: boolean) => <><Lines say={t.say} videos={t.videos} at={at} c={c} typing={typing} />{!typing && t.videos.join() !== on.join() && <p className="kwas">{tr`Lúc đó AI nghe: ${vids(t.videos).map((v, i) => `${i + 1}. ${v.title}`).join('; ')}`}</p>}{t.see.flatMap(k => told.find(f => f.key === k) ?? []).map(f => <button key={f.key} type="button" className="kseen" disabled={!f.ids.length} title={tr('App đếm từ số liệu của kênh')} onClick={() => light(f)}><Icon n="phantich" /><span><b>{f.say}</b><small>{f.more}</small></span></button>)}</>
  const pulling = (what: 'ke' | 'hoi') => job === what && <PullState p={pull} videos={vids(on)} label={what === 'ke' ? tr('Kể lại') : tr('Hỏi')} again={() => again.current()} />
  return <aside ref={box} className="ktalk" data-open={open || undefined} aria-label={tr('Hỏi AI về kênh')}>
    <header><h3><Icon n="ai" />{tr('Hỏi AI về kênh')}</h3>{busy && <button type="button" className="ghost" onClick={stop}><Icon n="dung" />{tr('Dừng')}</button>}{!busy && talks.length > 0 && <button type="button" className="only ghost" aria-label={tr('Xóa các câu đã hỏi')} title={tr('Xóa các câu đã hỏi')} onClick={() => void app.run(async () => { const undo = await call<number>('chanHush', c.id); await read(); app.undo(tr('Đã xóa các câu đã hỏi.'), undo, tr('Đã lấy lại các câu đã hỏi.'), read) })}><Icon n="del" /></button>}<button type="button" className="only ghost kshut" aria-label={tr('Đóng')} title={tr('Đóng')} onClick={close}><Icon n="clear" /></button></header>
    {seconds.length > 0 && <div className="kears"><p>{name ? tr`${name} nghe lời của ${seconds.length} video:` : tr`AI nghe lời của ${seconds.length} video:`}<button type="button" className="text" disabled={busy} onClick={() => setPicks(on)}>{tr('Đổi video')}</button></p><ol>{seconds.map((v, i) => <li key={v.id}><button type="button" title={v.title} onClick={() => app.cover(rowOf(c, v), seconds.map(v => rowOf(c, v)))}><i>{i + 1}</i>{v.thumb ? <img src={v.thumb} alt="" loading="lazy" /> : <span className="noimg" />}<span>{v.title}</span></button></li>)}</ol></div>}
    <div className="klog" ref={log} aria-live="polite" onScroll={() => { const e = log.current; if (e && busy) tail.current = e.scrollHeight - e.scrollTop - e.clientHeight < 48 }}>
      {pulling('ke')}{job === 'ke' && <AskState a={tell} sent={tr`Đã gửi lời của ${seconds.length} video cho ${name ?? 'AI'}`} now={tr`${name ?? 'AI'} đang kể…`} />}
      {tale ? <section className="ktale" aria-label={tr('Kênh này làm thế nào, AI kể')}><p className="klead">{tale.line}</p><dl>{KEYS.filter(k => tale[k]).map((k, i, l) => <div key={k}><dt>{tr(ROWS[k])}</dt><dd><Lines say={tale[k]} videos={tale.videos} at={at} c={c} typing={tell.busy && i === l.length - 1} /></dd></div>)}</dl>{!busy && <div className="acts"><button type="button" className="ghost" disabled={!on.length} onClick={() => doTell(on)}><Icon n="refresh" />{tale.videos.join() === on.join() ? tr('Kể lại') : tr('Kể theo video mới chọn')}</button><CopyButton text={[tale.line, ...KEYS.filter(k => tale[k]).map(k => `${tr(ROWS[k])}: ${tale[k]}`)].join('\n')} /></div>}</section>
        : going === 'ke' || tell.busy ? <Blank n={5} /> : kept !== undefined && !tell.error && !pull.bad && !pull.lack.length && <div className="kstart"><p>{tr('AI nghe lời trong video rồi kể: họ mở đầu, dẫn chuyện, giữ người xem và kết ra sao, kèm chỗ để bạn bấm tới xem.')}</p><AskButton main text={tr('Kể kênh này làm thế nào')} off={!on.length || busy} sends={tr`Gửi lời nói của các video cho ${name ?? 'AI'}, không gửi tên và số liệu.`} run={() => doTell(on)} /></div>}
      {talks.map((t, i) => <section key={i} className="kturn"><h4>{t.ask}</h4>{answer(t)}</section>)}
      {now && <section className="kturn"><h4>{now}</h4>{pulling('hoi')}{job === 'hoi' && <AskState a={say} sent={tr`Đã gửi câu hỏi và lời của ${seconds.length} video`} now={tr`${name ?? 'AI'} đang trả lời…`} />}{part1 && answer(part1, say.busy)}</section>}</div>
    {name && !!on.length && <>{!busy && chips.length > 0 && <div className="kasks" role="group" aria-label={tr('Câu hỏi gợi ý')}>{chips.map(q => <button key={q} type="button" onClick={() => doAsk(q)}>{q}</button>)}</div>}
      <form className="ktype" onSubmit={e => { e.preventDefault(); doAsk(text) }}><input aria-label={tr('Hỏi về kênh này')} value={text} maxLength={1000} placeholder={tr('Hỏi gì về kênh này cũng được')} onChange={e => setText(e.target.value)} /><button className="only primary" aria-label={tr('Gửi câu hỏi')} title={tr('Gửi câu hỏi')} disabled={!text.trim() || busy}><Icon n="gui" /></button></form></>}
    {picks && <Dialog title={tr`Chọn video để AI nghe (${picks.length}/${MOST})`} wide onClose={() => setPicks(null)}><p className="muted">{tr('Video có dấu Có kịch bản thì AI trả lời ngay. Video khác thì app lấy lời trước, video càng dài càng lâu.')}</p><div className="kchoose"><VideoPick tops={tops} on={picks} have={have} room={picks.length < MOST} flip={id => setPicks(l => l!.includes(id) ? l!.filter(i => i !== id) : [...l!, id])} /></div>
      <div className="acts"><button type="button" onClick={() => setPicks(null)}><Icon n="clear" />{tr('Hủy')}</button><button type="button" className="primary" disabled={!picks.length} onClick={() => { setOn(picks); setPicks(null) }}><Icon n="check" />{tr`Nghe ${fmt(picks.length)} video này`}</button></div></Dialog>}</aside>
}
const rowOf = (c: Channel, video: Video): Row => ({ country: '', video, channel: c })
/** Lời của AI. Chỗ dẫn video và phút thành nút, bấm là mở đúng đoạn đó. */
function Lines({ say, videos, at, c, typing }: { say: string; videos: string[]; at: ReadonlyMap<string, Video>; c: Channel; typing?: boolean }) {
  const app = useApp(); return <p className={typing ? 'ktext typing' : 'ktext'}>{refs(say, videos.map(i => at.get(i)?.durationSec ?? 0)).map((p, i) => { if (typeof p === 'string') return p; const v = at.get(videos[p.video]!)!; return <button key={i} type="button" className="kref" title={tr`${v.title}, từ phút ${p.text}`} aria-label={tr`Mở video ${v.title} từ phút ${p.text}`} onClick={() => app.cover(rowOf(c, v), [rowOf(c, v)], { film: true, from: p.at })}><Icon n="play" />{videos.length > 1 ? tr`Video ${p.video + 1}, ${p.text}` : p.text}</button> })}</p>
}
