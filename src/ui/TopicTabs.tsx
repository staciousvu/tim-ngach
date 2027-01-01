import { type FormEvent, useEffect, useMemo, useState } from 'react'
import type { Reads } from '../core/advice.ts'
import { brief, cap, compareYears, detrend, forecast, type Season as Seasons, shade, smooth, type Spike } from '../core/lasting.ts'
import { sameTopic, type Watched } from '../core/topics.ts'
import { avg, langIn, LANGS, langName, type Month, monthNames, monthText, step, type Topic, yearly } from '../core/wiki.ts'
import { Seasonals, Tips } from './Advice.tsx'
import { Graph, Legend, type Line, pointText } from './Chart.tsx'
import { Blank } from './Split.tsx'
import { Loading, type Picks, Ranked, sideOf, times, topicId, useFind, useReads } from './Topic.tsx'
import { call, fmt, Icon, Switch, useApp } from './lib.tsx'
import { dayText, tr, trs } from '../core/lang.ts'

const only = (topics: Topic[]) => ({ topics: topics.map(topic => ({ topic })) })

const SPANS = { ngay: '90 ngày', nam1: '1 năm', nam3: '3 năm', nam5: '5 năm', het: 'Tất cả' }
type Span = keyof typeof SPANS
const BACK: Partial<Record<Span, number>> = { nam3: 36, nam5: 60 }, DAYS: Partial<Record<Span, number>> = { ngay: 90, nam1: 365 }
interface Look { span: Span; years: boolean; trend: boolean; guess: boolean; flat: boolean }
const look = (): Look => { const d: Look = { span: 'het', years: false, trend: true, guess: true, flat: false }; try { const x = { ...d, ...JSON.parse(localStorage.bieudo ?? '{}') }; return Object.hasOwn(SPANS, x.span) ? x : d } catch { return d } }
/** Thẻ Biểu đồ: chọn khoảng thời gian, đường xu hướng, ước đoán, chồng các năm, và các đỉnh bấm được. */
export function Picture({ d, up, onSpike }: { d: Reads; up: Spike[]; onSpike(s: Spike): void }) {
  const [v, setV] = useState(look), set = (p: Partial<Look>) => setV(x => { const n = { ...x, ...p }; localStorage.bieudo = JSON.stringify(n); return n }), [days, setDays] = useState<{ key: string; list: Month[]; error?: string } | null>(null)
  const long = v.years ? undefined : DAYS[v.span], key = `${topicId(d.topic)}:${long}`, daily = long && days?.key === key ? days : null, name = d.topic.title
  const load = () => { if (!long) return; const at = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10); setDays(null); void call<Month[]>('wikiDays', d.topic, at(long + 1), at(1)).then(list => setDays({ key, list }), e => setDays({ key, list: [], error: (e as Error).message })) }
  useEffect(load, [key])
  const base = useMemo(() => v.flat ? detrend(d.months, d.total) : d.months, [d, v.flat]), g = useMemo(() => {
    if (v.years) {
      const y = compareYears(base), rest = y.slice(2), mean = Array.from({ length: 12 }, (_, i) => { const l = rest.flatMap(x => x.list[i] ?? []); return l.length ? avg(l) : null })
      const lines: Line[] = [...rest.toReversed().map((x): Line => ({ name: x.year, values: x.list, tone: '--under', look: 'soft', quiet: true })), ...(y[1] ? [{ name: y[1].year, values: y[1].list, tone: '--s2' }] : []), ...(y[0] ? [{ name: y[0].year, values: y[0].list, tone: '--series', look: 'bold' as const }] : [])]
      return { xs: Array.from({ length: 12 }, (_, i) => String(i + 1)), lines: rest.length ? [...lines, { name: tr`Trung bình ${rest.at(-1)!.year}–${rest[0]!.year}`, values: mean, tone: '--ink' }] : lines, legend: [...lines.filter(l => !l.quiet).toReversed(), ...(rest.length ? [{ name: tr`Trung bình ${rest.at(-1)!.year}–${rest[0]!.year}`, values: [], tone: '--ink' }, { name: tr('Từng năm trước đó'), values: [], tone: '--under', look: 'soft' }] : [])] as Line[] }
    }
    if (long) { const l = daily?.list ?? [], lines: Line[] = [{ name: tr('Lượt đọc'), values: l.map(x => x[1]), tone: '--series' }, ...(v.trend ? [{ name: tr('Trung bình 7 ngày'), values: smooth(l.map(x => x[1]), 3), tone: '--ink', look: 'soft' as const }] : [])]; return { xs: l.map(x => x[0]), lines, legend: lines } }
    const cut = Math.max(0, base.length - (BACK[v.span] ?? base.length)), l = base.slice(cut), f = v.guess ? forecast(base) : null, more = f?.list ?? [], pad = more.map(() => null), trend = smooth(base.map(x => x[1])).slice(cut)
    const lines: Line[] = [{ name: tr('Lượt đọc'), values: [...l.map(x => x[1]), ...pad], tone: '--series' }, ...(v.trend ? [{ name: tr('Xu hướng'), values: [...trend, ...pad], tone: '--ink', look: 'soft' as const }] : []), ...(f ? [{ name: tr('Ước đoán'), values: [...l.map((x, i) => i === l.length - 1 ? x[1] : null), ...more.map(x => x.mid)], tone: '--series', look: 'guess' as const }] : [])]
    return { xs: [...l.map(x => x[0]), ...more.map(x => x.month)], lines, legend: lines, band: f ? [...l.map(() => ({ low: null, high: null })), ...more.map(x => ({ low: x.low, high: x.high }))] : undefined, miss: f?.miss, marks: up.flatMap(s => { const at = l.findIndex(x => x[0] === s.month); return at < 0 ? [] : [{ at, open: () => onSpike(s) }] }) }
  }, [base, daily, v, long, up])
  return <><div className="plot-bar"><div className="tabs" role="group" aria-label={tr('Khoảng thời gian')}>{(Object.keys(SPANS) as Span[]).map(k => <button type="button" key={k} aria-pressed={!v.years && v.span === k} onClick={() => set({ span: k, years: false })}>{trs(SPANS[k])}</button>)}<button type="button" aria-pressed={v.years} onClick={() => set({ years: true })}>{tr('Chồng các năm')}</button></div>
      <div className="plot-set">{!v.years && <Switch on={v.trend} set={trend => set({ trend })}>{tr('Đường xu hướng')}</Switch>}{!v.years && !long && <Switch on={v.guess} set={guess => set({ guess })}>{tr('Ước đoán 12 tháng tới')}</Switch>}{!long && d.total.length > 0 && <Switch on={v.flat} set={flat => set({ flat })}>{tr('Bỏ phần chung của Wikipedia')}</Switch>}</div></div>
    {long && !daily ? <Blank n={6} /> : daily?.error ? <p className="warn" role="alert">{daily.error} <button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></p> : g.xs.length ? <><Legend lines={g.legend} band={!!g.band} /><Graph name={name} xs={g.xs} lines={g.lines} band={g.band} marks={g.marks} /></> : <p className="empty">{tr('Chưa có số từng ngày của bài này.')}</p>}
    <p className="source-note">{[v.years && tr('Mỗi đường là một năm, từ tháng 1 đến tháng 12. Năm mới nhất tô đậm.'), long && tr('Số từng ngày, trễ khoảng hai ngày.'), g.miss !== undefined && tr`Phần nét đứt chỉ là ước đoán: lặp lại mùa và xu hướng cũ, không biết trước sự kiện mới. Đoán thử các năm trước thì thường lệch khoảng ${Math.round(g.miss * 100)}%.`, v.flat && !long && tr('Đã trừ phần cả Wikipedia cùng tăng hoặc giảm, nên đường này chỉ còn phần của riêng chủ đề.')].filter(Boolean).join(' ')}</p>
    {!v.years && !long && up.length > 0 && <div className="peaks"><h3>{tr('Chỗ tăng vọt')}</h3><p className="muted">{tr('Bấm một tháng, hoặc bấm chấm tròn trên biểu đồ, để xem từng ngày và chuyện gì đã xảy ra.')}</p><div className="chips">{up.toReversed().map(s => <button type="button" key={s.month} onClick={() => onSpike(s)}><Icon n="up" />{tr`${cap(monthText(s.month))}, gấp ${times(s.times)} lần`}</button>)}</div></div>}
    <details><summary>{tr('Xem số theo năm')}</summary><div className="scroll"><table className="keys"><thead><tr><th>{tr('Năm')}</th><th className="r">{tr('Lượt đọc trung bình mỗi tháng')}</th><th className="r">{tr('Số tháng có số')}</th></tr></thead><tbody>{yearly(d.months).map(y => <tr key={y.year}><td>{y.year}</td><td className="r strong">{fmt(y.avg)}</td><td className="r">{y.months}</td></tr>)}</tbody></table></div></details></>
}

