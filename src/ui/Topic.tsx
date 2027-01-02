import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import type { Reads } from '../core/advice.ts'
import { type Brief, brief, cap, forecast, needNiche, quick, scores, seasons, type Spike, spikes, type Step, verdict } from '../core/lasting.ts'
import { ANY, COUNTRIES } from '../core/places.ts'
import { sameTopic, type Watched } from '../core/topics.ts'
import type { Niche } from '../core/types.ts'
import { type Kind, langIn, langName, lastMonth, type Month, monthNames, monthSpan, monthText, read, type Topic, wikiLang } from '../core/wiki.ts'
import { Guess, Tips } from './Advice.tsx'
import { Graph, pointText, Spark } from './Chart.tsx'
import { Doing } from './Doing.tsx'
import { Menu } from './Menu.tsx'
import { Blank } from './Split.tsx'
import { Branches, Languages, Over, Picture, Season, Videos } from './TopicTabs.tsx'
import { call, Dialog, fmt, Icon, type IconName, Link, useApp } from './lib.tsx'
import { dayText, locale, tr, trs } from '../core/lang.ts'

export const topicId = (t: Pick<Topic, 'lang' | 'title'>) => `${t.lang}:${t.title}`
const home = (lang: string) => COUNTRIES.find(c => wikiLang(c.code) === lang)?.code ?? ANY
/** Tên bài dạng "Mercury (planet)" thành từ khóa "Mercury planet". */
const term = (title: string) => title.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
export const useFind = () => { const app = useApp(); return (t: Topic) => app.fillSearch(term(t.title), home(t.lang)) }
export const signed = (v: number | null) => v === null ? '–' : `${v >= 0.005 ? '+' : v <= -0.005 ? '−' : ''}${Math.round(Math.abs(v) * 100).toLocaleString(locale())}%`
export const times = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 })

// Số đã lấy từ lúc mở app. Trong máy còn một bản nữa dùng cho cả tháng, nên lấy lại cũng không hỏi Wikipedia.
const known = new Map<string, Reads>(), none = new Set<string>(), slot = (t: Topic) => `${lastMonth(Date.now())}|${topicId(t)}`
export const knownTopic = (t: Topic) => known.get(slot(t))
export async function readTopic(t: Topic): Promise<Reads> { const k = slot(t), had = known.get(k); if (had) return had; const d = await call<Reads>('wikiTopic', t); known.set(k, d); return d }
/** Lấy số của cả một danh sách, lần lượt từng chủ đề. Chủ đề chưa có số thì bỏ qua. Rời đi thì dừng, quay lại thì lấy tiếp phần còn thiếu. */
export function useReads(list: Topic[], on = true) {
  const key = list.map(topicId).join('|'), [, draw] = useState(0), [s, setS] = useState({ busy: false, error: '', since: 0, now: '' }), turn = useRef(0)
  const run = async () => {
    const t = ++turn.current, todo = list.filter(x => !known.has(slot(x)) && !none.has(slot(x))); if (!todo.length) return setS({ busy: false, error: '', since: 0, now: '' })
    const since = Date.now(); for (const x of todo) {
      setS({ busy: true, error: '', since, now: x.title }); try { await readTopic(x) } catch (e) { if ((e as Error).message === tr('Wikipedia chưa có số lượt đọc của bài này. Chọn bài khác.')) none.add(slot(x)); else { if (t === turn.current) setS({ busy: false, error: (e as Error).message, since, now: '' }); return } }
      if (t !== turn.current) return; draw(n => n + 1)
    }
    setS({ busy: false, error: '', since, now: '' })
  }
  useEffect(() => { if (on) void run(); return () => { turn.current++ } }, [key, on])
  const got = list.flatMap(t => knownTopic(t) ?? []); return { ...s, got, at: list.filter(x => known.has(slot(x)) || none.has(slot(x))).length, total: list.length, run }
}
/** Dòng đang lấy số, kèm thời gian còn lại và lỗi nếu có. */
export function Loading({ r, what }: { r: ReturnType<typeof useReads>; what: string }) {
  return <>{r.busy && <Doing done={r.at ? [tr`Đã có số của ${r.at}/${r.total} ${what}`] : []} now={tr`Đang lấy lượt đọc: ${r.now}`} at={r.at} total={r.total} since={r.since} />}
    {r.error && <p className="warn" role="alert">{r.error} <button type="button" onClick={() => void r.run()}><Icon n="refresh" />{tr('Lấy tiếp')}</button></p>}</>
}

