import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { spanText } from '../core/clock.ts'
import { PLAYING } from '../core/player.ts'
import { type Line, weigh } from '../core/script.ts'
import { AHEAD, lot, needed } from '../core/lots.ts'
import { LEAD, lineAt, Pacer, partAt, slotAt, slots, wavSeconds } from '../core/sync.ts'
import { tongue } from '../core/tongue.ts'
import type { Rest } from '../core/types.ts'
import { type Cast, giverOf, hoarse, mouths, type Reading, SPEEDS, type Spoken, type Stretch, stretches, VOICE_MODELS, voiceModel, voicesOf } from '../core/voice.ts'
import { Doing } from './Doing.tsx'
import { call, callLive, Icon, trouble, useAi, useApp } from './lib.tsx'
import type { Remote } from './Player.tsx'
import { locale, tr } from '../core/lang.ts'

/** Một tệp tiếng đã tạo xong, dài sec giây. by: nguồn đã đọc, rỗng là lấy từ máy. */
interface Clip { url: string; sec: number; by: string }
/** tat: không nghe. vai: AI đang xem ai nói câu nào. tao: đang tạo giọng cho đoạn này. doc: đang đọc. nghi: tạm dừng. */
type Stage = 'tat' | 'vai' | 'tao' | 'doc' | 'nghi'
const NONE: Stretch[] = []
/** Số đoạn đã đọc còn giữ trong bộ nhớ, để nghe lại đoạn vừa qua không phải đọc lại từ ổ đĩa. Một đoạn chừng 0,5 MB. */
const KEEP = 90
/** Mỗi lúc chỉ xin tối đa hai lượt. */
const AT_ONCE = 2
/** Viết tốc độ cho gọn: 1,25x. */
export const speedText = (n: number) => `${n.toLocaleString(locale())}x`

/** Đọc bản dịch bằng giọng AI, theo một trong hai cách. along: video vẫn chạy, tiếng gốc tắt, giọng nhanh chậm theo video (xem Pacer trong sync.ts). Không thì video dừng trong lúc đọc, dùng khi không có video bên cạnh, khi mở rộng kịch bản, hoặc khi người dùng chọn vậy.
 * Mỗi đoạn là một tệp riêng nên chữ sáng luôn đúng với lời đang nghe. deck: điều khiển trình phát. from: giây đang xem lúc mở khung. total: độ dài video. shut: hộp chọn giọng đang mở, trình phát đang bị giấu. pause: dừng video. done: đã đọc hết bài. */