/** Thẻ Mùa trong năm: 12 ô đậm nhạt và lúc nên đăng. */
export function Season({ e, months, toVideo }: { e: Seasons | null; months: Month[]; toVideo(): void }) {
  if (!e) return <p className="empty">{tr`Mới có số của ${months.length} tháng. Cần ít nhất 36 tháng để biết chủ đề có mùa hay không.`}</p>
  const high = Math.max(...e.list.map(x => x.index)), low = e.list.reduce((a, b) => b.index < a.index ? b : a), best = e.list.reduce((a, b) => b.index > a.index ? b : a), start = e.from && new Date(Date.parse(e.from) - 28 * 86_400_000).toISOString().slice(0, 10)
  return <><h3>{e.peak.length ? tr`Đông nhất vào tháng ${monthNames(e.peak)}` : tr('Không có mùa rõ')}</h3><p>{e.peak.length ? tr('Lúc này năm nào cũng có nhiều người tìm đọc hơn hẳn. Đăng trước vài tuần để video kịp được đề xuất khi người xem bắt đầu tìm.') : tr`Các tháng khá đều nhau. Tháng ${monthNames([best.month])} nhỉnh hơn một chút, tháng ${monthNames([low.month])} vắng nhất. Đăng lúc nào cũng được.`}</p>
    <ol className="year-strip" aria-label={tr('Mức quan tâm từng tháng, 100% là mức thường của cả năm')}>{e.list.map(x => <li key={x.month} data-peak={e.peak.includes(x.month) || undefined} title={tr`${cap(pointText(String(x.month)))}: ${Math.round(x.index * 100)}% so với mức thường`}><i style={{ background: `color-mix(in srgb, var(--series) ${shade(x.index, high)}%, var(--raised))` }} /><b>{monthNames([x.month]).slice(0, 3)}</b><span>{Math.round(x.index * 100)}%</span></li>)}</ol>
    <p className="source-note">{tr`100% là mức thường của cả năm. Tính từ ${e.years} năm số liệu, đã bỏ các tháng bất thường.`}</p>
    {e.peak.length > 0 && <ol className="stages"><li><Icon n="sua" /><b>{tr('Bắt đầu làm')}</b><span>{tr`Từ ${dayText(start!)}`}</span></li><li><Icon n="gui" /><b>{tr('Đăng video')}</b><span>{tr`${dayText(e.from!)} đến ${dayText(e.until!)}`}</span></li><li><Icon n="nguoi" /><b>{tr('Mùa đông người xem')}</b><span>{cap(pointText(String(e.peak[0]!)))}{e.peak.length > 1 && ` – ${trs(pointText(String(e.peak.at(-1)!)))}`}</span></li></ol>}
    <div className="acts"><button type="button" className="soft" onClick={toVideo}><Icon n="ytuong" />{e.peak.length ? tr('Gợi ý video cho mùa này') : tr('Gợi ý video cho các tháng tới')}</button></div></>
}

