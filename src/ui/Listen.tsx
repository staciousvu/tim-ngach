import { useEffect, useMemo, useRef, useState } from 'react'
import { spanText } from '../core/clock.ts'
import { type Line, weigh } from '../core/script.ts'
import { tongue } from '../core/tongue.ts'
import type { Rest } from '../core/types.ts'
import { type Cast, hoarse, type Reading, SPEEDS, type Stretch, stretches, VOICE_MODELS, voiceModel, voicesOf } from '../core/voice.ts'
import { Doing } from './Doing.tsx'
import { call, callLive, Icon, trouble, useAi, useApp } from './lib.tsx'
import { locale, tr } from '../core/lang.ts'

/** tat: không nghe. vai: AI đang xem ai nói câu nào. tao: đang tạo giọng cho đoạn này. doc: đang đọc. nghi: tạm dừng. */
type Stage = 'tat' | 'vai' | 'tao' | 'doc' | 'nghi'
const NONE: Stretch[] = []
/** Số đoạn đã đọc còn giữ trong bộ nhớ, để nghe lại đoạn vừa qua không phải tạo lại. Một đoạn chừng 1 MB. */
const KEEP = 24
/** Viết tốc độ cho gọn: 1,25x. */
export const speedText = (n: number) => `${n.toLocaleString(locale())}x`

/** Đọc bản dịch bằng giọng AI. Video luôn dừng trong lúc đọc: YouTube không cho app phát tiếng khác thay tiếng của video đang chạy. Chữ sáng theo đúng đoạn âm thanh đang phát, vì mỗi đoạn là một tệp riêng.
 * pause: dừng video. done: đã đọc hết bài. */