const SHAPE: Record<Kind, [IconName, string]> = { tang: ['up', 'len'], dangbung: ['up', 'len'], ben: ['check', 'deu'], mua: ['lich', 'deu'], giam: ['down', 'xuong'], bung: ['down', 'xuong'], it: ['info', 'it'], moi: ['info', 'it'] }
export const sideOf = (k: Kind) => SHAPE[k][1]
export const Trend = ({ kind, label }: { kind: Kind; label: string }) => <span className="trend" data-side={sideOf(kind)}><Icon n={SHAPE[kind][0]} />{label}</span>
/** Bảng xếp hạng dùng chung cho nhánh nhỏ, so sánh và ngôn ngữ. tones: màu của từng dòng, khớp với đường trên biểu đồ. */
export function Ranked({ rows, onPick, by, tones, tools }: { rows: Brief[]; onPick(t: Topic): void; by: 'chude' | 'tieng'; tones?: string[]; tools?(t: Topic): ReactNode }) {
  return <div className="scroll"><table className="keys ranked"><thead><tr><th>{by === 'tieng' ? tr('Ngôn ngữ') : tr('Chủ đề')}</th><th className="wide-only">{tr('5 năm qua')}</th><th className="r">{tr('Lượt đọc mỗi tháng')}</th>{by === 'tieng' && <th className="r" title={tr('Lượt đọc chủ đề trên mỗi một triệu lượt đọc của Wikipedia thứ tiếng đó, để so các nơi đông ít khác nhau.')}>{tr('Mức quan tâm')}</th>}<th className="r">{tr('So với 3 năm trước')}</th><th>{tr('Nhận xét')}</th><th className="r">{tr('Điểm')}</th>{tools && <th><span className="sr">{tr('Thao tác')}</span></th>}</tr></thead>
    <tbody>{rows.map((b, i) => <tr key={topicId(b.topic)}><td>{tones && <i className="swatch" style={{ background: `var(${tones[i]})` }} />}<button type="button" className="text" title={b.topic.about || undefined} onClick={() => onPick(b.topic)}>{by === 'tieng' ? langName(b.topic.lang) : b.topic.title}</button><small>{by === 'tieng' ? b.topic.title : b.topic.about || langName(b.topic.lang)}</small></td>
      <td className="wide-only"><Spark values={b.spark} /></td><td className="r strong">{fmt(b.recent)}</td>{by === 'tieng' && <td className="r">{b.share === null ? '–' : times(b.share)}</td>}<td className="r">{signed(b.change)}</td><td><Trend kind={b.kind} label={b.label} /></td><td className="r strong">{b.score}</td>{tools && <td className="r">{tools(b.topic)}</td>}</tr>)}</tbody></table></div>
}

const TABS = { bieudo: 'Biểu đồ', mua: 'Mùa trong năm', nhanh: 'Nhánh nhỏ', sosanh: 'So sánh', tieng: 'Ngôn ngữ', video: 'Ý tưởng video' }
export type Tab = keyof typeof TABS
const TO: Record<Exclude<Step, 'video'>, Tab> = { ytuong: 'video', mua: 'mua', nhanh: 'nhanh', tieng: 'tieng' }, STEP_ICON: Record<Step, IconName> = { video: 'tim', ytuong: 'ytuong', mua: 'lich', nhanh: 'chianho', tieng: 'ngonngu' }
export interface Picks { list: Topic[]; add(t: Topic): void; drop(t: Topic): void }