const SIDES = { het: 'Tất cả', len: 'Đang lên', deu: 'Đều hoặc theo mùa', xuong: 'Đang giảm', it: 'Ít người đọc' }, ORDER = ['len', 'deu', 'xuong', 'it']
/** Thẻ Nhánh nhỏ: các bài gần chủ đề này, xếp nhánh đang lên trước, rồi tới đều, rồi giảm. */
export function Branches({ d, open, picks }: { d: Reads; open(t: Topic): void; picks: Picks }) {
  const app = useApp(), [found, setFound] = useState<{ list: Topic[]; lang: string } | null>(null), [error, setError] = useState(''), [side, setSide] = useState<keyof typeof SIDES>('het'), r = useReads(found?.list ?? []), tongue = app.boot.prefs.lang
  const load = () => { setError(''); void call<{ list: Topic[]; lang: string }>('wikiRelated', d.topic).then(setFound, e => setError((e as Error).message)) }; useEffect(load, [])
  const rows = useMemo(() => r.got.map(x => brief({ ...x.topic, about: x.topic.about || found!.list.find(t => sameTopic(t, x.topic))?.about || '' }, x.months, x.total)).sort((a, b) => ORDER.indexOf(sideOf(a.kind)) - ORDER.indexOf(sideOf(b.kind)) || b.score - a.score), [r.got.length, found, tongue])
  const shown = side === 'het' ? rows : rows.filter(x => sideOf(x.kind) === side), whole = !!found && !r.busy && !r.error && rows.length > 0
  if (error) return <p className="warn" role="alert">{error} <button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></p>
  return <><p>{tr('Các bài gần với chủ đề này. Nhánh đang lên đứng trước. Bấm tên một nhánh để xem kỹ nhánh đó.')}{found && found.lang !== d.topic.lang && ` ${tr`Wikipedia ${langIn(d.topic.lang)} có quá ít bài gần nghĩa, nên đây là các bài tiếng Anh.`}`}</p>
    {!found ? <Blank n={6} /> : !found.list.length ? <p className="empty">{tr('Chưa tìm thấy bài nào gần nghĩa. Thử một chủ đề rộng hơn.')}</p> : <><Loading r={r} what={tr('nhánh')} />
      {rows.length > 1 && <div className="chips">{(Object.keys(SIDES) as (keyof typeof SIDES)[]).map(k => [k, k === 'het' ? rows.length : rows.filter(x => sideOf(x.kind) === k).length] as const).filter(([, n]) => n).map(([k, n]) => <button type="button" key={k} aria-pressed={side === k} onClick={() => setSide(k)}>{trs(SIDES[k])} ({n})</button>)}</div>}
      {shown.length > 0 && <Ranked rows={shown} by="chude" onPick={open} tools={t => <Add t={t} picks={picks} main={d.topic} />} />}
      {whole && <Tips job="nhanh" which={only([d.topic, ...found.list.filter(t => r.got.some(x => sameTopic(x.topic, t)))])} text={tr('Nhờ AI chọn nhánh nên làm')} open={n => { const t = rows.find(x => x.topic.title === n)?.topic; return t && (() => open(t)) }} />}</>}</>
}
/** Nút nhỏ thêm một chủ đề vào thẻ So sánh. */
function Add({ t, picks, main }: { t: Topic; picks: Picks; main: Topic }) {
  const app = useApp(), on = picks.list.some(x => sameTopic(x, t)), full = !on && picks.list.filter(x => !sameTopic(x, main)).length >= 4, text = on ? tr`Bỏ "${t.title}" khỏi So sánh` : tr`Thêm "${t.title}" vào So sánh`
  return <button type="button" className="tool" aria-pressed={on} aria-label={text} title={text} onClick={() => { if (on) return picks.drop(t); if (full) return app.toast(tr('So sánh được tối đa 5 chủ đề. Bỏ bớt một chủ đề trước.')); picks.add(t); app.toast(tr`Đã thêm "${t.title}" vào thẻ So sánh.`) }}><Icon n={on ? 'check' : 'add'} /></button>
}

