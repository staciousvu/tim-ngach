import { useEffect, useMemo, useRef, useState } from 'react'
import { type Held, lasting, moveText } from '../core/hunt.ts'
import { bestLand, groupName, groupOf, HELLO, type Land, levels, type Picked, pickedFor, room } from '../core/lands.ts'
import { type Deep, landKey, type Overview } from '../core/landai.ts'
import { ANY, countryName } from '../core/places.ts'
import { PAID } from '../core/prefs.ts'
import type { Idea, Niche, Query, ScanResult, Step } from '../core/types.ts'
import { langIn, type Topic, wikiLang } from '../core/wiki.ts'
import { AskButton, AskState, useAsking } from './Asking.tsx'
import { Doing } from './Doing.tsx'
import { Duel, type Part } from './Duel.tsx'
import { HintInput } from './Hints.tsx'
import { LandCard, topicKey } from './LandCard.tsx'
import { LandMap, LandRank } from './LandMap.tsx'
import { LandPick } from './LandPick.tsx'
import { clearLands, lookUp, openLand, resume, suggestLand, switchTopic, useLandState, wearHat } from './landstore.ts'
import { call, callLive, date, Flag, Icon, useAi, useApp } from './lib.tsx'
import { type Action, Menu } from './Menu.tsx'
import { Blank } from './Split.tsx'
import { stepText } from './Waiting.tsx'
import { lang as tongue, tr } from '../core/lang.ts'

