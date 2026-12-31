import { memo, type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { guessUsd, isVietnamese, type Line, parts, type Script } from '../core/script.ts'
import { isVideoId } from '../core/player.ts'
import type { Video } from '../core/types.ts'
import { call, dur, fmt, Icon, useApp } from './lib.tsx'

const money = (n: number) => `${Math.max(n, 0.01).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} USD`
const remain = (l: Line[]) => parts(l).reduce((a, p) => a + p.length, 0)
/** Câu đang được nói ở giây này. */
const spoken = (l: Line[], s: number) => { let k = -1; for (let i = 0; i < l.length && l[i]!.at <= s + 0.3; i++) k = i; return k }
/** Kịch bản dài có thể hơn hai nghìn câu, nên câu nào đổi thì chỉ vẽ lại câu đó. */
const Say = memo(function Say({ l, on, vi, seek }: { l: Line; on: boolean; vi: boolean; seek: ((s: number) => void) | null }) {
  const body = <>{l.head ? null : <b>{dur(l.at)}</b>}<span>{l.text}{vi && l.vi && l.vi !== l.text && <i lang="vi">{l.vi}</i>}</span></>
  return <li className={l.head ? 'part' : undefined} aria-current={on || undefined}>{l.head || !seek ? <div>{body}</div> : <button onClick={() => seek(l.at)}>{body}</button>}</li>
})

/** Kịch bản nằm cạnh video. Có key Gemini thì mở ra là app tự lấy; không có, hoặc Gemini lỗi, thì người dùng sao chép từ YouTube rồi dán vào. */
export function ScriptPanel({ video, start, tick, seek, onOpen, onKey }: { video: Video; start: number; tick: RefObject<((s: number) => void) | null>; seek: ((s: number) => void) | null; onOpen(): void; onKey(): void }) {
  const app = useApp(), [script, setScript] = useState<Script | null | undefined>(undefined), [at, setAt] = useState(start), [text, setText] = useState(''), [error, setError] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState<'' | 'lay' | 'doc' | 'dich'>(''), [vi, setVi] = useState(true), [sure, setSure] = useState(false)
  const box = useRef<HTMLUListElement>(null), live = useRef(true), stop = useRef(false), turn = useRef(0), touched = useRef(0), lines = script?.lines ?? [], cur = spoken(lines, at), left = useMemo(() => remain(lines), [script]), native = useMemo(() => isVietnamese(lines), [script])
  const fail = (e: unknown) => { if (live.current) setError((e as Error).message) }
  const auto = app.boot.hasGemini && isVideoId(video.id)
  useEffect(() => { live.current = true; call<Script | null>('script', video.id).then(s => { if (!live.current) return; setScript(s); if (auto && (!s || s.until !== undefined)) void pull() }, e => { fail(e); setScript(null) }); return () => { live.current = false } }, [])
  useEffect(() => { tick.current = s => setAt(Math.floor(s * 2) / 2); return () => { tick.current = null } }, [])
  // Tự cuộn theo lời nói, trừ khi người dùng vừa động vào danh sách để đọc chỗ khác.
  useEffect(() => { const e = box.current, li = e?.children[cur] as HTMLElement | undefined; if (e && li && Date.now() - touched.current > 4000) e.scrollTop = li.offsetTop - (e.clientHeight - li.offsetHeight) / 2 }, [cur, script])
  const hold = () => { touched.current = Date.now() }
  /** Lấy từng đoạn cho tới hết video. Bấm Dừng thì thôi ngay; đoạn đang nghe dở vẫn được lưu cho lần sau. */
  async function pull() {
    const t = ++turn.current, mine = () => live.current && t === turn.current; setBusy('lay'); setError(''); setNote('')
    try { for (;;) { const s = await call<Script>('pullScript', video.id); if (!mine()) return; setScript(s); if (s.until === undefined) { setNote(`Đã lấy xong ${fmt(s.lines.filter(l => !l.head).length)} câu. Gemini tự nghe nên có thể sai vài chữ hoặc lệch vài giây.`); break } } } catch (e) { if (mine()) fail(e) }
    if (mine()) setBusy('')
  }
  const halt = () => { turn.current++; setBusy('') }
  async function save(raw: string) {
    setBusy('doc'); setError('')
    try { const s = await call<Script>('saveScript', video.id, raw); if (live.current) { setScript(s); setText(''); setNote(`Đã lưu ${fmt(s.lines.filter(l => !l.head).length)} câu.`) } } catch (e) { setText(''); fail(e) }
    if (live.current) setBusy('')
  }
  /** Dán hoặc kéo thả cả trang vào thì nhận luôn, không cần bấm thêm nút. */
  const typed = (v: string) => { if (v.length - text.length > 20) void save(v); else setText(v) }
  async function translate() {
    setBusy('dich'); setError(''); setNote(''); setVi(true); stop.current = false; let spent = 0, rest = left
    try {
      while (rest && live.current && !stop.current) {
        const r = await call<{ script: Script; usd: number; error?: string }>('translateScript', video.id), n = remain(r.script.lines); spent += r.usd; if (!live.current) return
        setScript(r.script); setNote(n ? `Đã dịch ${fmt(lines.length - n)} trong ${fmt(lines.length)} câu, lần dịch này tốn khoảng ${money(spent)}.` : `Đã dịch xong, lần dịch này tốn khoảng ${money(spent)}.`)
        if (r.error) throw new Error(r.error)
        if (n >= rest) throw new Error(`Còn ${fmt(n)} câu Claude chưa dịch được. Bấm Dịch tiếp để thử lại.`)
        rest = n
      }
    } catch (e) { fail(e); const s = await call<Script | null>('script', video.id).catch(() => null); if (live.current && s) setScript(s) }
    if (live.current) setBusy('')
  }
  const copy = () => navigator.clipboard.writeText(lines.map(l => `${l.head ? '\n' : dur(l.at) + ' '}${l.text}${vi && l.vi && l.vi !== l.text ? '\n' + l.vi : ''}`).join('\n').trim()).then(() => setNote('Đã sao chép kịch bản.'), () => setError('Không sao chép được. Bấm vào app rồi thử lại.'))
  const drop = async () => { if (!sure) return setSure(true); setSure(false); try { await call('dropScript', video.id); setScript(null); setNote(''); setError('') } catch (e) { fail(e) } }
  const some = left < lines.length, half = script?.until, offer = !!script && !native && !busy && left > 0 && app.boot.hasClaude
  const says = [note || (busy === 'lay' ? half ? `Đã chép tới ${dur(half)} trong ${dur(video.durationSec)}, đang chép tiếp…` : 'Gemini đang nghe video và chép lời. Bạn cứ xem trong lúc chờ.' : busy === 'dich' ? 'Đang dịch những câu đầu…' : busy === 'doc' ? 'Đang đọc kịch bản…' : script === null ? 'Video không có phụ đề thì trên YouTube không có Bản chép lời.' : ''),
    !busy && half !== undefined && `Kịch bản mới có tới ${dur(half)} trong ${dur(video.durationSec)}.`, offer && `Dịch ${some ? 'phần còn lại' : 'cả bài'} ước tính khoảng ${money(guessUsd(lines))}, Anthropic tính vào tài khoản của bạn.`].filter(Boolean).join(' ')
  return <aside className="script" aria-label="Kịch bản" aria-busy={!!busy || script === undefined}><div className="script-top"><h2>Kịch bản</h2>
    {busy === 'lay' ? <button onClick={halt}>Dừng</button> : script && half !== undefined ? app.boot.hasGemini ? <button onClick={() => void pull()}><Icon n="kichban" />Lấy tiếp</button> : <button className="text" onClick={onKey}>Thêm key Gemini để lấy tiếp</button>
      : script && !native && (busy ? <button disabled={stop.current} onClick={() => { stop.current = true; setNote('Đang dừng sau phần này…') }}>Dừng</button> : left > 0 ? app.boot.hasClaude ? <button onClick={() => void translate()}><Icon n="dich" />{some ? 'Dịch tiếp' : 'Dịch sang tiếng Việt'}</button> : <button className="text" onClick={onKey}>Thêm key Claude để dịch</button>
      : <button aria-pressed={vi} onClick={() => setVi(!vi)}><Icon n="dich" />{vi ? 'Ẩn bản dịch' : 'Hiện bản dịch'}</button>)}</div>
    {script === null && busy !== 'lay' && <div className="script-new">{auto ? <button className="primary" disabled={!!busy} onClick={() => void pull()}><Icon n="kichban" />Tự lấy kịch bản</button> : !app.boot.hasGemini && <><p>Thêm key Gemini miễn phí thì app tự lấy kịch bản và dịch sẵn, bạn không phải làm gì.</p><button className="primary" onClick={onKey}>Thêm key Gemini</button></>}
      <h3>{auto || !app.boot.hasGemini ? 'Hoặc tự dán vào' : 'Tự dán vào'}</h3><ol><li>Bấm <button className="text" onClick={onOpen}>Mở trên YouTube</button></li><li>Dưới video, bấm <b>…thêm</b> (more), rồi <b>Bản chép lời</b> (Show transcript)</li><li>Bấm <kbd>Ctrl</kbd> <kbd>A</kbd> rồi <kbd>Ctrl</kbd> <kbd>C</kbd></li><li>Quay lại đây, bấm vào ô dưới rồi <kbd>Ctrl</kbd> <kbd>V</kbd></li></ol>
      <textarea aria-label="Dán kịch bản" rows={4} value={text} disabled={!!busy} onChange={e => typed(e.target.value)} placeholder="Dán vào đây, app tự lọc lấy phần kịch bản" /></div>}
    {script && <ul ref={box} onWheel={hold} onPointerDown={hold} onPointerMove={hold} onKeyDown={hold}>{lines.map((l, i) => <Say key={i} l={l} on={i === cur} vi={vi} seek={seek} />)}</ul>}
    <div className="script-end">{error && <p className="wrong" role="alert">{error}</p>}<p className="muted" aria-live="polite">{says}</p>
      {script && <div className="acts"><button disabled={!!busy} onClick={() => void copy()}><Icon n="chep" />Sao chép</button><button disabled={!!busy} className={sure ? 'danger' : undefined} onClick={() => void drop()} onBlur={() => setSure(false)}><Icon n="del" />{sure ? some ? 'Xóa cả bản dịch' : 'Bấm lần nữa để xóa' : 'Xóa'}</button></div>}</div></aside>
}
