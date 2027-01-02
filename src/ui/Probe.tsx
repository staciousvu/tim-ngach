import { useEffect, useRef, useState } from 'react'
import { type Cluster, lasting, moveText, type Signal, type Term, type Trail } from '../core/hunt.ts'
import type { Gloss } from '../core/huntai.ts'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { PAID } from '../core/prefs.ts'
import { langIn, monthText, type Topic, wikiLang } from '../core/wiki.ts'
import { AskButton, AskState } from './Asking.tsx'
import { useBasket, Word } from './Basket.tsx'
import { Spark } from './Chart.tsx'
import { gaugeFor, measure, useGauges } from './gauges.ts'
import { call, Flag, fmt, Icon, type IconName, useAi, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { NicheDialog } from './NicheDialog.tsx'
import { useHunt } from './Picks.tsx'
import { tr } from '../core/lang.ts'

/** Cụm đang xem kỹ. from: lấy từ đâu, từ của lần quét YouTube thì không gửi cho AI. */
export interface Look extends Cluster { from: 'nong' | 'quet' | 'go'; lang: string; country: string }
export const DIR: Record<Signal['dir'], IconName> = { len: 'up', xuong: 'down', ngang: 'right', chua: 'info' }
/** Nước đông người xem nhất của một thứ tiếng, ưu tiên nước người dùng hay quét. */
const homeOf = (lang: string, mine: string[]) => [...mine, 'US', 'JP', 'DE', 'FR', 'BR', 'ES', 'KR', 'VN', ...COUNTRIES.map(c => c.code)].find(c => c !== ANY && wikiLang(c) === lang) ?? ''
interface Place { country: string; word: string; sig?: Signal | null }

/** Thẻ bên phải: cụm này là gì, đang lên hay xuống, bền không, nước nào quan tâm và mình đã làm tới đâu. */
export function Probe({ x, saved, hide, close }: { x: Look; /** Mở tab Của bạn. */ saved(): void; /** Bỏ các từ này, lần sau tự ẩn. */ hide(words: string[]): void; close?(): void }) {
  const app = useApp(), b = useBasket(), { who } = useAi(), mine = app.boot.prefs.scan.countries, [at, setAt] = useState(0), [making, setMaking] = useState(false), t = x.terms[at] ?? x.terms[0]!, box = useRef<HTMLElement>(null)
  useEffect(() => { setAt(0) }, [x.id, x.from]); useEffect(() => { box.current?.scrollTo(0, 0) }, [x.id, x.from, at]); useGauges()
  const sig = gaugeFor(x.lang, t), [slow, setSlow] = useState(''), id = `${x.lang}|${t.text}`, [places, setPlaces] = useState<{ id: string; list: Place[]; done: boolean } | null>(null)
  const a = useHunt<Gloss>('tu'), ask = { country: x.country, text: t.text, ...(t.about && { about: t.about }) }, same = a.x?.x.text === t.text && a.x.x.country === x.country, [known, setKnown] = useState<{ id: string; g: Gloss | null } | null>(null), g = same && a.shown ? a.shown : known?.id === id ? known.g : null
  const [trail, setTrail] = useState<{ id: string; t: Trail } | null>(null), way = trail?.id === id ? trail.t : {}
  // Chọn từ nào thì đo từ đó trước, rồi mới hỏi các thứ tiếng khác. Chọn từ khác giữa chừng thì thôi.
  useEffect(() => {
    let live = true; setSlow('')
    void (async () => {
      let s: Signal | null; try { s = await measure(x.lang, t) } catch (e) { if (live) setSlow((e as Error).message); return }
      if (!live || !s) { if (live) setPlaces({ id, list: [], done: true }); return }
      const all = await call<Topic[]>('spread', { lang: s.lang, title: s.title }).catch(() => [] as Topic[]), list: Place[] = []
      for (const o of all) { if (!live) return; const c = homeOf(o.lang, [x.country, ...mine]); if (!c || list.some(p => p.country === c)) continue; const r = o.lang === s.lang ? s : await measure(o.lang, { text: o.title, topic: o.title }).catch(() => null); list.push({ country: c, word: o.title.replace(/\s*[(（].*$/, ''), sig: r }); if (live) setPlaces({ id, list: [...list], done: false }) }
      if (live) setPlaces({ id, list: [...list], done: true })
    })(); return () => { live = false }
  }, [id])
  // Lời giải nghĩa đã có thì hiện ngay. Chưa có mà AI miễn phí thì đợi một nhịp rồi hỏi, để lướt qua nhiều cụm không hỏi thừa.
  useEffect(() => {
    if (x.from === 'quet') return; let live = true, timer = 0
    void call<Gloss | null>('huntAsk', 'tu', ask, 'nho').then(r => { if (!live) return; setKnown({ id, g: r }); if (!r && who && !PAID[who]) timer = window.setTimeout(() => { if (live) void a.ask({ x: ask }) }, 700) }, () => {}); return () => { live = false; clearTimeout(timer) }
  }, [id, who, x.from])
  useEffect(() => { let live = true; void call<Trail[]>('trails', [t.text]).then(r => { if (live) setTrail({ id, t: r[0] ?? {} }) }, () => {}); return () => { live = false } }, [id, app.changed, app.queue])
  const spread = places?.id === id ? places : null, sayIn = (p: Place) => Object.entries(g?.names ?? {}).find(([c]) => wikiLang(c) === wikiLang(p.country))?.[1] ?? p.word, rows: Place[] = spread?.list.length ? spread.list : Object.entries(g?.names ?? {}).map(([country, word]) => ({ country, word }))
  const scan = (text: string, country: string) => app.fillSearch(text, country), words = x.terms.map(w => w.text), held = words.every(w => b.has(w)), what = g?.what || t.about || t.news
  const steps: { on: boolean; icon: IconName; text: string; hint: string; run(): void }[] = [
    { on: !!way.saved, icon: 'save', text: tr('Lưu'), hint: way.saved ? tr('Đã lưu, mở Của bạn') : tr('Lưu từ này'), run: () => way.saved ? saved() : void app.run(async () => { await call('addKeyword', t.text, x.country, x.terms.length > 1 ? x.name : ''); app.toast(tr`Đã lưu "${t.text}".`); app.reload(true) }) },
    { on: !!way.scanned, icon: 'tim', text: way.waiting && !way.scanned ? tr('Chờ quét') : tr('Quét'), hint: way.scanned ? tr('Đã quét, xem lại kết quả') : way.waiting ? tr('Đang nằm trong Danh sách chờ') : tr('Đưa vào ô tìm'), run: () => way.scanned ? app.openQuery(way.scanned, true) : way.waiting ? app.go('hangcho') : scan(t.text, x.country) },
    { on: !!way.niche, icon: 'luu', text: tr('Ngách'), hint: way.niche ? tr`Nằm trong ngách ${way.niche.name}` : tr('Biến cụm này thành ngách'), run: () => way.niche ? app.openNiche(way.niche.id) : setMaking(true) },
    { on: !!way.idea, icon: 'ytuong', text: tr('Ý tưởng'), hint: way.idea ? way.idea.title : tr('Xem gợi ý 10 video cho từ này'), run: () => way.idea ? app.openIdea(way.idea.id) : app.pitch({ topic: t.text, country: x.country }) },
    { on: !!way.idea?.written, icon: 'sua', text: tr('Viết'), hint: way.idea ? tr('Mở kịch bản') : tr('Có ý tưởng rồi mới viết được'), run: () => { if (way.idea) app.write(way.idea.id) } },
  ], next = steps.findIndex(s => !s.on)
  return <aside ref={box} className="probe" aria-label={tr`Xem kỹ: ${t.text}`}><header><h3>{t.text}</h3>{close && <button type="button" className="only ghost" aria-label={tr('Đóng')} title={tr('Đóng')} onClick={close}><Icon n="clear" /></button>}{(g?.vi || t.vi) && <p>{g?.vi || t.vi}</p>}</header>
    {what && <p className={same && a.busy ? 'typing' : undefined}>{what}</p>}
    {x.from === 'quet' ? <p className="source-note">{tr('Từ này lấy từ YouTube nên app không gửi cho AI. Muốn hỏi thì gõ nó vào ô Mở rộng.')}</p> : same && (a.busy || a.error) ? <AskState a={a} sent={tr('Đã gửi từ khóa và tên nước')} now={tr('Đang giải nghĩa…')} /> : !g && known?.id === id && (!who || PAID[who]) && <AskButton text={tr('Giải nghĩa và dịch')} run={() => void a.ask({ x: ask })} />}
    <div className="probeacts"><button type="button" className="primary" disabled={held} onClick={e => b.add(words.map(text => ({ text, country: x.country, ...(words.length > 1 && { set: x.name }) })), e.currentTarget)}><Icon n={held ? 'check' : 'ro'} />{held ? tr('Đã ở trong rổ') : words.length > 1 ? tr`Bỏ ${words.length} từ vào rổ` : tr('Bỏ vào rổ')}</button><button type="button" onClick={() => setMaking(true)}><Icon n="luu" />{tr('Thành ngách')}</button>
      <Menu label={tr`Việc khác với ${x.name}`} items={[{ icon: 'tim', text: tr('Tìm video'), run: () => scan(t.text, x.country) }, { icon: 'doben', text: tr('Xem độ bền chủ đề'), run: () => app.topic(sig?.title ?? t.text) }, { icon: 'nuoc', text: tr('So các nước'), run: () => app.lands(sig?.title ?? t.text) }, ...(x.from === 'quet' ? [] : [{ icon: 'hoi' as const, text: tr('Hỏi trong Chat với AI'), run: () => app.ask(words.length > 1 ? tr`Ngách "${x.name}" gồm các từ: ${words.slice(0, 12).join(', ')}. Có nên làm kênh về ngách này không, và nên bắt đầu từ video nào?` : tr`Chủ đề "${t.text}" có nên làm video dài không, và nên kể theo góc nào?`) }]), { icon: 'khuat', text: words.length > 1 ? tr('Ẩn cụm này') : tr('Ẩn từ này'), run: () => hide(words) }]} /></div>
    <section aria-label={tr('Đang lên hay đang xuống')}>{sig ? <><div className="reading"><span className="move" data-dir={sig.dir}><Icon n={DIR[sig.dir]} />{moveText(sig)}</span><span className="move" data-dir={lasting(sig) ? 'len' : undefined}><Icon n={lasting(sig) ? 'doben' : 'hieuung'} />{sig.label}</span>{t.hot && <span className="move"><Icon n="hieuung" />{t.hot === '+' ? tr('Đang lên trên Google') : tr`${t.hot} lượt tìm trên Google`}</span>}</div>
        <figure><Spark values={sig.spark} /><figcaption>{sig.why}</figcaption></figure><p className="source-note">{tr`Lượt đọc bài "${sig.title}" trên Wikipedia ${langIn(sig.lang)}, 4 năm gần nhất, tới ${monthText(sig.month)}.`}</p></>
      : sig === null ? <p className="soft-text">{tr('Wikipedia không có bài nào khớp nên chưa biết từ này bền hay không.')}{t.hot && t.hot !== '+' && ` ${tr`Google Trends báo ${t.hot} lượt tìm.`}`}</p> : slow ? <p className="warn" role="alert">{slow}</p> : <p className="soft-text" role="status"><i className="spin" aria-hidden="true" /> {tr('Đang đọc số nhiều năm trên Wikipedia…')}</p>}</section>
    {(rows.length > 0 || sig && !spread?.done) && <section aria-label={tr('Nước nào quan tâm')}><h4>{tr('Nước nào quan tâm')}</h4><ul className="lands">{rows.map(p => { const w = sayIn(p); return <li key={p.country}><button type="button" title={tr`Tìm "${w}" ở ${countryName(p.country)}`} onClick={() => scan(w, p.country)}><Flag c={p.country} /><span><b>{w}</b><small>{countryName(p.country)}</small></span>{p.sig && <em data-dir={p.sig.dir}>{tr`${fmt(p.sig.recent)} lượt đọc mỗi tháng`}<Icon n={DIR[p.sig.dir]} /></em>}</button></li> })}</ul>
      {spread && !spread.done && <p className="soft-text" role="status"><i className="spin" aria-hidden="true" /> {tr`Đang hỏi Wikipedia các thứ tiếng khác, được ${spread.list.length}…`}</p>}
      {rows.length > 1 && <button type="button" className="soft" title={tr('Quét cùng lúc, mỗi nước một cách gọi riêng')} onClick={() => app.openQuery({ terms: Object.fromEntries(rows.slice(0, 4).map(p => [p.country, sayIn(p)])), days: 30, durations: ['medium', 'long'], order: 'viewCount' })}><Icon n="nuoc" />{tr`Quét để so ${Math.min(4, rows.length)} nước`}</button>}</section>}
    <section aria-label={tr('Bạn đã làm tới đâu')}><h4>{tr('Bạn đã làm tới đâu')}</h4><ol className="trail">{steps.map((s, i) => <li key={i} data-on={s.on || undefined} data-next={i === next || undefined}><button type="button" disabled={i === 4 && !way.idea} title={s.hint} aria-label={`${s.text}: ${s.hint}`} onClick={s.run}><i><Icon n={s.on ? 'check' : s.icon} /></i>{s.text}</button></li>)}</ol></section>
    {x.terms.length > 1 && <section aria-label={tr('Các từ trong cụm')}><h4>{tr`Các từ trong cụm (${x.terms.length})`}</h4><div className="wordrow">{x.terms.map((w, i) => <Word key={w.text} h={{ text: w.text, country: x.country, set: x.name }} look={i === at ? undefined : () => setAt(i)} />)}</div></section>}
    {making && <NicheDialog name={x.name} words={words} country={x.country} onClose={() => setMaking(false)} />}</aside>
}
