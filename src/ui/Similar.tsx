import { useEffect, useMemo, useRef, useState } from 'react'
import { ANY, COUNTRIES } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import { MAX_WORDS, similarWords } from '../core/similar.ts'
import type { ScanResult, Video } from '../core/types.ts'
import { clean } from '../core/words.ts'
import { call, date, dateTime, Flag, fmt, Icon, Link, useApp, Nation } from './lib.tsx'
import { Peek } from './Cover.tsx'
import { tell } from './More.tsx'
import { Results } from './Results.tsx'
import { usual, Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

/** Một lần mở trang Video tương tự. from: nút vừa bấm, để khi quay lại con trỏ về đúng chỗ. */
export interface Near { seq: number; video: Video; country: string; from: Element | null }
type Ask = { words: string[]; country: string; days: number }
const same = (t: string) => (x: string) => x.toLowerCase() === t.toLowerCase()
export function SimilarPage({ near: { video: v, country: at }, onBack }: { near: Near; onBack(): void }) {
  const app = useApp(), found = useMemo(() => similarWords(v), []), [picked, setPicked] = useState(found.picked), [mine, setMine] = useState<string[]>([]), [text, setText] = useState('')
  const [country, setCountry] = useState(at || ANY), [days, setDays] = useState(365), turn = useRef(0)
  const [res, setRes] = useState<{ data: ScanResult; ask: Ask; seq: number } | null>(null), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), [error, setError] = useState('')
  const ask: Ask = { words: picked, country, days }, changed = !res || JSON.stringify(res.ask) !== JSON.stringify(ask)
  const get = (a: Ask, next: boolean) => call<ScanResult>('similar', v.id, a.words, a.country, a.days, next)
  async function go(a: Ask) {
    const t = ++turn.current; setBusy(true); setError('')
    try { const data = await get(a, false); if (t === turn.current) setRes({ data, ask: a, seq: t }) } catch (e) { if (t === turn.current) setError((e as Error).message) }
    if (t === turn.current) setBusy(false)
  }
  async function more() {
    const r = res!, t = turn.current; setAdding(true)
    await app.run(async () => { const data = await get(r.ask, true); if (t !== turn.current) return; setRes({ ...r, data }); tell(app, r.data.rows.length, data.rows.length, data) })
    setAdding(false)
  }
  useEffect(() => { if (picked.length) void go(ask); return () => { turn.current++ } }, [])
  /** Chọn quá số cụm cho phép thì bỏ cụm chọn trước nhất. */
  const pick = (t: string) => setPicked(l => l.some(same(t)) ? l.filter(x => !same(t)(x)) : [...l, t].slice(-MAX_WORDS))
  const chips = [...found.picked, ...mine, ...found.others], add = () => { const t = clean(text).slice(0, 100); if (!t) return; if (!chips.some(same(t))) setMine(l => [...l, t]); if (!picked.some(same(t))) pick(chips.find(same(t)) ?? t); setText('') }
  return <><header className="head"><button className="back" onClick={onBack}><Icon n="back" />{tr('Quay lại')}</button><h1>{tr('Video tương tự')}</h1></header>
    <div className="origin"><Peek r={{ country: at, video: v, channel: null }} /><div><p className="muted">{tr('Video gốc')}</p><Link href={`https://www.youtube.com/watch?v=${v.id}`} className="title">{v.title}</Link><p className="muted">{tr`${v.channelTitle}, ${fmt(v.views)} view, đăng ngày ${date(v.publishedAt)}`}</p></div></div>
    <form className="look" onSubmit={e => { e.preventDefault(); add() }}>
      <p id="theo"><b>{tr('Đang tìm theo')}</b> <span className="muted">{tr`Chọn tối đa ${MAX_WORDS} cụm chữ, lấy từ thẻ và tiêu đề của video gốc.`}</span></p>
      {chips.length > 0 && <div className="chips" role="group" aria-labelledby="theo">{chips.map(t => <button type="button" key={t} aria-pressed={picked.includes(t)} onClick={() => pick(t)}>{t}</button>)}</div>}
      <div className="bar pick"><div className="join"><input aria-label={tr('Gõ chữ khác')} placeholder={tr('Gõ chữ khác')} value={text} maxLength={100} onChange={e => setText(e.target.value)} /><button disabled={!text.trim()}><Icon n="add" />{tr('Thêm')}</button></div>
        <label className="inline">{tr('Nước')}<Flag c={country} /><select value={country} onChange={e => setCountry(e.target.value)}><option value={ANY}>{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select></label>
        <label className="inline">{tr('Đăng trong')}<select value={days} onChange={e => setDays(+e.target.value)}>{DAYS.map(([d, t]) => <option key={d} value={d}>{tr(t)}</option>)}</select></label>
        <button type="button" className="primary" disabled={busy || !picked.length || !changed} onClick={() => void go(ask)}><Icon n="tim" />{busy ? tr('Đang tìm…') : res || error ? tr('Tìm lại') : tr('Tìm')}</button></div></form>
    {error && <p className="warn">{error}</p>}
    {res && res.data.failed.map(f => <p className="warn" key={f.country}>{tr`Chưa tìm xong: ${f.message}`}</p>)}{res?.data.stale && <p className="warn">{tr`Đang hiện số đã lưu trong máy. ${res.data.stale}`}</p>}
    {res && <><p className="source-note">{tr`Video trên 4 phút, tìm theo ${res.ask.words.map(w => `"${w}"`).join(tr(' hoặc '))}. ${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}${res.data.fetchedAt ? tr`, lấy lúc ${dateTime(res.data.fetchedAt)}` : ''}.`}</p>
      <Results key={res.seq} rows={res.data.rows} near={res.ask.words} gridFirst fetch={{ more: res.data.more, busy, adding, run: () => void more(), note: tr('Lấy trang kết quả tiếp theo từ YouTube cho mỗi cụm chữ. Bộ lọc giữ nguyên.') }} /></>}
    {busy && !res ? <Waiting text={tr('Đang tìm video tương tự…')} look={usual(true)} /> : !res && !error && <p className="empty" aria-live="polite">{tr('Video này không có thẻ hay tiêu đề đủ rõ. Gõ chữ bạn muốn tìm ở trên rồi bấm Tìm.')}</p>}</>
}
