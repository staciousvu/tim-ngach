import { useEffect, useMemo, useState } from 'react'
import { type Imported, type Source, sortTable, SOURCES } from '../core/csv.ts'
import { matcher } from '../core/filters.ts'
import { fold, type Trail } from '../core/hunt.ts'
import { ANY, COUNTRIES } from '../core/places.ts'
import type { Bunch } from '../core/queueai.ts'
import type { Query, ScanResult } from '../core/types.ts'
import { isQuestion, type Keyword, suggestions, wordCount } from '../core/words.ts'
import { AskButton, AskState } from './Asking.tsx'
import { BasketBar, useBasket } from './Basket.tsx'
import { Hunt } from './Hunt.tsx'
import { call, Country, date, Dialog, fmt, Icon, useApp, Nation } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { NicheDialog } from './NicheDialog.tsx'
import { useAsk } from './QueueAi.tsx'
import { Blank } from './Split.tsx'
import { tr, trs } from '../core/lang.ts'

type Tab = 'kham' | 'cua'
const FROM = { the: 'Thẻ video', tieude: 'Tiêu đề' }
/** Tab đang mở, nhớ tới khi tắt app. */
let last: Tab = 'kham'
/** Danh sách từ khóa đã lưu, đọc lại mỗi khi trang được mở hoặc có gì đó vừa đổi. */
export function useKeys(on = true) {
  const app = useApp(), [list, setList] = useState<Keyword[]>([])
  const load = () => app.run(async () => setList(await call('keywords')))
  useEffect(() => { if (on) void load() }, [on, app.boot.sample, app.changed])
  const has = useMemo(() => new Set(list.map(k => k.country + '\0' + k.text.toLowerCase())), [list])
  return { list, load, isSaved: (text: string, country: string) => has.has(country + '\0' + text.toLowerCase()),
    add: (text: string, country: string) => app.run(async () => { app.toast(await call<boolean>('addKeyword', text, country) ? tr`Đã lưu "${text}".` : tr('Từ khóa này đã có trong danh sách.')); await load() }) }
}
export function Keywords({ result }: { result: { data: ScanResult; query: Query | null } | null }) {
  const app = useApp(), [tab, setTab] = useState<Tab>(last), { list, load, add, isSaved } = useKeys(), open = (t: Tab) => { last = t; setTab(t); document.querySelector('main')?.scrollTo(0, 0) }
  return <><header className="head"><h1>{trs('Từ khóa')}</h1><p>{tr('Tìm ngách mới từ những gì đang nóng, rồi giữ lại từ đáng quét.')}</p></header>
    <div className="tabs" role="group" aria-label={tr('Phần của trang Từ khóa')}>{([['kham', tr('Khám phá')], ['cua', tr('Của bạn') + (list.length ? ` (${list.length})` : '')]] as [Tab, string][]).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => open(k)}>{t}</button>)}</div>
    <Forgotten n={list.length} />
    {tab === 'kham' ? <Hunt key={app.boot.sample ? 'm' : 't'} result={result} saved={() => open('cua')} table={result && <Suggest result={result} add={add} isSaved={isSaved} />} /> : <Mine list={list} load={load} add={add} isSaved={isSaved} explore={() => open('kham')} />}
    <BasketBar /></>
}
/** Mèo nhắc một từ đã lưu mà lâu rồi chưa đụng tới, mỗi ngày nhiều nhất một từ. */
function Forgotten({ n }: { n: number }) {
  const app = useApp(), [k, setK] = useState<Keyword | null>(null); useEffect(() => { let live = true; void call<Keyword | null>('nudge').then(r => { if (live) setK(r) }, () => {}); return () => { live = false } }, [n, app.boot.sample, app.queue])
  if (!k) return null; const days = Math.floor((Date.now() - k.at) / 86_400_000)
  return <div className="reminder" role="status"><Icon n="gio" /><p>{tr`Bạn lưu "${k.text}" ${days} ngày trước mà chưa quét lần nào. Giờ tính sao?`}</p><button type="button" className="primary" onClick={() => app.fillSearch(k.text, k.country || ANY)}><Icon n="tim" />{tr('Quét')}</button><button type="button" title={tr('30 ngày nữa mới nhắc lại')} onClick={() => void app.run(async () => { await call('nudge', k.id); setK(null) })}><Icon n="check" />{tr('Giữ')}</button><button type="button" onClick={() => void app.run(async () => { const id = await call<number>('deleteKeywords', [k.id]); setK(null); app.reload(true); app.undo(tr`Đã bỏ "${k.text}".`, id, tr('Đã lấy lại từ vừa bỏ.')) })}><Icon n="del" />{tr('Bỏ từ này')}</button></div>
}