/** Mọi thứ về một chủ đề: số nhanh, kết luận và điểm, rồi sáu thẻ. Các phép tính làm ngay ở đây từ số đã lấy, nên đổi ngôn ngữ thì chữ đổi theo. */
export function TopicView({ d, back, open, watched, setWatched, picks }: { d: Reads; back: { text: string; go(): void }; open(t: Topic): void; watched: Watched[]; setWatched(l: Watched[]): void; picks: Picks }) {
  const app = useApp(), find = useFind(), [tab, setTab] = useState<Tab>('bieudo'), [spike, setSpike] = useState<Spike | null>(null), [attach, setAttach] = useState(false), tongue = app.boot.prefs.lang, body = useRef<HTMLDivElement>(null)
  const c = useMemo(() => { const r = read(d.months, d.total), s = scores(d.months, d.total); return { r, s, v: verdict(r, s), q: quick(d.months), e: seasons(d.months, d.total), up: spikes(d.months), f: forecast(d.months), b: brief(d.topic, d.months, d.total) } }, [d, tongue])
  const { r, s, v, q, b, up } = c, on = watched.some(w => sameTopic(w, d.topic)), last = up.at(-1), just = last && d.months.findIndex(m => m[0] === last.month) >= d.months.length - 3 ? last : null, one = { topics: [{ topic: d.topic }] }
  const follow = () => app.run(async () => { const x = await call<{ list: Watched[]; undo: number }>(on ? 'unfollowTopic' : 'followTopic', d.topic); setWatched(x.list); app.undo(on ? tr`Đã thôi theo dõi "${d.topic.title}".` : tr`Đang theo dõi "${d.topic.title}". Có số tháng mới mà đổi chiều thì app báo.`, x.undo, on ? tr`Đang theo dõi lại "${d.topic.title}".` : tr`Đã thôi theo dõi "${d.topic.title}".`, async () => setWatched(await call<Watched[]>('topics'))) })
  const out = (kind: 'png' | 'pdf' | 'xlsx') => void app.run(async () => { const f = await call<string | null>('exportTopic', d.topic, kind); if (f) app.toast(tr`Đã lưu ${f}`) })
  const jump = (t: Tab) => { setTab(t); requestAnimationFrame(() => body.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })) }
  const meter = (name: string, n: number, why: string) => <li><span>{name}</span><i><u style={{ width: `${n}%` }} /></i><b>{n}</b><small>{why}</small></li>
  return <section className="topic" aria-label={d.topic.title}>
    <button type="button" className="ghost backto" onClick={back.go}><Icon n="back" />{back.text}</button>
    <header className="topic-head"><div><h2>{d.topic.title}</h2><p className="muted">{[d.topic.about, langName(d.topic.lang)].filter(Boolean).join('. ')}. <Link href={d.url}>{tr('Đọc bài trên Wikipedia')}</Link></p></div>
      <div className="acts"><button type="button" aria-pressed={on} className={on ? 'kept' : undefined} onClick={() => void follow()}><Icon n={on ? 'check' : 'theodoi'} />{on ? tr('Đang theo dõi') : tr('Theo dõi')}</button><button type="button" onClick={() => setAttach(true)}><Icon n="luu" />{tr('Gắn vào ngách')}</button><button type="button" onClick={() => app.lands(d.topic.title)}><Icon n="nuoc" />{tr('So các nước')}</button>
        <Menu label={tr('Xuất báo cáo')} icon="out" items={[{ icon: 'anh', text: tr('Ảnh PNG'), run: () => out('png') }, { icon: 'pdf', text: 'PDF', run: () => out('pdf') }, { icon: 'grid', text: 'Excel', run: () => out('xlsx') }]} /></div></header>
    <dl className="tiles"><div><dt>{tr`Lượt đọc ${monthText(q.month[0])}`}</dt><dd>{fmt(q.month[1])}</dd><dd>{tr`Trung bình ${fmt(q.recent)} mỗi tháng`}</dd></div>
      <div><dt>{tr('So với 12 tháng trước')}</dt><dd data-way={q.change === null ? undefined : q.change > 0.05 ? 'len' : q.change < -0.05 ? 'xuong' : undefined}>{q.change === null ? '–' : signed(q.change)}</dd><dd>{q.change === null ? tr('Cần ít nhất 24 tháng số liệu') : tr('12 tháng qua so với 12 tháng liền trước')}</dd></div>
      <div><dt>{tr('Tháng mạnh nhất')}</dt><dd>{q.best ? cap(pointText(String(q.best))) : tr('Không rõ')}</dd><dd>{c.e?.peak.length ? tr('Năm nào cũng đông hơn') : tr('Các tháng khá đều nhau')}</dd></div>
      <div><dt>{tr('Đỉnh cao nhất')}</dt><dd>{fmt(q.top[1])}</dd><dd>{cap(monthText(q.top[0]))}</dd></div></dl>
    <div className="verdict" data-path={v.kind}><div><Trend kind={r.kind} label={r.label} /><h3>{v.title}</h3><p>{v.why}</p><p className="muted">{r.why}</p>
        {just && <p className="just"><Icon n="up" /><span>{tr`Vừa vọt lên vào ${monthText(just.month)}, gấp ${times(just.times)} lần mức thường.`}</span><button type="button" className="text" onClick={() => setSpike(just)}>{tr('Xem chuyện gì đã xảy ra')}</button></p>}
        {(r.from || d.old.length > 0) && <p className="muted">{r.from && tr`App chỉ xét từ ${monthText(r.from)}, vì trước đó bài này gần như chưa có người đọc hoặc nằm ở tên khác.`} {d.old.length > 0 && tr`Bài từng có tên ${d.old.map(t => `"${t}"`).join(', ')}. App đã cộng cả lượt đọc ở tên cũ.`}</p>}
        <div className="acts">{v.next.map((n, i) => <button type="button" key={n.to} className={i ? undefined : 'primary'} onClick={() => n.to === 'video' ? find(d.topic) : jump(TO[n.to])}><Icon n={STEP_ICON[n.to]} />{n.text}</button>)}</div></div>
      <ul className="meters" aria-label={tr('Thẻ điểm')}><li className="total"><span>{tr('Điểm chung')}</span><b>{s.all}<small>/100</small></b></li>
        {meter(tr('Nhu cầu'), s.demand, b.share === null ? tr`${fmt(Math.round(r.recent))} lượt mỗi tháng` : tr`${times(b.share)} trên mỗi triệu lượt đọc Wikipedia ${langIn(d.topic.lang)}`)}
        {meter(tr('Ổn định'), s.steady, s.steady >= 70 ? tr('Ít khi lên xuống bất thường') : s.steady >= 40 ? tr('Có lúc lên xuống bất thường') : tr('Lên xuống rất bất thường'))}
        {meter(tr('Xu hướng'), s.trend, b.change === null ? tr('Chưa đủ số để so') : tr`${signed(b.change)} so với 3 năm trước, 50 là đứng yên`)}</ul></div>
    <Tips job="ketluan" which={one} text={tr('Nhờ AI nhận xét chủ đề này')} />
    <div className="tabs" role="group" aria-label={tr('Xem phần')} ref={body}>{(Object.keys(TABS) as Tab[]).map(k => <button type="button" key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{trs(TABS[k])}</button>)}</div>
    <div className="pane" key={tab}>
      {tab === 'bieudo' && <Picture d={d} up={up} onSpike={setSpike} />}
      {tab === 'mua' && <Season e={c.e} months={d.months} toVideo={() => setTab('video')} />}
      {tab === 'nhanh' && <Branches d={d} open={open} picks={picks} />}
      {tab === 'sosanh' && <Over d={d} open={open} picks={picks} watched={watched} />}
      {tab === 'tieng' && <Languages d={d} open={open} />}
      {tab === 'video' && <Videos d={d} e={c.e} />}</div>
    {spike && <SpikeDialog d={d} s={spike} onClose={() => setSpike(null)} />}
    {attach && <AttachDialog d={d} rate={needNiche(r, s)} title={v.title} onClose={() => setAttach(false)} />}
  </section>
}

