import { useEffect, useMemo, useState } from 'react'
import { type Imported, type Source, sortTable, SOURCES } from '../core/csv.ts'
import { matcher } from '../core/filters.ts'
import { ANY, COUNTRIES } from '../core/places.ts'
import type { Query, ScanResult } from '../core/types.ts'
import { isQuestion, type Keyword, suggestions, wordCount } from '../core/words.ts'
import { call, Country, date, Dialog, fmt, Icon, useApp, Nation } from './lib.tsx'
import { tr, trs } from '../core/lang.ts'

type Tab = 'goiy' | 'luu' | 'file'
const FROM = { the: 'Thẻ video', tieude: 'Tiêu đề' }
/** Danh sách từ khóa đã lưu, đọc lại mỗi khi trang được mở. */
export function useKeys(on = true) {
  const app = useApp(), [list, setList] = useState<Keyword[]>([])
  const load = () => app.run(async () => setList(await call('keywords')))
  useEffect(() => { if (on) void load() }, [on, app.boot.sample])
  const has = useMemo(() => new Set(list.map(k => k.country + '\0' + k.text.toLowerCase())), [list])
  return { list, load, isSaved: (text: string, country: string) => has.has(country + '\0' + text.toLowerCase()),
    add: (text: string, country: string) => app.run(async () => { app.toast(await call<boolean>('addKeyword', text, country) ? tr`Đã lưu "${text}".` : tr('Từ khóa này đã có trong danh sách.')); await load() }) }
}
export function Keywords({ result }: { result: { data: ScanResult; query: Query | null } | null }) {
  const app = useApp(), [tab, setTab] = useState<Tab>(result ? 'goiy' : 'luu')
  const { list, load: loadKeys, add, isSaved } = useKeys(), [files, setFiles] = useState<Imported[] | null>(null), [file, setFile] = useState<number | null>(null), [asking, setAsking] = useState<Imported | null>(null)
  const loadFiles = () => app.run(async () => setFiles(await call('imports')))
  useEffect(() => { void loadFiles() }, [app.boot.sample])
  const bring = () => app.run(async () => { const id = await call<number | null>('importCsv'); if (id !== null) { await loadFiles(); setFile(id); app.toast(tr('Đã nhập file.')) } })
  const cur = files?.find(x => x.id === file) ?? files?.[0]
  return <><header className="head"><h1>{trs('Từ khóa')}</h1><p>{tr('Gom từ khóa để quét sau, từ kết quả của bạn hoặc từ công cụ khác.')}</p></header>
    <div className="tabs" role="group" aria-label={tr('Nguồn từ khóa')}>{([['goiy', tr('Gợi ý')], ['luu', tr('Đã lưu') + (list.length ? ` (${list.length})` : '')], ['file', tr('Số liệu từ file')]] as [Tab, string][]).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === 'goiy' && (result ? <Suggest result={result} add={add} isSaved={isSaved} /> : <div className="empty"><p>{tr('Gợi ý lấy từ thẻ và tiêu đề của các video trong lần quét gần nhất. Bạn chưa quét lần nào.')}</p><button className="primary" onClick={() => app.go('tim')}><Icon n="tim" />{tr('Mở Tìm ngách')}</button></div>)}
    {tab === 'luu' && <SavedKeys list={list} add={add} remove={id => app.run(async () => { await call('deleteKeyword', id); await loadKeys() })} />}
    {tab === 'file' && files && (cur ? <>
      <div className="bar"><label className="inline">{tr('File')}<select value={cur.id} onChange={e => setFile(+e.target.value)}>{files.map(x => <option key={x.id} value={x.id}>{tr`${x.name}, nhập ngày ${date(x.at)}`}</option>)}</select></label>
        <label className="inline">{tr('Nguồn')}<select value={cur.source} onChange={e => app.run(async () => { await call('setImportSource', cur.id, e.target.value); await loadFiles() })}>{(Object.keys(SOURCES) as Source[]).map(s => <option key={s} value={s}>{s === 'khac' ? tr('Nguồn khác') : tr(SOURCES[s])}</option>)}</select></label>
        <span className="grow" /><button onClick={() => setAsking(cur)}><Icon n="del" />{tr('Xóa file này')}</button><button onClick={bring}><Icon n="import" />{tr('Nhập file khác')}</button></div>
      <FileTable key={cur.id} t={cur} add={add} isSaved={isSaved} /></>
      : <div className="empty"><p>{tr('YouTube không cho biết lượt tìm kiếm của từ khóa. Nếu bạn có file CSV xuất từ vidIQ hoặc Google Trends, nhập vào đây để xem và lọc.')}</p><p>{tr('App giữ nguyên số trong file, để riêng với số của YouTube.')}</p><button className="primary" onClick={bring}><Icon n="import" />{tr('Nhập file CSV')}</button></div>)}
    {asking && <Dialog title={tr('Xóa file đã nhập?')} onClose={() => setAsking(null)}><p>{tr`App sẽ bỏ bảng "${asking.name}". File gốc trên máy và các từ khóa bạn đã lưu vẫn còn.`}</p><div className="acts"><button onClick={() => setAsking(null)}><Icon n="back" />{tr('Giữ lại')}</button><button className="danger" onClick={() => app.run(async () => { await call('deleteImport', asking.id); setAsking(null); setFile(null); await loadFiles() })}><Icon n="del" />{tr('Xóa')}</button></div></Dialog>}
  </>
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

function SavedKeys({ list, add, remove }: { list: Keyword[]; add: Adder['add']; remove(id: number): void }) {
  const app = useApp(), [text, setText] = useState(''), [country, setCountry] = useState(app.boot.prefs.scan.countries[0] ?? 'US')
  const all = () => app.enqueue(list.map(k => ({ terms: { [k.country || ANY]: k.text }, days: 30, durations: ['medium', 'long'], order: 'viewCount' })))
  return <><form className="join wide" onSubmit={e => { e.preventDefault(); if (text.trim()) { add(text.trim(), country); setText('') } }}>
      <input aria-label={tr('Từ khóa mới')} value={text} maxLength={200} onChange={e => setText(e.target.value)} placeholder={tr('Nhập từ khóa muốn giữ lại')} />
      <select aria-label={tr('Nước của từ khóa')} value={country} onChange={e => setCountry(e.target.value)}><option value="">{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select>
      <button className="primary" disabled={!text.trim()}><Icon n="add" />{tr('Thêm')}</button></form>
    {list.length > 0 && <div className="bar pick"><p className="muted">{tr('Quét cả danh sách với video đăng trong 30 ngày.')}</p><span className="grow" /><button onClick={() => void all()}><Icon n="hangcho" />{tr('Xếp tất cả vào danh sách chờ')}</button></div>}
    {list.length ? <div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th>{tr('Nước')}</th><th className="r">{tr('Số chữ')}</th><th className="r">{tr('Ngày lưu')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead>
      <tbody>{list.map(k => <tr key={k.id}><td>{k.text}</td><td>{k.country ? <Country list={[k.country]} /> : tr('Mọi nước')}</td><td className="r">{wordCount(k.text)}</td><td className="r">{date(k.at)}</td><td><div className="rowacts"><Go text={k.text} country={k.country} /><button className="quiet" aria-label={tr`Xóa từ khóa ${k.text}`} title={tr('Xóa')} onClick={() => remove(k.id)}><Icon n="del" /></button></div></td></tr>)}</tbody></table></div>
      : <p className="empty">{tr('Chưa có từ khóa nào. Nhập ở trên hoặc bấm Lưu trong tab Gợi ý.')}</p>}</>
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