export function useListen({ video, lines, to, pause, done }: { video: string; lines: Line[]; to: string; pause(): void; done(): void }) {
  const app = useApp(), { who } = useAi(), voice = app.boot.prefs.voice, m = voiceModel(voice.model)
  const [stage, setStage] = useState<Stage>('tat'), [at, setAt] = useState(0), [row, setRow] = useState(0), [fresh, setFresh] = useState(false), [error, setError] = useState<{ text: string; rest?: Rest | undefined } | null>(null), [warn, setWarn] = useState(''), [cast, setCast] = useState<Cast | null>(null), [trial, setTrial] = useState('')
  const used = voice.many ? cast : null, on = stage !== 'tat', main = voice.by[to as keyof Reading['by']], list = useMemo(() => on ? stretches(lines, to, used) : NONE, [on, lines, to, used]), voices = useMemo(() => voicesOf(used, main), [used, main])
  const live = useRef(true), turn = useRef(0), since = useRef(0), line = useRef(0), sound = useRef<HTMLAudioElement>(null), loaded = useRef(''), made = useRef(new Map<string, Promise<string>>()), pace = useRef({ sec: 0, size: 0 }), now = useRef({ list, voices, voice, m, pause, done }); now.current = { list, voices, voice, m, pause, done }
  const player = () => sound.current ??= new Audio(), hush = () => { turn.current++; sound.current?.pause(); setTrial('') }
  useEffect(() => { live.current = true; call<Cast | null>('cast', video).then(c => { if (live.current) setCast(o => o ?? c) }, () => {}); return () => { live.current = false; turn.current++; sound.current?.pause(); for (const p of made.current.values()) void p.then(URL.revokeObjectURL, () => {}); made.current.clear() } }, [video])
  const nameOf = (text: string, v: string) => `${now.current.m.id} ${v} ${text}`
  /** Xin tiếng của một đoạn. Đang xin hoặc đã có thì dùng lại. */
  const make = (text: string, v: string) => {
    const k = nameOf(text, v), old = made.current.get(k); if (old) { made.current.delete(k); made.current.set(k, old); return old } // vừa dùng thì giữ lâu hơn
    const p = call<Uint8Array<ArrayBuffer>>('sayAloud', text, v, now.current.m.id).then(b => URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); p.catch(() => made.current.delete(k)); made.current.set(k, p)
    if (made.current.size > KEEP) { const [first, url] = made.current.entries().next().value!; made.current.delete(first); void url.then(URL.revokeObjectURL, () => {}) }
    return p
  }
  const fail = (e: unknown) => { const text = (e as Error).message; setError({ text, rest: trouble(text) }); setStage('nghi') }
  /** Phát một tệp tiếng. Trả về false nếu trong lúc chờ người dùng đã chuyển sang việc khác. */
  const sing = async (text: string, v: string, t: number, end: () => void) => {
    const url = await make(text, v), a = player(); if (t !== turn.current || !live.current) return false
    loaded.current = nameOf(text, v); a.src = url; a.defaultPlaybackRate = a.playbackRate = now.current.voice.speed; a.onended = () => { if (t === turn.current) end() }
    now.current.pause(); try { await a.play() } catch (e) { if (t !== turn.current) return false; throw e } return t === turn.current
  }
  async function play(k: number) {
    hush(); const t = turn.current, { list, voices, m } = now.current, s = list[k]; if (!s) { setStage('tat'); now.current.done(); return }
    line.current = s.from; loaded.current = ''; setAt(k); setError(null); if (hoarse(m, to)) { setError({ text: tr`${m.name} không đọc được ${tongue(to)}.`, rest: 'model' }); setStage('nghi'); return } setStage('tao')
    try {
      if (!await sing(s.text, voices[s.who]!, t, () => void play(k + 1))) return
      setFresh(false); setStage('doc'); const sec = sound.current!.duration; if (sec > 0) pace.current = { sec: pace.current.sec + sec, size: pace.current.size + weigh(s.text) }
      // Tạo sẵn đoạn sau để đọc liền mạch; đoạn sau ngắn quá thì tạo thêm một đoạn nữa
      const a = list[k + 1], b = list[k + 2]; if (a) { void make(a.text, voices[a.who]!).catch(() => {}); if (b && a.text.length < 80) void make(b.text, voices[b.who]!).catch(() => {}) }
    } catch (e) { if (t === turn.current && live.current) fail(e) }
  }
  // Vừa bắt đầu, hoặc vừa đổi giọng, đổi nhân vật, đổi model: đọc lại từ câu đang đọc bằng giọng mới. Đang dừng thì chỉ chuyển chỗ.
  const active = on && stage !== 'vai'
  useEffect(() => { if (!active) return; const k = Math.max(0, list.findIndex(s => s.from + s.len > line.current)); if (!list.length) { setStage('tat'); setWarn(tr('Bản dịch này không có lời nào để đọc.')) } else if (stage === 'nghi' && !error) { hush(); loaded.current = ''; setAt(k) } else void play(k) }, [active, list, voices, m.id])
  useEffect(() => { if (sound.current) sound.current.playbackRate = voice.speed }, [voice.speed])
  /** Nhờ AI xem ai nói câu nào. */
  const find = (again: boolean, t: number) => callLive<Cast, number>(`vai:${video}`, n => { if (t === turn.current) setRow(n) }, 'findCast', video, again)
  /** from: bắt đầu từ câu thứ mấy của kịch bản. */
  async function start(from: number, again = false) {
    hush(); const t = turn.current; now.current.pause(); line.current = from; since.current = Date.now(); setError(null); setWarn(''); setRow(0); setFresh(true)
    if (who && (again || voice.many && !cast)) { setStage('vai'); try { const c = await find(again, t); if (t !== turn.current || !live.current) return; setCast(c) } catch (e) { if (t !== turn.current || !live.current) return; const why = (e as Error).message; setWarn(cast && voice.many ? tr`Chưa chia lại được nên app giữ các giọng cũ. ${why}` : tr`Chưa chia được nhân vật nên app đọc bằng một giọng. ${why}`) } }
    now.current.pause(); setStage('tao')
  }
  const stop = () => { hush(); setStage('tat'); setError(null) }
  const s = list[at], rest = list.slice(at).reduce((a, x) => a + weigh(x.text), 0), each = pace.current.size ? pace.current.sec / pace.current.size : 0.07
  return { on, stage, at, count: list.length, fresh, error, warn, cast, used, voices, since: since.current, row, now: on && stage !== 'vai' ? s : undefined, m, spare: VOICE_MODELS.find(x => x.id !== m.id && !hoarse(x, to)), speaker: s && used?.people[s.who]?.name, voiceName: s && voices[s.who], left: rest * each / voice.speed, trial, start, stop, setWarn,
    move: (d: number) => { if (list[at + d]) void play(at + d) },
    /** Đọc từ câu thứ n của kịch bản. */
    hop: (n: number) => { const k = list.findIndex(x => x.from + x.len > n); if (k >= 0) void play(k) },
    toggle: () => { if (stage === 'doc') { sound.current?.pause(); setStage('nghi'); return } if (stage === 'tao') { hush(); setStage('nghi'); return }
      const a = sound.current; if (s && a && !error && loaded.current === nameOf(s.text, voices[s.who]!) && !a.ended) { now.current.pause(); setTrial(''); setStage('doc'); void a.play().catch(fail) } else void play(at) },
    /** Nghe thử một giọng bằng chính lời của nhân vật đó. Bấm lần nữa thì thôi. */
    taste: async (i: number, v: string) => {
      const id = `${i}`, mine = list.find(x => x.who === i) ?? list[0]; if (trial === id) { hush(); return } if (!mine) return
      hush(); loaded.current = ''; const t = turn.current; setStage('nghi'); setError(null); setTrial(id); try { await sing(mine.text.length > 140 ? mine.text.slice(0, 140).replace(/\s+\S*$/, '') : mine.text, v, t, () => setTrial('')) } catch (e) { if (t === turn.current && live.current) { setTrial(''); fail(e) } }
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
/** Thanh điều khiển lúc đang nghe, nằm thay chỗ hàng nút ở đáy khung kịch bản. watch: cho video chạy tới đúng câu đang đọc rồi phát. */
export function Reader({ l, onVoices, watch }: { l: Listening; onVoices(): void; watch: (() => void) | null }) {
  const { boot } = useApp(), going = l.stage === 'doc' || l.stage === 'tao', { spare } = l
  const tool = (n: Parameters<typeof Icon>[0]['n'], text: string, run: () => void, off = false) => <button className="tool" aria-label={text} title={text} disabled={off} onClick={run}><Icon n={n} /></button>
  return <div className="reader" role="group" aria-label={tr('Giọng đọc')}>
    {l.error && <p className="wrong" role="alert">{l.error.text} {l.error.rest && spare && l.error.rest !== 'sai' ? <button onClick={() => l.save({ model: spare.id })}><Icon n="doi" />{tr`Đổi sang ${spare.name}`}</button> : <button onClick={l.toggle}><Icon n="refresh" />{tr('Thử lại')}</button>}</p>}
    <p className="reader-who"><b>{l.speaker ?? tr('Giọng đọc')}</b><span>{l.stage === 'tao' ? <><i className="spin" aria-hidden="true" />{tr('Đang tạo giọng đọc')}</> : l.stage === 'nghi' ? tr('Đang tạm dừng') : tr`Giọng ${l.voiceName ?? ''}, còn khoảng ${spanText(l.left)}`}</span></p>
    <div className="reader-do">{tool('truoc', tr('Đoạn trước'), () => l.move(-1), !l.at)}<button className="primary tool" aria-label={going ? tr('Tạm dừng') : tr('Đọc tiếp')} title={going ? tr('Tạm dừng') : tr('Đọc tiếp')} onClick={l.toggle}><Icon n={going ? 'pause' : 'play'} /></button>{tool('sau', tr('Đoạn sau'), () => l.move(1), l.at >= l.count - 1)}
      <select className="reader-speed" aria-label={tr('Tốc độ đọc')} title={tr('Tốc độ đọc')} value={boot.prefs.voice.speed} onChange={e => l.save({ speed: +e.target.value })}>{SPEEDS.map(n => <option key={n} value={n}>{speedText(n)}</option>)}</select>
      {tool('giong', tr('Chọn giọng'), onVoices)}{watch && tool('phim', tr('Xem video từ câu đang đọc'), watch)}{tool('clear', tr('Tắt giọng đọc'), l.stop)}</div></div>
}
