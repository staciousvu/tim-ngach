import { useState } from 'react'
import { ANY } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import type { Query, QueueItem } from '../core/types.ts'
import { CategoryPicker, catName } from './CategoryPicker.tsx'
import { call, Country, dateTime, fmt, Icon, useApp } from './lib.tsx'
import { Options, type ScanOptions } from './Options.tsx'
import { TranslateTopics } from './Translate.tsx'
import { tr } from '../core/lang.ts'

const MAX = 30
// Giữ phần đang gõ khi người dùng sang trang khác rồi quay lại.
let draft: { mode: 'tukhoa' | 'chude'; text: string; ids: string[]; o: ScanOptions | null; usual: string } = { mode: 'tukhoa', text: '', ids: [], o: null, usual: '' }
const PERIOD: Record<number, string> = Object.fromEntries(DAYS)
const words = (q: Query) => [...new Set(Object.values(q.terms))].join(', ')
export function QueuePage() {
  const app = useApp(), s = app.queue, [d, setD] = useState(draft), [choosing, setChoosing] = useState(false), [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof draft>) => { draft = { ...draft, ...p }; setD(draft) }
  const lines = [...new Set(d.text.split('\n').map(t => t.trim().replace(/\s+/g, ' ')).filter(Boolean))], n = d.mode === 'tukhoa' ? lines.length : d.ids.length
  // Chưa chỉnh gì, hoặc vừa đổi mặc định trong Cài đặt, thì dùng mặc định.
  const usual = JSON.stringify(app.boot.prefs.scan), o = d.o && d.usual === usual ? d.o : app.boot.prefs.scan, { countries, ...rest } = o
  const places = countries.length ? countries : [ANY], ready = n > 0 && rest.durations.length > 0
  async function add() {
    setBusy(true)
    const ok = await app.run(async () => {
      const each = d.mode === 'tukhoa' ? lines.map(t => Object.fromEntries(places.map(c => [c, t]))) : await Promise.all(d.ids.map(async id => { const t = await call<Record<string, string>>('terms', id); return Object.fromEntries(places.map(c => [c, t[c]!])) }))
      return app.enqueue(each.map(terms => ({ terms, ...rest })))
    })
    if (ok) set({ text: '', ids: [] }); setBusy(false)
  }
  const waiting = s?.items.filter(i => i.state === 'cho').length ?? 0, done = s?.items.filter(i => i.state === 'xong') ?? []
  const act = (...a: [string, ...unknown[]]) => void app.run(() => call(...a))
  const order = [...(s?.items ?? [])].sort((a, b) => rank(a, s!.running) - rank(b, s!.running) || (a.state === 'xong' ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : a.id - b.id))
  return <><header className="head"><h1>{tr('Danh sách chờ quét')}</h1><p>{tr('Xếp sẵn nhiều từ khóa. Khi app đang mở, app tự quét lần lượt.')}</p></header>
    <form className="scan" onSubmit={e => { e.preventDefault(); if (ready && !busy) void add() }}>
      <div className="tabs" role="group" aria-label={tr('Thêm từ')}>{([['tukhoa', tr('Từ khóa')], ['chude', tr('Thể loại')]] as const).map(([m, t]) => <button type="button" key={m} aria-pressed={d.mode === m} onClick={() => set({ mode: m })}>{t}</button>)}</div>
      {d.mode === 'tukhoa' ? <label className="block">{tr('Mỗi dòng một từ khóa')}<textarea rows={4} value={d.text} onChange={e => set({ text: e.target.value })} placeholder={'history documentary\nunsolved mysteries'} /></label>
        : <div className="chosen"><button type="button" onClick={() => setChoosing(true)}><Icon n="filter" />{d.ids.length ? tr('Đổi thể loại') : tr('Chọn thể loại')}</button><p className="muted">{d.ids.length ? d.ids.map(catName).join('; ') : tr`Tối đa ${MAX} thể loại mỗi lần. App điền từ khóa cho từng nước.`}</p></div>}
      <Options v={o} set={p => set({ o: { ...o, ...p }, usual })} />
      {d.mode === 'chude' && <TranslateTopics ids={d.ids} countries={countries} onDone={() => {}} />}
      <div className="go"><button className="primary" disabled={!ready || busy}><Icon n="add" />{busy ? tr('Đang thêm…') : n > 1 ? tr`Thêm ${n} mục` : tr('Thêm vào danh sách')}</button>
        <p className="muted">{!rest.durations.length ? tr('Chọn ít nhất một độ dài.') : tr('Danh sách chờ dùng chung lượt tìm hằng ngày của YouTube với các trang khác.')}</p></div>
    </form>
    {choosing && <CategoryPicker now={d.ids} max={MAX} onClose={() => setChoosing(false)} onPick={ids => { setChoosing(false); set({ ids }) }} />}
    {s && s.items.length > 0 ? <>
      {s.paused ? <p className="note">{tr('Đang tạm dừng. Bấm Chạy tiếp để quét các mục còn lại.')}</p> : s.wait && waiting > 0 && <p className="warn">{tr`${s.wait.message} App tự chạy tiếp lúc ${dateTime(s.wait.until)}.`} <button className="text" onClick={() => act('queuePause', false)}>{tr('Thử lại ngay')}</button></p>}
      <div className="bar pick"><p aria-live="polite">{waiting ? tr`Còn ${fmt(waiting)} mục đang chờ` : tr('Đã quét hết danh sách')}{done.length > 0 && waiting > 0 && tr`, đã xong ${fmt(done.length)}`}</p><span className="grow" />
        {(waiting > 0 || s.paused) && <button onClick={() => act('queuePause', !s.paused)}><Icon n={s.paused ? 'play' : 'pause'} />{s.paused ? tr('Chạy tiếp') : tr('Tạm dừng')}</button>}
        {done.length > 0 && <button onClick={() => act('queueClear')}><Icon n="clear" />{tr('Dọn mục đã xong')}</button>}</div>
      <div className="scroll"><table className="keys"><thead><tr><th>{tr('Từ khóa')}</th><th>{tr('Trạng thái')}</th><th><span className="sr">{tr('Thao tác')}</span></th></tr></thead><tbody>{order.map(i => <Line key={i.id} i={i} running={i.id === s.running} act={act} />)}</tbody></table></div></>
      : <div className="empty"><p>{tr('Chưa có mục nào đang chờ.')}</p><p>{tr('Khi YouTube hết lượt trong ngày, app dừng lại và hôm sau tự chạy tiếp, miễn là app đang mở hoặc chạy nền.')}</p></div>}</>
}
const rank = (i: QueueItem, running: number | null) => i.id === running ? 0 : { loi: 1, cho: 2, xong: 3 }[i.state]
function Line({ i, running, act }: { i: QueueItem; running: boolean; act(...a: [string, ...unknown[]]): void }) {
  const app = useApp(), q = i.query, name = words(q)
  return <tr><td>{name}<span className="why"><Country list={Object.keys(q.terms)} max={4} /> {tr`Đăng trong ${tr(PERIOD[q.days] ?? '')}`}</span></td>
    <td className="state">{running ? <b>{tr('Đang quét…')}</b> : i.state === 'cho' ? tr('Đang chờ') : i.state === 'xong' ? <>{tr`Xong, ${fmt(i.count)} video`}<span className="why">{dateTime(i.doneAt!)}{i.note && tr`. Có nước chưa quét được: ${i.note}`}</span></> : <>{tr('Chưa quét được')}<span className="why">{i.note}</span></>}</td>
    <td><div className="rowacts">{i.state === 'xong' && <button onClick={() => app.openQuery(q, true)}>{Date.now() - i.doneAt! > 30 * 86_400_000 ? <><Icon n="refresh" />{tr('Quét lại')}</> : <><Icon n="right" />{tr('Mở kết quả')}</>}</button>}{i.state === 'loi' && <button onClick={() => act('queueRetry', i.id)}><Icon n="refresh" />{tr('Thử lại')}</button>}
      <button className="quiet" disabled={running} aria-label={tr`Xóa khỏi danh sách: ${name}`} title={tr('Xóa khỏi danh sách')} onClick={() => act('queueRemove', i.id)}><Icon n="del" /></button></div></td></tr>
}
