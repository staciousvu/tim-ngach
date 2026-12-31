import { Fragment, memo, type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { gap, guessUsd, isVietnamese, type Line, type Paragraph, paragraphs, parts, prose, type Script } from '../core/script.ts'
import { isVideoId } from '../core/player.ts'
import type { Video } from '../core/types.ts'
import { type Boot, call, callLive, dur, fmt, Icon, type KeyKind, useAi, useApp } from './lib.tsx'

const money = (n: number) => `${Math.max(n, 0.01).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} USD`
const remain = (l: Line[]) => parts(l).reduce((a, p) => a + p.length, 0)
/** Câu đang được nói ở giây này. */
const spoken = (l: Line[], s: number) => { let k = -1; for (let i = 0; i < l.length && l[i]!.at <= s + 0.3; i++) k = i; return k }
/** Kịch bản dài có thể hơn hai nghìn câu, nên câu nào đổi thì chỉ vẽ lại câu đó. */
const Say = memo(function Say({ l, n, on, vi, seek }: { l: Line; n: number; on: boolean; vi: boolean; seek: ((s: number) => void) | null }) {
  const body = <>{l.head ? null : <b>{dur(l.at)}</b>}<span>{l.text}{vi && l.vi && l.vi !== l.text && <i lang="vi">{l.vi}</i>}</span></>
  return <li data-n={n} className={l.head ? 'part' : undefined} aria-current={on || undefined}>{l.head || !seek ? <div>{body}</div> : <button onClick={() => seek(l.at)}>{body}</button>}</li>
})
/** Một đoạn văn. Bấm vào câu nào thì video nhảy tới câu đó; đang bôi đen để sao chép thì không nhảy. on: câu đang nói, tính trong đoạn này. */
const Block = memo(function Block({ p, on, vi, seek }: { p: Paragraph; on: number; vi: boolean; seek: ((s: number) => void) | null }) {
  const words = p.lines.map(l => vi && l.vi || l.text), go = (l: Line, e: Element) => { if (seek && getSelection()?.isCollapsed !== false) { seek(l.at); e.closest('dialog')?.focus() } } // trả con trỏ về khung xem để phím cách vẫn là dừng và phát
  if (p.head) return <h3 data-n={p.from} aria-current={on === 0 || undefined}>{words[0]}</h3>
  return <p>{p.lines.map((l, i) => <Fragment key={i}>{i > 0 && gap(words[i - 1]!, words[i]!)}<span data-n={p.from + i} aria-current={on === i || undefined} {...(seek && { role: 'button', tabIndex: 0, title: `Xem từ ${dur(l.at)}`, onClick: e => go(l, e.currentTarget), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seek(l.at) } } })}>{words[i]}</span></Fragment>)}</p>
})

/** Kịch bản nằm cạnh video. Có key Gemini thì mở ra là app tự lấy; không có, hoặc Gemini lỗi, thì người dùng sao chép từ YouTube rồi dán vào.
 * Dịch bằng AI đã chọn trong Cài đặt: miễn phí thì tự dịch luôn, có tính tiền thì báo giá và đợi bấm. */
