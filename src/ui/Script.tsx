import { type RefObject, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { aim, clock, guessUsd, isIn, type Line, meant, paragraphs, parts, PASTED, type Script, wording } from '../core/script.ts'
import { hunt } from '../core/find.ts'
import { isVideoId } from '../core/player.ts'
import { MODELS, modelOf } from '../core/models.ts'
import { AI_NAME } from '../core/prefs.ts'
import { asText, sizeOf, srt } from '../core/subtitle.ts'
import type { Rest, Video } from '../core/types.ts'
import type { Telling } from '../core/telling.ts'
import { tongue, tongueName, TONGUES } from '../core/tongue.ts'
import { Chats, Points, useChats, usePoints } from './Digest.tsx'
import { Doing } from './Doing.tsx'
import { How, howText, useHow } from './How.tsx'
import { Block, Hunt, other, read, Say } from './Lines.tsx'
import { Menu } from './Menu.tsx'
import { moving } from './motion.ts'
import { Swap } from './Swap.tsx'
import { type Boot, call, callLive, date, Dialog, dur, failed, fmt, Icon, type IconName, type KeyKind, useAi, useApp } from './lib.tsx'
import { lang, locale, tr } from '../core/lang.ts'
import { trx } from './trx.ts'

const money = (n: number) => `${Math.max(n, 0.01).toLocaleString(locale(), { maximumFractionDigits: 2 })} USD`
const remain = (l: Line[], to: string) => parts(l, to).reduce((a, p) => a + p.length, 0)
/** Dòng tên cột nằm đè lên đầu danh sách khi xem song ngữ: phần bị che không tính là đang thấy. */
const lid = (e: HTMLElement) => e.querySelector<HTMLElement>('.names')?.offsetHeight ?? 0
/** Câu đang được nói ở giây này. */
const spoken = (l: Line[], s: number) => { let k = -1; for (let i = 0; i < l.length && l[i]!.at <= s + 0.3; i++) k = i; return k }
/** Nối với trình phát khi kịch bản nằm cạnh video. tick: báo giây đang phát, broad: đang mở rộng để đọc. */
interface Film { start: number; tick: RefObject<((s: number) => void) | null>; seek: ((s: number) => void) | null; broad: boolean; setBroad(v: boolean): void }
/** Các thẻ của hộp: toàn bài, ý chính, cách kể, hỏi AI. */
type Pane = 'bai' | 'y' | 'ke' | 'hoi'
/** Kịch bản của một video, nằm cạnh video đang xem (có film) hoặc trong hộp riêng (có onClose). Có key Gemini thì mở ra là app tự lấy; không có, hoặc Gemini lỗi, thì người dùng sao chép từ YouTube rồi dán vào.
 * Dịch bằng AI đã chọn trong Cài đặt: miễn phí thì tự dịch luôn, có tính tiền thì báo giá và đợi bấm. Dịch được sang nhiều tiếng, mỗi tiếng giữ một bản; tiếng chọn lần trước được dùng cho lần sau. */
export function ScriptPanel({ video, film, onOpen, onKey, onWrite, onClose }: { video: Pick<Video, 'id' | 'title' | 'durationSec'>; film?: Film; onOpen(): void; onKey(kind: KeyKind): void; onWrite(idea: number): void; onClose?(): void }) {
  const { start = 0, tick, seek = null, broad = false, setBroad }: Partial<Film> = film ?? {}
  const app = useApp(), { who, name, payee, fee, want, model } = useAi(), free = !!who && !payee, [script, setScript] = useState<Script | null | undefined>(undefined), [at, setAt] = useState(start), [text, setText] = useState(''), [error, setError] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState<'' | 'lay' | 'doc' | 'dich'>(''), [vi, setVi] = useState(true), [sure, setSure] = useState(false)
  const [told, setTold] = useState<Telling | null>(null), study = useHow(video.id, told, setTold), sum = usePoints(video.id), talk = useChats(video.id), [tab, setTab] = useState<Pane>('bai'), [ask, setAsk] = useState(''), [naming, setNaming] = useState<string | null>(null), [going, setGoing] = useState(false)
  const [trail, setTrail] = useState<string[]>([]), [heard, setHeard] = useState(false), since = useRef(0), gem = modelOf('gemini', app.boot.prefs.models.gemini).name
  useEffect(() => { call<Telling | null>('telling', video.id).then(t => { if (live.current) setTold(t) }, () => {}) }, [])
  const box = useRef<HTMLElement>(null), live = useRef(true), stop = useRef(false), turn = useRef(0), writing = useRef(false), touched = useRef(0), tail = useRef(true), lines = script?.lines ?? [], cur = film ? spoken(lines, at) : -1, [pick, setPick] = useState(''), into = app.boot.prefs.into, to = useMemo(() => pick || aim(lines, into), [script, pick, into, lang()]), left = useMemo(() => remain(lines, to), [script, to])
  // Ô chọn tiếng: tiếng đã có bản dịch đứng trước, không mời dịch sang chính tiếng của video
  const had = useMemo(() => TONGUES.filter(t => lines.some(l => l[t])), [script]), tongues = useMemo(() => TONGUES.filter(t => !isIn(lines, t)).sort((a, b) => +(b === 'vi') - +(a === 'vi') || +(b === 'en') - +(a === 'en') || tongueName(a).localeCompare(tongueName(b), locale())), [script, lang()])
  const fail = (e: unknown) => { if (live.current) setError((e as Error).message) }
  const can = app.boot.hasGemini && isVideoId(video.id), auto = can && want === 'gemini', job = useRef<'lay' | 'dich'>('lay'), liked = app.boot.prefs.script, blocks = useMemo(() => paragraphs(lines), [script]), known = useMemo(() => lines.some(l => other(l, to)), [script, to])
  const ready = !!script && script.until === undefined && busy !== 'lay' && busy !== 'doc', pane: Pane = ready ? tab : 'bai', pair = ready && (!film || broad), kind = liked === 'song' && !pair ? 'doan' : liked // hai bản cạnh nhau cần chỗ rộng
  const view = (script: Boot['prefs']['script']) => { app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, script } }); void app.run(() => call('setPrefs', { script })) }
  const jump = useMemo(() => seek && ((s: number) => { setAt(s); seek(s) }), [seek]), shape = `${kind} ${broad} ${vi} ${pane} ${to}`, was = useRef(shape), keep = useRef(-1), place = useRef(-1), flash = useRef(false)
  /** Trước khi đổi cách hiện: câu đang nói không có trên màn hình thì nhớ câu đầu tiên đang thấy, để đổi xong vẫn đọc tiếp đúng chỗ. */
  const mark = () => { const e = box.current; if (!e) return; const r = e.getBoundingClientRect(), from = r.top + 8 + lid(e), seen = (x: Element) => { const b = x.getBoundingClientRect(); return b.bottom > from && b.top < r.bottom }, now = e.querySelector('[aria-current]'); keep.current = now && seen(now) ? -1 : +([...e.querySelectorAll<HTMLElement>('[data-n]')].find(seen)?.dataset.n ?? -1) }
  // Gemini viết tới đâu hiện tới đó. Phần này chưa lưu, xong cả bài mới lưu.
  useEffect(() => { window.api.onScript((id, l) => { if (id === video.id && writing.current) { setHeard(true); setScript({ lines: l, at: 0, until: l.at(-1)?.at ?? 0 }) } }); return () => window.api.onScript(() => {}) }, [])
  useEffect(() => { live.current = true; call<Script | null>('script', video.id).then(s => { if (!live.current) return; setScript(s); if (auto && (!s || s.until !== undefined)) void pull(); else if (s) finish(s) }, e => { fail(e); setScript(null) }); return () => { live.current = false } }, [])
  useEffect(() => { if (!tick) return; tick.current = s => setAt(Math.floor(s * 2) / 2); return () => { tick.current = null } }, [])
  // Tìm chữ: chỗ đầu tiên là chỗ gần nhất tính từ nơi đang đọc, đổi chữ tìm thì không nhảy về đầu bài.
  const [q, setQ] = useState(''), sought = useDeferredValue(q), [hot, setHot] = useState(0), sides = useMemo(() => kind === 'doan' ? [lines.map(l => read(l, vi ? 'tron' : 'goc', to))] : [lines.map(wording), kind === 'song' || vi ? lines.map(l => other(l, to)) : []], [script, kind, vi, to]), hits = useMemo(() => hunt(sides, sought), [sides, sought]), spot = hits.hits[hot] ?? -9
  const top = () => { const e = box.current, r = e?.getBoundingClientRect(); return +([...e?.querySelectorAll<HTMLElement>('[data-n]') ?? []].find(x => x.getBoundingClientRect().bottom > r!.top + 8 + lid(e!))?.dataset.n ?? 0) }
  useLayoutEffect(() => { const from = top(); setHot(Math.max(0, hits.hits.findIndex(n => n >= from))) }, [sought])
  useEffect(() => { const e = box.current, m = sought ? e?.querySelector('mark.here') : null; if (!e || !m) return; touched.current = Date.now(); const a = m.getBoundingClientRect(), b = e.getBoundingClientRect(); if (a.top < b.top + 48 || a.bottom > b.bottom - 24) e.scrollTop += a.top - b.top - e.clientHeight / 3 }, [sought, hot, kind, vi])
  // Tự cuộn theo lời nói, trừ khi người dùng vừa động vào danh sách để đọc chỗ khác.
  useEffect(() => { const e = box.current, n = keep.current, fresh = was.current !== shape, li = e?.querySelector<HTMLElement>(n < 0 ? '[aria-current]' : `[data-n="${n}"]`); was.current = shape; keep.current = -1; if (e && li && (fresh || !sought && Date.now() - touched.current > 4000)) { e.scrollTop = n < 0 ? li.offsetTop - (e.clientHeight - li.offsetHeight) / 2 : n ? li.offsetTop - 8 - lid(e) : 0; if (flash.current && moving()) li.animate([{ background: 'var(--mark)', color: 'var(--markink)' }, {}], { duration: 1800, easing: 'ease-in' }) } if (e) flash.current = false }, [cur, script, shape])
  // Hộp riêng thì không có lời đang nói để cuộn theo: cuộn theo chữ Gemini đang viết, trừ khi người dùng đã kéo lên đọc phần trên.
  useLayoutEffect(() => { const e = box.current; if (e && !film && writing.current && tail.current) e.scrollTop = e.scrollHeight }, [script])
  const hold = () => { touched.current = Date.now() }, scrolled = () => { const e = box.current; if (e) tail.current = e.scrollHeight - e.scrollTop - e.clientHeight < 48 }
  /** Dịch miễn phí thì bài tiếng nước ngoài còn câu chưa dịch được dịch luôn, không cần bấm. Đã có bản dịch sang tiếng khác thì mở bản đó, không tự dịch thêm. */
  const finish = (s: Script, end?: string, trail?: string[]) => { const t = aim(s.lines, into), go = free && s.until === undefined && t === (into || lang()) && remain(s.lines, t) > 0; if (go) void translate(s, t, end, trail); return go }
  /** Hỏi Gemini kịch bản cả video. Chọn AI khác thì app không tự gọi hàm này, chỉ gọi khi người dùng bấm nhờ Gemini. Thường một lần là đủ; video quá dài thì hỏi tiếp cho tới hết. Bài tiếng nước ngoài thì dịch luôn sau khi có đủ. */
  async function pull() {
    const t = ++turn.current, mine = () => live.current && t === turn.current; let s: Script; job.current = 'lay'; since.current = Date.now(); setHeard(false); setTrail([tr`Đã gửi link cho ${gem}`]); setBusy('lay'); setError(''); setNote(''); writing.current = true; tail.current = true
    try { do { s = await call<Script>('pullScript', video.id, want !== 'gemini'); if (!mine()) return; setScript(s) } while (s.until !== undefined) } catch (e) {
      if (!mine()) return; writing.current = false; fail(e); const kept = await call<Script | null>('script', video.id).catch(() => null); if (mine()) { setScript(kept); setBusy('') } return
    }
    writing.current = false; if (!film && tail.current) requestAnimationFrame(() => box.current?.scrollTo(0, 0)) // viết xong thì về đầu bài để đọc
    const end = tr('Gemini có thể viết sai vài chữ, mốc phút là ước chừng.')
    if (!finish(s, tr`Đã lấy và dịch xong. ${end}`, [tr`Đã gửi link cho ${gem}`, tr`Đã nhận đủ ${fmt(s.lines.filter(l => !l.head).length)} câu`])) { setBusy(''); setNote(tr`Đã lấy xong. ${end}`) }
  }
  /** Dừng thì quay về bản đã lưu. Câu trả lời đang tới vẫn được lưu cho lần mở sau. */
  const halt = async () => { turn.current++; writing.current = false; const kept = await call<Script | null>('script', video.id).catch(() => null); if (live.current && !writing.current) { setScript(kept); setBusy('') } }
  async function save(raw: string) {
    setBusy('doc'); setError('')
    try { const s = await call<Script>('saveScript', video.id, raw); if (live.current) { setScript(s); setText(''); if (finish(s, tr('Đã lưu và dịch xong.'))) return; setNote(tr`Đã lưu ${fmt(s.lines.filter(l => !l.head).length)} câu.`) } } catch (e) { setText(''); fail(e) }
    if (live.current) setBusy('')
  }
  /** Dán hoặc kéo thả cả trang vào thì nhận luôn, không cần bấm thêm nút. */
  const typed = (v: string) => { if (v.length - text.length > 20) void save(v); else setText(v) }
  async function translate(from: Script, to: string, end = tr('Đã dịch xong.'), before: string[] = []) {
    setPick(to); job.current = 'dich'; since.current = Date.now(); setTrail([...before, tr`Đã gửi ${fmt(remain(from.lines, to))} câu cho ${model.name}`]); setBusy('dich'); setError(''); setNote(''); setVi(true); stop.current = false; let spent = 0, rest = remain(from.lines, to); const all = fmt(from.lines.length), cost = () => free ? '' : tr`, lần dịch này tốn khoảng ${money(spent)}`
    try {
      while (rest && live.current && !stop.current) {
        const r = await callLive<{ script: Script; usd: number; error?: string; rest?: Rest }, Record<number, string>>(`dich:${video.id}:${to}`, done => { if (live.current) setScript(s => s && { ...s, lines: s.lines.map((l, i) => done[i] && done[i] !== meant(l, to) ? { ...l, [to]: done[i] } : l) }) }, 'translateScript', video.id, to), n = remain(r.script.lines, to); spent += r.usd; if (!live.current) return
        setScript(r.script); setNote(n ? tr`Đã dịch ${fmt(from.lines.length - n)} trong ${all} câu${cost()}.` : !r.script.lines.some(l => other(l, to)) ? tr`Kịch bản này vốn đã là ${tongue(to)}.` : free ? end : tr`Đã dịch xong${cost()}.`)
        if (r.error) throw failed(r.error, r.rest)
        if (n >= rest) throw new Error(tr`Còn ${fmt(n)} câu chưa dịch được. Bấm Dịch tiếp để thử lại.`)
        rest = n
      }
    } catch (e) { fail(e); const s = await call<Script | null>('script', video.id).catch(() => null); if (live.current && s) setScript(s) }
    if (live.current) setBusy('')
  }
  /** Bấm Dịch: nhớ tiếng này cho những video sau. */
  const turnInto = () => { if (to !== (into || lang())) { app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, into: to } }); void app.run(() => call('setPrefs', { into: to })) } if (script) void translate(script, to) }
  /** Chữ của thẻ đang xem, để sao chép và lưu thành file. */
  const words = () => pane === 'y' ? (sum.had ?? []).map(p => `${p.at === null ? '' : `${clock(p.at)} `}${p.say}`).join('\n') : pane === 'ke' ? told ? howText(told) : '' : pane === 'hoi' ? talk.list.map(c => `${c.ask}\n${c.say}`).join('\n\n') : asText(lines, kind, kind === 'song' || vi ? to : '')
  const copy = () => navigator.clipboard.writeText(words()).then(() => setNote(pane === 'bai' ? tr('Đã sao chép kịch bản.') : tr('Đã sao chép.')), () => setError(tr('Không sao chép được. Bấm vào app rồi thử lại.')))
  const store = async (as: 'txt' | 'srt', text: string, tag = '') => { setError(''); try { const f = await call<string | null>('exportScript', video.id, as, text, tag); if (f && live.current) setNote(tr`Đã lưu ${f}.`) } catch (e) { fail(e) } }
  const drop = async () => { if (!sure) return setSure(true); setSure(false); try { await call('dropScript', video.id); setBroad?.(false); setTab('bai'); setQ(''); setTold(null); sum.clear(); talk.clear(); setPick(''); setScript(null); setNote(''); setError('') } catch (e) { fail(e) } }
  /** Chuyển thẻ. AI miễn phí thì mở thẻ ra là làm luôn, có tính tiền thì đợi bấm nút. Quay lại toàn bài thì về đúng chỗ đang đọc. */
  const open = (p: Pane) => {
    if (p === pane) return; setNote(''); if (pane === 'bai') { mark(); place.current = keep.current; keep.current = -1 } else if (p === 'bai') keep.current = place.current
    setTab(p); if (!free) return; if (p === 'y' && !sum.shown && !sum.busy) void sum.run(); if (p === 'ke' && !study.shown && !study.busy) void study.run()
  }
  /** Bấm mốc phút ở thẻ khác: về toàn bài, cuộn tới đoạn đó và nháy sáng; có video bên cạnh thì video cũng nhảy tới. */
  const visit = (s: number) => { const n = lines.findIndex(l => l.at >= s); keep.current = n < 0 ? lines.length - 1 : n; flash.current = true; setTab('bai'); jump?.(s) }
  const send = (x: string) => { if (x.trim() && !talk.busy) { setAsk(''); void talk.ask(x.trim()) } }
  const begin = async () => { if (!naming?.trim() || going) return; setGoing(true); setError(''); try { onWrite(await call<number>('retell', video.id, naming)) } catch (e) { fail(e) } if (live.current) setGoing(false) }
  const some = left < lines.length, half = script?.until, offer = !!script && !busy && left > 0 && !!payee, own = kind === 'doan' && vi && known, size = useMemo(() => sizeOf(lines, own ? to : ''), [script, own, to])
  const says = pane !== 'bai' ? note : [busy === 'lay' ? film && !heard ? tr('Bạn cứ xem video trong lúc chờ.') : '' : busy === 'dich' && free && !stop.current ? '' : note || (busy === 'doc' ? tr('Đang đọc kịch bản…') : script === null ? tr('Video không có phụ đề thì trên YouTube không có Bản chép lời.') : ''),
    !busy && half !== undefined && tr`Kịch bản mới có tới ${dur(half)} trong ${dur(video.durationSec)}.`, offer && tr`Dịch ${some ? tr('phần còn lại') : tr('cả bài')} ước tính khoảng ${money(guessUsd(lines, to, model.back))}, ${payee} tính vào tài khoản của bạn.`].filter(Boolean).join(' ')
  // Dòng thông tin: dài bao nhiêu, đọc bao lâu, ai đã chép
  const head = own ? tr('Bản dịch') : known ? tr('Bản gốc') : tr('Cả bài'), facts = script && lines.length > 0 && busy !== 'lay' && (!film || broad) && [size.minutes ? tr`${head}: ${fmt(size.words)} chữ, đọc thành tiếng khoảng ${size.minutes} phút.` : tr`${head}: ${fmt(size.words)} chữ.`,
    script.by === PASTED ? tr`Bạn dán vào ngày ${date(script.at)}.` : script.by ? tr`${MODELS.gemini.find(m => m.id === script.by)?.name ?? script.by} chép ngày ${date(script.at)}.` : tr`Lưu ngày ${date(script.at)}.`].join(' ')
  const flip = pane === 'bai' && kind !== 'song' && known && left === 0 && busy !== 'dich' && (kind === 'doan' ? <button className="flip" aria-label={vi ? tr('Xem bản gốc') : tr('Xem bản dịch')} onClick={() => { mark(); setVi(!vi) }}><Icon n="dich" /><span>{vi ? tr('Bản gốc') : tr('Bản dịch')}</span></button> : <button className="flip" aria-pressed={vi} aria-label={vi ? tr('Ẩn bản dịch') : tr('Hiện bản dịch')} onClick={() => { mark(); setVi(!vi) }}><Icon n="dich" /><span>{vi ? tr('Ẩn bản dịch') : tr('Hiện bản dịch')}</span></button>)
  const touch = { onWheel: hold, onPointerDown: hold, onPointerMove: hold, onKeyDown: hold, onScroll: scrolled }, last = busy === 'lay' ? lines.length - 1 : -1
  const sent = tr`Đã gửi kịch bản cho ${model.name}`, began = tr`${model.name} đã bắt đầu trả lời`, waits = tr`Đang chờ ${model.name} đọc kịch bản`
  const doing = pane === 'y' ? sum.busy && <Doing done={[sent, !!sum.part && began]} now={sum.part ? tr`Đang viết ý thứ ${sum.part.length}` : waits} at={sum.part?.findLast(p => p.at)?.at ?? 0} total={lines.at(-1)?.at ?? 0} since={sum.since} />
    : pane === 'ke' ? !!study.busy && <Doing done={[sent, !!study.part && began]} now={study.part ? study.part.learn.length ? tr('Đang viết phần áp dụng cho bạn') : study.part.hooks.length ? tr('Đang tìm chỗ giữ người xem') : study.part.parts.length ? tr`Đang xem phần thứ ${study.part.parts.length}` : tr('Đang xem cách mở đầu') : waits} at={study.part ? JSON.stringify(study.part).length : 0} total={1600} since={study.since} />
    : pane === 'hoi' ? talk.busy && <Doing done={[sent, !!talk.now?.say && began]} now={talk.now?.say ? tr('Đang viết câu trả lời') : waits} at={talk.now?.say.length ?? 0} total={700} since={talk.since} />
    : busy === 'lay' ? <Doing done={[...trail, heard && tr`${gem} đã bắt đầu trả lời`]} now={heard ? tr`Đang nhận kịch bản, tới ${dur(half ?? 0)} trong ${dur(video.durationSec)}` : tr`Đang chờ ${gem} trả lời`} at={heard ? half ?? 0 : 0} total={video.durationSec} since={since.current}><button onClick={() => void halt()}><Icon n="dung" />{tr('Dừng')}</button></Doing>
    : busy === 'dich' && <Doing done={trail} now={stop.current ? tr('Đang dừng sau phần này') : tr`Đang dịch sang ${tongue(to)}, được ${fmt(lines.length - left)} trong ${fmt(lines.length)} câu`} at={lines.length - left} total={lines.length} since={since.current}><button disabled={stop.current} onClick={() => { stop.current = true; setNote(tr('Phần đã dịch được giữ lại.')) }}><Icon n="dung" />{tr('Dừng')}</button></Doing>
  const oops = (why: string, again: () => void) => <p className="wrong" role="alert">{why} <button className="text" onClick={again}>{tr('Thử lại')}</button><Swap error={why} again={again} /></p>
  /** Thẻ chưa có gì và AI không tự làm: nói sẽ được gì, giá thế nào, và một nút để bắt đầu. */
  const invite = (text: string, icon: IconName, label: string, run: () => void) => <div className="lines"><div className="empty">{who ? <><p>{text}{fee}</p><button className="primary" onClick={run}><Icon n={icon} />{label}</button></> : <><p>{tr`Cần key ${AI_NAME[want]} để làm việc này.`}</p><button className="primary" onClick={() => onKey(want)}><Icon n="chiakhoa" />{tr('Thêm key')}</button></>}</div></div>
  const samples = () => [tr('Đoạn mở đầu giữ chân người xem bằng cách nào?'), tr('Video này trả lời câu hỏi gì, dành cho ai?'), tr('Có con số hay sự kiện nào cần kiểm tra lại?'), tr('Làm video cùng chủ đề thì tôi nên kể khác đi thế nào?')]
  const redo = pane === 'y' ? sum.had && !sum.busy && (() => void sum.run(true)) : pane === 'ke' && told && !study.busy && (() => void study.run(true)), again = redo && <button className="ghost flip" title={fee.trim() || undefined} onClick={redo}><Icon n="refresh" /><span>{tr('Làm lại')}</span></button>, has = pane === 'bai' || (pane === 'y' ? !!sum.had : pane === 'ke' ? !!told : talk.list.length > 0)
  // Ô chọn tiếng và nút Dịch. Ô hẹp cạnh video thì chỉ hiện khi còn câu chưa dịch, để chừa chỗ cho chữ.
  const option = (t: string) => <option key={t} value={t}>{tongueName(t)}</option>, done = tongues.filter(t => had.includes(t)), fresh = who ? tongues.filter(t => !had.includes(t)) : [], press = !busy && left > 0 && <button title={fee.trim() || undefined} onClick={turnInto}><Icon n="dich" />{some && known ? tr('Dịch tiếp') : tr('Dịch')}</button>
  /** Xem song ngữ khi chưa có bản dịch: bản gốc vẫn đọc được, cột bên kia mời dịch. */
  const empty = kind === 'song' && !known && busy !== 'dich' && <div className="wanted"><p>{left > 0 ? tr`Chưa có bản dịch ${tongue(to)}.` : tr`Kịch bản này vốn đã là ${tongue(to)}.`}</p>{left > 0 && (who ? <button className="primary" disabled={!!busy} onClick={turnInto}><Icon n="dich" />{tr`Dịch sang ${tongue(to)}`}</button> : <button className="primary" onClick={() => onKey(want)}><Icon n="chiakhoa" />{tr('Thêm key')}</button>)}</div>
  const choose = pane === 'bai' && ready && (!film || broad || !busy && left > 0) && (who || done.length > 0) && <div className="join"><label><span>{tr('Dịch sang')}</span><select aria-label={tr('Dịch sang')} title={tr('Ngôn ngữ của bản dịch')} value={to} disabled={!!busy} onChange={e => { mark(); setNote(''); setVi(true); setPick(e.target.value) }}>{done.length ? <><optgroup label={tr('Đã dịch')}>{done.map(option)}</optgroup>{fresh.length > 0 && <optgroup label={tr('Dịch sang')}>{fresh.map(option)}</optgroup>}</> : fresh.map(option)}</select></label>{who && !empty && press}</div>
  const body = <>{(film || script || busy === 'lay') && <div className="script-top">{facts && <p className="script-facts muted">{facts}</p>}
    {ready ? <div className="tabs" role="group" aria-label={tr('Xem gì')}>{([['bai', tr('Toàn bài')], ['y', tr('Ý chính')], ['ke', tr('Cách kể')], ['hoi', tr('Hỏi AI')]] as const).map(([k, t]) => <button key={k} aria-pressed={pane === k} onClick={() => open(k)}>{t}</button>)}</div> : film && <h2>{tr('Kịch bản')}</h2>}
    {busy ? null : script && half !== undefined ? app.boot.hasGemini ? <button onClick={() => void pull()}><Icon n="kichban" />{want === 'gemini' ? tr('Lấy tiếp') : tr('Lấy tiếp bằng Gemini')}</button> : <button className="text" onClick={() => onKey('gemini')}>{tr('Thêm key Gemini để lấy tiếp')}</button>
      : script && pane === 'bai' && left > 0 && !who && <button className="text" onClick={() => onKey(want)}>{tr('Thêm key để dịch')}</button>}{choose}
    {(!film || broad) && (flip || again)}{doing}
    {script && (pane === 'bai' || film) && <div className="script-view">{pane === 'bai' ? <><Hunt q={q} set={setQ} at={hot} all={hits.hits.length} step={d => setHot(h => (h + d + hits.hits.length) % hits.hits.length)} /><div className="tabs" role="group" aria-label={tr('Kiểu xem')}>{([['doan', tr('Đoạn văn')], ['phut', tr('Theo phút')], ...(pair ? [['song', tr('Song ngữ')] as const] : [])] as const).map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => { mark(); view(k) }}>{t}</button>)}</div></> : !broad && again}
      {film && !broad && flip}{film && <button className="wide-on" aria-label={broad ? tr('Thu gọn') : tr('Mở rộng')} title={broad ? tr('Thu gọn, video phát tiếp (Esc)') : tr('Mở rộng để đọc, video tạm dừng')} onClick={() => { if (!broad) mark(); setBroad?.(!broad) }}><Icon n={broad ? 'thunho' : 'phongto'} /><span>{broad ? tr('Thu gọn') : tr('Mở rộng')}</span></button>}</div>}</div>}
    {!film && !script && (busy === 'lay' || script === undefined) && <div className="lines" aria-hidden="true"><div className="blank">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div></div>}
    {script === null && busy !== 'lay' && <div className="script-new">{want !== 'gemini' ? <><p>{tr`${AI_NAME[want]} không nhận link YouTube nên không tự lấy được kịch bản.`} {can ? tr('Bạn dán kịch bản vào ô dưới, hoặc nhờ Gemini lấy riêng video này.') : tr('Bạn dán kịch bản vào ô dưới.')}</p>{can ? <button disabled={!!busy} onClick={() => void pull()}><Icon n="kichban" />{tr`Lấy bằng ${modelOf('gemini', app.boot.prefs.models.gemini).name}`}</button> : !app.boot.hasGemini && <button className="text" onClick={() => onKey('gemini')}>{tr('Thêm key Gemini')}</button>}</>
      : auto ? <button className="primary" disabled={!!busy} onClick={() => void pull()}><Icon n="kichban" />{tr('Tự lấy kịch bản')}</button> : !app.boot.hasGemini && <><p>{tr('Thêm key Gemini miễn phí thì app tự lấy kịch bản và dịch sẵn, bạn không phải làm gì.')}</p><button className="primary" onClick={() => onKey('gemini')}><Icon n="chiakhoa" />{tr('Thêm key Gemini')}</button></>}
      <h3>{can || want === 'gemini' && !app.boot.hasGemini ? tr('Hoặc tự dán vào') : tr('Tự dán vào')}</h3><ol><li>{trx`Bấm ${<button className="text" onClick={onOpen}>{tr('Mở trên YouTube')}</button>}`}</li><li>{trx`Dưới video, bấm ${<b>{tr('…thêm')}</b>} (more), rồi ${<b>{tr('Bản chép lời')}</b>} (Show transcript)`}</li><li>{trx`Bấm ${<><kbd>Ctrl</kbd> <kbd>A</kbd></>} rồi ${<><kbd>Ctrl</kbd> <kbd>C</kbd></>}`}</li><li>{trx`Quay lại đây, bấm vào ô dưới rồi ${<><kbd>Ctrl</kbd> <kbd>V</kbd></>}`}</li></ol>
      <textarea aria-label={tr('Dán kịch bản')} rows={4} value={text} disabled={!!busy} onChange={e => typed(e.target.value)} placeholder={tr('Dán vào đây, app tự lọc lấy phần kịch bản')} /></div>}
    {pane === 'y' && (sum.error ? <div className="lines">{oops(sum.error, () => void sum.run(!!sum.had))}</div> : sum.shown ? <Points list={sum.shown} busy={sum.busy} seek={visit} /> : sum.busy ? <div className="lines" aria-hidden="true"><div className="blank">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div></div> : invite(tr`${name ?? ''} đọc cả kịch bản rồi rút ra 5 đến 7 ý, kèm mốc phút để bạn bấm tới.`, 'list', tr('Tóm tắt ý chính'), () => void sum.run()))}
    {pane === 'ke' && (study.error ? <div className="lines">{oops(study.error, () => void study.run(!!told))}</div> : study.shown ? <div className="lines"><How t={study.shown} busy={!!study.busy} seek={visit} /></div> : study.busy ? <div className="lines" aria-hidden="true"><div className="blank">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div></div> : invite(tr`${name ?? ''} chỉ ra video này mở đầu, chia phần và giữ người xem bằng cách nào.`, 'phantich', tr('Phân tích cách kể'), () => void study.run()))}
    {pane === 'hoi' && (who || talk.list.length ? <Chats list={talk.list} now={talk.now} seconds={video.durationSec || lines.at(-1)?.at || 0} seek={visit}>{talk.error ? oops(talk.error, () => void talk.ask(talk.now!.ask)) : !talk.list.length && !talk.now && <div className="empty"><p>{tr`Hỏi gì về video này cũng được. ${name ?? ''} chỉ đọc kịch bản để trả lời.`}{fee}</p><div className="chips">{samples().map(t => <button key={t} onClick={() => send(t)}><Icon n="binhluan" />{t}</button>)}</div></div>}</Chats> : invite('', 'ai', '', () => {}))}
    {script && pane === 'bai' && kind !== 'phut' && <div className={kind === 'song' ? 'lines essay pairs' : 'lines essay'} ref={e => { box.current = e }} {...touch}>{kind === 'song' && <div className="pair names"><b>{tr('Bản gốc')}</b><b>{tongueName(to)}</b></div>}
      {empty ? <div className="pair"><div>{blocks.map(p => <Block key={p.from} p={p} to={to} on={cur >= p.from && cur < p.from + p.lines.length ? cur - p.from : -1} side="goc" tip={false} seek={jump} lit={hits.marks} hot={spot >= p.from - 1 && spot < p.from + p.lines.length ? hot : -1} />)}</div>{empty}</div> : blocks.map(p => { const at = { p, to, on: cur >= p.from && cur < p.from + p.lines.length ? cur - p.from : -1, tip: last >= p.from && last < p.from + p.lines.length, seek: jump, lit: hits.marks, hot: spot >= p.from - 1 && spot < p.from + p.lines.length ? hot : -1 }; return kind === 'song' ? <div className="pair" key={p.from}><Block {...at} side="goc" /><Block {...at} side="dich" k={1} /></div> : <Block key={p.from} {...at} side={vi ? 'tron' : 'goc'} /> })}</div>}
    {script && pane === 'bai' && kind === 'phut' && <ul className="lines" ref={e => { box.current = e }} {...touch}>{lines.map((l, i) => <Say key={i} l={l} n={i} on={i === cur} vi={vi} to={to} tip={i === last} seek={jump} lit={hits.marks} hot={Math.abs(spot - i) < 2 ? hot : -1} />)}</ul>}
    <div className="script-end">{pane === 'hoi' && who && <form className="script-ask" onSubmit={e => { e.preventDefault(); send(ask) }}><input aria-label={tr('Câu hỏi về kịch bản')} placeholder={tr('Hỏi về video này…')} value={ask} maxLength={1000} onChange={e => setAsk(e.target.value)} /><button className="primary" disabled={!ask.trim() || talk.busy}><Icon n="binhluan" />{tr('Hỏi')}</button></form>}
      {error && <p className="wrong" role="alert">{error}<Swap error={error} link={job.current === 'lay'} again={() => void (job.current === 'lay' || !script ? pull() : translate(script, to))} /></p>}
      {naming !== null ? <form className="script-make" onSubmit={e => { e.preventDefault(); void begin() }} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setNaming(null) } }}><label>{tr('Tên video của bạn')}<input autoFocus value={naming} maxLength={200} placeholder={tr('Ví dụ: Vì sao La Mã sụp đổ')} onChange={e => setNaming(e.target.value)} /></label><p className="muted">{tr('App tạo một ý tưởng mới và học cách kể của video này. Lời kể là viết mới, không chép.')}</p>
        <div className="acts"><button type="button" onClick={() => setNaming(null)}><Icon n="back" />{tr('Để sau')}</button><button className="primary" disabled={!naming.trim() || going}><Icon n="sua" />{tr('Bắt đầu viết')}</button></div></form>
      : <>{says ? <p className="muted" aria-live={busy === 'dich' ? 'off' : 'polite'}>{says}</p> : !film && <p />}
      {(script || onClose) && <div className="acts">{script && <><button disabled={!!busy} className={sure ? 'danger' : undefined} aria-label={sure ? undefined : tr('Xóa')} title={sure ? undefined : tr('Xóa')} onClick={() => void drop()} onBlur={() => setSure(false)}><Icon n="del" />{sure ? had.length ? tr('Xóa cả bản dịch') : tr('Bấm lần nữa để xóa') : <span className="label-text">{tr('Xóa')}</span>}</button>
        <Menu label={tr('Tải về')} icon="capnhat" off={!!busy || !has} items={[{ icon: 'kichban', text: tr('File chữ (.txt)'), run: () => void store('txt', words(), pane === 'bai' ? '' : pane === 'y' ? tr('Ý chính') : pane === 'ke' ? tr('Cách kể') : tr('Hỏi AI')) }, ...(pane === 'bai' ? [{ icon: 'phim' as const, text: known ? tr('Phụ đề bản gốc (.srt)') : tr('Phụ đề (.srt)'), run: () => void store('srt', srt(lines, '', video.durationSec)) }, ...(known ? [{ icon: 'dich' as const, text: tr`Phụ đề ${tongue(to)} (.srt)`, run: () => void store('srt', srt(lines, to, video.durationSec), tongueName(to)) }] : [])] : [])]} />
        <button disabled={!!busy || !has} aria-label={tr('Sao chép')} title={tr('Sao chép')} onClick={() => void copy()}><Icon n="chep" /><span className="label-text">{tr('Sao chép')}</span></button></>}{onClose && <button onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button>}
        {script && ready && <button className="primary" disabled={!!busy} aria-label={tr('Viết bài từ mẫu này')} title={tr('Tạo ý tưởng mới, học cách kể của video này rồi mở trang Viết kịch bản')} onClick={() => { setNote(''); setNaming('') }}><Icon n="sua" /><span className="whole">{tr('Viết bài từ mẫu này')}</span><span className="brief">{tr('Viết bài')}</span></button>}</div>}</>}</div></>
  return onClose ? <Dialog title={tr('Kịch bản')} big onClose={onClose}><p className="muted one">{video.title}</p><div className="script solo" aria-busy={!!busy || script === undefined}>{body}</div></Dialog> : <aside className={broad ? 'script broad' : 'script'} aria-label={tr('Kịch bản')} aria-busy={!!busy || script === undefined}>{body}</aside>
}