/** Xem rõ từng ngày của một tháng tăng vọt, rồi nhờ AI đoán chuyện đã xảy ra. */
function SpikeDialog({ d, s, onClose }: { d: Reads; s: Spike; onClose(): void }) {
  const [days, setDays] = useState<Month[] | null>(null), [error, setError] = useState(''), [from, to] = monthSpan(s.month), shift = (x: string, n: number) => new Date(Date.parse(x) + n * 86_400_000).toISOString().slice(0, 10)
  const load = () => { setError(''); void call<Month[]>('wikiDays', d.topic, shift(from, -14), shift(to, 14)).then(setDays, e => setError((e as Error).message)) }; useEffect(load, [])
  const own = days?.filter(x => x[0].startsWith(s.month)) ?? [], top = own.length ? own.reduce((a, b) => b[1] > a[1] ? b : a) : null, news = `https://www.google.com/search?${new URLSearchParams({ q: `${d.topic.title} ${s.month}`, tbm: 'nws' })}`
  return <Dialog title={tr`${d.topic.title}: ${monthText(s.month)}`} wide onClose={onClose}><p>{tr`Cả tháng có ${fmt(s.views)} lượt đọc, gấp ${times(s.times)} lần mức thường.`}{top && ` ${tr`Đông nhất là ngày ${dayText(top[0])} với ${fmt(top[1])} lượt.`}`}</p>
    {error ? <p className="warn" role="alert">{error} <button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></p> : !days ? <Blank n={4} /> : days.length ? <Graph small name={d.topic.title} xs={days.map(x => x[0])} lines={[{ name: tr('Lượt đọc'), values: days.map(x => x[1]), tone: '--series' }]} /> : <p className="muted">{tr('Wikipedia không còn giữ số từng ngày của tháng này.')}</p>}
    <Guess which={{ topics: [{ topic: d.topic }], month: s.month }} />
    <div className="acts end"><Link href={news} className="aslink">{tr('Tìm tin tức tháng đó trên Google')}</Link><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button></div></Dialog>
}