export type Adder = { add(text: string, country: string): void; isSaved(text: string, country: string): boolean }
export const SaveKey = ({ text, country, add, isSaved }: { text: string; country: string } & Adder) => isSaved(text, country) ? <button disabled><Icon n="check" />{tr('Đã lưu')}</button> : <button onClick={() => add(text, country)} title={tr('Lưu')}><Icon n="save" />{tr('Lưu')}</button>
export const Go = ({ text, country }: { text: string; country: string }) => { const app = useApp(); return <button onClick={() => app.fillSearch(text, country || ANY)} title={tr('Đưa vào ô tìm')}><Icon n="tim" />{tr('Tìm')}</button> }

function Suggest({ result, add, isSaved }: { result: { data: ScanResult; query: Query | null } } & Adder) {
  const app = useApp(), all = useMemo(() => suggestions(result.data.rows).map(s => ({ ...s, words: wordCount(s.text), ask: isQuestion(s.text) })), [result])
  const [from, setFrom] = useState<'' | 'the' | 'tieude'>('the'), [kind, setKind] = useState<'' | 'khop' | 'hoi'>(''), [words, setWords] = useState(0), [text, setText] = useState(''), [max, setMax] = useState(100)
  const match = useMemo(() => matcher(text), [text]), terms = [...new Set(Object.values(result.query?.terms ?? {}).filter(Boolean))], hits = useMemo(() => terms.map(t => matcher(t)), [result])
  const shown = all.filter(s => (!from || s.from === from) && (!words || (words > 0 ? s.words <= words : s.words >= -words)) && (kind !== 'hoi' || s.ask) && (kind !== 'khop' || hits.some(h => h(s.text))) && match(s.text))
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setMax(100) }
  return <><p className="source-note">{tr`${app.boot.sample ? tr('Chữ mẫu, không phải từ YouTube') : tr('Chữ lấy từ thẻ và tiêu đề video trên YouTube')}, theo lần quét gần nhất${terms.length ? `: ${terms.join(', ')}` : ''}. App không biết từ nào được tìm nhiều.`}</p>
    <div className="filters" role="group" aria-label={tr('Lọc từ khóa')}>
      <label>{tr('Lấy từ')}<select value={from} onChange={e => reset(setFrom)(e.target.value as typeof from)}><option value="the">{tr('Thẻ video')}</option><option value="tieude">{tr('Tiêu đề')}</option><option value="">{tr('Cả hai')}</option></select></label>
      <label>{tr('Loại')}<select value={kind} onChange={e => reset(setKind)(e.target.value as typeof kind)}><option value="">{tr('Tất cả')}</option>{terms.length > 0 && <option value="khop">{tr('Chứa từ khóa vừa quét')}</option>}<option value="hoi">{tr('Dạng câu hỏi')}</option></select></label>
      <label>{tr('Số chữ')}<select value={words} onChange={e => reset(setWords)(+e.target.value)}><option value={0}>{tr('Bất kỳ')}</option>{[3, 4, 6].map(n => <option key={-n} value={-n}>{tr`Từ ${n} trở lên`}</option>)}{[2, 3, 4, 6].map(n => <option key={n} value={n}>{tr`Tối đa ${n}`}</option>)}</select></label>
      <label className="grow">{tr('Có chữ')}<input data-find placeholder="Ctrl+F" value={text} onChange={e => reset(setText)(e.target.value)} /></label></div>
    <div className="bar"><p aria-live="polite">{tr`Hiện ${fmt(shown.length)} trong ${fmt(all.length)} gợi ý`}</p></div>
    {shown.length ? <div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th>{tr('Lấy từ')}</th><th>{tr('Nước')}</th><th className="r">{tr('Số chữ')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
      <tbody>{shown.slice(0, max).map(s => <tr key={s.text}><td>{s.text}</td><td>{tr(FROM[s.from])}</td><td><Country list={[s.country].filter(Boolean)} /></td><td className="r">{s.words}</td><td><div className="rowacts"><Go text={s.text} country={s.country} /><SaveKey text={s.text} country={s.country} add={add} isSaved={isSaved} /></div></td></tr>)}</tbody></table></div>
      : <p className="empty">{all.length ? tr('Không có gợi ý nào khớp. Thử chọn "Cả hai" ở ô Lấy từ hoặc bỏ bớt điều kiện.') : tr('Lần quét này không có video nào để lấy gợi ý.')}</p>}
    {shown.length > max && <button className="more" onClick={() => setMax(max + 200)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(200, shown.length - max))} gợi ý`}</button>}</>
}

/** Tab Của bạn: từ đã lưu xếp theo bộ, và bảng số liệu từ file. */
function Mine({ list, load, add, isSaved, explore }: { list: Keyword[]; load(): void; explore(): void } & Adder) {
  const app = useApp(), b = useBasket(), [text, setText] = useState(''), [country, setCountry] = useState(app.boot.prefs.scan.countries[0] ?? 'US'), [find, setFind] = useState(''), [files, setFiles] = useState<Imported[] | null>(null), [file, setFile] = useState<number | null>(null), [view, setView] = useState<'tu' | 'file'>('tu'), [asking, setAsking] = useState<Imported | null>(null)
  const [trails, setTrails] = useState<Map<string, Trail>>(new Map()), [making, setMaking] = useState<{ name: string; list: Keyword[] } | null>(null), [naming, setNaming] = useState<{ old: string; ids: number[] } | null>(null), [sorting, setSorting] = useState(false)
  const loadFiles = () => app.run(async () => setFiles(await call('imports'))); useEffect(() => { void loadFiles() }, [app.boot.sample])
  useEffect(() => { let live = true; if (list.length) void call<Trail[]>('trails', list.map(k => k.text)).then(r => { if (live) setTrails(new Map(list.map((k, i) => [k.text, r[i]!]))) }, () => {}); return () => { live = false } }, [list, app.queue])
  const bring = () => app.run(async () => { const id = await call<number | null>('importCsv'); if (id !== null) { await loadFiles(); setFile(id); setView('file'); app.toast(tr('Đã nhập file.')) } }), cur = files?.find(x => x.id === file) ?? files?.[0]
  const match = useMemo(() => matcher(find), [find]), shown = list.filter(k => match(k.text) || !!k.set && match(k.set)), sets = [...new Set(shown.map(k => k.set ?? ''))].sort((x, y) => x ? y ? x.localeCompare(y, 'vi') : -1 : 1), loose = list.filter(k => !k.set)
  const drop = (l: Keyword[]) => void app.run(async () => { const id = await call<number>('deleteKeywords', l.map(k => k.id)); load(); app.undo(l.length > 1 ? tr`Đã bỏ ${l.length} từ.` : tr`Đã bỏ "${l[0]!.text}".`, id, tr('Đã lấy lại từ vừa bỏ.')) })
  const scan = (l: Keyword[]) => void app.enqueue(l.map(k => ({ terms: { [k.country || ANY]: k.text }, days: 30, durations: ['medium', 'long'], order: 'viewCount' }))), held = (l: Keyword[]) => l.map(k => ({ text: k.text, country: k.country, ...(k.set && { set: k.set }) }))
  const put = (s: { name: string; ids: number[] }[], said: string) => void app.run(async () => { const id = await call<number>('putSets', s); load(); app.undo(said, id, tr('Đã xếp lại như cũ.')) })
  const state = (k: Keyword) => { const t = trails.get(k.text); return !t ? null : t.niche ? <button type="button" className="been" title={tr('Mở ngách này')} onClick={() => app.openNiche(t.niche!.id)}><Icon n="luu" />{t.niche.name}</button> : t.idea ? <button type="button" className="been" title={t.idea.title} onClick={() => app.openIdea(t.idea!.id)}><Icon n="ytuong" />{tr('Đã có ý tưởng')}</button> : t.scanned ? <button type="button" className="been" title={tr('Xem lại kết quả')} onClick={() => app.openQuery(t.scanned!, true)}><Icon n="check" />{tr('Đã quét')}</button> : t.waiting ? <button type="button" className="been" title={tr('Mở Danh sách chờ')} onClick={() => app.go('hangcho')}><Icon n="hangcho" />{tr('Đang chờ quét')}</button> : <span className="muted">{tr('Chưa đụng tới')}</span> }
  return <><div className="mapbar"><div className="chips" role="group" aria-label={tr('Xem gì')}><button type="button" aria-pressed={view === 'tu'} onClick={() => setView('tu')}>{tr('Từ đã lưu')}</button><button type="button" aria-pressed={view === 'file'} onClick={() => setView('file')}>{tr('Số liệu từ file')}</button></div>
      {view === 'tu' ? <>{list.length > 0 && <input data-find value={find} placeholder={tr('Có chữ… (Ctrl+F)')} aria-label={tr('Có chữ')} onChange={e => setFind(e.target.value)} />}{loose.length > 3 && <AskButton text={tr`Nhờ AI xếp ${Math.min(80, loose.length)} từ thành bộ`} run={() => setSorting(true)} />}</> : cur && <button type="button" onClick={bring}><Icon n="import" />{tr('Nhập file khác')}</button>}</div>
    {view === 'tu' ? <><form className="join wide" onSubmit={e => { e.preventDefault(); if (text.trim()) { add(text.trim(), country); setText('') } }}>
        <input aria-label={tr('Từ khóa mới')} value={text} maxLength={200} onChange={e => setText(e.target.value)} placeholder={tr('Nhập từ khóa muốn giữ lại')} /><select aria-label={tr('Nước của từ khóa')} value={country} onChange={e => setCountry(e.target.value)}><option value="">{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select>
        <button className="primary" disabled={!text.trim()}><Icon n="add" />{tr('Thêm')}</button></form>
      {!list.length ? <div className="empty"><p>{tr('Chưa có từ khóa nào. Giữ một ngách ở tab Khám phá, hoặc bỏ từ vào rổ rồi bấm Lưu lại.')}</p><button type="button" className="primary" onClick={explore}><Icon n="tukhoa" />{tr('Sang Khám phá')}</button></div> : !shown.length ? <p className="empty">{tr('Không có từ nào khớp.')}</p>
        : sets.map(s => { const l = shown.filter(k => (k.set ?? '') === s), name = s || tr('Chưa xếp bộ'); return <section className="keyset" key={s} aria-label={name}><header><h2>{name}</h2><small>{tr`${l.length} từ`}</small><button type="button" title={tr('Xếp cả bộ vào Danh sách chờ')} onClick={() => scan(l)}><Icon n="hangcho" />{tr('Quét cả bộ')}</button><button type="button" onClick={e => b.add(held(l), e.currentTarget)}><Icon n="ro" />{tr('Bỏ vào rổ')}</button><button type="button" onClick={() => setMaking({ name: s, list: l })}><Icon n="luu" />{tr('Thành ngách')}</button>
              <Menu label={tr`Việc khác với bộ ${name}`} items={[{ icon: 'sua', text: s ? tr('Đổi tên bộ') : tr('Đặt thành một bộ'), run: () => setNaming({ old: s, ids: l.map(k => k.id) }) }, ...(s ? [{ icon: 'bodinh' as const, text: tr('Bỏ bộ, giữ lại từ'), run: () => put([{ name: '', ids: l.map(k => k.id) }], tr`Đã bỏ bộ "${s}".`) }] : []), { icon: 'hoi', text: tr('Hỏi trong Chat với AI'), run: () => app.ask(tr`Tôi có các từ khóa: ${l.slice(0, 20).map(k => k.text).join(', ')}. Từ nào nên làm video trước?`) }, { icon: 'del', text: tr('Xóa cả bộ'), run: () => drop(l) }]} /></header>
            <table className="keys"><thead className="sr"><tr><th>{tr('Từ khóa')}</th><th>{tr('Nước')}</th><th>{tr('Đã làm tới đâu')}</th><th>{tr('Ngày lưu')}</th><th>{tr('Thao tác')}</th></tr></thead><tbody>{l.map(k => <tr key={k.id}><td>{k.text}</td><td>{k.country ? <Country list={[k.country]} /> : tr('Mọi nước')}</td><td>{state(k)}</td><td className="r">{date(k.at)}</td><td><div className="rowacts"><Go text={k.text} country={k.country} /><button className="quiet" disabled={b.has(k.text)} aria-label={tr`Bỏ ${k.text} vào rổ`} title={tr('Bỏ vào rổ')} onClick={e => b.add(held([k]), e.currentTarget)}><Icon n={b.has(k.text) ? 'check' : 'ro'} /></button><button className="quiet" aria-label={tr`Xóa từ khóa ${k.text}`} title={tr('Xóa')} onClick={() => drop([k])}><Icon n="del" /></button></div></td></tr>)}</tbody></table></section> })}</>
      : files && (cur ? <><div className="bar"><label className="inline">{tr('File')}<select value={cur.id} onChange={e => setFile(+e.target.value)}>{files.map(x => <option key={x.id} value={x.id}>{tr`${x.name}, nhập ngày ${date(x.at)}`}</option>)}</select></label>
          <label className="inline">{tr('Nguồn')}<select value={cur.source} onChange={e => app.run(async () => { await call('setImportSource', cur.id, e.target.value); await loadFiles() })}>{(Object.keys(SOURCES) as Source[]).map(s => <option key={s} value={s}>{s === 'khac' ? tr('Nguồn khác') : tr(SOURCES[s])}</option>)}</select></label>
          <span className="grow" /><button onClick={() => setAsking(cur)}><Icon n="del" />{tr('Xóa file này')}</button></div><FileTable key={cur.id} t={cur} add={add} isSaved={isSaved} /></>
        : <div className="empty"><p>{tr('YouTube không cho biết lượt tìm kiếm của từ khóa. Nếu bạn có file CSV xuất từ vidIQ hoặc Google Trends, nhập vào đây để xem và lọc.')}</p><p>{tr('App giữ nguyên số trong file, để riêng với số của YouTube.')}</p><button className="primary" onClick={bring}><Icon n="import" />{tr('Nhập file CSV')}</button></div>)}
    {asking && <Dialog title={tr('Xóa file đã nhập?')} onClose={() => setAsking(null)}><p>{tr`App sẽ bỏ bảng "${asking.name}". File gốc trên máy và các từ khóa bạn đã lưu vẫn còn.`}</p><div className="acts"><button onClick={() => setAsking(null)}><Icon n="back" />{tr('Giữ lại')}</button><button className="danger" onClick={() => app.run(async () => { await call('deleteImport', asking.id); setAsking(null); setFile(null); await loadFiles() })}><Icon n="del" />{tr('Xóa')}</button></div></Dialog>}
    {making && <NicheDialog name={making.name} words={making.list.map(k => k.text)} country={making.list.find(k => k.country)?.country ?? ''} onClose={() => setMaking(null)} />}
    {naming && <NameSet old={naming.old} onClose={() => setNaming(null)} save={name => { put([{ name, ids: naming.ids }], tr`Đã đặt tên bộ là "${name}".`); setNaming(null) }} />}
    {sorting && <SortDialog list={loose.slice(0, 80)} onClose={() => setSorting(false)} save={s => { setSorting(false); put(s, tr`Đã xếp thành ${s.length} bộ.`) }} />}</>
}
function NameSet({ old, save, onClose }: { old: string; save(name: string): void; onClose(): void }) {
  const [name, setName] = useState(old); return <Dialog title={old ? tr('Đổi tên bộ') : tr('Đặt thành một bộ')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim()) save(name.trim()) }}><label>{tr('Tên bộ')}<input value={name} maxLength={60} autoFocus onChange={e => setName(e.target.value)} /></label><div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button className="primary" disabled={!name.trim()}><Icon n="check" />{tr('Lưu')}</button></div></form></Dialog>
}
/** AI xếp các từ đã lưu thành bộ. Bộ nào đúng thì để dấu tích, đổi tên được, duyệt rồi app mới xếp. */
function SortDialog({ list, save, onClose }: { list: Keyword[]; save(s: { name: string; ids: number[] }[]): void; onClose(): void }) {
  const a = useAsk<Bunch[]>('nhom', 'nhom:tukhoa'), words = useMemo(() => list.map(k => k.text), [list]), [names, setNames] = useState<Record<number, string>>({}), [off, setOff] = useState<ReadonlySet<number>>(new Set()), sets = a.shown ?? [], done = sets.reduce((n, s) => n + s.words.length, 0), ask = () => { setNames({}); setOff(new Set()); void a.ask({ words }) }
  useEffect(() => { ask() }, []); const by = new Map(list.map(k => [fold(k.text), k.id])), picked = sets.map((s, i) => ({ name: (names[i] ?? s.name).trim(), ids: s.words.flatMap(w => by.get(fold(w)) ?? []), i })).filter(s => !off.has(s.i) && s.name && s.ids.length)
  return <Dialog title={tr('Xếp từ đã lưu thành bộ')} big onClose={onClose}><div className="aibox"><AskState a={a} sent={tr`Đã gửi ${words.length} từ khóa`} now={tr`Đang xếp bộ thứ ${Math.max(1, sets.length)}…`} at={done} total={words.length} />
    {!a.busy && sets.length > 0 && <p className="soft-text">{tr('Bỏ dấu tích ở bộ không cần, sửa tên ngay trong ô. Từ chưa có bộ thì để nguyên.')}</p>}<div className="aibox-body" aria-busy={a.busy}>{sets.length ? <ul className="sortlist">{sets.map((s, i) => <li key={i}><label><input type="checkbox" aria-label={tr`Dùng bộ ${s.name}`} checked={!off.has(i)} disabled={a.busy} onChange={() => setOff(o => { const n = new Set(o); if (!n.delete(i)) n.add(i); return n })} /><input value={names[i] ?? s.name} maxLength={60} disabled={a.busy} aria-label={tr('Tên bộ')} onChange={e => setNames(n => ({ ...n, [i]: e.target.value }))} /></label><p>{s.words.join(', ')}</p></li>)}</ul> : !a.error && <Blank n={6} two />}</div>
    <div className="acts">{!a.busy && <AskButton text={tr('Xếp lại')} run={ask} />}<span className="grow" /><button type="button" onClick={onClose}><Icon n="clear" />{tr('Hủy')}</button><button type="button" className="primary" disabled={a.busy || !picked.length} onClick={() => save(picked.map(({ name, ids }) => ({ name, ids })))}><Icon n="check" />{tr`Dùng ${picked.length} bộ`}</button></div></div></Dialog>
}

function FileTable({ t, add, isSaved }: { t: Imported } & Adder) {
  const [sort, setSort] = useState<[number, boolean] | null>(null), [text, setText] = useState(''), [max, setMax] = useState(100)
  const shown = useMemo(() => { const m = matcher(text), r = t.rows.filter(x => t.keyword === null ? x.some(m) : m(x[t.keyword]!)); return sort ? sortTable(r, ...sort) : r }, [t, text, sort])
  const k = t.keyword, order = k === null ? t.columns.map((_, i) => i) : [k, ...t.columns.map((_, i) => i).filter(i => i !== k)]
  return <><p className="source-note outside"><b>{t.source === 'khac' ? tr('Số từ file bạn nhập, không phải từ YouTube.') : tr`Số từ ${SOURCES[t.source]}, không phải từ YouTube.`}</b> {tr('App hiện đúng như trong file và không kiểm tra lại được.')}</p>
    <div className="filters"><label className="grow">{k === null ? tr('Tìm trong bảng') : tr('Có chữ trong từ khóa')}<input data-find placeholder="Ctrl+F" value={text} onChange={e => { setText(e.target.value); setMax(100) }} /></label></div>
    <div className="bar"><p aria-live="polite">{tr`Hiện ${fmt(shown.length)} trong ${fmt(t.rows.length)} dòng`}</p></div>
    {shown.length ? <div className="scroll"><table className="keys file"><thead><tr>{order.map(i => <th key={i} aria-sort={sort?.[0] === i ? (sort[1] ? 'descending' : 'ascending') : 'none'}><button className="sort" onClick={() => setSort([i, sort?.[0] === i ? !sort[1] : i !== k])}>{t.columns[i]}<i>{sort?.[0] === i ? (sort[1] ? '▼' : '▲') : ''}</i></button></th>)}{k !== null && <th><span className="sr">{tr('Thao tác')}</span></th>}</tr></thead>
      <tbody>{shown.slice(0, max).map((r, n) => <tr key={n}>{order.map(i => <td key={i}>{r[i]}</td>)}{k !== null && <td>{r[k] && <div className="rowacts"><Go text={r[k]!} country="" /><SaveKey text={r[k]!} country="" add={add} isSaved={isSaved} /></div>}</td>}</tr>)}</tbody></table></div>
      : <p className="empty">{tr('Không có dòng nào khớp.')}</p>}
    {shown.length > max && <button className="more" onClick={() => setMax(max + 200)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(200, shown.length - max))} dòng`}</button>}</>
}