const TONES = ['--series', '--s2', '--s3', '--s4', '--s5']
/** Thẻ So sánh: tối đa 5 chủ đề trên cùng một trục. Cỡ chênh nhau nhiều thì so nhịp lên xuống, mức trung bình của mỗi chủ đề là 100. */
export function Over({ d, open, picks, watched }: { d: Reads; open(t: Topic): void; picks: Picks; watched: Watched[] }) {
  const app = useApp(), extra = picks.list.filter(t => !sameTopic(t, d.topic)).slice(0, 4), all = [d.topic, ...extra], r = useReads(all), tongue = app.boot.prefs.lang, [text, setText] = useState(''), [lang, setLang] = useState(d.topic.lang), [found, setFound] = useState<Topic[] | null>(null), [busy, setBusy] = useState(false), [way, setWay] = useState<'that' | 'nhip' | null>(null)
  const size = r.got.map(x => avg(x.months.slice(-60).map(m => m[1]))), far = size.length > 1 && Math.max(...size) > 6 * Math.min(...size), beat = (way ?? (far ? 'nhip' : 'that')) === 'nhip', full = extra.length >= 4
  const tone = (t: Topic) => TONES[all.findIndex(x => sameTopic(x, t))]!, g = useMemo(() => {
    const last = r.got.map(x => x.months.at(-1)![0]).sort().at(-1); if (!last) return null
    const first = r.got.map(x => x.months[0]![0]).sort()[0]!, xs: string[] = []; for (let m = first; m <= last; m = step(m, 1)) xs.push(m)
    return { xs, lines: r.got.map((x): Line => { const s = smooth(x.months.map(m => m[1])), k = beat ? 100 / (avg(s) || 1) : 1, at = new Map(x.months.map(([m], i) => [m, s[i]! * k])); return { name: x.topic.title, values: xs.map(m => at.get(m) ?? null), tone: tone(x.topic) } }) }
  }, [r.got.length, picks.list, beat]), rows = useMemo(() => r.got.map(x => brief(x.topic, x.months, x.total)), [r.got.length, picks.list, tongue])
  const search = async (e: FormEvent) => { e.preventDefault(); if (!text.trim() || busy) return; setBusy(true); await app.run(async () => setFound(await call<Topic[]>('wikiSearch', text, lang))); setBusy(false) }
  const add = (t: Topic) => { picks.add(t); setFound(null); setText('') }, near = watched.filter(w => !all.some(t => sameTopic(t, w))).slice(0, 6)
  return <><p>{tr('Đặt tối đa 5 chủ đề cạnh nhau để chọn cái nên làm trước.')}</p>
    <form className="join wide" onSubmit={search}><input aria-label={tr('Chủ đề muốn so')} value={text} maxLength={200} disabled={full} onChange={e => setText(e.target.value)} placeholder={full ? tr('Đã đủ 5 chủ đề') : tr('Gõ một chủ đề để thêm vào')} /><select aria-label={tr('Ngôn ngữ của Wikipedia')} value={lang} disabled={full} onChange={e => setLang(e.target.value)}>{LANGS.map(l => <option key={l} value={l}>{langName(l)}</option>)}</select><button disabled={full || busy || !text.trim()}><Icon n="add" />{busy ? tr('Đang tìm…') : tr('Thêm')}</button></form>
    {found && (found.length ? <div className="block"><p className="muted">{tr('Chọn đúng bài bạn cần:')}</p><div className="chips">{found.filter(t => !all.some(x => sameTopic(x, t))).map(t => <button type="button" key={t.title} title={t.about || undefined} onClick={() => add(t)}>{t.title}</button>)}</div></div> : <p className="muted">{tr`Wikipedia ${langIn(lang)} không có bài nào về "${text}".`}</p>)}
    {!found && !full && near.length > 0 && <div className="block"><p className="muted">{tr('Thêm nhanh từ chủ đề đang theo dõi:')}</p><div className="chips">{near.map(t => <button type="button" key={topicId(t)} onClick={() => add(t)}><Icon n="add" />{t.title}</button>)}</div></div>}
    <Loading r={r} what={tr('chủ đề')} />
    {!extra.length ? <div className="empty"><p>{tr('Chưa có chủ đề nào để so. Gõ tên ở trên, hoặc bấm dấu cộng ở thẻ Nhánh nhỏ.')}</p></div> : g && <><div className="tabs" role="group" aria-label={tr('Cách so')}><button type="button" aria-pressed={!beat} onClick={() => setWay('that')}>{tr('Lượt đọc thật')}</button><button type="button" aria-pressed={beat} onClick={() => setWay('nhip')}>{tr('Nhịp lên xuống')}</button></div>
      <Legend lines={g.lines} /><Graph name={tr('so sánh các chủ đề')} xs={g.xs} lines={g.lines} text={beat ? v => fmt(Math.round(v)) : undefined} /><p className="source-note">{beat ? tr('Mỗi chủ đề lấy mức trung bình của chính nó làm 100, để so chủ đề nào đang lên. Cao hơn ở đây không có nghĩa là đông người đọc hơn.') : tr('Đường xu hướng của từng chủ đề, đã bỏ các tháng vọt. Cao hơn là đông người đọc hơn.')}</p>
      <Ranked rows={rows} by="chude" tones={rows.map(x => tone(x.topic))} onPick={t => { if (!sameTopic(t, d.topic)) open(t) }} tools={t => sameTopic(t, d.topic) ? null : <button type="button" className="tool" aria-label={tr`Bỏ "${t.title}" khỏi So sánh`} title={tr`Bỏ "${t.title}" khỏi So sánh`} onClick={() => picks.drop(t)}><Icon n="clear" /></button>} />
      {!r.busy && !r.error && <Tips job="sosanh" which={only(all.filter(t => r.got.some(x => sameTopic(x.topic, t))))} text={tr('Nhờ AI so và chọn giúp')} open={n => { const t = extra.find(x => x.title === n); return t && (() => open(t)) }} />}</>}</>
}

