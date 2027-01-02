import { useEffect, useState } from 'react'
import { moveText } from '../core/hunt.ts'
import { type Hint, TOPICS_KEY } from '../core/landai.ts'
import { groupOf, type Land, type Picked, pickedFor, TONGUE_LANDS } from '../core/lands.ts'
import { type Hot, type Idea, leanSaid, marketRanks, marketText, type Own, ownLevel, type Seen, standing } from '../core/landstart.ts'
import type { Market } from '../core/market.ts'
import { ANY, countryName } from '../core/places.ts'
import { PAID } from '../core/prefs.ts'
import type { Query, ScanResult } from '../core/types.ts'
import { langIn, monthText, type Topic, wikiLang } from '../core/wiki.ts'
import { AskButton, AskState, useAsking } from './Asking.tsx'
import { Spark } from './Chart.tsx'
import { Duel, type Part } from './Duel.tsx'
import { topicKey } from './LandCard.tsx'
import { Atlas, type Dot, Shades } from './LandMap.tsx'
import { wearHat } from './landstore.ts'
import { call, date, Flag, Icon, useAi, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { DIR } from './Probe.tsx'
import { Blank } from './Split.tsx'
import { lang as tongue, locale, tr } from '../core/lang.ts'

type Last = { data: ScanResult; query: Query | null } | null
interface HotHere { month: string; list: Hot[]; google: string[] }
type Start = (x: string | Topic, settle?: boolean) => void
type Mode = 'suc' | 'mang' | 'ban'
// Nhớ từ lúc mở app, để rời trang rồi quay lại không phải đợi lần nữa.
const hots = new Map<string, HotHere>(), lines = new Map<string, Land | null>(), said = new Set<string>()
let markets: Record<string, Market> | null = null

/** Trang So nước lúc chưa gõ gì: bản đồ có số sẵn, chủ đề đáng so, các lần so gần đây, nước đã chốt và lần quét gần nhất. */
export function LandStart({ start, picked, often, last: fresh }: { start: Start; picked: Picked[]; often: string[]; last: Last }) {
  const app = useApp()
  // Vừa quét thì dùng ngay kết quả đó. Mới mở app, hoặc lần vừa rồi chỉ có một nước, thì lấy lần quét còn lưu trong máy.
  const wide = new Set(fresh?.data.rows.map(r => r.country)).size > 1, [stored, setStored] = useState<Last>(null), last = wide ? fresh : stored
  useEffect(() => { if (wide) return; let live = true; void call<Last>('landLast').then(l => { if (live) setStored(l) }, () => {}); return () => { live = false } }, [wide, app.changed])
  const codes = [...new Set(last?.data.rows.map(r => r.country) ?? [])].filter(c => c !== ANY), [pair, setPair] = useState<[string, string] | null>(null), two: [string, string] | null = codes.length > 1 ? pair && pair.every(c => codes.includes(c)) ? pair : [codes[0]!, codes[1]!] : null, word = last?.query?.terms[codes[0] ?? ''] ?? ''
  return <><Dawn start={start} often={often} picked={picked} /><Topics start={start} often={often} /><Recent start={start} often={often} picked={picked} />
    {picked.length > 0 && <section className="part" aria-label={tr('Nước bạn đã chốt')}><div className="part-head"><h2>{tr('Nước bạn đã chốt')}</h2></div><ul className="pickedlands">{picked.map(p => <li key={`${topicKey(p.topic)}`}><Flag c={p.country} /><div><b>{countryName(p.country)}</b><p>{p.topic.title}<small>{tr`${p.word}, chốt ngày ${date(new Date(p.at).toISOString())}`}{p.backup && `, ${tr`dự phòng ${countryName(p.backup)}`}`}</small></p></div><div className="rowacts"><button type="button" onClick={() => start(p.topic)}><Icon n="refresh" />{tr('Xem lại')}</button><Menu label={tr`Thao tác khác với ${p.topic.title}`} items={[...(p.niche ? [{ icon: 'luu' as const, text: tr('Mở ngách'), run: () => app.openNiche(p.niche) }] : []), { icon: 'tim', text: tr('Mở ở Tìm ngách'), run: () => app.fillSearch(p.word, p.country) }, { icon: 'del', text: tr('Bỏ chốt'), run: () => void app.run(async () => { const u = await call<number>('landDrop', p.topic); app.reload(true); app.undo(tr('Đã bỏ chốt. Ngách và ghi chú vẫn còn.'), u, tr('Đã chốt lại.'), () => app.reload(true)) }) }]} /></div></li>)}</ul></section>}
    {two && last && <Duel title={tr('Lần quét gần nhất')} note={tr('Nước là nơi tìm thấy video, không phải nơi ở của người xem.')} all={codes} pair={two} choose={(at, c) => setPair(at ? [two[0], c] : [c, two[1]])} parts={codes.map((c): Part => ({ country: c, word: last.query?.terms[c] ?? '', rows: last.data.rows.filter(r => r.country === c), query: last.query, at: last.data.fetchedAt ?? Date.now() }))}>{word && <button type="button" onClick={() => start(word)}><Icon n="nuoc" />{tr`So các nước cho "${word}"`}</button>}</Duel>}</>
}

/** Nước này dính tới bạn ra sao, viết thành chữ. */
const ownText = (o: Own | undefined) => !o ? tr('Bạn chưa làm gì ở nước này') : [o.settled.length > 0 && tr`Đã chốt cho ${o.settled.slice(0, 2).join(', ')}`, o.often && tr('Nước bạn hay quét'), o.niches > 0 && tr`${o.niches} ngách của bạn ở đây`, o.scanned && !o.often && !o.niches && tr('Bạn từng quét nước này')].filter(Boolean).join('. ')
/** Bản đồ tô sẵn theo sức mua, người dùng mạng hoặc nước của bạn. Bấm một nước thì thẻ bên cạnh cho biết ở đó đang đọc chuyện gì. */
function Dawn({ start, often, picked }: { start: Start; often: string[]; picked: Picked[] }) {
  const app = useApp(), cat = app.boot.prefs.cat, [m, setM] = useState(markets), [error, setError] = useState(''), [n, again] = useState(0), [mine, setMine] = useState<{ own: Record<string, Own>; home: string } | null>(null), [chosen, choose] = useState(''), [mode, setMode] = useState<Mode>(() => (['suc', 'mang', 'ban'] as const).find(k => k === localStorage.landmode) ?? 'suc')
  useEffect(() => { let live = true; setError(''); if (!markets) void call<Record<string, Market>>('landMarkets').then(x => { markets = x; if (live) setM(x) }, e => { if (live) setError((e as Error).message) }); return () => { live = false } }, [n])
  useEffect(() => { let live = true; void call<{ own: Record<string, Own>; home: string }>('landOwn').then(x => { if (live) setMine(x) }, () => { if (live) setMine({ own: {}, home: '' }) }); return () => { live = false } }, [app.changed, picked])
  const own = mine?.own ?? {}, home = mine ? mine.home || (tongue() === 'vi' ? 'VN' : 'US') : '', country = chosen || home, lang = country && wikiLang(country), rank = marketRanks(m ?? {}), level = (c: string) => mode === 'ban' ? ownLevel(own[c]) || undefined : rank[mode][c] || undefined, show = (k: Mode) => { localStorage.landmode = k; setMode(k) }
  // Thẻ của nước đang xem. Lướt qua nhiều nước thì đợi dừng lại mới đọc.
  const [, drawn] = useState(0), [bad, setBad] = useState(''), hot = hots.get(country)
  useEffect(() => { setBad(''); if (!country || hots.has(country)) return; let live = true; const t = setTimeout(() => void call<HotHere>('landHot', country).then(h => { hots.set(country, h); if (live) drawn(k => k + 1) }, e => { if (live) setBad((e as Error).message) }), country === home ? 0 : 400); return () => { live = false; clearTimeout(t) } }, [country, n])
  const top = hots.get(home)?.list[0]; useEffect(() => { if (cat && country) wearHat(country) }, [cat, country])
  useEffect(() => { if (!cat || !top || said.has(home)) return; const t = setTimeout(() => { said.add(home); app.mew(tr`Ở ${countryName(home)}, "${top.name}" đang được đọc gấp ${top.times.toLocaleString(locale())} lần. So thử không?`) }, 1200); return () => clearTimeout(t) }, [cat, home, !top])
  const codes = [...new Set([home, country, ...TONGUE_LANDS.flatMap(g => { const l = groupOf(g.lang, [home, ...often]); return g.lang === lang ? l : l.slice(0, 1) }), ...(mode === 'ban' ? Object.keys(own) : [])])].filter(Boolean), text = (c: string) => mode === 'ban' ? ownText(own[c]) : marketText(m?.[c])[mode] || (m || error ? tr('Chưa có số') : tr('Đang lấy số…'))
  const pins = codes.map((code): Dot => ({ code, level: level(code), what: text(code), on: code === country, none: mode === 'ban' ? !own[code] : !!m && !level(code), settled: !!own[code]?.settled.length, perch: cat && top && code === home ? `nuoc:dau:${home}` : undefined, run: () => choose(code) }))
  const place = standing(m ?? {}, country), nums = marketText(m?.[country]), rows: [string, string, [number, number] | null][] = [[tr('Thu nhập bình quân'), nums.money, place.suc], [tr('Người dùng mạng'), nums.people, place.mang]]
  return <div className="dawn"><div><div className="tabs" role="group" aria-label={tr('Tô màu theo')}>{([['suc', tr('Sức mua')], ['mang', tr('Người dùng mạng')], ['ban', tr('Của bạn')]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => show(k)}>{t}</button>)}</div>
      <Atlas pins={pins} shade={level} lit={c => c === country}>{mode === 'ban' ? <><span>{tr('Của bạn')}</span>{([[5, tr('Đã chốt')], [4, tr('Hay quét')], [3, tr('Có ngách')], [2, tr('Từng quét')]] as const).map(([k, t]) => <span key={k} className="hue"><i data-level={k} />{t}</span>)}</> : mode === 'suc' ? <Shades name={tr('Sức mua')} low={tr('thấp')} high={tr('cao')} /> : <Shades name={tr('Người dùng mạng')} low={tr('ít')} high={tr('nhiều')} />}<small>{mode === 'ban' ? tr('Lấy từ nước đã chốt, nước hay quét, ngách đã lưu và các lần quét trong máy.') : mode === 'suc' ? tr('Thu nhập bình quân một người. Nước thu nhập cao thì nhà quảng cáo thường trả nhiều hơn.') : tr('Số người dùng internet của từng nước.')}</small></Atlas></div>
    {country && <aside className="landlook" aria-label={tr`Đang xem ${countryName(country)}`}><header><Flag c={country} /><div><h2>{countryName(country)}</h2>{own[country] && <p className="muted">{ownText(own[country])}</p>}</div></header>
      {error ? <p className="warn" role="alert">{error}<button type="button" onClick={() => again(k => k + 1)}><Icon n="refresh" />{tr('Thử lại')}</button></p> : <dl>{rows.map(([name, text, at]) => <div key={name}><dt>{name}</dt><dd>{text || (m ? tr('Chưa có số') : <span className="muted" role="status"><i className="spin" aria-hidden="true" /> {tr('Đang lấy số…')}</span>)}{at && <small>{tr`Đứng thứ ${at[0]} trong ${at[1]} nước`}</small>}</dd></div>)}</dl>}
      <section aria-label={tr('Đang được đọc nhiều lên ở đây')}><h3>{tr('Đang được đọc nhiều lên ở đây')}</h3>
        {hot ? hot.list.length ? <ul>{hot.list.map(h => <li key={h.name}><div><b>{h.name}</b><p>{h.about}</p><small><Icon n="up" />{h.least ? tr`Ít nhất gấp ${h.times.toLocaleString(locale())} lần` : tr`Gấp ${h.times.toLocaleString(locale())} lần`}</small></div><button type="button" title={tr`So các nước cho "${h.name}"`} onClick={() => start(h.topic)}><Icon n="nuoc" />{tr('So')}</button></li>)}</ul> : <p className="muted">{tr('Tháng này ở đây chưa có chuyện nào vừa lên vừa kể được lâu.')}</p>
          : bad ? <p className="warn" role="alert">{bad}<button type="button" onClick={() => again(k => k + 1)}><Icon n="refresh" />{tr('Thử lại')}</button></p> : <p className="muted" role="status"><i className="spin" aria-hidden="true" /> {tr`Đang đọc Wikipedia ${langIn(lang)}…`}</p>}
        {hot && <p className="source-note">{groupOf(lang, []).length > 1 ? tr`Wikipedia ${langIn(lang)}, ${monthText(hot.month)}. Các nước nói ${langIn(lang)} dùng chung danh sách này.` : tr`Wikipedia ${langIn(lang)}, ${monthText(hot.month)}.`}</p>}</section>
      {!!hot?.google.length && <section aria-label={tr('Google hôm nay')}><h3>{tr('Google hôm nay')}</h3><p>{hot.google.join(', ')}</p><button type="button" className="text" onClick={() => { localStorage.hunt = country; app.go('tukhoa') }}><Icon n="tukhoa" />{tr('Xem từ khóa nước này')}</button></section>}</aside>}</div>
}

// Mỗi lần mở app chỉ tự hỏi một lần cho mỗi ngày, hỏng thì để người dùng bấm lại.
const tried = new Set<string>()
/** Chủ đề đáng so hôm nay. AI miễn phí thì tự chọn khi vào trang. Chưa có AI, hay AI tính tiền, thì app chọn từ các bài đang lên. */
function Topics({ start, often }: { start: Start; often: string[] }) {
  const app = useApp(), { who, name } = useAi(), day = `${new Date().toDateString()}|${tongue()}`, a = useAsking<{ again: boolean }, (Hint | Idea)[]>(`nuoc:chude:${day}`, { memo: 'nuoc-chude', long: 1700, key: TOPICS_KEY, cmd: 'landTopics', args: q => [q.again] })
  const [own, setOwn] = useState<Idea[] | null>(null), [error, setError] = useState(''), [n, again] = useState(0), [known, setKnown] = useState<Idea[] | null | undefined>(undefined), [, drawn] = useState(0)
  useEffect(() => { let live = true; setError(''); void call<Idea[]>('landIdeas').then(l => { if (live) setOwn(l) }, e => { if (live) setError((e as Error).message) }); return () => { live = false } }, [n])
  useEffect(() => { let live = true; void call<Idea[] | null>('landTopics', 'nho').then(l => { if (live) setKnown(l) }, () => { if (live) setKnown(null) }); return () => { live = false } }, [day])
  // App đọc các bài đang lên trước, rồi mới nhờ AI, vì AI chọn từ chính danh sách đó.
  const run = (fresh = false) => void a.ask({ again: fresh }); useEffect(() => { if (!who || PAID[who] || known !== null || !own || a.busy || a.got || tried.has(day)) return; tried.add(day); run() }, [who, known, !own, day])
  const chosen = a.shown?.length ? a.shown : known?.length ? known : null, list: (Hint | Idea)[] | null = chosen ?? own, ready = (x: Hint | Idea): x is Idea => 'topic' in x, want = a.busy ? '' : (list ?? []).filter(ready).map(i => i.en).filter(Boolean).join('|')
  useEffect(() => { let live = true; void (async () => { for (const title of want.split('|').filter(Boolean)) { if (!live) return; if (lines.has(title)) continue; try { lines.set(title, await call<Land | null>('land', { lang: 'en', title, about: '' })) } catch { return } if (live) drawn(k => k + 1) } })(); return () => { live = false } }, [want])
  const body = (i: Hint | Idea, at: number) => { const line = ready(i) ? lines.get(i.en) : null, typing = a.busy && at === list!.length - 1; return <><b>{i.name}</b><span className={typing ? 'typing' : undefined}>{i.why || ready(i) && i.about}</span>
    {ready(i) && !a.busy && <span className="rises">{line ? <><Spark values={line.sig.spark} /><span className="move" data-dir={line.sig.dir}><Icon n={DIR[line.sig.dir]} />{moveText(line.sig)}</span></> : line === undefined && i.en && <span className="muted">{tr('Đang đọc số…')}</span>}</span>}
    {i.lands.length > 0 && <small>{i.why ? tr('Nên xem trước:') : tr('Đang lên ở:')}{i.lands.map(l => { const c = groupOf(l, often)[0]; return c && <span key={l}><Flag c={c} />{countryName(c)}</span> })}</small>}</> }
  return <section className="part" aria-label={tr('Chủ đề đáng so hôm nay')} aria-busy={a.busy}><div className="part-head"><h2>{tr('Chủ đề đáng so hôm nay')}</h2><p className="source-note">{chosen ? app.boot.prefs.me.about ? tr`${name ?? 'AI'} chọn theo phần Về bạn và các bài đang lên trên Wikipedia. Nước nên xem trước là AI đoán.` : tr`${name ?? 'AI'} chọn từ các bài đang lên trên Wikipedia. Nước nên xem trước là AI đoán.` : tr('App chọn từ các bài đang được đọc nhiều lên trên Wikipedia.')}</p><AskButton text={chosen && name ? tr('6 chủ đề khác') : tr('Nhờ AI chọn')} off={a.busy || !own && !error} sends={tr('Gửi các bài đang lên trên Wikipedia, phần Về bạn, tên ngách nếu bạn cho đọc, và các chủ đề đã gợi ý. Không gửi số liệu YouTube.')} run={() => run(!!chosen)} /></div>
    {(a.busy || a.error) && <AskState a={a} sent={tr('Đã gửi các bài đang lên và phần Về bạn')} now={(a.part?.length ?? 0) >= 6 ? tr('Đang tìm số cho từng chủ đề…') : tr`Đang viết chủ đề thứ ${Math.max(1, a.part?.length ?? 1)}…`} />}
    {list ? list.length ? <ul className="landideas">{list.map((i, at) => <li key={`${at}|${i.name}`}>{ready(i) && !a.busy ? <button type="button" title={tr`So các nước cho "${i.name}"`} onClick={() => start(i.topic)}>{body(i, at)}</button> : <div>{body(i, at)}</div>}</li>)}</ul> : <p className="muted">{tr('Hôm nay chưa có chủ đề nào vừa kể được lâu vừa có ở nhiều nước. Gõ chủ đề của bạn ở trên.')}</p>
      : error ? <p className="warn" role="alert">{error}<button type="button" onClick={() => again(n + 1)}><Icon n="refresh" />{tr('Thử lại')}</button></p> : <Blank n={3} />}
    {chosen && !a.busy && !app.boot.prefs.me.about && <button type="button" className="text" onClick={() => app.go('caidat', 'veban')}><Icon n="sua" />{tr('Điền Về bạn để AI chọn sát kênh hơn')}</button>}</section>
}

const FEW = 4
/** Các chủ đề đã đem so mà chưa chốt nước. */
function Recent({ start, often, picked }: { start: Start; often: string[]; picked: Picked[] }) {
  const app = useApp(), [l, setL] = useState<Seen[]>([]), [all, setAll] = useState(false), read = () => void call<Seen[]>('landSeen').then(setL, () => {}), open = l.filter(s => !pickedFor(picked, s.topic).length); useEffect(read, [app.changed])
  if (!open.length) return null
  return <section className="part" aria-label={tr('Bạn so gần đây')}><div className="part-head"><h2>{tr('Bạn so gần đây')}</h2></div><ul className="seenlands">{open.slice(0, all ? undefined : FEW).map(s => { const c = s.langs[0] && groupOf(s.langs[0], often)[0]; return <li key={topicKey(s.topic)}>{c ? <Flag c={c} /> : <Icon n="nuoc" />}<div><b>{s.topic.title}</b><p>{leanSaid(s, often, Date.now())}</p></div>
    <div className="rowacts"><button type="button" onClick={() => start(s.topic)}><Icon n="refresh" />{tr('Xem lại')}</button><button type="button" title={tr('Mở lại chủ đề này rồi chốt nước')} onClick={() => start(s.topic, true)}><Icon n="co" />{tr('Chốt nước')}</button><Menu label={tr`Thao tác khác với ${s.topic.title}`} items={[{ icon: 'doben', text: tr('Xem độ bền chủ đề'), run: () => app.topic(s.topic.title) }, { icon: 'del', text: tr('Bỏ khỏi danh sách'), run: () => void app.run(async () => { const u = await call<number>('landForget', s.topic); read(); app.undo(tr`Đã bỏ "${s.topic.title}" khỏi danh sách.`, u, tr('Đã hoàn tác.'), read) }) }]} /></div></li> })}</ul>
    {open.length > FEW && <button type="button" className="text" onClick={() => setAll(!all)}><Icon n={all ? 'up' : 'down'} />{all ? tr('Thu gọn') : tr`Xem cả ${open.length} chủ đề`}</button>}</section>
}
