import { useEffect, useMemo, useRef, useState } from 'react'
import { category, catTerm, langOf } from '../core/categories.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import type { Channel, Query, Recent, ScanResult, Step, Video } from '../core/types.ts'
import { CategoryPicker, catName } from './CategoryPicker.tsx'
import { tell } from './More.tsx'
import { Results } from './Results.tsx'
import { HintInput } from './Hints.tsx'
import { call, callLive, Country, dateTime, Flag, Icon, useAi, useApp, Nation } from './lib.tsx'
import { Options, type ScanOptions } from './Options.tsx'
import { AskFacts, Recents, wordsOf } from './Recent.tsx'
import { SparkDialog } from './Spark.tsx'
import { SplitDialog } from './Split.tsx'
import { TranslateButton } from './Translate.tsx'
import { stepText, usual as shape, Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'
import { trx } from './trx.ts'

export type Preset = { seq: number } & ({ q: Query; old?: boolean; small?: boolean } | { term: string; country: string } | { spark: true })
type Mode = 'tukhoa' | 'kenh' | 'chude'
export function Search({ result, setResult, preset }: { result: { data: ScanResult; query: Query | null; seq: number } | null; setResult(r: ScanResult, q: Query | null, keep?: boolean): void; preset: Preset | null }) {
  const app = useApp(), { name: ai } = useAi(), usual = app.boot.prefs.scan
  const [mode, setMode] = useState<Mode>('tukhoa'), [base, setBase] = useState(''), [own, setOwn] = useState<Record<string, string>>({})
  const [countries, setCountries] = useState(usual.countries), [days, setDays] = useState(usual.days)
  const [durations, setDurations] = useState(usual.durations), [order, setOrder] = useState(usual.order)
  const [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), turn = useRef(0), [split, setSplit] = useState(false)
  const [topic, setTopic] = useState<string | null>(null), [choosing, setChoosing] = useState(false), [splitting, setSplitting] = useState<{ text: string; country: string; home?: boolean } | null>(null), [sparking, setSparking] = useState(false), [link, setLink] = useState(''), [words, setWords] = useState<{ channel: string; tags: string[]; titles: string[] } | null>(null)
  const [translating, setTranslating] = useState(''), [young, setYoung] = useState(false)
  const [cats, setCats] = useState<{ id: string; title: string }[]>([]), [cat, setCat] = useState('0'), [region, setRegion] = useState(usual.countries[0] ?? 'US'), box = useRef<HTMLInputElement>(null)
  // Có kết quả thì ô tìm thu lại một dòng, nhường chỗ cho danh sách. asking: đang quét gì; again: lấy số mới cho đúng kết quả đang xem nên vẫn để nó trên màn hình.
  const [folded, setFolded] = useState(false), [asking, setAsking] = useState<{ q: Query | null; again?: boolean } | null>(null), [step, setStep] = useState<Step>(), [recent, setRecent] = useState<Recent[]>([])
  const form = useRef<HTMLFormElement>(null), edit = useRef<HTMLButtonElement>(null), aim = useRef<'tu' | 'sua' | null>(null), away = !!asking && !asking.again, slim = folded && (!!asking || !!result), shownQ = away ? asking.q : result?.query
  /** Ẩn phần đang giữ con trỏ thì đưa con trỏ sang phần vừa hiện, để người dùng bàn phím không bị rơi về đầu trang. */
  const fold = () => { if (form.current?.contains(document.activeElement)) aim.current = 'sua'; setFolded(true) }, unfold = () => { if (edit.current?.offsetParent) edit.current.closest('main')!.scrollTo(0, 0); aim.current = 'tu'; setFolded(false) } // về đầu trang trước, nếu không Chromium giữ danh sách đứng yên và ô tìm mở ra ngoài màn hình
  useEffect(() => { if (!aim.current) return; (aim.current === 'tu' ? box : edit).current?.focus({ preventScroll: true }); aim.current = null })
  const readRecent = () => void app.run(async () => setRecent(await call('recents')))
  useEffect(readRecent, [])

  const query = useMemo<Query>(() => ({ terms: Object.fromEntries((countries.length ? countries : [ANY]).map(c => [c, (own[c] ?? base).trim()])), days, durations, order }), [countries, own, base, days, durations, order])
  const ready = durations.length > 0 && Object.values(query.terms).some(Boolean)
  const missing = countries.filter(c => !query.terms[c])
  useEffect(() => {
    if (!preset) return
    if ('spark' in preset) { setSplitting(null); setSparking(true); return }
    if ('term' in preset) {
      setMode('tukhoa'); setTopic(null); setBase(preset.term); setOwn({}); setSplit(false); if (preset.country) setCountries(preset.country === ANY ? [] : [preset.country])
      document.querySelector('main')?.scrollTo(0, 0); unfold(); return
    }
    const q = preset.q; setMode('tukhoa'); setTopic(null); setCountries(Object.keys(q.terms).filter(c => c !== ANY)); setOwn(q.terms); setBase(Object.values(q.terms)[0] ?? ''); setSplit(new Set(Object.values(q.terms)).size > 1)
    setDays(q.days); setDurations(q.durations); setOrder(q.order); void go(q, preset.old ? 'cu' : undefined, preset.small)
  }, [preset])
  useEffect(() => { setCats([]); setCat('0') }, [region, app.boot.sample, app.boot.prefs.lang])

  /** small: kết quả hiện ra là đã lọc sẵn kênh mới, nhỏ. */
  async function go(q: Query, how?: 'cu' | 'moi', small = false) {
    const t = ++turn.current, again = how === 'moi', mine = () => t === turn.current
    setBusy(true); setStep(undefined); setAsking({ q, again }); if (!again) fold()
    const ok = await app.run(async () => { const r = await callLive<ScanResult, Step>(`quet:${JSON.stringify(q)}`, s => { if (mine()) setStep(s) }, 'scan', q, how); if (mine()) { if (!again) setYoung(small); setResult(r, q) } return true })
    if (!mine()) return
    setBusy(false); setAsking(null); if (ok) readRecent(); else if (!again) unfold() // hỏng thì mở lại ô tìm để sửa và quét lại
  }
  async function more() {
    if (!result?.query) return
    const t = ++turn.current, had = result.data.rows.length, q = result.query
    setBusy(true); setAdding(true)
    await app.run(async () => {
      const r = await call<ScanResult>('more', q); if (t !== turn.current) return
      setResult(r, q, true)
      tell(app, had, r.rows.length, r)
    })
    setAdding(false); if (t === turn.current) setBusy(false)
  }
  const setOpts = (p: Partial<ScanOptions>) => { if (p.countries) setCountries(p.countries); if (p.days) setDays(p.days); if (p.durations) setDurations(p.durations); if (p.order) setOrder(p.order) }
  // Đổi mặc định trong Cài đặt thì ô tìm đổi theo ngay.
  const was = useRef(JSON.stringify(usual))
  useEffect(() => { const k = JSON.stringify(usual); if (was.current !== k) { was.current = k; setOpts(usual) } }, [usual])
  // Nước còn dùng nguyên từ khóa chung. Thể loại đã có sẵn từ khóa thì chỉ còn nước nói tiếng khác tiếng Anh.
  const plain = base.trim() ? countries.filter(c => (own[c] ?? base).trim() === base.trim() && (!topic || langOf(c) !== 'en')) : []
  async function translate() {
    setTranslating(tr('Đang dịch…'))
    const was = own, fill = (r: Record<string, string>) => { setOwn(o => ({ ...o, ...r })); setSplit(true) } // chỉ có nước đang dịch, từ bạn sửa ở nước khác được giữ
    const ok = await app.run(async () => { const r = await callLive<Record<string, string>, Record<string, string>>(`tukhoa:${topic ?? base}`, fill, 'translate', base, plain, topic), n = Object.fromEntries(plain.filter(c => r[c]).map(c => [c, r[c]!])); fill(n); app.toast(tr('Đã dịch. Xem lại từ khóa của từng nước trước khi quét.')); return true })
    if (!ok) setOwn(o => { const n = { ...o }; for (const c of plain) if (c in was) n[c] = was[c]!; else delete n[c]; return n })
    setTranslating('')
  }
  const type = (v: string) => { setBase(v); setOwn({}); setTopic(null) }
  const pickTopic = (id: string) => void app.run(async () => { setOwn(await call('terms', id)); setBase(catTerm(id, 'US')); setSplit(true); setTopic(id); setChoosing(false) })
  async function readChannel() {
    setBusy(true); setWords(null)
    await app.run(async () => {
      const p = await call<{ channel: Channel; videos: Video[] }>('profile', link)
      setWords({ channel: p.channel.title, tags: [...new Set(p.videos.flatMap(v => v.tags.map(t => t.toLowerCase())))].slice(0, 40), titles: p.videos.slice(0, 12).map(v => v.title) })
    })
    setBusy(false)
  }
  async function popular() {
    const t = ++turn.current; setBusy(true); setStep(undefined); setAsking({ q: null }); fold()
    const ok = await app.run(async () => { const r = await call<ScanResult>('popular', region, cat); if (t === turn.current) setResult(r, null); return true })
    if (t !== turn.current) return
    setBusy(false); setAsking(null); if (!ok) unfold()
  }
  return <>
    <header className="head"><h1>{tr('Tìm ngách')}</h1><p>{tr('Tìm video dài theo nước, rồi lọc bằng số trên YouTube.')}</p></header>
    {slim && <div className="asked"><Icon n="tim" /><b title={shownQ ? wordsOf(shownQ) : undefined}>{shownQ ? wordsOf(shownQ) : tr('Bảng video phổ biến')}</b><p>{shownQ ? <AskFacts q={shownQ} max={3} /> : <Country list={[away ? region : result?.data.rows[0]?.country ?? region]} />}</p>
      {shownQ && <button title={tr('Chia từ này thành các ngách nhỏ và cụm từ chi tiết')} onClick={() => { const c = Object.keys(shownQ.terms).find(c => shownQ.terms[c]!.trim()) ?? ANY; setSplitting({ text: shownQ.terms[c] ?? '', country: c }) }}><Icon n="chianho" />{tr('Chia nhỏ')}</button>}<button ref={edit} onClick={unfold}><Icon n="sua" />{tr('Sửa')}</button></div>}
    <form ref={form} hidden={slim} className="scan" onSubmit={e => { e.preventDefault(); if (ready && !busy && !translating) void go(query) }}>
      <div className="tabs" role="group" aria-label={tr('Bắt đầu từ')}>{([['tukhoa', tr('Từ khóa')], ['kenh', tr('Link kênh')], ['chude', tr('Thể loại')]] as const).map(([m, t]) => <button type="button" key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{t}</button>)}</div>
      {mode === 'kenh' && <div className="source">
        <label>{tr('Link kênh hoặc link một video của kênh')}<div className="join"><input value={link} onChange={e => setLink(e.target.value)} placeholder={tr('youtube.com/@tenkenh')} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (link.trim() && !busy) void readChannel() } }} /><button type="button" disabled={!link.trim() || busy} onClick={readChannel}><Icon n="kenh" />{tr('Đọc kênh')}</button></div></label>
        {words && <><p>{trx`Chọn từ khóa của ${<b>{words.channel}</b>} để tìm các kênh làm cùng chủ đề:`}</p>
          <div className="chips">{words.tags.map(t => <button type="button" key={t} aria-pressed={base === t} onClick={() => type(t)}>{t}</button>)}</div>
          {!words.tags.length && <p className="muted">{tr('Kênh này không gắn thẻ. Chọn một tiêu đề bên dưới rồi rút gọn trong ô từ khóa.')}</p>}
          <details open={!words.tags.length}><summary>{tr('Tiêu đề gần đây')}</summary><div className="titles">{words.titles.map((t, i) => <button type="button" key={i} onClick={() => type(t)}>{t}</button>)}</div></details></>}
      </div>}
      {mode === 'chude' && <div className="source">
        <p>{tr('Chọn thể loại, app điền từ khóa cho từng nước:')}</p>
        <div className="chosen"><button type="button" onClick={() => setChoosing(true)}><Icon n="filter" />{topic ? tr('Đổi thể loại') : tr('Chọn thể loại')}</button>{topic && <p><b>{catName(topic)}</b> <span className="muted">{category(topic)!.path.map(p => tr(p)).join(' › ')}</span></p>}</div>
        {topic && <p className="muted">{tr('Từ khóa của mỗi nước nằm ở "Từ khóa riêng cho từng nước". Nước chưa có bản dịch dùng từ khóa tiếng Anh, bạn sửa hoặc dịch được.')}</p>}
        {choosing && <CategoryPicker now={topic ? [topic] : []} max={1} onClose={() => setChoosing(false)} onPick={ids => pickTopic(ids[0]!)} />}
        <div className="popular"><span>{tr('Hoặc xem bảng video phổ biến của YouTube:')}</span>
          <select aria-label={tr('Nước của bảng phổ biến')} value={region} onChange={e => setRegion(e.target.value)}>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select>
          <select aria-label={tr('Thể loại của bảng phổ biến')} value={cat} onChange={e => setCat(e.target.value)} onFocus={() => { if (!cats.length) void app.run(async () => setCats(await call('categories', region))) }}><option value="0">{tr('Mọi thể loại')}</option>{cats.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <button type="button" disabled={busy} onClick={popular}><Icon n="list" />{tr('Xem bảng')}</button></div>
      </div>}
      <div className="term-row"><HintInput label={tr('Từ khóa')} value={base} onChange={type} country={countries[0] ?? ANY} box={box} placeholder={tr('Ví dụ: history documentary')} />
        <button type="button" title={tr('Chia từ này thành các ngách nhỏ và cụm từ chi tiết')} onClick={() => setSplitting({ text: base, country: countries[0] ?? ANY })}><Icon n="chianho" />{tr('Chia nhỏ')}</button>
        <button type="button" title={tr('Trả lời vài câu để được gợi ý chủ đề')} onClick={() => setSparking(true)}><Icon n="ytuong" />{tr('Chưa biết làm gì')}</button></div>
      <Options v={{ countries, days, durations, order }} set={setOpts} />
      {countries.length > 0 && <details open={split} onToggle={e => setSplit(e.currentTarget.open)}><summary>{tr('Từ khóa riêng cho từng nước')}</summary><div className="own-terms">{countries.map(c => <label key={c}><span className="where"><Flag c={c} />{countryName(c)}</span><input value={own[c] ?? base} onChange={e => setOwn({ ...own, [c]: e.target.value })} /></label>)}</div></details>}
      {(plain.length > 0 || translating) && <div className="bar gap"><TranslateButton text={tr('Dịch sang tiếng của từng nước')} busy={translating} onClick={translate} /><p className="muted">{translating ? tr`${ai} đang viết từ khóa cho từng nước.` : tr`${plain.map(countryName).join(', ')} đang dùng chung từ khóa "${base.trim()}".`}</p></div>}
      <div className="go"><button className="primary" disabled={!ready || busy || !!translating}><Icon n="play" />{busy ? tr('Đang quét…') : tr('Quét')}</button><button type="button" disabled={!ready || !!translating} onClick={() => void app.enqueue([query])}><Icon n="hangcho" />{tr('Thêm vào danh sách chờ')}</button>{result && !busy && <button type="button" className="ghost" onClick={fold}><Icon n="up" />{tr('Thu gọn ô tìm')}</button>}
        <p aria-live="polite">{!durations.length ? tr('Chọn ít nhất một độ dài.') : !ready ? tr('Nhập từ khóa để bắt đầu.') : missing.length > 0 && <b>{tr`Bỏ qua ${missing.map(countryName).join(', ')} vì chưa có từ khóa.`}</b>}</p></div>
    </form>
    {sparking && <SparkDialog country={countries[0] ?? ANY} onClose={() => setSparking(false)} onPick={(text, country) => { setSparking(false); setSplitting({ text, country, home: true }) }} />}
    {splitting && <SplitDialog text={splitting.text} country={splitting.country} home={splitting.home ? () => { setSplitting(null); setSparking(true) } : undefined} opts={{ days, durations: durations.length ? durations : usual.durations, order }} result={result} onClose={() => setSplitting(null)} />}
    {!slim && recent.length > 0 && <Recents list={recent} onDrop={q => void app.run(async () => setRecent(await call('dropRecent', q)))} />}
    {away && <Waiting text={asking.q ? stepText(step) : tr('Đang lấy dữ liệu…')} look={shape()}>{!!step && step.of > 1 && <progress value={step.at - 1} max={step.of} aria-hidden="true" />}</Waiting>}
    {result && <div hidden={away}>
      {result.data.failed.map(f => <p className="warn" key={f.country}>{tr`Chưa quét xong ${countryName(f.country)}: ${f.message}`}</p>)}
      {result.data.stale && <p className="warn">{tr`Đang hiện số đã lưu trong máy. ${result.data.stale}`}</p>}
      <p className="source-note">{!slim && result.query && <b>{tr`Kết quả của: ${wordsOf(result.query)}.`} </b>}{app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}{result.data.fetchedAt ? tr`, lấy lúc ${dateTime(result.data.fetchedAt)}` : ''}.{result.query && ANY in result.query.terms ? tr(' Bạn không chọn nước nên YouTube tự chọn kết quả từ mọi nơi.') : tr(' Nước là nơi tìm thấy video, không phải nơi ở của người xem.')}{result.query && result.data.fetchedAt && Date.now() - result.data.fetchedAt > 3_600_000 && <> <button className="text" disabled={busy} onClick={() => void go(result.query!, 'moi')}>{asking?.again ? stepText(step) : tr('Lấy số mới')}</button></>}</p>
      <Results key={result.seq} rows={result.data.rows} query={result.query} small={young} fetch={result.query ? { more: result.data.more, busy, adding, run: () => void more(), note: tr('Lấy trang kết quả tiếp theo từ YouTube cho mỗi nước. Bộ lọc giữ nguyên.') } : undefined} /></div>}
  </>
}