export function useListen({ video, lines, to, along, deck, from: open, total, shut, pause, done }: { video: string; lines: Line[]; to: string; along: boolean; deck: RefObject<Remote | null> | undefined; from: number; total: number; shut: boolean; pause(): void; done(): void }) {
  const app = useApp(), { who } = useAi(), voice = app.boot.prefs.voice, m = voiceModel(voice.model)
  const [stage, setStage] = useState<Stage>('tat'), [at, setAt] = useState(0), [row, setRow] = useState(0), [fresh, setFresh] = useState(false), [error, setError] = useState<{ text: string; rest?: Rest | undefined } | null>(null), [warn, setWarn] = useState(''), [cast, setCast] = useState<Cast | null>(null), [trial, setTrial] = useState(''), [here, setHere] = useState(0), [quick, setQuick] = useState(1), [by, setBy] = useState('')
  const has = (id: string) => giverOf(id) === 'cloud' ? app.boot.hasCloud : app.boot.hasGemini
  /** Nguồn đang chọn không đọc được tiếng này, và cũng không có nguồn nào khác để đọc thay. */
  const dumb = (x: typeof m) => hoarse(x, to) && !mouths(x.id, to, now.current.voice.turn, has).length
  const used = voice.many ? cast : null, on = stage !== 'tat', main = voice.by[to as keyof Reading['by']], list = useMemo(() => on ? stretches(lines, to, used, along) : NONE, [on, lines, to, used, along]), voices = useMemo(() => voicesOf(used, main), [used, main])
  const live = useRef(true), turn = useRef(0), since = useRef(0), line = useRef(0), sound = useRef<HTMLAudioElement>(null), loaded = useRef(''), made = useRef(new Map<string, Promise<Clip>>()), had = useRef(new Map<string, Clip>()), kept = useRef(new Set<string>()), flop = useRef(new Set<string>()), bell = useRef<HTMLAudioElement>(null), tries = useRef(0), pace = useRef({ sec: 0, size: 0 }), now = useRef({ list, voices, voice, m, pause, done }); now.current = { list, voices, voice, m, pause, done }
  // clock: trình phát đang ở đâu. roll: đóng hộp chọn giọng hay đổi cách đọc xong thì có chạy tiếp không. rode: lúc bấm nghe video có đang chạy không. back: vừa đọc lúc video dừng thì video phải chạy tiếp từ giây nào
  const clock = useRef({ t: open, state: -1, rate: 1 }), pacer = useRef<Pacer | null>(null), show = useRef(() => {}), roll = useRef(true), rode = useRef(false), fore = useRef(false), back = useRef<number | null>(null)
  const player = () => sound.current ??= new Audio(), mum = () => { tries.current++; bell.current?.pause(); setTrial('') }, hush = () => { turn.current++; pacer.current = null; sound.current?.pause(); mum() }
  useEffect(() => { live.current = true; call<Cast | null>('cast', video).then(c => { if (live.current) setCast(o => o ?? c) }, () => {}); return () => { live.current = false; turn.current++; tries.current++; sound.current?.pause(); bell.current?.pause(); for (const p of made.current.values()) void p.then(c => URL.revokeObjectURL(c.url), () => {}); made.current.clear(); had.current.clear() } }, [video])
  const nameOf = (text: string, v: string) => `${v} ${text}`
  /** Xin tiếng của các đoạn này trong một lượt. */
  const ask = (parts: Spoken[]) => {
    const all = call<{ clips: Uint8Array<ArrayBuffer>[]; by: string }>('sayAll', parts, to, now.current.m.id)
    parts.forEach((x, i) => { const k = nameOf(x.text, x.voice), p: Promise<Clip> = all.then(r => { const b = r.clips[i]!, c = { url: URL.createObjectURL(new Blob([b], { type: 'audio/wav' })), sec: wavSeconds(b), by: r.by }; if (made.current.get(k) === p) { had.current.set(k, c); kept.current.add(k); flop.current.delete(k) } return c })
      p.catch(e => { if (made.current.get(k) !== p) return; made.current.delete(k); if (!trouble((e as Error).message)) flop.current.add(k) }); made.current.set(k, p) })
    while (made.current.size > KEEP) { const [first, old] = made.current.entries().next().value!; made.current.delete(first); had.current.delete(first); void old.then(c => URL.revokeObjectURL(c.url), () => {}) }
  }
  /** Hỏi xem đoạn nào đã có tiếng trên máy, để không gộp nhầm chúng vào lượt phải xin. */
  const learn = async (list: Stretch[], voices: string[]) => { const parts = list.map(s => ({ text: s.text, voice: voices[s.who]! })), r = await call<boolean[]>('spoken', parts).catch(() => [] as boolean[]); parts.forEach((p, i) => { if (r[i]) kept.current.add(nameOf(p.text, p.voice)) }) }
  /** Xin tiếng từ đoạn k, gộp thêm các đoạn sau cho đỡ lượt. secs: còn bao nhiêu giây tiếng chưa nghe. Đoạn vừa hỏng thì xin riêng, lỡ nó làm hỏng cả lượt. Trả về tên các đoạn đã xin. */
  const order = (list: Stretch[], voices: string[], k: number, secs: number) => { const name = (i: number) => nameOf(list[i]!.text, voices[list[i]!.who]!), l = lot(list, voices, k, flop.current.has(name(k)) ? 0 : needed(secs), i => made.current.has(name(i)), i => kept.current.has(name(i))); if (!l) return []; ask(l.parts.map(i => ({ text: list[i]!.text, voice: voices[list[i]!.who]! }))); return l.parts.map(name) }
  /** Tiếng của một đoạn đang xin hoặc đã có; vừa dùng thì giữ lâu hơn. */
  const ready = (k: string) => { const old = made.current.get(k); if (old) { made.current.delete(k); made.current.set(k, old) } return old }
  const fail = (e: unknown) => { const text = (e as Error).message; setError({ text, rest: trouble(text) }); setStage('nghi') }
  /** Phát một tệp tiếng. Trả về false nếu trong lúc chờ người dùng đã chuyển sang việc khác. */
  const sing = async (k: string, t: number, end: () => void) => {
    const { url, by } = await ready(k)!, a = player(); if (t !== turn.current || !live.current) return false
    loaded.current = k; setBy(by); a.src = url; a.defaultPlaybackRate = a.playbackRate = now.current.voice.speed; a.onended = () => { if (t === turn.current) end() }
    now.current.pause(); try { await a.play() } catch (e) { if (t !== turn.current) return false; throw e } return t === turn.current
  }
  async function play(k: number) {
    hush(); const t = turn.current, { list, voices, m } = now.current, s = list[k]; if (!s) { setStage('tat'); now.current.done(); return }
    line.current = s.from; back.current = lines[s.from]!.at; loaded.current = ''; setAt(k); setError(null); if (dumb(m)) { setError({ text: tr`${m.name} không đọc được ${tongue(to)}.`, rest: 'model' }); setStage('nghi'); return } setStage('tao')
    try {
      await learn(list, voices); if (t !== turn.current || !live.current) return; const name = nameOf(s.text, voices[s.who]!); if (!made.current.has(name)) order(list, voices, k, 0)
      if (!await sing(name, t, () => void play(k + 1))) return
      setFresh(false); setStage('doc'); const sec = sound.current!.duration; if (sec > 0) pace.current = { sec: pace.current.sec + sec, size: pace.current.size + weigh(s.text) }
      // Tạo sẵn các đoạn sau để đọc liền mạch
      let i = k + 1, secs = 0; for (; i < list.length && made.current.has(nameOf(list[i]!.text, voices[list[i]!.who]!)); i++) secs += weigh(list[i]!.text) * 0.07; if (i < list.length && secs < AHEAD) order(list, voices, i, secs)
    } catch (e) { if (t === turn.current && live.current) fail(e) }
  }
  /** Đọc theo video đang chạy, từ giây video đang đứng. go: chạy luôn, không thì đợi người xem bấm phát. first: vừa bấm nghe, nên lùi video về đầu đoạn cho giọng vào trọn câu. */
  function ride(go: boolean, first: boolean) {
    hush(); setError(null); const mine = turn.current, { list, voices, m } = now.current, seats = slots(lines, list, total), a = player(), alive = () => mine === turn.current && live.current, bad = new Set<string>(), name = (k: number) => nameOf(list[k]!.text, voices[list[k]!.who]!); let sung = -1
    const broke = (e: unknown) => { hush(); now.current.pause(); fail(e) }
    if (dumb(m)) { now.current.pause(); setError({ text: tr`${m.name} không đọc được ${tongue(to)}.`, rest: 'model' }); setStage('nghi'); return }
    let busy = 0, known = false
    const load = () => {
      while (alive() && known && busy < AT_ONCE) {
        let i = p.k; while (i < list.length && made.current.has(name(i))) i++; if (i >= list.length || bad.has(name(i)) && i > p.k) return // đoạn hỏng mà chưa tới lượt thì tới lượt sẽ xin lại
        const secs = seats[i]!.start - seats[p.k]!.start; if (i > p.k + 1 && secs >= AHEAD) return
        const mine = order(list, voices, i, secs); busy++; mine.forEach(k => bad.delete(k))
        made.current.get(mine[0]!)!.then(() => { busy--; if (alive()) { p.beat(Date.now()); show.current(); load() } }, e => { busy--; mine.forEach(k => bad.add(k)); if (alive() && list[p.k] && mine.includes(name(p.k))) broke(e) })
      }
    }
    const p = new Pacer(seats, { size: k => had.current.get(name(k))?.sec, left: () => (had.current.get(name(sung))?.sec ?? 0) - a.currentTime, part: (k, t) => partAt(lines, list[k]!, to, t, seats[k]!.end), rate: r => { a.playbackRate = r }, rest: () => a.pause(), resume: () => void a.play().catch(() => {}),
      sing: (k, at, r) => { const c = had.current.get(name(k))!; sung = k; setBy(c.by); a.src = c.url; a.defaultPlaybackRate = a.playbackRate = r; a.currentTime = at; a.onended = () => { if (alive() && sung === k) { p.ended(Date.now()); show.current() } }; a.onerror = () => { if (!alive() || sung !== k) return; made.current.delete(name(k)); had.current.delete(name(k)); broke(new Error(tr('Không phát được đoạn này. Thử lại, hoặc bấm sang đoạn sau.'))) }; void a.play().catch(() => {}); setFresh(false) },
      hold: () => now.current.pause(), go: () => deck?.current?.go(), seek: t => deck?.current?.seek(t), at: k => { setAt(Math.min(k, list.length - 1)); if (list[k]) { line.current = list[k].from; setHere(list[k].from) } load() }, done: () => { if (!alive()) return; hush(); setStage('tat'); now.current.done() } })
    show.current = () => { if (!alive()) return; const x = p.mood(Date.now()), s = list[p.k]; setStage(x === 'im' ? 'doc' : x); setQuick(Math.round(p.pace * 10) / 10); if (s && p.k === sung && a.duration) { const n = lineAt(lines, s, to, (a.currentTime + LEAD) / a.duration); line.current = n; setHere(n) } }
    let t = back.current ?? clock.current.t, k = slotAt(seats, t); back.current = null; if (first) { if (k >= seats.length) { k = 0; t = seats[0]!.start } else if (t > seats[k]!.start && t - seats[k]!.start < 30) t = seats[k]!.start }
    pacer.current = p; void learn(list, voices).then(() => { known = true; load() }); if (go) p.to(t, Date.now()); else p.place(t, Date.now()); show.current()
  }
  // Vừa bắt đầu, hoặc vừa đổi giọng, đổi nhân vật, đổi model: đọc lại từ câu đang đọc bằng giọng mới. Đang dừng thì chỉ chuyển chỗ.
  const active = on && stage !== 'vai', aside = along && shut, past = useRef(along)
  // Mở hộp chọn giọng thì trình phát bị giấu nên thôi đọc, đóng hộp thì đọc tiếp.
  useEffect(() => { if (!aside || !active) return; hush(); setStage('nghi'); now.current.pause() }, [aside])
  useEffect(() => { if (!active || aside) return; const switched = past.current !== along; past.current = along; if (along && list.length) { const first = fore.current; fore.current = false; ride(first || roll.current, first); return } const k = Math.max(0, list.findIndex(s => s.from + s.len > line.current)); if (!list.length) { setStage('tat'); setWarn(tr('Bản dịch này không có lời nào để đọc.')) } else if (switched ? !roll.current : stage === 'nghi' && !error) { hush(); loaded.current = ''; setAt(k) } else void play(k) }, [active, aside, along, list, voices, m.id])
  useEffect(() => { if (!shut) roll.current = stage !== 'nghi' || !!error }, [stage, error, shut])
  // Tắt tiếng gốc trong lúc giọng AI đọc theo video, nghe xong hay tắt giọng thì bật lại.
  useEffect(() => { if (!active || !along) return; deck?.current?.mute(true); const beat = setInterval(() => { pacer.current?.beat(Date.now()); if (pacer.current) show.current() }, 200); return () => { clearInterval(beat); deck?.current?.mute(false) } }, [active, along])
  useEffect(() => { if (sound.current && !along) sound.current.playbackRate = voice.speed }, [voice.speed])
  /** Nhờ AI xem ai nói câu nào. */
  const find = (again: boolean, t: number) => callLive<Cast, number>(`vai:${video}`, n => { if (t === turn.current) setRow(n) }, 'findCast', video, again)
  /** from: bắt đầu từ câu thứ mấy của kịch bản. */
  async function start(from: number, again = false) {
    hush(); const t = turn.current; rode.current = clock.current.state === PLAYING; fore.current = true; back.current = null; now.current.pause(); line.current = from; since.current = Date.now(); setError(null); setWarn(''); setRow(0); setFresh(true)
    if (who && (again || voice.many && !cast)) { setStage('vai'); try { const c = await find(again, t); if (t !== turn.current || !live.current) return; setCast(c) } catch (e) { if (t !== turn.current || !live.current) return; const why = (e as Error).message; setWarn(cast && voice.many ? tr`Chưa chia lại được nên app giữ các giọng cũ. ${why}` : tr`Chưa chia được nhân vật nên app đọc bằng một giọng. ${why}`) } }
    now.current.pause(); setStage('tao')
  }
  const stop = () => { const wait = along && rode.current && (stage === 'vai' || pacer.current?.waiting); hush(); setStage('tat'); setError(null); if (wait) deck?.current?.go() } // video đang đứng chờ giọng thì cho chạy tiếp
  const ridden = () => along && !error ? pacer.current : null
  const s = list[at], rest = list.slice(at).reduce((a, x) => a + weigh(x.text), 0), each = pace.current.size ? pace.current.sec / pace.current.size : 0.07
  return { on, stage, at, count: list.length, fresh, error, warn, cast, used, voices, since: since.current, row, now: !on || stage === 'vai' || !s ? undefined : along ? { ...s, from: here, len: 1 } : s, m, along, quick, spare: voice.turn ? undefined : VOICE_MODELS.find(x => x.id !== m.id && !hoarse(x, to) && has(x.id) && !app.boot.down[x.id]), by: VOICE_MODELS.find(x => x.id === by && x.id !== m.id), speaker: s && used?.people[s.who]?.name, voiceName: s && voices[s.who], left: rest * each / voice.speed, trial, start, stop, setWarn,
    /** Trình phát vừa báo giờ. */
    film: (t: number, state: number, rate: number) => { clock.current = { t, state, rate }; const p = pacer.current; if (p) { p.film(t, state, rate, Date.now()); show.current() } },
    move: (d: number) => { const x = list[at + d]; if (!x || stage === 'vai') return; if (!along) void play(at + d); else if (ridden()) ridden()!.to(slots(lines, list, total)[at + d]!.start, Date.now()); else { back.current = lines[x.from]!.at; ride(true, false) } },
    /** Đọc từ câu thứ n của kịch bản. */
    hop: (n: number) => { if (along) { if (stage === 'vai') back.current = lines[n]!.at; else if (ridden()) ridden()!.to(lines[n]!.at, Date.now()); else { back.current = lines[n]!.at; ride(true, false) } return } const k = list.findIndex(x => x.from + x.len > n); if (k >= 0) void play(k) },
    toggle: () => { if (along) { const p = ridden(); if (!p) ride(true, false); else if (p.mood(Date.now()) === 'nghi') deck?.current?.go(); else { p.calm(Date.now()); now.current.pause(); show.current() } return }
      if (stage === 'doc') { sound.current?.pause(); setStage('nghi'); return } if (stage === 'tao') { hush(); setStage('nghi'); return }
      const a = sound.current; if (s && a && !error && loaded.current === nameOf(s.text, voices[s.who]!) && !a.ended) { now.current.pause(); setTrial(''); setStage('doc'); void a.play().catch(fail) } else void play(at) },
    /** Nghe thử một giọng bằng chính lời của nhân vật đó. Bấm lần nữa thì thôi. */
    taste: async (i: number, v: string) => {
      const id = `${i}`, mine = list.find(x => x.who === i) ?? list[0], same = trial === id; mum(); if (same || !mine) return; if (!along) { hush(); setStage('nghi') }
      const t = tries.current, ours = () => t === tries.current && live.current; setError(null); setTrial(id)
      try { const text = mine.text.length > 140 ? mine.text.slice(0, 140).replace(/\s+\S*$/, '') : mine.text, k = nameOf(text, v); if (!made.current.has(k)) ask([{ text, voice: v }]); const c = await ready(k)!, b = bell.current ??= new Audio(); if (!ours()) return; b.src = c.url; b.defaultPlaybackRate = b.playbackRate = along ? 1 : voice.speed; b.onended = () => { if (ours()) setTrial('') }; await b.play() } catch (e) { if (ours()) { setTrial(''); fail(e) } }
    },
    /** Giữ giọng vừa chọn: cho nhân vật này của video này, và nếu là giọng chính thì nhớ cho mọi video cùng tiếng. */
    choose: (i: number, v: string, first: boolean) => {
      if (used) { const c = { ...used, people: used.people.map((p, k) => k === i ? { ...p, voice: v } : p) }; setCast(c); void app.run(() => call('saveCast', video, c)) }
      if (first) save({ by: { ...voice.by, [to]: v } })
    },
    save, clear: () => { stop(); setCast(null); setWarn('') } }
  function save(x: Partial<Reading>) { const voice = { ...now.current.voice, ...x }; app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, voice } }); void app.run(() => call('setPrefs', { voice })) }
}
export type Listening = ReturnType<typeof useListen>

