import { useEffect, useRef, useState } from 'react'
import type { Reads } from '../core/advice.ts'
import { kindName } from '../core/lasting.ts'
import type { Rise } from '../core/rising.ts'
import { sameTopic, type Watched } from '../core/topics.ts'
import { langIn, LANGS, langName, lastMonth, monthText, step, type Topic } from '../core/wiki.ts'
import { Tips } from './Advice.tsx'
import { Spark } from './Chart.tsx'
import { Blank } from './Split.tsx'
import { readTopic, times, topicId, TopicView, Trend } from './Topic.tsx'
import { call, fmt, Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

const saved = (k: 'chude' | 'sosanh'): Topic[] => { try { const l = JSON.parse(localStorage[k] ?? '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
/** Trang Độ bền chủ đề. Chưa chọn gì thì hiện chủ đề đang theo dõi và chủ đề đang lên; chọn rồi thì hiện mọi thứ về chủ đề đó. */
export function Durable({ target, on }: { target: { text: string; seq: number } | null; on: boolean }) {
  const app = useApp(), [text, setText] = useState(''), [lang, setLang] = useState<string>(LANGS.includes(localStorage.wiki) ? localStorage.wiki : 'en')
  const [found, setFound] = useState<Topic[] | null>(null), [main, setMain] = useState<Reads | null>(null), [trail, setTrail] = useState<Reads[]>([]), [watched, setWatched] = useState<Watched[]>([]), [picked, setPicked] = useState(() => saved('sosanh'))
  const [busy, setBusy] = useState(''), [slow, setSlow] = useState(false), [error, setError] = useState(''), [seen, setSeen] = useState(() => saved('chude')), turn = useRef(0), box = useRef<HTMLDivElement>(null)
  useEffect(() => { setSlow(false); if (!busy) return; const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t) }, [busy])
  useEffect(() => { if (target) { setText(target.text); void search(target.text, lang) } }, [target])
  useEffect(() => { if (on) void call<Watched[]>('topics').then(setWatched, () => {}) }, [on, app.changed])
  async function work(what: string, f: (mine: () => boolean) => Promise<void>) {
    const t = ++turn.current, mine = () => t === turn.current; setBusy(what); setError('')
    try { await f(mine) } catch (e) { if (mine()) setError((e as Error).message) }
    if (mine()) setBusy('')
  }
  const top = () => box.current?.closest('main')?.scrollTo({ top: 0 })
  const show = async (t: Topic, mine: () => boolean, from: Reads[]) => {
    const d = await readTopic(t); if (!mine()) return
    setMain({ ...d, topic: { ...d.topic, about: d.topic.about || t.about } }); setTrail(from); top()
    const l = [d.topic, ...saved('chude').filter(x => !sameTopic(x, t))].slice(0, 8); localStorage.chude = JSON.stringify(l); setSeen(l)
  }
  const search = (q: string, l: string) => work(tr('Đang tìm chủ đề…'), async mine => {
    setFound(null); setMain(null); setTrail([])
    const r = await call<Topic[]>('wikiSearch', q, l); if (!mine()) return
    setFound(r); if (r[0]) { setBusy(tr('Đang lấy lượt đọc…')); await show(r[0], mine, []) }
  })
  /** Mở một chủ đề từ danh sách ngoài trang. */
  const pick = (t: Topic) => { setError(''); return work(tr`Đang lấy lượt đọc của "${t.title}"…`, mine => show(t, mine, [])) }
  /** Mở tiếp một chủ đề từ trong chủ đề đang xem, quay lại được. */
  const dive = (t: Topic) => { setFound(null); return work(tr`Đang lấy lượt đọc của "${t.title}"…`, mine => show(t, mine, main ? [...trail.slice(-9), main] : [])) }
  const home = () => { turn.current++; setBusy(''); setError(''); setMain(null); setFound(null); setTrail([]); top() }, prev = trail.at(-1)
  const keep = (l: Topic[]) => { localStorage.sosanh = JSON.stringify(l); setPicked(l) }, picks = { list: picked, add: (t: Topic) => keep([...picked.filter(x => !sameTopic(x, t)), { lang: t.lang, title: t.title, about: t.about }].slice(-5)), drop: (t: Topic) => keep(picked.filter(x => !sameTopic(x, t))) }
  return <div className="lasting" ref={box}><header className="head"><h1>{tr('Độ bền chủ đề')}</h1><p>{tr('Một chủ đề có đáng làm lâu dài không, đông vào lúc nào, và nên làm nhánh nào.')}</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (text.trim()) void search(text, lang) }}><input aria-label={tr('Chủ đề cần xem')} value={text} maxLength={200} onChange={e => setText(e.target.value)} placeholder={tr('Ví dụ: Roman Empire')} />
      <select aria-label={tr('Ngôn ngữ của Wikipedia')} value={lang} onChange={e => { setLang(e.target.value); localStorage.wiki = e.target.value }}>{LANGS.map(l => <option key={l} value={l}>{langName(l)}</option>)}</select>
      <button className="primary" disabled={!text.trim()}><Icon n="tim" />{tr('Xem')}</button></form>
    <p className="source-note outside"><b>{tr('Số từ Wikipedia, không phải từ YouTube.')}</b> {tr('Cho biết chủ đề còn được quan tâm hay không, không cho biết có nhiều người xem video hay không.')}</p>
    {found && found.length > 1 && <div className="block"><p className="muted">{tr('Chọn đúng bài bạn cần:')}</p><div className="chips">{found.map(t => <button key={t.title} aria-pressed={!!main && sameTopic(main.topic, t)} title={t.about || undefined} onClick={() => void pick(t)}>{t.title}</button>)}</div></div>}
    {found && !found.length && <p className="empty">{tr`Wikipedia ${langIn(lang)} không có bài nào về "${text}". Thử chữ ngắn hơn, hoặc đổi ngôn ngữ cho khớp với chữ bạn gõ.`}</p>}
    {error && <p className="warn" role="alert">{error}</p>}
    {busy && <p className="muted wait" role="status"><i className="spin" aria-hidden="true" />{busy}{slow && tr(' Wikipedia chỉ cho lấy vài lượt mỗi phút, app đang tự đợi rồi lấy tiếp.')}</p>}
    {main ? <TopicView key={topicId(main.topic)} d={main} back={prev ? { text: tr`Quay lại "${prev.topic.title}"`, go: () => { turn.current++; setBusy(''); setMain(prev); setTrail(trail.slice(0, -1)); top() } } : { text: tr('Mọi chủ đề'), go: home }} open={t => void dive(t)} watched={watched} setWatched={setWatched} picks={picks} />
      : !busy && <Front on={on} lang={lang} watched={watched} setWatched={setWatched} seen={seen} pick={t => void pick(t)} />}</div>
}

interface Rising { month: string; list: (Rise & { about: string })[] }
/** Lúc chưa chọn chủ đề nào: việc nên làm đầu tiên, chủ đề đang theo dõi, và chủ đề đang lên. */
function Front({ on, lang, watched, setWatched, seen, pick }: { on: boolean; lang: string; watched: Watched[]; setWatched(l: Watched[]): void; seen: Topic[]; pick(t: Topic): void }) {
  const app = useApp(), [r, setR] = useState<{ lang: string; data?: Rising; error?: string } | null>(null), [all, setAll] = useState(false), now = r?.lang === lang ? r : null, list = now?.data?.list ?? [], most = all ? 30 : 12
  const load = () => { setR(null); void call<Rising>('wikiRising', lang).then(data => setR({ lang, data }), e => setR({ lang, error: (e as Error).message })) }
  useEffect(() => { if (on && !now) load() }, [on, lang])
  const drop = (w: Watched) => app.run(async () => { const x = await call<{ list: Watched[]; undo: number }>('unfollowTopic', w); setWatched(x.list); app.undo(tr`Đã thôi theo dõi "${w.title}".`, x.undo, tr`Đang theo dõi lại "${w.title}".`, async () => setWatched(await call<Watched[]>('topics'))) })
  const since = step(lastMonth(Date.now()), -3) // đổi chiều quá ba tháng thì không còn là tin mới
  return <>{seen.length > 0 && <div className="looked"><span className="muted">{tr('Xem lại gần đây:')}</span><div className="chips">{seen.map(t => <button type="button" key={topicId(t)} onClick={() => pick(t)}>{t.title}</button>)}</div></div>}
    <section className="part"><div className="part-head"><h2>{tr('Đang theo dõi')}</h2><p className="source-note">{tr('Mỗi tháng Wikipedia có số mới thì app tự xem lại, chủ đề đổi chiều thì báo.')}</p></div>
      {watched.length ? <ul className="watching">{watched.map(w => <li key={topicId(w)}><button type="button" className="text" onClick={() => pick(w)}>{w.title}</button><Spark values={w.spark} /><small>{tr`${langName(w.lang)}, ${fmt(w.recent)} lượt mỗi tháng`}</small><Trend kind={w.kind} label={kindName(w.kind)} />
        {w.was && w.was.month >= since && <p className="turned"><Icon n="doi" />{tr`Vừa đổi từ "${kindName(w.was.kind)}"`}</p>}<button type="button" className="tool" aria-label={tr`Thôi theo dõi "${w.title}"`} title={tr('Thôi theo dõi')} onClick={() => void drop(w)}><Icon n="clear" /></button></li>)}</ul>
        : <p className="muted">{tr('Chưa theo dõi chủ đề nào. Mở một chủ đề rồi bấm Theo dõi.')}</p>}</section>
    <section className="part"><div className="part-head"><h2>{now?.data ? tr`Đang lên ở Wikipedia ${langIn(lang)}, ${monthText(now.data.month)}` : tr`Đang lên ở Wikipedia ${langIn(lang)}`}</h2><p className="source-note">{tr('Được đọc nhiều hơn hẳn tháng trước và cùng tháng năm trước. Đổi ngôn ngữ ở ô tìm phía trên.')}</p></div>
      {now?.error ? <p className="warn" role="alert">{now.error} <button type="button" onClick={load}><Icon n="refresh" />{tr('Thử lại')}</button></p> : !now ? <Blank n={8} two /> : !list.length ? <p className="empty">{tr('Tháng này chưa có chủ đề nào lên rõ ở ngôn ngữ này.')}</p> : <>
        <Tips job="danglen" which={{ topics: [], rise: { lang } }} text={tr('Nhờ AI chọn chủ đề làm video được')} open={n => { const t = list.find(x => x.title === n); return t && (() => pick({ lang, title: t.title, about: t.about })) }} />
        <ul className="rising">{list.slice(0, most).map(x => <li key={x.title}><div><button type="button" className="text" onClick={() => pick({ lang, title: x.title, about: x.about })}>{x.title}</button><small>{x.about}</small></div><div><b title={x.least ? tr('Tháng trước và năm trước chưa vào 1000 bài đọc nhiều nhất, nên app chỉ biết mức thấp nhất.') : undefined}>{x.least ? tr`hơn ${times(x.times)} lần` : tr`gấp ${times(x.times)} lần`}</b><small>{tr`${fmt(x.views)} lượt`}</small></div></li>)}</ul>
        {list.length > most && <div className="acts center"><button type="button" onClick={() => setAll(true)}><Icon n="down" />{tr`Xem cả ${list.length} chủ đề`}</button></div>}</>}</section></>
}
