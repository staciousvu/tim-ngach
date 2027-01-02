import { useEffect, useRef, useState } from 'react'
import { askName, type Clue, clues, groupOf, type Picked, type Room, type Side } from '../core/lands.ts'
import { type Deep, landKey, type Point } from '../core/landai.ts'
import type { Market } from '../core/market.ts'
import { countryName } from '../core/places.ts'
import { PAID } from '../core/prefs.ts'
import type { Trend } from '../core/trends.ts'
import { langIn, monthText } from '../core/wiki.ts'
import { AskButton, AskState, useAsking } from './Asking.tsx'
import { Spark } from './Chart.tsx'
import { call, Flag, Icon, type IconName, useAi, useApp } from './lib.tsx'
import { missing } from './LandMap.tsx'
import { type LandState, setLandWord } from './landstore.ts'
import { Menu } from './Menu.tsx'
import { lang as tongue, tr } from '../core/lang.ts'

interface More { market?: Market | null; hot?: Trend | null }
const mores = new Map<string, More>() // sức mua và Google Trends đã lấy từ lúc mở app
const MARK: Record<Side, IconName> = { nen: 'check', nghi: 'canhbao', thuong: 'info', chua: 'cachdung' }
const leanText = (d: Deep) => d.lean === 'nen' ? tr('Nghiêng về nên làm') : d.lean === 'nghi' ? tr('Nên cân nhắc kỹ') : d.lean === 'thuong' ? tr('Hai bên ngang nhau') : ''
export const topicKey = (t: { lang: string; title: string }) => `${t.lang}:${t.title}`