/** Đưa kết quả vào ghi chú của một ngách. Điểm Độ bền chỉ điền khi người dùng tự đánh dấu đồng ý. */
function AttachDialog({ d, rate, title, onClose }: { d: Reads; rate: number | null; title: string; onClose(): void }) {
  const app = useApp(), [list, setList] = useState<Niche[] | null>(null), [pick, setPick] = useState('moi'), [name, setName] = useState(d.topic.title.slice(0, 120)), [yes, setYes] = useState(false), at = list?.find(n => String(n.id) === pick), had = at?.ratings.doben
  useEffect(() => { void app.run(async () => { const l = await call<Niche[]>('niches'); setList(l); if (l[0]) setPick(String(l[0].id)) }) }, [])
  const ok = () => app.run(async () => {
    const n = at ?? await call<Niche>('createNiche', name), undo = await call<number>('attachTopic', n.id, d.topic, yes ? rate : null); app.reload(true); onClose()
    app.undo(yes ? tr`Đã ghi vào "${n.name}" và chấm Độ bền ${rate!}/5.` : tr`Đã ghi kết quả vào ghi chú của "${n.name}".`, undo, tr`Đã bỏ phần vừa ghi khỏi "${n.name}".`)
  })
  return <Dialog title={tr('Gắn vào ngách')} onClose={onClose}><p className="muted">{tr`Ghi kết luận "${title}", điểm và mùa của "${d.topic.title}" vào ghi chú của ngách.`}</p>{list && <form onSubmit={e => { e.preventDefault(); if (at || name.trim()) void ok() }}>
    {list.length > 0 && <label className="block">{tr('Ngách')}<select value={pick} onChange={e => setPick(e.target.value)}>{list.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="moi">{tr('Tạo ngách mới')}</option></select></label>}
    {!at && <label className="block">{tr('Tên ngách mới')}<input autoFocus value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>}
    {rate !== null && <label className="inline"><input type="checkbox" checked={yes} onChange={e => setYes(e.target.checked)} />{had ? tr`Đồng ý đổi điểm Độ bền từ ${had}/5 thành ${rate}/5` : tr`Đồng ý chấm mục Độ bền ${rate}/5`}</label>}
    {rate !== null && <p className="muted">{tr('Điểm này gợi ý từ số của Wikipedia. Bạn sửa lại được trong Ngách đã lưu.')}</p>}
    <div className="acts"><button className="primary" disabled={!at && !name.trim()}><Icon n="luu" />{tr('Ghi vào ngách')}</button><button type="button" onClick={onClose}><Icon n="clear" />{tr('Thôi')}</button></div></form>}</Dialog>
}
