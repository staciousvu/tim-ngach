import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { channelsOf, sortChannels, sortRows } from '../core/filters.ts'
import { catTerm } from '../core/categories.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { monthsAgo } from '../core/prefs.ts'
import type { Rise } from '../core/rising.ts'
import { greet, KINDS } from '../core/today.ts'
import type { Trend } from '../core/trends.ts'
import type { ForYouPrefs, ScanResult } from '../core/types.ts'
import { langIn, wikiLang } from '../core/wiki.ts'
import { suggestions } from '../core/words.ts'
import { CategoryPicker, catName } from './CategoryPicker.tsx'
import { ChannelCard, Channels, type ChannelView } from './Channels.tsx'
import { Go, SaveKey, useKeys } from './Keywords.tsx'
import { call, dateTime, Flag, fmt, Icon, type IconName, Link, useAi, useApp, Nation, New } from './lib.tsx'
import { type Fetch, FetchEnd, tell } from './More.tsx'
import { HomePicks } from './Picks.tsx'
import { QuickCard, Reel } from './Reel.tsx'
import { Results } from './Results.tsx'
import { SplitDialog } from './Split.tsx'
import { times } from './Topic.tsx'
import { FollowDigest } from './FollowBrief.tsx'
import { AskBar, type Board, JobsCard, newsLine, Resume, TopicCard, WeekCard } from './Today.tsx'
import { AskDialog, BulletinDialog, MeaningDialog, useSends } from './TodayAi.tsx'
import { TranslateTopics } from './Translate.tsx'
import { Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

type Part<T> = { data?: T; error?: string; busy: boolean }
type View = 'tong' | 'tukhoa' | 'video' | 'kenh'
const TITLE: Record<View, string> = { tong: 'Dành cho bạn', tukhoa: 'Từ khóa đang lên', video: 'Video đang nhiều view', kenh: 'Kênh mới nhiều view' }
const HOUR = 3_600_000, MAX = 4, REEL = 24
const KIND_ICON: Record<string, IconName> = { lichsu: 'lichsu', bian: 'mat', vuan: 'khien', vutru: 'hieuung', taichinh: 'doben', tamly: 'nguoi', congnghe: 'maytinh', kythuat: 'caidat', suckhoe: 'vui', dongvat: 'nang', kechuyen: 'huongdan', thethao: 'co' }
interface Reading { month: string; list: (Rise & { about: string })[] }
/** Hộp AI đang mở. */
type Open = { kind: 'hoi'; text: string } | { kind: 'diemtin' } | { kind: 'nghia'; text: string; about?: string }
export function ForYou({ on }: { on: boolean }) {
  const app = useApp(), [prefs, setPrefs] = useState<ForYouPrefs | null>(null), [view, setView] = useState<View>('tong'), [choosing, setChoosing] = useState(false), [adding, setAdding] = useState(false)
  const [trends, setTrends] = useState<Part<Trend[]>>({ busy: true }), [scan, setScan] = useState<Part<ScanResult>>({ busy: true }), [seq, setSeq] = useState(0)
  const [cv, setCv] = useState<ChannelView>({ f: {}, sort: ['totalViews', true] }), last = useRef<{ key: string; at: number } | null>(null), { months } = app.boot.prefs.fresh, turn = useRef(0), force = useRef(false)
  const keys = useKeys(on), [board, setBoard] = useState<Board | null>(null), [again, setAgain] = useState(0), [openAi, setOpenAi] = useState<Open | null>(null), [splitting, setSplitting] = useState(''), [news, setNews] = useState<{ video: ReadonlySet<string>; kenh: ReadonlySet<string>; tu: ReadonlySet<string> }>({ video: new Set(), kenh: new Set(), tu: new Set() }), [read, setRead] = useState<{ lang: string; data?: Reading; error?: string } | null>(null)
  const { name: who } = useAi(), sends = useSends(), picks = useRef<HTMLDivElement>(null), now = useRef(0), country = prefs?.country, tongue = wikiLang(country ?? ANY), renewBoard = () => setAgain(n => n + 1)
  // Phần của riêng người dùng: đọc lại mỗi khi quay về trang hay vừa làm xong việc gì đó.
  useEffect(() => { if (!on || !country || app.covered) return; const t = ++now.current; void app.run(() => call<Board>('today', country)).then(b => { if (b && t === now.current) setBoard(b) }) }, [on, country, app.changed, app.unseen, app.follows, app.covered, app.boot.prefs.aim, app.boot.prefs.lang, again])
  useEffect(() => { if (!on || !country || read?.lang === tongue && !read.error) return; let live = true; setRead({ lang: tongue }); void call<Reading>('wikiRising', tongue).then(data => { if (live) setRead({ lang: tongue, data }) }, e => { if (live) setRead({ lang: tongue, error: (e as Error).message }) }); return () => { live = false } }, [on, country, tongue])
  const look = (what: keyof typeof news, key: string, ids: string[], more = false) => void call<{ fresh: string[] }>('newHere', `${what}:${key}`, ids, more).then(r => { if (!more) setNews(n => ({ ...n, [what]: new Set(r.fresh) })) }, () => {})
  useEffect(() => { void app.run(async () => setPrefs(await call('forYouPrefs'))) }, [])
  /** Dữ liệu mẫu có chữ theo ngôn ngữ của app nên đổi ngôn ngữ thì phải đọc lại; số thật thì không. */
  const about = (p: ForYouPrefs) => JSON.stringify(p) + (app.boot.sample ? app.boot.prefs.lang : '')
  async function load(p: ForYouPrefs, fresh = false) {
    const t = ++turn.current, mine = () => t === turn.current, key = about(p), same = last.current?.key === key
    last.current = { key, at: Date.now() }
    const part = async <T,>(set: (f: (o: Part<T>) => Part<T>) => void, get: () => Promise<T>, done: (data: T) => void) => {
      set(o => ({ data: same ? o.data : undefined, busy: true }))
      try { const data = await get(); if (mine()) { set(() => ({ data, busy: false })); done(data) } }
      catch (e) { if (mine()) { set(o => ({ data: o.data, error: (e as Error).message, busy: false })); last.current = null } }
    }
    await Promise.all([part<Trend[]>(setTrends, async () => p.country === ANY ? [] : call('trends', p.country, fresh), l => look('tu', p.country, l.map(x => x.text))), part<ScanResult>(setScan, () => call('trending', p, fresh), d => { setSeq(s => s + 1); look('video', key, d.rows.map(r => r.video.id)); look('kenh', key, channelsOf(d.rows).map(c => c.channel.id)) })])
  }
  /** Thêm trang kết quả tiếp theo vào danh sách đang xem. Đổi nước hay thể loại giữa chừng thì bỏ kết quả này, nó vẫn nằm trong máy. */
  async function more(what: 'video' | 'kenh') {
    const t = turn.current, was = scan.data!; setAdding(true)
    await app.run(async () => {
      const data = await call<ScanResult>('trendingMore', prefs); if (t !== turn.current) return
      look('video', about(prefs!), data.rows.map(r => r.video.id), true); look('kenh', about(prefs!), channelsOf(data.rows).map(c => c.channel.id), true)
      setScan({ data, busy: false }); what === 'kenh' ? tell(app, channelsOf(was.rows).length, channelsOf(data.rows).length, data, what) : tell(app, was.rows.length, data.rows.length, data)
    })
    setAdding(false)
  }
  // Mở trang là có sẵn. Quay lại trang trong vòng một giờ thì giữ nguyên những gì đang xem.
  useEffect(() => { if (on && prefs && (force.current || last.current?.key !== about(prefs) || Date.now() - last.current.at > HOUR)) void load(prefs, force.current); force.current = false }, [on, prefs])
  const change = (p: ForYouPrefs) => { setPrefs(p); void app.run(() => call('setForYouPrefs', p)) }
  /** Bỏ chọn thể loại và lấy số mới. Chọn lại thể loại sau đó cũng lấy số mới, nên không mất cách cập nhật từng thể loại. */
  const renew = () => { if (prefs!.topics.length) { force.current = true; change({ ...prefs!, topics: [] }) } else void load(prefs!, true) }
  const open = (v: View) => { if (v === 'kenh') setCv({ f: { after: monthsAgo(months) }, sort: ['totalViews', true] }); setView(v); document.querySelector('main')?.scrollTo(0, 0) }

  const rows = useMemo(() => (scan.data?.rows ?? []).map(r => news.video.has(r.video.id) ? { ...r, fresh: true } : r), [scan.data, news.video]), top = useMemo(() => sortRows(rows, 'views').slice(0, REEL), [rows]), channels = useMemo(() => channelsOf(rows), [scan.data])
  const fresh = useMemo(() => sortChannels(channels.filter(c => c.channel.createdAt.slice(0, 10) >= monthsAgo(months)), 'totalViews'), [channels, months])
  const tags = useMemo(() => suggestions(rows).filter(s => s.from === 'the').slice(0, 60), [scan.data])
  if (!prefs) return null
  const fresher = board ? board.news.flatMap(f => f.rows).filter((r, i, l) => l.findIndex(x => x.video.id === r.video.id) === i).slice(0, REEL) : [], kind = KINDS.find(k => k.cats.length === prefs.topics.length && k.cats.every(c => prefs.topics.includes(c))), fresh24 = news.video.size ? ` ${tr`${news.video.size} video mới từ lần xem trước.`}` : ''
  const explain = (text: string, about?: string) => <button type="button" className="soft" aria-label={tr`Giải nghĩa ${text}`} title={tr('Nhờ AI giải nghĩa và gợi ý góc làm video')} onClick={() => setOpenAi({ kind: 'nghia', text, about })}><Icon n="ai" />{tr('Giải nghĩa')}</button>
  const names = prefs.topics.map(catName), every = !names.length, anywhere = prefs.country === ANY, place = countryName(prefs.country), busy = trends.busy || scan.busy
  const trendTable = (list: Trend[]) => <div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th className="r">{tr('Lượt tìm trên Google')}</th><th className="r">{tr('Bắt đầu lên')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
    <tbody>{list.map(t => <tr key={t.text}><td>{t.text}{t.news[0] && <span className="why">{t.news[0].title}{t.news[0].source && ` (${t.news[0].source})`}</span>}</td><td className="r strong">{t.traffic}</td><td className="r">{t.at ? dateTime(t.at) : ''}</td><td><div className="rowacts">{explain(t.text)}<Go text={t.text} country={prefs.country} /><SaveKey text={t.text} country={prefs.country} add={keys.add} isSaved={keys.isSaved} /></div></td></tr>)}</tbody></table></div>
  /** Bản gọn cho trang tổng: hai cột, mỗi từ một ô, để thấy video sớm hơn. */
  const hot = (list: Trend[]) => <ul className="hot">{list.map(t => <li key={t.text}><div><b title={t.text}>{news.tu.has(t.text) && <New />}{t.text}</b><p>{tr`${t.traffic} lượt tìm`}{t.at ? tr`, lên từ ${dateTime(t.at)}` : ''}</p></div><Go text={t.text} country={prefs.country} /><SaveKey text={t.text} country={prefs.country} add={keys.add} isSaved={keys.isSaved} />{explain(t.text)}</li>)}</ul>
  const bulletin = !!trends.data?.length && <button type="button" className="soft" title={who ? sends : undefined} onClick={() => setOpenAi({ kind: 'diemtin' })}><Icon n="ai" />{tr('Điểm tin')}</button>
  const part = (v: Exclude<View, 'tong'>, p: Part<unknown>, note: string, has: boolean, body: ReactNode, none: ReactNode) => <section className="part" aria-label={tr(TITLE[v])} aria-busy={p.busy}>
    <div className="part-head"><h2>{tr(TITLE[v])}</h2><p className="source-note">{note}</p>{v === 'tukhoa' && has && bulletin}{(has || (v === 'kenh' && channels.length > 0)) && <button className="soft" aria-label={tr`Xem tất cả: ${tr(TITLE[v])}`} onClick={() => open(v)}>{tr('Xem tất cả')}<Icon n="right" /></button>}</div>
    {p.error && <p className="warn">{p.error}</p>}{has ? body : p.busy ? <Waiting text={tr('Đang lấy dữ liệu…')} look={v === 'video' ? 'luoi' : v === 'kenh' ? 'kenh' : 'doi'} /> : !p.error && <div className="empty">{none}</div>}</section>
  const ytNote = `${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}${scan.data?.fetchedAt ? tr`, lấy lúc ${dateTime(scan.data.fetchedAt)}` : ''}.`
  const gNote = app.boot.sample ? tr('Số thật từ Google Trends, không phải từ YouTube.') : tr('Số từ Google Trends, không phải từ YouTube.')
  const fetch = (what: 'video' | 'kenh', note: string): Fetch => ({ what, more: !!scan.data?.more, busy: scan.busy, adding, run: () => void more(what), note }), pages = names.length > 1 ? tr('cho mỗi thể loại') : ''
  const missed = scan.data?.failed[0] && <p className="warn">{tr`Chưa lấy đủ: ${scan.data.failed[0].message}`}</p>
  return <>
    {view === 'tong' ? <header className="head hello"><div><h1>{greet(new Date().getHours())}{app.boot.prefs.me.name.trim() && `, ${app.boot.prefs.me.name.trim()}`}</h1><p>{board ? newsLine(board.news) : tr('Xu hướng mới, không cần tìm.')}</p></div><div className="acts">
        <button className="locate" popoverTarget="chon-xem" title={tr('Đổi nước, khoảng ngày và thể loại')} style={{ anchorName: '--xem' } as CSSProperties}>{anywhere ? <Icon n="nuoc" /> : <Flag c={prefs.country} />}<span>{[place, tr`${prefs.days} ngày`, every ? tr('mọi thể loại') : kind ? tr(kind.name) : names.length > 1 ? tr`${names[0]} và ${names.length - 1} thể loại nữa` : names[0]].join(', ')}</span><Icon n="down" /></button>
        <button title={tr('Trả lời vài câu để được gợi ý chủ đề')} onClick={app.spark}><Icon n="ytuong" />{tr('Chưa biết làm gì')}</button><button disabled={busy} title={every ? tr('Lấy số mới') : tr('Bỏ chọn thể loại và lấy số mới')} onClick={renew}><Icon n="refresh" />{busy ? tr('Đang lấy…') : tr('Làm mới')}</button></div></header>
      : <header className="head"><button className="back" onClick={() => open('tong')}><Icon n="back" />{tr('Quay lại')}</button><h1>{tr(TITLE[view])}</h1><p>{place}</p>{view === 'tukhoa' && <div className="acts">{bulletin}</div>}</header>}
    <div ref={picks} id="chon-xem" popover="auto" className="menu signs looks" role="dialog" aria-label={tr('Chọn nội dung muốn xem')}><label>{tr('Nước')}<select value={prefs.country} onChange={e => change({ ...prefs, country: e.target.value })}><option value={ANY}>{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select></label>
      <label>{tr('Đăng trong')}<select value={prefs.days} onChange={e => change({ ...prefs, days: +e.target.value })}><option value={7}>{tr('7 ngày')}</option><option value={30}>{tr('30 ngày')}</option></select></label>
      <button type="button" onClick={() => { picks.current?.hidePopover(); setChoosing(true) }}><Icon n="filter" /><span>{tr`Thể loại: ${every ? tr('Chưa chọn') : names.length > 2 ? tr`${names.slice(0, 2).join('; ')} và ${names.length - 2} thể loại nữa` : names.join('; ')}`}</span></button></div>
    {view === 'tong' && <><AskBar onAsk={text => setOpenAi({ kind: 'hoi', text })} />
      <TranslateTopics ids={prefs.topics} countries={[prefs.country]} onDone={() => void load(prefs)} />
      {board ? <><div className="newsgrid"><TopicCard key={prefs.country} board={board} country={prefs.country} on={on} saved={renewBoard} /><JobsCard key={board.week.find(d => d.today)?.day} board={board} /><WeekCard board={board} /></div><Resume board={board} /><FollowDigest b={board.told} />{prefs.country !== ANY && <HomePicks key={prefs.country} country={prefs.country} on={on && !app.covered} />}</> : <div className="newsgrid" aria-busy="true"><div className="tile" /><div className="tile" /><div className="tile" /></div>}
      {fresher.length > 0 && <section className="part" aria-label={tr('Mới ở ngách của bạn')}><div className="part-head"><h2>{tr('Mới ở ngách của bạn')}</h2><p className="source-note">{tr('Video bạn chưa xem, từ kênh theo dõi và ngách đã lưu.')}</p></div>
        <div className="chips">{board!.news.map(f => <button key={f.niche} type="button" title={tr('Mở trang này để xem hết')} onClick={() => f.niche ? app.openNiche(f.niche) : app.go('theodoi')}><Icon n={f.niche ? 'luu' : 'theodoi'} />{f.name || tr('Kênh theo dõi')} <b>{fmt(f.count)}</b></button>)}</div><Reel label={tr('Mới ở ngách của bạn')}>{fresher.map(r => <QuickCard key={r.video.id} r={r} rows={fresher} />)}</Reel></section>}
      <section className="part" aria-label={tr('Góc theo kiểu kênh')}><div className="part-head"><h2>{tr('Góc theo kiểu kênh')}</h2><p className="source-note">{tr('Bấm một kiểu là hàng video và kênh bên dưới đổi theo.')}</p></div><div className="chips kinds">{KINDS.map(k => <button key={k.id} type="button" aria-pressed={kind?.id === k.id} onClick={() => change({ ...prefs, topics: kind?.id === k.id ? [] : k.cats })}><Icon n={KIND_ICON[k.id]!} />{tr(k.name)}</button>)}</div>
        {kind && <div className="kind-words"><span>{tr('Từ khóa của góc này:')}</span>{kind.cats.map(c => catTerm(c, prefs.country)).map(t => <button key={t} type="button" title={tr('Đưa vào ô tìm')} onClick={() => app.fillSearch(t, prefs.country)}><Icon n="tim" />{t}</button>)}<button type="button" className="soft" title={tr('Nhờ AI chia góc này thành các ngách nhỏ')} onClick={() => setSplitting(tr(kind.name))}><Icon n="chianho" />{tr('Chia nhỏ')}</button></div>}</section>
      {part('video', scan, tr`Video trên 4 phút đăng trong ${prefs.days} ngày qua, ${every ? tr('thuộc mọi thể loại') : tr('theo thể loại bạn chọn')}. ${ytNote}${fresh24}`, top.length > 0,
        <Reel label={tr('Video đang nhiều view')}>{top.map(r => <QuickCard key={r.video.id} r={r} rows={top} />)}</Reel>, <p>{tr('Chưa có video nào. Chọn 30 ngày, đổi thể loại hoặc đổi nước.')}</p>)}
      {part('tukhoa', trends, gNote, !!trends.data?.length, hot(trends.data?.slice(0, 6) ?? []), <p>{anywhere ? tr('Google Trends chỉ có số theo từng nước. Chọn một nước để xem từ khóa.') : tr`Google Trends chưa có từ khóa nào cho ${place}.`}</p>)}
      <section className="part" aria-label={tr('Chủ đề đang được đọc nhiều')} aria-busy={!read?.data && !read?.error}><div className="part-head"><h2>{tr('Chủ đề đang được đọc nhiều')}</h2><p className="source-note">{tr`Số từ Wikipedia ${langIn(tongue)}, không phải từ YouTube. Bấm tên để xem chủ đề sống lâu không.`}</p><button className="soft" onClick={() => app.go('doben')}>{tr('Mở Độ bền chủ đề')}<Icon n="right" /></button></div>
        {read?.data?.list.length ? <ul className="hot reads">{read.data.list.slice(0, 6).map(x => <li key={x.title}><div><button type="button" className="text" title={x.title} onClick={() => app.topic(x.title)}>{x.title}</button><p title={x.about}>{tr`Gấp ${times(x.times)} lần tháng trước`}{x.about && `, ${x.about}`}</p></div>{explain(x.title, x.about)}</li>)}</ul> : read?.error ? <p className="warn">{read.error}</p> : read?.data ? <div className="empty"><p>{tr('Chưa có chủ đề nào tăng mạnh.')}</p></div> : <Waiting text={tr('Đang lấy dữ liệu…')} look="doi" />}</section>
      {part('kenh', scan, tr`Kênh tạo trong ${months} tháng qua, tìm thấy qua các video ${every ? tr('nhiều view') : tr('cùng thể loại')}.`, fresh.length > 0,
        <ul className="chcards">{fresh.slice(0, 6).map(c => <ChannelCard key={c.channel.id} c={c.channel} isNew={news.kenh.has(c.channel.id)} />)}</ul>, <p>{tr`Chưa thấy kênh nào tạo trong ${months} tháng qua. Bấm Xem tất cả để xem mọi kênh, hoặc chọn 30 ngày.`}</p>)}</>}
    {view === 'tukhoa' && <><p className="source-note outside"><b>{gNote}</b> {tr('Đây là từ được tìm trên Google nói chung, thường theo tin tức trong ngày.')}</p>
      {trends.data?.length ? trendTable(trends.data) : trends.busy ? <Waiting text={tr('Đang lấy dữ liệu…')} look="dong" /> : <p className="empty">{trends.error ?? tr('Chưa có từ khóa nào.')}</p>}
      <p className="after"><Link href={`https://trends.google.com/trending?geo=${prefs.country}`}>{tr('Xem danh sách đầy đủ trên Google Trends')}</Link></p>
      {tags.length > 0 && <section className="part"><div className="part-head"><h2>{tr('Thẻ của video đang nhiều view')}</h2><p className="source-note">{tr`${app.boot.sample ? tr('Chữ mẫu, không phải từ YouTube.') : tr('Chữ lấy từ thẻ video trên YouTube.')} Bấm để đưa vào ô tìm.`}</p></div><div className="chips">{tags.map(t => <button key={t.text} onClick={() => app.fillSearch(t.text, prefs.country)}>{t.text}</button>)}</div></section>}</>}
    {view === 'video' && <><p className="source-note">{every ? tr('Mọi thể loại') : tr`Thể loại: ${names.join('; ')}`}. {ytNote}</p>{missed}<Results key={seq} rows={rows} noCountry={!anywhere} gridFirst fetch={fetch('video', tr`Lấy trang kết quả tiếp theo từ YouTube${pages && ` ${pages}`}. Bộ lọc giữ nguyên.`)} /></>}
    {view === 'kenh' && <><p className="source-note">{tr`Đang lọc kênh tạo trong ${months} tháng qua. Bấm Bỏ lọc để xem mọi kênh. ${ytNote}`}</p>{missed}<Channels list={channels} view={cv} setView={setCv} fetch={fetch('kenh', '')} />{channels.length > 0 && <FetchEnd f={fetch('kenh', tr('Lấy thêm video nhiều view từ YouTube, rồi ghi thêm các kênh có trong đó. Bộ lọc giữ nguyên.'))} />}</>}
    {openAi?.kind === 'hoi' && <AskDialog text={openAi.text} country={prefs.country} onNext={text => setOpenAi({ kind: 'hoi', text })} onClose={() => setOpenAi(null)} saved={renewBoard} />}
    {openAi?.kind === 'diemtin' && <BulletinDialog country={prefs.country} place={place} onExplain={text => setOpenAi({ kind: 'nghia', text })} onClose={() => setOpenAi(null)} />}
    {openAi?.kind === 'nghia' && <MeaningDialog text={openAi.text} about={openAi.about} country={prefs.country} onClose={() => setOpenAi(null)} saved={renewBoard} />}
    {splitting && <SplitDialog text={splitting} country={prefs.country} opts={{ days: app.boot.prefs.scan.days, durations: app.boot.prefs.scan.durations, order: app.boot.prefs.scan.order }} result={null} onClose={() => setSplitting('')} />}
    {choosing && <CategoryPicker now={prefs.topics} max={MAX} none={tr`Chưa chọn thể loại nào, tối đa ${MAX}. Bấm Áp dụng để xem mọi thể loại.`} onClose={() => setChoosing(false)} onPick={topics => { setChoosing(false); force.current = true; change({ ...prefs, topics }) }} />}
  </>
}