export function ScriptPanel({ video, start, tick, seek, broad, setBroad, onOpen, onKey }: { broad: boolean; setBroad(v: boolean): void; video: Video; start: number; tick: RefObject<((s: number) => void) | null>; seek: ((s: number) => void) | null; onOpen(): void; onKey(kind: KeyKind): void }) {
  const app = useApp(), { who, name, payee, want } = useAi(), free = !!who && !payee, [script, setScript] = useState<Script | null | undefined>(undefined), [at, setAt] = useState(start), [text, setText] = useState(''), [error, setError] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState<'' | 'lay' | 'doc' | 'dich'>(''), [vi, setVi] = useState(true), [sure, setSure] = useState(false)
  const box = useRef<HTMLElement>(null), live = useRef(true), stop = useRef(false), turn = useRef(0), writing = useRef(false), touched = useRef(0), lines = script?.lines ?? [], cur = spoken(lines, at), left = useMemo(() => remain(lines), [script]), native = useMemo(() => isVietnamese(lines), [script])
  const fail = (e: unknown) => { if (live.current) setError((e as Error).message) }
  const auto = app.boot.hasGemini && isVideoId(video.id), flow = app.boot.prefs.script === 'doan', blocks = useMemo(() => paragraphs(lines), [script]), known = useMemo(() => lines.some(l => l.vi && l.vi !== l.text), [script])
  const view = (script: Boot['prefs']['script']) => { app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, script } }); void app.run(() => call('setPrefs', { script })) }
  const jump = useMemo(() => seek && ((s: number) => { setAt(s); seek(s) }), [seek]), shape = `${flow} ${broad} ${vi}`, was = useRef(shape), keep = useRef(-1)
  /** Trước khi đổi cách hiện: câu đang nói không có trên màn hình thì nhớ câu đầu tiên đang thấy, để đổi xong vẫn đọc tiếp đúng chỗ. */
  const mark = () => { const e = box.current; if (!e) return; const r = e.getBoundingClientRect(), seen = (x: Element) => { const b = x.getBoundingClientRect(); return b.bottom > r.top + 8 && b.top < r.bottom }, now = e.querySelector('[aria-current]'); keep.current = now && seen(now) ? -1 : +([...e.querySelectorAll<HTMLElement>('[data-n]')].find(seen)?.dataset.n ?? -1) }
  // Gemini viết tới đâu hiện tới đó. Phần này chưa lưu, xong cả bài mới lưu.
  useEffect(() => { window.api.onScript((id, l) => { if (id === video.id && writing.current) setScript({ lines: l, at: 0, until: l.at(-1)?.at ?? 0 }) }); return () => window.api.onScript(() => {}) }, [])
  useEffect(() => { live.current = true; call<Script | null>('script', video.id).then(s => { if (!live.current) return; setScript(s); if (auto && (!s || s.until !== undefined)) void pull(); else if (s) finish(s) }, e => { fail(e); setScript(null) }); return () => { live.current = false } }, [])
  useEffect(() => { tick.current = s => setAt(Math.floor(s * 2) / 2); return () => { tick.current = null } }, [])
  // Tự cuộn theo lời nói, trừ khi người dùng vừa động vào danh sách để đọc chỗ khác.
  useEffect(() => { const e = box.current, n = keep.current, fresh = was.current !== shape, li = e?.querySelector<HTMLElement>(n < 0 ? '[aria-current]' : `[data-n="${n}"]`); was.current = shape; keep.current = -1; if (e && li && (fresh || Date.now() - touched.current > 4000)) e.scrollTop = n < 0 ? li.offsetTop - (e.clientHeight - li.offsetHeight) / 2 : li.offsetTop }, [cur, script, shape])
  const hold = () => { touched.current = Date.now() }
  /** Dịch miễn phí thì bài tiếng nước ngoài còn câu chưa dịch được dịch luôn, không cần bấm. */
  const finish = (s: Script, end?: string) => { const go = free && s.until === undefined && remain(s.lines) > 0 && !isVietnamese(s.lines); if (go) void translate(s, end); return go }
  /** Hỏi Gemini kịch bản cả video. Thường một lần là đủ; video quá dài thì hỏi tiếp cho tới hết. Bài tiếng nước ngoài thì dịch luôn sau khi có đủ. */
  async function pull() {
    const t = ++turn.current, mine = () => live.current && t === turn.current; let s: Script; setBusy('lay'); setError(''); setNote(''); writing.current = true
    try { do { s = await call<Script>('pullScript', video.id); if (!mine()) return; setScript(s) } while (s.until !== undefined) } catch (e) {
      if (!mine()) return; writing.current = false; fail(e); const kept = await call<Script | null>('script', video.id).catch(() => null); if (mine()) { setScript(kept); setBusy('') } return
    }
    writing.current = false; const end = 'Gemini có thể viết sai vài chữ, mốc phút là ước chừng.'
    if (!finish(s, `Đã lấy và dịch xong. ${end}`)) { setBusy(''); setNote(`Đã lấy xong. ${end}`) }
  }
  /** Dừng thì quay về bản đã lưu. Câu trả lời đang tới vẫn được lưu cho lần mở sau. */
  const halt = async () => { turn.current++; writing.current = false; const kept = await call<Script | null>('script', video.id).catch(() => null); if (live.current && !writing.current) { setScript(kept); setBusy('') } }
  async function save(raw: string) {
    setBusy('doc'); setError('')
    try { const s = await call<Script>('saveScript', video.id, raw); if (live.current) { setScript(s); setText(''); if (finish(s, 'Đã lưu và dịch xong.')) return; setNote(`Đã lưu ${fmt(s.lines.filter(l => !l.head).length)} câu.`) } } catch (e) { setText(''); fail(e) }
    if (live.current) setBusy('')
  }
  /** Dán hoặc kéo thả cả trang vào thì nhận luôn, không cần bấm thêm nút. */
  const typed = (v: string) => { if (v.length - text.length > 20) void save(v); else setText(v) }
  async function translate(from: Script, end = 'Đã dịch xong.') {
    setBusy('dich'); setError(''); setNote(''); setVi(true); stop.current = false; let spent = 0, rest = remain(from.lines); const all = fmt(from.lines.length), cost = () => free ? '' : `, lần dịch này tốn khoảng ${money(spent)}`
    try {
      while (rest && live.current && !stop.current) {
        const r = await callLive<{ script: Script; usd: number; error?: string }, Record<number, string>>(`dich:${video.id}`, done => { if (live.current) setScript(s => s && { ...s, lines: s.lines.map((l, i) => done[i] && done[i] !== l.vi ? { ...l, vi: done[i] } : l) }) }, 'translateScript', video.id), n = remain(r.script.lines); spent += r.usd; if (!live.current) return
        setScript(r.script); setNote(n ? `Đã dịch ${fmt(from.lines.length - n)} trong ${all} câu${cost()}.` : free ? end : `Đã dịch xong${cost()}.`)
        if (r.error) throw new Error(r.error)
        if (n >= rest) throw new Error(`Còn ${fmt(n)} câu chưa dịch được. Bấm Dịch tiếp để thử lại.`)
        rest = n
      }
    } catch (e) { fail(e); const s = await call<Script | null>('script', video.id).catch(() => null); if (live.current && s) setScript(s) }
    if (live.current) setBusy('')
  }
  const copy = () => navigator.clipboard.writeText(flow ? prose(lines, vi) : lines.map(l => `${l.head ? '\n' : dur(l.at) + ' '}${l.text}${vi && l.vi && l.vi !== l.text ? '\n' + l.vi : ''}`).join('\n').trim()).then(() => setNote('Đã sao chép kịch bản.'), () => setError('Không sao chép được. Bấm vào app rồi thử lại.'))
  const drop = async () => { if (!sure) return setSure(true); setSure(false); try { await call('dropScript', video.id); setBroad(false); setScript(null); setNote(''); setError('') } catch (e) { fail(e) } }
  const some = left < lines.length, half = script?.until, offer = !!script && !native && !busy && left > 0 && !!payee
  const says = [busy === 'dich' && !stop.current ? `${name} đang dịch, được ${fmt(lines.length - left)} trong ${fmt(lines.length)} câu…` : note || (busy === 'lay' ? lines.length ? `Gemini đang viết, đã tới ${dur(half ?? 0)} trong ${dur(video.durationSec)}…` : 'Đã gửi cho Gemini, đang chờ trả lời. Bạn cứ xem trong lúc chờ.' : busy === 'doc' ? 'Đang đọc kịch bản…' : script === null ? 'Video không có phụ đề thì trên YouTube không có Bản chép lời.' : ''),
    !busy && half !== undefined && `Kịch bản mới có tới ${dur(half)} trong ${dur(video.durationSec)}.`, offer && `Dịch ${some ? 'phần còn lại' : 'cả bài'} ước tính khoảng ${money(guessUsd(lines, who === 'chatgpt' ? who : 'claude'))}, ${payee} tính vào tài khoản của bạn.`].filter(Boolean).join(' ')
  const flip = known && !native && left === 0 && busy !== 'dich' && (flow ? <button aria-label={vi ? 'Xem bản gốc' : 'Xem bản dịch'} onClick={() => { mark(); setVi(!vi) }}><Icon n="dich" />{vi ? 'Bản gốc' : 'Bản dịch'}</button> : <button aria-pressed={vi} onClick={() => { mark(); setVi(!vi) }}><Icon n="dich" />{vi ? 'Ẩn bản dịch' : 'Hiện bản dịch'}</button>)
  const touch = { onWheel: hold, onPointerDown: hold, onPointerMove: hold, onKeyDown: hold }
  return <aside className={broad ? 'script broad' : 'script'} aria-label="Kịch bản" aria-busy={!!busy || script === undefined}><div className="script-top"><h2>Kịch bản</h2>
    {busy === 'lay' ? <button onClick={() => void halt()}>Dừng</button> : script && half !== undefined ? app.boot.hasGemini ? <button onClick={() => void pull()}><Icon n="kichban" />Lấy tiếp</button> : <button className="text" onClick={() => onKey('gemini')}>Thêm key Gemini để lấy tiếp</button>
      : script && !native && (busy ? <button disabled={stop.current} onClick={() => { stop.current = true; setNote('Đang dừng sau phần này…') }}>Dừng</button> : left > 0 && (who ? <button onClick={() => void translate(script)}><Icon n="dich" />{some ? 'Dịch tiếp' : 'Dịch sang tiếng Việt'}</button> : <button className="text" onClick={() => onKey(want)}>Thêm key để dịch</button>))}{flip}
    {script && <div className="script-view"><div className="tabs" role="group" aria-label="Kiểu xem">{([['doan', 'Đoạn văn'], ['phut', 'Theo phút']] as const).map(([k, t]) => <button key={k} aria-pressed={flow === (k === 'doan')} onClick={() => { mark(); view(k) }}>{t}</button>)}</div><button aria-label={broad ? 'Thu gọn' : 'Mở rộng'} title={broad ? 'Thu gọn, video phát tiếp (Esc)' : 'Mở rộng để đọc, video tạm dừng'} onClick={() => { if (!broad) mark(); setBroad(!broad) }}><Icon n={broad ? 'thunho' : 'phongto'} /><span>{broad ? 'Thu gọn' : 'Mở rộng'}</span></button></div>}</div>
    {script === null && busy !== 'lay' && <div className="script-new">{auto ? <button className="primary" disabled={!!busy} onClick={() => void pull()}><Icon n="kichban" />Tự lấy kịch bản</button> : !app.boot.hasGemini && <><p>{name && want !== 'gemini' ? `${name} không nhận link YouTube. Thêm key Gemini miễn phí thì app tự lấy kịch bản, còn ${name} dịch.` : 'Thêm key Gemini miễn phí thì app tự lấy kịch bản và dịch sẵn, bạn không phải làm gì.'}</p><button className="primary" onClick={() => onKey('gemini')}>Thêm key Gemini</button></>}
      <h3>{auto || !app.boot.hasGemini ? 'Hoặc tự dán vào' : 'Tự dán vào'}</h3><ol><li>Bấm <button className="text" onClick={onOpen}>Mở trên YouTube</button></li><li>Dưới video, bấm <b>…thêm</b> (more), rồi <b>Bản chép lời</b> (Show transcript)</li><li>Bấm <kbd>Ctrl</kbd> <kbd>A</kbd> rồi <kbd>Ctrl</kbd> <kbd>C</kbd></li><li>Quay lại đây, bấm vào ô dưới rồi <kbd>Ctrl</kbd> <kbd>V</kbd></li></ol>
      <textarea aria-label="Dán kịch bản" rows={4} value={text} disabled={!!busy} onChange={e => typed(e.target.value)} placeholder="Dán vào đây, app tự lọc lấy phần kịch bản" /></div>}
    {script && flow && <div className="lines essay" ref={e => { box.current = e }} {...touch}>{blocks.map(p => <Block key={p.from} p={p} on={cur >= p.from && cur < p.from + p.lines.length ? cur - p.from : -1} vi={vi} seek={jump} />)}</div>}
    {script && !flow && <ul className="lines" ref={e => { box.current = e }} {...touch}>{lines.map((l, i) => <Say key={i} l={l} n={i} on={i === cur} vi={vi} seek={jump} />)}</ul>}
    <div className="script-end">{error && <p className="wrong" role="alert">{error}</p>}<p className="muted" aria-live={busy === 'dich' ? 'off' : 'polite'}>{says}</p>
      {script && <div className="acts"><button disabled={!!busy} onClick={() => void copy()}><Icon n="chep" />Sao chép</button><button disabled={!!busy} className={sure ? 'danger' : undefined} onClick={() => void drop()} onBlur={() => setSure(false)}><Icon n="del" />{sure ? some ? 'Xóa cả bản dịch' : 'Bấm lần nữa để xóa' : 'Xóa'}</button></div>}</div></aside>
}