/** App đang làm gì trước khi có tiếng đầu tiên. */
export function Tuning({ l, total }: { l: Listening; total: number }) {
  const { model } = useAi(), n = l.used?.people.length ?? 0
  return <Doing done={l.stage === 'vai' ? [tr`Đã gửi kịch bản cho ${model.name}`] : [n > 1 && tr`Đã chia giọng cho ${n} người nói`, tr`Đã gửi đoạn đầu cho ${l.m.name}`]} now={l.stage === 'vai' ? l.row ? tr`Đang xem ai nói câu nào, tới câu ${l.row} trong ${total}` : tr`Đang chờ ${model.name} đọc kịch bản` : tr('Đang tạo giọng đọc')} at={l.stage === 'vai' ? l.row : 0} total={total} since={l.since}><button onClick={l.stop}><Icon n="dung" />{tr('Dừng')}</button></Doing>
}
/** Thanh điều khiển lúc đang nghe, nằm thay chỗ hàng nút ở đáy khung kịch bản. onKey: mở chỗ thêm key Google Cloud. watch: cho video chạy tới đúng câu đang đọc rồi phát. */
export function Reader({ l, onVoices, onKey, watch }: { l: Listening; onVoices(): void; onKey(): void; watch: (() => void) | null }) {
  const { boot } = useApp(), going = l.stage === 'doc' || l.stage === 'tao', { spare } = l
  const tool = (n: Parameters<typeof Icon>[0]['n'], text: string, run: () => void, off = false) => <button className="tool" aria-label={text} title={text} disabled={off} onClick={run}><Icon n={n} /></button>
  return <div className="reader" role="group" aria-label={tr('Giọng đọc')}>
    {l.error && <p className="wrong" role="alert">{l.error.text} {l.error.rest && spare && l.error.rest !== 'sai' ? <button onClick={() => l.save({ model: spare.id })}><Icon n="doi" />{tr`Đổi sang ${spare.name}`}</button> : <>{l.error.rest && !boot.hasCloud && <button onClick={onKey}><Icon n="chiakhoa" />{tr('Thêm key Google Cloud')}</button>}<button onClick={l.toggle}><Icon n="refresh" />{tr('Thử lại')}</button></>}</p>}
    {!l.error && l.by && l.stage === 'doc' && <p className="reader-by">{boot.down[l.m.id] ? tr`${l.m.name} tạm hết lượt, đang đọc bằng ${l.by.name}.` : tr`Đang đọc bằng ${l.by.name}.`}</p>}
    <p className="reader-who"><b>{l.speaker ?? tr('Giọng đọc')}</b><span>{l.stage === 'tao' ? <><i className="spin" aria-hidden="true" />{l.along ? tr('Đang tạo giọng đọc, video chờ') : tr('Đang tạo giọng đọc')}</> : l.stage === 'nghi' ? tr('Đang tạm dừng') : l.along ? tr`Giọng ${l.voiceName ?? ''}, đọc ${speedText(l.quick)} cho khớp` : tr`Giọng ${l.voiceName ?? ''}, còn khoảng ${spanText(l.left)}`}</span></p>
    <div className="reader-do">{tool('truoc', tr('Đoạn trước'), () => l.move(-1), !l.at)}<button className="primary tool" aria-label={going ? tr('Tạm dừng') : tr('Đọc tiếp')} title={going ? tr('Tạm dừng') : tr('Đọc tiếp')} onClick={l.toggle}><Icon n={going ? 'pause' : 'play'} /></button>{tool('sau', tr('Đoạn sau'), () => l.move(1), l.at >= l.count - 1)}
      {!l.along && <select className="reader-speed" aria-label={tr('Tốc độ đọc')} title={tr('Tốc độ đọc')} value={boot.prefs.voice.speed} onChange={e => l.save({ speed: +e.target.value })}>{SPEEDS.map(n => <option key={n} value={n}>{speedText(n)}</option>)}</select>}
      {tool('giong', tr('Chọn giọng'), onVoices)}{watch && tool('phim', tr('Xem video từ câu đang đọc'), watch)}{tool('clear', tr('Tắt giọng đọc'), l.stop)}</div></div>
}