interface Q { topic: LandState['topic']; lang: string; country: string; again?: boolean }
/** Câu hỏi AI về một nước. Đổi nước thì câu cũ vẫn viết tiếp ở chỗ của nó. */
const useDeep = (s: LandState) => useAsking<Q, Deep>(`nuoc:ky:${tongue()}:${s.topic ? topicKey(s.topic) : ''}:${s.lang}:${s.country}`, { memo: 'nuoc-ky', long: 1500, key: q => landKey('ky', { topic: topicKey(q.topic!), lang: q.lang, country: q.country }), cmd: 'landAsk', args: q => ['ky', q.topic, q.lang, q.country, q.again === true] })
/** Thẻ của một nước: trả lời từng câu hỏi cần biết trước khi quyết định, rồi tới phân tích của AI. */
export function LandCard({ s, often, word, seen, picked, settle, scan, look, pick, busy, wait }: { /** AI đang chọn nước, đợi nó xong rồi mới tự hỏi về từng nước. */ wait: boolean; s: LandState; often: string[]; /** Cách người ở đó gọi chủ đề. */ word: { text: string; vi: string }; seen: Room | null; picked: Picked | undefined; settle(deep: Deep | null): void; scan(): void; /** Kéo tới phần video. */ look(): void; pick(country: string): void; busy: boolean }) {
  const app = useApp(), { who } = useAi(), { lang, country, topic } = s, land = s.lands[lang] ?? null, title = s.list.find(t => t.lang === lang)?.title ?? '', ready = lang in s.lands || missing(s, lang), group = groupOf(lang, often), id = `${country}|${title || topic?.title}`, [, drawn] = useState(0), more = mores.get(id), box = useRef<HTMLElement>(null)
  useEffect(() => { if (more && more.market !== undefined && more.hot !== undefined) return; let live = true; void call<More>('landMore', country, [title, word.text, topic!.title]).then(m => { mores.set(id, m); if (live) drawn(n => n + 1) }, () => { mores.set(id, {}); if (live) drawn(n => n + 1) }); return () => { live = false } }, [id])
  useEffect(() => { box.current?.scrollTo(0, 0) }, [country])
  const a = useDeep(s), q: Q = { topic, lang, country }, [known, setKnown] = useState<{ id: string; d: Deep | null } | null>(null), deep = a.shown ?? (known?.id === id ? known.d : null), own = !!who && !PAID[who]
  // Đã hỏi trong tháng thì hiện lại. Chưa hỏi mà AI miễn phí thì đợi đọc xong số rồi tự hỏi, lướt qua nhiều nước thì không hỏi thừa.
  useEffect(() => { if (!ready || a.busy || a.got) return; let live = true, timer = 0; void call<Deep | null>('landAsk', 'ky', topic, lang, country, 'nho').then(d => { if (!live) return; setKnown({ id, d }); if (!d && own && !s.doing && !wait) timer = window.setTimeout(() => { if (live) void a.ask(q) }, 900) }, () => {}); return () => { live = false; clearTimeout(timer) } }, [id, ready, own, !s.doing, wait])
  const facts = clues(land, { country, lang, market: more?.market, hot: more?.hot, room: seen, now: Date.now() }), fact = (f: Point['from']) => f && facts.find(c => c.id === f), loading = (c: Clue) => !more && (c.id === 'suc' || c.id === 'google') || !ready && (c.id === 'can' || c.id === 'mua')
  const points = (title: string, list: Point[], side: Side) => list.length > 0 && <section aria-label={title}><h4>{title}</h4><ul className="whys" data-side={side}>{list.map((p, i) => { const c = fact(p.from); return <li key={i}><Icon n={MARK[side]} /><span>{p.text}{c && <small>{c.text}</small>}</span></li> })}</ul></section>
  return <aside ref={box} className="landcard" aria-label={tr`Xem kỹ: ${countryName(country)}`}>
    <header><Flag c={country} /><h3>{countryName(country)}</h3>{picked?.country === country && <span className="settled"><Icon n="co" />{tr('Đã chốt')}</span>}</header>
    {group.length > 1 && <div className="kin"><p className="muted">{tr`Các nước nói ${langIn(lang)} dùng chung số Wikipedia. Sức mua và Google thì riêng từng nước.`}</p><div role="group" aria-label={tr('Chọn nước')}>{group.map(c => <button key={c} type="button" aria-pressed={c === country} onClick={() => pick(c)}><Flag c={c} />{countryName(c)}</button>)}</div></div>}
    <label className="callit">{tr('Từ khóa để tìm ở nước này')}<input value={word.text} maxLength={100} spellCheck={false} onChange={e => setLandWord(lang, e.target.value)} />{word.vi && <small>{word.vi}</small>}</label>
    {(a.busy || a.error) && <AskState a={a} sent={tr('Đã gửi số của Wikipedia, Google Trends và Ngân hàng Thế giới')} now={a.part?.tries.length ? tr('Đang nghĩ video làm thử…') : a.part?.cons.length ? tr('Đang viết điều cần cân nhắc…') : tr('Đang cân nhắc hai phía…')} />}
    {deep?.line && <div className="leaning" data-side={deep.lean || 'thuong'}><b>{leanText(deep)}</b><p className={a.busy ? 'typing' : undefined}>{deep.line}</p></div>}
    <div className="landacts"><button type="button" className="primary" disabled={!ready} onClick={() => settle(a.busy ? null : deep)}><Icon n="co" />{picked?.country === country ? tr('Chốt lại') : tr`Chốt ${countryName(country)}`}</button><button type="button" disabled={busy || !word.text.trim()} onClick={seen ? look : scan}><Icon n={seen ? 'phim' : 'tim'} />{seen ? tr('Xem video') : tr('Quét nước này')}</button>
      <Menu label={tr`Việc khác với ${countryName(country)}`} items={[{ icon: 'tim', text: tr('Mở ở Tìm ngách'), run: () => app.fillSearch(word.text, country) }, { icon: 'tukhoa', text: tr('Xem từ khóa nước này'), run: () => { localStorage.hunt = country; app.go('tukhoa') } }, ...(land ? [{ icon: 'doben' as const, text: tr('Xem độ bền chủ đề'), run: () => app.topic(land.title) }] : []), { icon: 'hoi', text: tr('Hỏi trong Chat với AI'), run: () => app.ask(tr`Tôi muốn làm video dài về "${topic!.title}" cho người xem ở ${countryName(country)}. Nên kể theo góc nào và cần tránh gì?`) }]} /></div>
    <section aria-label={tr('Sáu điều cần biết')}><dl className="qa">{facts.map(c => <div key={c.id} data-side={loading(c) ? 'chua' : c.side}><dt><Icon n={loading(c) ? 'gio' : MARK[c.side]} />{askName(c.id)}</dt><dd>{loading(c) ? <span className="muted" role="status"><i className="spin" aria-hidden="true" /> {tr('Đang lấy số…')}</span> : <>{c.text}{c.note && <small>{c.note}</small>}</>}{c.id === 'can' && land && !loading(c) && <figure><Spark values={land.sig.spark} /></figure>}{c.id === 'cho' && !seen && <button type="button" className="text" disabled={busy || !word.text.trim()} onClick={scan}><Icon n="tim" />{tr`Quét ${countryName(country)}`}</button>}{(c.id === 'google' || c.id === 'suc') && more && (c.id === 'suc' ? more.market : more.hot) === undefined && <button type="button" className="text" onClick={() => { mores.delete(id); drawn(n => n + 1); void call<More>('landMore', country, [title, word.text, topic!.title]).then(m => { mores.set(id, m) }, () => { mores.set(id, {}) }).then(() => drawn(n => n + 1)) }}><Icon n="refresh" />{tr('Lấy lại')}</button>}</dd></div>)}</dl>
      {land && <p className="source-note">{tr`Bài "${land.title}" trên Wikipedia ${langIn(lang)}, số tới ${monthText(land.sig.month)}.`}</p>}</section>
    {deep && <>{points(tr('Nên làm vì'), deep.pros, 'nen')}{points(tr('Cân nhắc vì'), deep.cons, 'nghi')}
      {deep.angle && <section aria-label={tr('Góc kể hợp nước này')}><h4>{tr('Góc kể hợp nước này')}</h4><p>{deep.angle}</p></section>}{deep.care && <section aria-label={tr('Lưu ý văn hóa')}><h4>{tr('Lưu ý văn hóa')}</h4><p>{deep.care}</p></section>}
      {deep.tries.length > 0 && <section aria-label={tr('Ba video làm thử')}><h4>{tr('Ba video làm thử')}</h4><ol className="tries">{deep.tries.map(t => <li key={t.title}><b>{t.title}</b><small>{t.vi}</small></li>)}</ol>{!a.busy && <button type="button" className="soft" onClick={() => void app.run(async () => { const r = await call<{ ids: number[]; undo: number }>('addIdeas', deep.tries.map(t => ({ title: t.title, notes: t.vi, angle: deep.angle })), null); app.reload(true); if (r.ids.length) app.undo(tr`Đã lưu ${r.ids.length} ý tưởng.`, r.undo, tr('Đã bỏ các ý tưởng vừa lưu.')); else app.toast(tr('Các ý tưởng này đã có rồi.')) })}><Icon n="ytuong" />{tr('Lưu vào Ý tưởng')}</button>}</section>}</>}
    {ready && !a.busy && (deep ? <button type="button" className="text" onClick={() => void a.ask({ ...q, again: true })}><Icon n="refresh" />{tr('Nhờ AI xem lại')}</button> : (!who || !own) && !a.error && <AskButton text={tr('Nhờ AI cân nhắc nước này')} sends={tr('Gửi chủ đề, tên nước, số mở ở trên và phần Về bạn. Không gửi số liệu YouTube.')} run={() => void a.ask(q)} />)}</aside>
}