/** Thẻ Ngôn ngữ: cùng chủ đề ở mọi ngôn ngữ app hỗ trợ, trong một bảng. */
export function Languages({ d, open }: { d: Reads; open(t: Topic): void }) {
  const app = useApp(), find = useFind(), [list, setList] = useState<Topic[] | null>(null), [error, setError] = useState(''), [by, setBy] = useState<'share' | 'change'>('share'), r = useReads(list ?? []), tongue = app.boot.prefs.lang
  const load = () => { setError(''); void call<Topic[]>('wikiOthers', d.topic).then(setList, e => setError((e as Error).message)) }; useEffect(load, [])
  const rows = useMemo(() => r.got.map(x => brief(x.topic, x.months, x.total)).sort((a, b) => (b[by] ?? -9) - (a[by] ?? -9)), [r.got.length, by, tongue, list])
  if (error) return <p className="warn" role="alert">{error} <button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></p>
  return <><p>{tr('Cùng một chủ đề ở các ngôn ngữ khác nhau. Mức quan tâm là số lượt đọc trên mỗi triệu lượt của Wikipedia thứ tiếng đó, nên so được nơi đông với nơi vắng.')}</p>
    {!list ? <Blank n={6} /> : list.length < 2 ? <p className="empty">{tr('Chủ đề này mới có bài ở một ngôn ngữ.')}</p> : <><Loading r={r} what={tr('ngôn ngữ')} />
      <div className="tabs" role="group" aria-label={tr('Xếp theo')}><button type="button" aria-pressed={by === 'share'} onClick={() => setBy('share')}>{tr('Quan tâm nhiều nhất')}</button><button type="button" aria-pressed={by === 'change'} onClick={() => setBy('change')}>{tr('Đang lên nhất')}</button></div>
      {rows.length > 0 && <Ranked rows={rows} by="tieng" onPick={t => { if (!sameTopic(t, d.topic)) open(t) }} tools={t => <button type="button" className="tool" aria-label={tr`Tìm video bằng ${langIn(t.lang)}`} title={tr`Tìm video bằng ${langIn(t.lang)}`} onClick={() => find(t)}><Icon n="tim" /></button>} />}
      {!r.busy && !r.error && rows.length > 1 && <Tips job="tieng" which={only(list.filter(t => r.got.some(x => sameTopic(x.topic, t))))} text={tr('Nhờ AI chọn ngôn ngữ nên làm')} open={n => { const t = list.find(x => x.title === n && !sameTopic(x, d.topic)); return t && (() => open(t)) }} />}</>}</>
}

/** Thẻ Ý tưởng video: AI gợi ý video cho các tháng sắp tới. */
export function Videos({ d, e }: { d: Reads; e: Seasons | null }) {
  return <><p>{e?.peak.length ? tr`Chủ đề này đông nhất vào tháng ${monthNames(e.peak)}. AI xếp video theo tháng nên đăng để kịp mùa.` : tr('Chủ đề này không có mùa rõ, nên AI chia video cho các tháng sắp tới, kèm ngày lễ và dịp kỷ niệm nếu có.')}</p><Seasonals which={only([d.topic])} /></>
}