type Last = { data: ScanResult; query: Query | null } | null
const greeted = new Set<string>() // mèo chỉ dạy mỗi câu chào một lần mỗi lần mở app
const plain = (title: string) => title.replace(/\s*[(（].*$/, '')
/** Vì sao mèo chọn nước này, nói được cả khi chưa có AI. */
const because = (l: Land) => [moveText(l.sig), l.sig.label].map(t => t.replace(/^./, c => c.toLowerCase())).join(', ')

/** Những chủ đề đã có trong app: ngách, rổ và ý tưởng. */
function useStock() {
  const app = useApp(), [l, setL] = useState<Action[]>([])
  useEffect(() => { let live = true; void Promise.all([call<Niche[]>('niches'), call<Held[]>('basket'), call<Idea[]>('ideas')]).then(([n, b, i]) => { if (!live) return; const seen = new Set<string>(), put = (icon: Action['icon'], note: string, texts: string[]) => texts.flatMap((text): Action[] => { const t = text.trim(), k = t.toLowerCase(); if (!t || t.length > 60 || seen.has(k)) return []; seen.add(k); return [{ icon, text: t, note, run: () => void lookUp(t, app.boot.prefs.scan.countries) }] }).slice(0, 6); setL([...put('ro', tr('Rổ'), b.map(x => x.text)), ...put('luu', tr('Ngách'), n.map(x => Object.values(x.query?.terms ?? {})[0] || x.name)), ...put('ytuong', tr('Ý tưởng'), i.map(x => x.title))]) }, () => {}); return () => { live = false } }, [app.changed])
  return l
}
/** Trang So nước: có một chủ đề, xem nên làm ở nước nào. */
export function Lands({ result, target }: { result: Last; target: { text: string; seq: number } | null }) {
  const app = useApp(), s = useLandState(), often = useMemo(() => app.boot.prefs.scan.countries.filter(c => c !== ANY), [app.boot.prefs.scan.countries]), [text, setText] = useState(s.text), box = useRef<HTMLInputElement>(null), stock = useStock(), [picked, setPicked] = useState<Picked[]>([])
  const readPicked = () => void call<Picked[]>('landPicked').then(setPicked, () => {})
  useEffect(readPicked, [app.changed]); useEffect(() => { if (target && target.seq !== done) { done = target.seq; setText(target.text); void lookUp(target.text, often) } }, [target]); useEffect(() => { if (s.text) setText(s.text) }, [s.text]); useEffect(() => () => wearHat(''), [])
  const start = (x: string | Topic) => { setText(typeof x === 'string' ? x : x.title); void lookUp(x, often) }
  return <><header className="head"><h1>{tr('So nước')}</h1><p>{tr('Có một chủ đề, xem nên làm ở nước nào và vì sao.')}</p>{s.topic && <div className="acts"><button type="button" onClick={() => { clearLands(); setText('') }}><Icon n="left" />{tr('Chủ đề khác')}</button></div>}</header>
    <form className="seekland" onSubmit={e => { e.preventDefault(); if (text.trim()) start(text.trim()) }}><HintInput label={tr('Chủ đề')} value={text} onChange={setText} country={tongue() === 'vi' ? 'VN' : 'US'} box={box} placeholder={tr('Ví dụ: Ai Cập cổ đại')} /><button className="primary" disabled={!text.trim() || s.doing === 'tim'}><Icon n="nuoc" />{tr('So các nước')}</button>{stock.length > 0 && <Menu label={tr('Lấy từ có sẵn')} icon="save" items={stock} />}</form>
    {s.error && <p className="warn" role="alert">{s.error}<button type="button" onClick={() => void resume(often)}><Icon n="refresh" />{s.list.length ? tr('Đọc tiếp') : tr('Thử lại')}</button></p>}
    {s.topic && s.country ? <Compared s={s} often={often} picked={picked} reread={readPicked} /> : s.doing ? <Blank n={3} two /> : <Begin start={start} picked={picked} last={result} />}</>
}
let done = 0 // lời gọi từ trang khác đã nhận, để quay lại trang không tìm lại từ đầu

/** Chưa có chủ đề: gợi ý chủ đề đáng so, nước đã chốt và lần quét gần nhất. */
function Begin({ start, picked, last: fresh }: { start(x: string | Topic): void; picked: Picked[]; last: Last }) {
  const app = useApp(), [ideas, setIdeas] = useState<{ topic: Topic; langs: number; times: number }[] | null>(null), [error, setError] = useState(''), [n, again] = useState(0)
  useEffect(() => { let live = true; setError(''); void call<{ topic: Topic; langs: number; times: number }[]>('landIdeas').then(l => { if (live) setIdeas(l) }, e => { if (live) setError((e as Error).message) }); return () => { live = false } }, [n])
  // Vừa quét thì dùng ngay kết quả đó. Mới mở app, hoặc lần vừa rồi chỉ có một nước, thì lấy lần quét còn lưu trong máy.
  const wide = new Set(fresh?.data.rows.map(r => r.country)).size > 1, [stored, setStored] = useState<Last>(null), last = wide ? fresh : stored
  useEffect(() => { if (wide) return; let live = true; void call<Last>('landLast').then(l => { if (live) setStored(l) }, () => {}); return () => { live = false } }, [wide, app.changed])
  const codes = [...new Set(last?.data.rows.map(r => r.country) ?? [])].filter(c => c !== ANY), [pair, setPair] = useState<[string, string] | null>(null), two: [string, string] | null = codes.length > 1 ? pair && pair.every(c => codes.includes(c)) ? pair : [codes[0]!, codes[1]!] : null, word = last?.query?.terms[codes[0] ?? ''] ?? ''
  return <><section className="part" aria-label={tr('Chủ đề đáng so hôm nay')}><div className="part-head"><h2>{tr('Chủ đề đáng so hôm nay')}</h2></div>
      {error ? <p className="warn" role="alert">{error}<button type="button" onClick={() => again(n + 1)}><Icon n="refresh" />{tr('Thử lại')}</button></p> : !ideas ? <Blank n={4} /> : ideas.length ? <ul className="landideas">{ideas.map(i => <li key={i.topic.title}><button type="button" onClick={() => start(i.topic)}><b>{i.topic.title}</b><span>{i.topic.about}</span><small><Icon n="up" />{tr('Đang được đọc nhiều lên')}</small><small><Icon n="nuoc" />{tr`Có bài ở ${i.langs} thứ tiếng`}</small></button></li>)}</ul> : <p className="muted">{tr('Hôm nay chưa có chủ đề nào vừa kể được lâu vừa có ở nhiều nước. Gõ chủ đề của bạn ở trên.')}</p>}</section>
    {picked.length > 0 && <section className="part" aria-label={tr('Nước bạn đã chốt')}><div className="part-head"><h2>{tr('Nước bạn đã chốt')}</h2></div><ul className="pickedlands">{picked.map(p => <li key={`${topicKey(p.topic)}`}><Flag c={p.country} /><div><b>{countryName(p.country)}</b><p>{p.topic.title}<small>{tr`${p.word}, chốt ngày ${date(new Date(p.at).toISOString())}`}{p.backup && `, ${tr`dự phòng ${countryName(p.backup)}`}`}</small></p></div><div className="rowacts"><button type="button" onClick={() => start(p.topic)}><Icon n="refresh" />{tr('Xem lại')}</button><Menu label={tr`Thao tác khác với ${p.topic.title}`} items={[...(p.niche ? [{ icon: 'luu' as const, text: tr('Mở ngách'), run: () => app.openNiche(p.niche) }] : []), { icon: 'tim', text: tr('Mở ở Tìm ngách'), run: () => app.fillSearch(p.word, p.country) }, { icon: 'del', text: tr('Bỏ chốt'), run: () => void app.run(async () => { const u = await call<number>('landDrop', p.topic); app.reload(true); app.undo(tr('Đã bỏ chốt. Ngách và ghi chú vẫn còn.'), u, tr('Đã chốt lại.'), () => app.reload(true)) }) }]} /></div></li>)}</ul></section>}
    {two && last && <Duel title={tr('Lần quét gần nhất')} note={tr('Nước là nơi tìm thấy video, không phải nơi ở của người xem.')} all={codes} pair={two} choose={(at, c) => setPair(at ? [two[0], c] : [c, two[1]])} parts={codes.map((c): Part => ({ country: c, word: last.query?.terms[c] ?? '', rows: last.data.rows.filter(r => r.country === c), query: last.query, at: last.data.fetchedAt ?? Date.now() }))}>{word && <button type="button" onClick={() => start(word)}><Icon n="nuoc" />{tr`So các nước cho "${word}"`}</button>}</Duel>}</>
}

interface Q { topic: Topic; again?: boolean }
/** Đã có chủ đề: bản đồ và bảng xếp nước bên trái, thẻ quyết định bên phải, video của hai nước ở dưới. */
function Compared({ s, often, picked, reread }: { s: ReturnType<typeof useLandState>; often: string[]; picked: Picked[]; reread(): void }) {
  const app = useApp(), { who, name } = useAi(), topic = s.topic!, id = topicKey(topic), here = pickedFor(picked, topic)[0], lands = Object.values(s.lands).filter(l => l !== null), level = levels(lands), cat = app.boot.prefs.cat, under = useRef<HTMLDivElement>(null)
  const a = useAsking<Q, Overview>(`nuoc:chon:${tongue()}:${id}`, { memo: 'nuoc-chon', long: 1400, key: q => landKey('chon', { topic: topicKey(q.topic) }), cmd: 'landAsk', args: q => ['chon', q.topic, '', '', q.again === true] }), [known, setKnown] = useState<{ id: string; o: Overview | null } | null>(null), over = a.shown ?? (known?.id === id ? known.o : null), own = !!who && !PAID[who], read = !s.doing && !s.error && lands.length > 0
  useEffect(() => { if (!read || a.busy || a.got) return; let live = true; void call<Overview | null>('landAsk', 'chon', topic, '', '', 'nho').then(o => { if (!live) return; setKnown({ id, o }); if (!o && own) void a.ask({ topic }) }, () => {}); return () => { live = false } }, [id, read, own])
  const word = (lang: string) => ({ text: s.words[lang] ?? over?.words[lang]?.text ?? plain(s.list.find(t => t.lang === lang)?.title ?? topic.title), vi: s.words[lang] === undefined ? over?.words[lang]?.vi ?? '' : '' }), home = (lang: string) => groupOf(lang, often)[0]!
  const ruled = read ? bestLand(lands) : null, picks = over?.picks ?? [], best = !read || a.busy ? '' : picks[0] ? home(picks[0].lang) : ruled ? home(ruled.lang) : '', order = [...new Set([...picks.map(p => p.lang), ...[...lands].sort((x, y) => (y.share ?? 0) - (x.share ?? 0)).map(l => l.lang)])].map(home), spare = (not: string) => (here && here.country === not ? here.backup : '') || order.find(c => wikiLang(c) !== wikiLang(not)) || ''
  const first = here ? here.country : best, wait = own && read && !a.error && !over || a.busy; useEffect(() => { if (read && !wait && first) suggestLand(first, wikiLang(first)) }, [read, wait, first])
  // Hai cột video: cột trái theo nước đang xem, cột phải là nước đứng sau, hoặc nước người dùng tự chọn.
  const [other, setOther] = useState(''), right = other && other !== s.country ? other : spare(s.country) || groupOf(s.lang, often).find(c => c !== s.country) || (s.country === 'US' ? 'GB' : 'US'), [parts, setParts] = useState<Part[]>([]), [step, setStep] = useState<Step | undefined>(undefined), [busy, setBusy] = useState(false), [choosing, setChoosing] = useState<{ deep: Deep | null } | null>(null)
  const ask = [s.country, right].map(country => ({ country, word: word(wikiLang(country)).text.trim() })), seek = JSON.stringify(ask), load = (x = ask) => call<(Omit<Part, 'word'>)[]>('landRows', x).then(l => setParts(l.map((p, i) => ({ ...p, word: x[i]!.word }))), () => {})
  useEffect(() => { const t = setTimeout(() => void load(), 200); return () => clearTimeout(t) }, [seek, app.changed, app.queue]); useEffect(() => { setOther('') }, [id])
  const scan = async (codes: string[]) => { const q: Query = { terms: Object.fromEntries(codes.map(c => [c, word(wikiLang(c)).text.trim()])), days: 30, durations: ['medium', 'long'], order: 'viewCount' }; setBusy(true); setStep(undefined); await app.run(() => callLive<ScanResult, Step>(`quet:${JSON.stringify(q)}`, setStep, 'scan', q)); setBusy(false); await load(); app.reload() }
  const open = (country: string, lang: string) => openLand(country, lang), mine = parts.find(p => p.country === s.country), seen = mine?.at != null ? room(mine.rows, s.country, Date.now()) ?? { all: 0, small: [], young: [] } : null
  useEffect(() => { if (!cat) return; wearHat(s.country); if (s.doing || greeted.has(s.lang) || s.lang === tongue()) return; const t = setTimeout(() => { greeted.add(s.lang); app.mew(tr`Ở ${countryName(s.country)} người ta chào "${HELLO[s.lang]!}".`) }, 1500); return () => clearTimeout(t) }, [s.country, !s.doing, cat])
  const at = Object.keys(s.lands).length
  return <><div className="nowland"><p>{tr('Đang so')} <b>{topic.title}</b>{topic.about && <span className="muted">, {topic.about}</span>}</p>{s.found.length > 1 && <Menu label={tr('Ý tôi là chủ đề khác')} icon="doi" items={s.found.filter(t => topicKey(t) !== id).map(t => ({ icon: 'nuoc' as const, text: t.title, note: t.about.slice(0, 60), run: () => void switchTopic(t, often) }))} />}</div>
    {s.doing === 'doc' && <Doing done={[]} now={s.list[at] ? tr`Đang đọc số nhiều năm của Wikipedia ${langIn(s.list[at].lang)}…` : tr('Đang tìm các thứ tiếng có bài…')} at={at} total={s.list.length || 12} since={since(id)} />}
    {read && <section className="landbest" aria-label={tr('Nên xem trước')}>{a.busy || a.error ? <AskState a={a} sent={tr`Đã gửi số của ${lands.length} thứ tiếng`} now={Object.keys(a.part?.words ?? {}).length ? tr('Đang viết cách gọi bản xứ…') : tr('Đang chọn nước đáng làm…')} /> : null}
      {picks.length > 0 ? <ol>{picks.map(p => <li key={p.lang}><button type="button" aria-pressed={p.lang === s.lang} onClick={() => open(home(p.lang), p.lang)}><Flag c={home(p.lang)} /><span><b>{groupName(p.lang)}</b><small className={a.busy ? 'typing' : undefined}>{p.why}</small></span></button></li>)}</ol>
        : ruled ? <p><Icon n="check" />{cat ? tr`Mèo chọn ${groupName(ruled.lang)}: ${because(ruled)}.` : tr`Đáng xem nhất là ${groupName(ruled.lang)}: ${because(ruled)}.`}</p> : !a.busy && <p><Icon n="info" />{tr('Chưa nước nào vừa giữ được người quan tâm vừa không đi xuống. Cân nhắc đổi chủ đề hoặc thu hẹp lại.')}</p>}
      {!a.busy && !picks.length && !(own && !a.error) && <AskButton text={tr('Nhờ AI chọn nước')} sends={tr('Gửi chủ đề, số mở của từng nước và phần Về bạn. Không gửi số liệu YouTube.')} run={() => void a.ask({ topic })} />}{!a.busy && picks.length > 0 && <p className="source-note">{tr`${name ?? 'AI'} chọn theo số của Wikipedia và Ngân hàng Thế giới, chưa biết kênh nhỏ có cửa không.`}</p>}</section>}
    <div className="world"><div><LandMap s={s} level={level} often={often} picked={here} best={cat ? best : ''} pick={open} /><LandRank s={s} level={level} pick={l => open(home(l), l)} /></div>
      <LandCard key={id} s={s} often={often} word={word(s.lang)} seen={seen} picked={here} busy={busy} wait={wait} settle={deep => setChoosing({ deep })} scan={() => void scan([s.country])} look={() => under.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} pick={c => open(c, s.lang)} /></div>
    <div ref={under}><Duel title={tr('Video ở hai nước')} note={tr('Số gốc từ YouTube, video dài trong 30 ngày. Nước là nơi tìm thấy video, không phải nơi ở của người xem.')} all={s.list.flatMap(t => groupOf(t.lang, often)).concat(s.country, right).filter((c, i, l) => l.indexOf(c) === i)} pair={[s.country, right]} choose={(i, c) => i ? setOther(c) : open(c, wikiLang(c))} parts={parts} busy={busy ? stepText(step) : ''} scan={c => void scan(c)} /></div>
    {choosing && <LandPick s={s} word={word(s.lang).text} land={s.lands[s.lang] ?? null} deep={choosing.deep} spare={spare(s.country)} often={often} onClose={() => setChoosing(null)} done={reread} />}</>
}
const began = new Map<string, number>(), since = (id: string) => { if (!began.has(id)) began.set(id, Date.now()); return began.get(id)! }
