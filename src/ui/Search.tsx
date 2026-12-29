import { useEffect, useMemo, useState } from 'react'
import { COUNTRIES, countryName, TOPICS, topicTerm } from '../core/places.ts'
import type { Channel, Duration, Order, Query, ScanResult, Video } from '../core/types.ts'
import { Results } from './Results.tsx'
import { call, dateTime, useApp } from './lib.tsx'

type Mode = 'tukhoa' | 'kenh' | 'chude'
export function Search({ result, setResult, preset }: { result: { data: ScanResult; query: Query | null; seq: number } | null; setResult(r: ScanResult, q: Query | null): void; preset: { q: Query; seq: number } | null }) {
  const app = useApp()
  const [mode, setMode] = useState<Mode>('tukhoa'), [base, setBase] = useState(''), [own, setOwn] = useState<Record<string, string>>({})
  const [countries, setCountries] = useState<string[]>(['US']), [picking, setPicking] = useState(false), [days, setDays] = useState(30)
  const [durations, setDurations] = useState<Duration[]>(['medium', 'long']), [order, setOrder] = useState<Order>('viewCount')
  const [cost, setCost] = useState(0), [busy, setBusy] = useState(false), [split, setSplit] = useState(false)
  const [link, setLink] = useState(''), [words, setWords] = useState<{ channel: string; tags: string[]; titles: string[] } | null>(null)
  const [cats, setCats] = useState<{ id: string; title: string }[]>([]), [cat, setCat] = useState('0'), [region, setRegion] = useState('US')

  const query = useMemo<Query>(() => ({ terms: Object.fromEntries(countries.map(c => [c, (own[c] ?? base).trim()])), days, durations, order }), [countries, own, base, days, durations, order])
  const ready = countries.length > 0 && durations.length > 0 && Object.values(query.terms).some(Boolean)
  const missing = countries.filter(c => !query.terms[c])
  const left = app.boot.quota.searchLimit - app.boot.quota.searches
  useEffect(() => { let on = true; void call<number>('cost', query).then(c => on && setCost(c)); return () => { on = false } }, [query, result, app.boot])
  useEffect(() => {
    if (!preset) return
    const q = preset.q; setMode('tukhoa'); setCountries(Object.keys(q.terms)); setOwn(q.terms); setBase(Object.values(q.terms)[0] ?? ''); setSplit(new Set(Object.values(q.terms)).size > 1)
    setDays(q.days); setDurations(q.durations); setOrder(q.order); void go(q)
  }, [preset])
  useEffect(() => { setCats([]); setCat('0') }, [region, app.boot.sample])

  async function go(q: Query) {
    setBusy(true)
    await app.run(async () => setResult(await call<ScanResult>('scan', q), q))
    setBusy(false); app.reload()
  }
  const toggle = (c: string) => setCountries(countries.includes(c) ? countries.filter(x => x !== c) : [...countries, c])
  const type = (v: string) => { setBase(v); setOwn({}) }
  const topic = (i: number) => { setOwn(Object.fromEntries(COUNTRIES.map(c => [c.code, topicTerm(i, c.code)]))); setBase(TOPICS[i]!.terms.en!); setSplit(true) }
  async function readChannel() {
    setBusy(true); setWords(null)
    await app.run(async () => {
      const p = await call<{ channel: Channel; videos: Video[] }>('profile', link)
      setWords({ channel: p.channel.title, tags: [...new Set(p.videos.flatMap(v => v.tags.map(t => t.toLowerCase())))].slice(0, 40), titles: p.videos.slice(0, 12).map(v => v.title) })
    })
    setBusy(false); app.reload()
  }
  async function popular() {
    setBusy(true)
    await app.run(async () => setResult(await call<ScanResult>('popular', region, cat), null))
    setBusy(false); app.reload()
  }
  return <>
    <header className="head"><h1>Tìm ngách</h1><p>Tìm video dài theo nước, rồi lọc bằng số trên YouTube.</p></header>
    <form className="scan" onSubmit={e => { e.preventDefault(); if (ready && !busy) void go(query) }}>
      <div className="tabs" role="group" aria-label="Bắt đầu từ">{([['tukhoa', 'Từ khóa'], ['kenh', 'Link kênh'], ['chude', 'Chủ đề']] as const).map(([m, t]) => <button type="button" key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{t}</button>)}</div>
      {mode === 'kenh' && <div className="source">
        <label>Link kênh hoặc link một video của kênh<div className="join"><input value={link} onChange={e => setLink(e.target.value)} placeholder="youtube.com/@tenkenh" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (link.trim() && !busy) void readChannel() } }} /><button type="button" disabled={!link.trim() || busy} onClick={readChannel}>Đọc kênh</button></div></label>
        {words && <><p>Chọn từ khóa của <b>{words.channel}</b> để tìm các kênh làm cùng chủ đề:</p>
          <div className="chips">{words.tags.map(t => <button type="button" key={t} aria-pressed={base === t} onClick={() => type(t)}>{t}</button>)}</div>
          {!words.tags.length && <p className="muted">Kênh này không gắn thẻ. Chọn một tiêu đề bên dưới rồi rút gọn trong ô từ khóa.</p>}
          <details open={!words.tags.length}><summary>Tiêu đề gần đây</summary><div className="titles">{words.titles.map((t, i) => <button type="button" key={i} onClick={() => type(t)}>{t}</button>)}</div></details></>}
      </div>}
      {mode === 'chude' && <div className="source">
        <p>Chọn chủ đề, app điền từ khóa theo ngôn ngữ từng nước:</p>
        <div className="chips">{TOPICS.map((t, i) => <button type="button" key={t.name} aria-pressed={base === t.terms.en} onClick={() => topic(i)}>{t.name}</button>)}</div>
        <div className="popular"><span>Hoặc xem bảng video phổ biến của YouTube, không tốn lượt tìm:</span>
          <select aria-label="Nước của bảng phổ biến" value={region} onChange={e => setRegion(e.target.value)}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
          <select aria-label="Thể loại" value={cat} onChange={e => setCat(e.target.value)} onFocus={() => { if (!cats.length) void app.run(async () => setCats(await call('categories', region))) }}><option value="0">Mọi thể loại</option>{cats.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <button type="button" disabled={busy} onClick={popular}>Xem bảng</button></div>
      </div>}
      <label className="term">Từ khóa<input value={base} onChange={e => type(e.target.value)} placeholder="Ví dụ: history documentary" /></label>
      <div className="opts">
        <div className="field"><span>Nước</span><div className="chips">{countries.map(c => <button type="button" key={c} onClick={() => toggle(c)} aria-label={`Bỏ ${countryName(c)}`}>{countryName(c)} ×</button>)}<button type="button" className="add" aria-expanded={picking} onClick={() => setPicking(!picking)}>{picking ? 'Xong' : 'Thêm nước'}</button></div></div>
        <label className="field">Đăng trong<select value={days} onChange={e => setDays(+e.target.value)}>{[[7, '7 ngày'], [30, '30 ngày'], [90, '3 tháng'], [180, '6 tháng'], [365, '1 năm'], [1095, '3 năm']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <div className="field"><span>Độ dài</span><div className="checks">{([['medium', '4 đến 20 phút'], ['long', 'Trên 20 phút']] as const).map(([d, t]) => <label key={d}><input type="checkbox" checked={durations.includes(d)} onChange={() => setDurations(durations.includes(d) ? durations.filter(x => x !== d) : [...durations, d])} />{t}</label>)}</div></div>
        <label className="field">Ưu tiên lấy<select value={order} onChange={e => setOrder(e.target.value as Order)}><option value="viewCount">Nhiều view</option><option value="relevance">Sát từ khóa</option><option value="date">Mới đăng</option></select></label>
      </div>
      {picking && <div className="picker">{COUNTRIES.map(c => <label key={c.code}><input type="checkbox" checked={countries.includes(c.code)} onChange={() => toggle(c.code)} />{c.name}</label>)}</div>}
      {countries.length > 0 && <details open={split} onToggle={e => setSplit(e.currentTarget.open)}><summary>Từ khóa riêng cho từng nước</summary><div className="own-terms">{countries.map(c => <label key={c}>{countryName(c)}<input value={own[c] ?? base} onChange={e => setOwn({ ...own, [c]: e.target.value })} /></label>)}</div></details>}
      <div className="go"><button className="primary" disabled={!ready || busy || (cost > left && left <= 0)}>{busy ? 'Đang quét…' : 'Quét'}</button>
        <p aria-live="polite">{!countries.length ? 'Chọn ít nhất một nước.' : !durations.length ? 'Chọn ít nhất một độ dài.' : !ready ? 'Nhập từ khóa để bắt đầu.' : cost === 0 ? 'Dùng kết quả đã lưu, không tốn lượt tìm.' : app.boot.sample ? `Khi quét thật sẽ tốn ${cost} lượt tìm. Bản mẫu không trừ lượt.` : `Tốn ${cost} lượt tìm, hôm nay còn ${left}.`}
          {ready && cost > left && <b> Không đủ cho tất cả các nước; app sẽ quét được phần nào hay phần đó.</b>}{ready && missing.length > 0 && <b> Bỏ qua {missing.map(countryName).join(', ')} vì chưa có từ khóa.</b>}</p></div>
    </form>
    {result && <>
      {result.data.failed.map(f => <p className="warn" key={f.country}>Chưa quét xong {countryName(f.country)}: {f.message}</p>)}
      <p className="source-note">{app.boot.sample ? 'Số liệu mẫu, không phải từ YouTube' : 'Số liệu từ YouTube'}{result.data.fetchedAt ? `, lấy lúc ${dateTime(result.data.fetchedAt)}` : ''}. Nước là nơi tìm thấy video, không phải nơi ở của người xem.</p>
      <Results key={result.seq} rows={result.data.rows} query={result.query} /></>}
  </>
}
