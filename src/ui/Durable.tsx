import { useEffect, useRef, useState } from 'react'
import { ANY, COUNTRIES } from '../core/places.ts'
import { langIn, LANGS, langName, monthText, type Month, type Reading, type Topic, wikiLang } from '../core/wiki.ts'
import { Reads } from './Chart.tsx'
import { call, fmt, Icon, Link, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

interface Data { topic: Topic; url: string; months: Month[]; old: string[]; years: { year: string; avg: number; months: number }[]; reading: Reading }
const same = (a: Topic, b: Topic) => a.lang === b.lang && a.title === b.title
const home = (lang: string) => COUNTRIES.find(c => wikiLang(c.code) === lang)?.code ?? ANY
/** Tên bài dạng "Mercury (planet)" thành từ khóa "Mercury planet". */
const term = (title: string) => title.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
const recent = (): Topic[] => { try { return JSON.parse(localStorage.chude ?? '[]') } catch { return [] } }

export function Durable({ target }: { target: { text: string; seq: number } | null }) {
  const app = useApp(), [text, setText] = useState(''), [lang, setLang] = useState<string>(LANGS.includes(localStorage.wiki) ? localStorage.wiki : 'en')
  const [found, setFound] = useState<Topic[] | null>(null), [main, setMain] = useState<Data | null>(null), [others, setOthers] = useState<Topic[]>([]), [more, setMore] = useState<Data[]>([])
  const [busy, setBusy] = useState(''), [slow, setSlow] = useState(false), [error, setError] = useState(''), [seen, setSeen] = useState(recent), turn = useRef(0)
  useEffect(() => { setSlow(false); if (!busy) return; const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t) }, [busy])
  useEffect(() => { if (target) { setText(target.text); void search(target.text, lang) } }, [target])
  async function work(what: string, f: (mine: () => boolean) => Promise<void>) {
    const t = ++turn.current, mine = () => t === turn.current; setBusy(what); setError('')
    try { await f(mine) } catch (e) { if (mine()) setError((e as Error).message) }
    if (mine()) setBusy('')
  }
  const show = async (t: Topic, mine: () => boolean) => {
    setMain(null); setOthers([]); setMore([])
    const d = await call<Data>('wikiTopic', t); if (!mine()) return
    setMain(d); setBusy(tr('Đang tìm bài ở các ngôn ngữ khác…'))
    const l = [t, ...recent().filter(x => !same(x, t))].slice(0, 8); localStorage.chude = JSON.stringify(l); setSeen(l)
    const o = await call<Topic[]>('wikiOthers', t); if (mine()) setOthers(o.filter(x => x.lang !== t.lang))
  }
  const search = (q: string, l: string) => work(tr('Đang tìm chủ đề…'), async mine => {
    setFound(null); setMain(null); setOthers([]); setMore([])
    const r = await call<Topic[]>('wikiSearch', q, l); if (!mine()) return
    setFound(r); if (r[0]) { setBusy(tr('Đang lấy lượt đọc…')); await show(r[0], mine) }
  })
  const pick = (t: Topic) => work(tr('Đang lấy lượt đọc…'), mine => show(t, mine))
  const toggle = (t: Topic) => more.some(m => m.topic.lang === t.lang) ? setMore(more.filter(m => m.topic.lang !== t.lang)) : work(tr`Đang lấy lượt đọc ${langIn(t.lang)}…`, async mine => { const d = await call<Data>('wikiTopic', t); if (mine()) setMore(m => [...m, d]) })
  // Lời nhận xét viết sẵn theo ngôn ngữ của app, nên đổi ngôn ngữ thì đọc lại. Số đã nằm trong máy, không phải hỏi Wikipedia.
  const tongue = app.boot.prefs.lang, was = useRef(tongue)
  useEffect(() => { if (was.current === tongue) return; was.current = tongue; if (main) void work('', async mine => { const l = await Promise.all([main, ...more].map(d => call<Data>('wikiTopic', d.topic))); if (mine()) { setMain(l[0]!); setMore(l.slice(1)) } }) }, [tongue])
  const go = (t: Topic) => app.fillSearch(term(t.title), home(t.lang))
  return <><header className="head"><h1>{tr('Độ bền chủ đề')}</h1><p>{tr('Xem một chủ đề được đọc trên Wikipedia nhiều hay ít, từ năm 2015 tới nay.')}</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (text.trim()) void search(text, lang) }}><input aria-label={tr('Chủ đề cần xem')} value={text} maxLength={200} onChange={e => setText(e.target.value)} placeholder={tr('Ví dụ: Roman Empire')} />
      <select aria-label={tr('Ngôn ngữ của Wikipedia')} value={lang} onChange={e => { setLang(e.target.value); localStorage.wiki = e.target.value }}>{LANGS.map(l => <option key={l} value={l}>{langName(l)}</option>)}</select>
      <button className="primary" disabled={!text.trim()}><Icon n="tim" />{tr('Xem')}</button></form>
    <p className="source-note outside"><b>{tr('Số từ Wikipedia, không phải từ YouTube.')}</b> {tr('Cho biết chủ đề còn được quan tâm hay không, không cho biết có nhiều người xem video hay không.')}</p>
    {found && found.length > 1 && <div className="block"><p className="muted">{tr('Chọn đúng bài bạn cần:')}</p><div className="chips">{found.map(t => <button key={t.title} aria-pressed={!!main && same(main.topic, t)} title={t.about || undefined} onClick={() => void pick(t)}>{t.title}</button>)}</div></div>}
    {found && !found.length && <p className="empty">{tr`Wikipedia ${langIn(lang)} không có bài nào về "${text}". Thử chữ ngắn hơn, hoặc đổi ngôn ngữ cho khớp với chữ bạn gõ.`}</p>}
    {!found && !main && !busy && !error && <div className="empty"><p>{tr('Nhập một chủ đề để biết nó được quan tâm đều, theo mùa hay chỉ bùng lên một lần.')}</p>{seen.length > 0 && <><p>{tr('Xem lại gần đây:')}</p><div className="chips center">{seen.map(t => <button key={t.lang + t.title} onClick={() => void pick(t)}>{t.title}</button>)}</div></>}</div>}
    {error && <p className="warn">{error}</p>}
    {main && <section className="topic" aria-label={main.topic.title}>
      <div className="topic-head"><div><h2>{main.topic.title}</h2><p className="muted">{[main.topic.about, langName(main.topic.lang)].filter(Boolean).join('. ')}</p></div><strong>{main.reading.label}</strong></div>
      <p>{main.reading.why}</p>
      {main.reading.from && <p className="muted">{tr`App chỉ xét từ ${monthText(main.reading.from)}, vì trước đó bài này gần như chưa có người đọc hoặc nằm ở tên khác.`}</p>}
      {main.old.length > 0 && <p className="muted">{tr`Bài từng có tên ${main.old.map(t => `"${t}"`).join(', ')}. App đã cộng cả lượt đọc ở tên cũ.`}</p>}
      <h3>{tr('Lượt đọc mỗi tháng')}</h3><Reads months={main.months} name={main.topic.title} />
      <details><summary>{tr('Xem số theo năm')}</summary><div className="scroll"><table className="keys"><thead><tr><th>{tr('Năm')}</th><th className="r">{tr('Lượt đọc trung bình mỗi tháng')}</th><th className="r">{tr('Số tháng có số')}</th></tr></thead><tbody>{main.years.map(y => <tr key={y.year}><td>{y.year}</td><td className="r strong">{fmt(y.avg)}</td><td className="r">{y.months}</td></tr>)}</tbody></table></div></details>
      <div className="acts"><button className="soft" onClick={() => go(main.topic)}><Icon n="tim" />{tr('Tìm video về chủ đề này')}</button><Link href={main.url} className="aslink">{tr('Đọc bài trên Wikipedia')}</Link></div></section>}
    {main && others.length > 0 && <section className="part"><div className="part-head"><h2>{tr('Cùng chủ đề ở ngôn ngữ khác')}</h2><p className="source-note">{tr('Bấm để thêm biểu đồ. Tên bài là cách người bản xứ gọi chủ đề này. Mỗi biểu đồ có thang số riêng.')}</p></div>
      <div className="chips">{others.map(t => <button key={t.lang} aria-pressed={more.some(m => m.topic.lang === t.lang)} disabled={!!busy} onClick={() => void toggle(t)}>{langName(t.lang)}</button>)}</div>
      {more.length > 0 && <div className="langs">{more.map(d => <section key={d.topic.lang} aria-label={langName(d.topic.lang)}><div className="topic-head"><div><h3>{d.topic.title}</h3><p className="muted">{langName(d.topic.lang)}</p></div><strong>{d.reading.label}</strong></div><Reads small months={d.months} name={d.topic.title} /><p className="muted">{d.reading.why}</p><div className="acts"><button className="soft" onClick={() => go(d.topic)}><Icon n="tim" />{tr('Tìm video')}</button><Link href={d.url} className="aslink">{tr('Đọc bài')}</Link></div></section>)}</div>}</section>}
    {busy && <p className="muted wait" role="status">{busy}{slow && tr(' Wikipedia chỉ cho lấy vài lượt mỗi phút, app đang tự đợi rồi lấy tiếp.')}</p>}</>
}
