import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { spanText } from '../core/clock.ts'
import { arrange, type Block, blocks, due, isFew, left, nameOf, nextTime, type Show, type Sort, turns, wider } from '../core/lineup.ts'
import type { Word } from '../core/queueai.ts'
import type { Query, QueueItem, QueueStatus } from '../core/types.ts'
import { countryName } from '../core/places.ts'
import { Doing } from './Doing.tsx'
import { call, callLive, dateTime, fmt, Icon, Nation, useAi, useApp } from './lib.tsx'
import { type Action, Menu } from './Menu.tsx'
import { Batch, usePicks } from './Pick.tsx'
import { QueueAdd, unfinished } from './QueueAdd.tsx'
import { AskButton, AskState, useAsk, Words } from './QueueAi.tsx'
import { type Change, QueueEdit } from './QueueEdit.tsx'
import { QueueMerged, type Step } from './QueueMerged.tsx'
import { type Dragging, place, QueueRow, stale, wideText } from './QueueRow.tsx'
import { Blank, SplitDialog } from './Split.tsx'
import { stepText, Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

// Giữ cách đang xem khi sang trang khác rồi quay lại.
let seen: { text: string; state: Show; country: string; sort: Sort } = { text: '', state: '', country: '', sort: '' }
const shut = new Set<string>()
type Busy = { what: 'xuat'; step: Step | null; of: number; since: number } | null

export function QueuePage() {
  const app = useApp(), s = app.queue, [adding, setAdding] = useState<boolean | null>(unfinished() || null), [view, setView] = useState(seen), [merged, setMerged] = useState<{ ids: number[]; title: string } | null>(null), [open, setOpen] = useState<number | null>(null), [editing, setEditing] = useState<QueueItem[] | null>(null), [splitting, setSplitting] = useState<{ text: string; country: string } | null>(null), [busy, setBusy] = useState<Busy>(null), [, redraw] = useState(0), [ticked, setTicked] = useState<ReadonlySet<string>>(new Set()), top = useRef<HTMLDivElement>(null), at = useRef(0)
  const look = (p: Partial<typeof seen>) => { seen = { ...seen, ...p }; setView(seen) }, items = s?.items ?? [], running = s?.running ?? null
  const shown = useMemo(() => arrange(items, view, running), [items, view, running]), groups = useMemo(() => blocks(shown, items), [shown, items]), flat = groups.flatMap(g => shut.has(g.name) ? [] : g.items)
  const p = usePicks('muc', useMemo(() => flat.map(i => String(i.id)), [shown, groups, shut.size]), useMemo(() => items.map(i => String(i.id)), [items]), [ticked, setTicked]), chosen = items.filter(i => p.on.includes(String(i.id)))
  const plain = !view.text && !view.state && !view.country && !view.sort, drag = useDrag(flat.filter(i => i.state === 'cho' && i.id !== running), groups, plain)
  if (!s) return <><Head /><Waiting text={tr('Đang mở danh sách…')} look="dong" /></>

  const ready = (l: QueueItem[]) => l.filter(i => i.state === 'xong' && !stale(i)), change = (ids: number[], c: Change, done: string) => void app.run(async () => app.undo(done, await call<number>('queueEdit', ids, c), tr('Đã trả lại như cũ.')))
  const again = (ids: number[]) => void app.run(async () => app.undo(ids.length > 1 ? tr`Đang quét lại ${ids.length} mục. Video chưa từng thấy sẽ có nhãn Mới.` : tr('Đang quét lại. Video chưa từng thấy sẽ có nhãn Mới.'), await call<number>('queueAgain', ids), tr('Đã trả lại kết quả cũ.')))
  const drop = (ids: number[]) => void app.run(async () => app.undo(ids.length > 1 ? tr`Đã xóa ${ids.length} mục.` : tr('Đã xóa khỏi danh sách.'), await call<number>('queueRemove', ids), tr('Đã trả lại các mục vừa xóa.')))
  const merge = (l: QueueItem[], title: string) => { at.current = document.querySelector('main')!.scrollTop; setMerged({ ids: ready(l).map(i => i.id), title }); document.querySelector('main')!.scrollTop = 0 }
  const excel = (l: QueueItem[]) => app.run(async () => {
    setBusy({ what: 'xuat', step: null, of: l.length, since: Date.now() })
    try { const path = await callLive<string | null, Step>('hang:xuat', step => setBusy(b => b && { ...b, step }), 'exportQueue', l.map(i => i.id)); if (path) { app.toast(tr('Đã lưu file Excel.')); app.mew(tr`Xuất Excel xong, ${l.length} từ khóa nha!`) } } finally { setBusy(null) }
  })
  const close = () => { setMerged(null); requestAnimationFrame(() => document.querySelector('main')?.scrollTo(0, at.current)) }
  if (merged) return <QueueMerged key={merged.ids.join()} ids={merged.ids} title={merged.title} onBack={close} />

  const few = items.filter(i => isFew(i) && !stale(i)), days = few.map(i => wider(i.query).find(w => w.kind === 'ngay')).filter(w => !!w), widest = days.length > 1 ? days.sort((a, b) => b.patch.days! - a.patch.days!)[0]! : null
  const places = [...new Set(items.flatMap(i => Object.keys(i.query.terms)))], adder = adding ?? !items.length, done = ready(items), openAdd = () => { setAdding(true); requestAnimationFrame(() => { top.current?.scrollIntoView({ block: 'start' }); top.current?.querySelector<HTMLElement>('textarea, input')?.focus() }) }
  const turn = turns(items, running, Date.now()), named = groups.some(g => g.name), names = [...new Set(items.flatMap(i => i.group ?? []))]
  return <><Head>{!adder && <button type="button" className="primary" onClick={openAdd}><Icon n="add" />{tr('Thêm từ khóa')}</button>}</Head>
    <div ref={top}>{adder && <QueueAdd items={items} usual={s.usual} onDone={() => setAdding(false)} onClose={items.length ? () => setAdding(false) : null} />}</div>
    {items.length > 0 ? <>
      <Progress s={s} state={view.state} pick={state => look({ state })}>{done.length > 1 && <button type="button" onClick={() => merge(done, tr`${done.length} từ khóa`)}><Icon n="list" />{tr('Gộp kết quả')}</button>}<Menu icon="more" bare label={tr('Việc cho cả danh sách')} items={[{ icon: 'out', text: tr('Xuất Excel cả danh sách'), note: tr('mỗi từ khóa một trang'), run: () => void excel(items) }, ...(items.some(i => i.state === 'loi') ? [{ icon: 'refresh', text: tr('Thử lại các mục lỗi'), run: () => again(items.filter(i => i.state === 'loi').map(i => i.id)) } as Action] : []), ...(items.some(i => i.state === 'xong' && !i.every) ? [{ icon: 'clear', text: tr('Dọn mục đã xong'), note: tr('mục lặp lại thì giữ'), run: () => void app.run(async () => app.undo(tr('Đã dọn các mục đã xong.'), await call<number>('queueClear'), tr('Đã trả lại các mục vừa dọn.'))) } as Action] : [])]} /></Progress>
      {busy && <div className="q-busy"><Doing done={[]} now={busy.step ? tr`Đang ghi “${busy.step.name}” vào Excel (${busy.step.at} trong ${busy.step.of})…` : tr('Đang mở nơi lưu file…')} at={busy.step?.at ?? 0} total={busy.step?.of ?? busy.of} since={busy.since} /></div>}
      {few.length > 1 && view.state !== 'it' && <div className="q-tip"><Icon n="info" /><p>{tr`${few.length} từ khóa ra dưới 10 video. Thường là do từ quá dài, hoặc khoảng ngày quá ngắn.`}</p>{widest && <button type="button" onClick={() => change(few.map(i => i.id), widest.patch, tr`Đã nới ${few.length} mục. App đang quét lại.`)}><Icon n="lich" />{tr`${wideText(widest)}, cả ${few.length} từ`}</button>}<button type="button" className="ghost" onClick={() => look({ state: 'it' })}><Icon n="filter" />{tr('Chỉ xem các từ này')}</button></div>}
      <div className="bar q-tools"><label className="grow"><span className="sr">{tr('Tìm trong danh sách')}</span><input data-find value={view.text} placeholder={tr('Tìm từ khóa hoặc nhóm (Ctrl+F)')} onChange={e => look({ text: e.target.value })} /></label>
        {places.length > 1 && <label className="inline">{tr('Nước')}<select value={places.includes(view.country) ? view.country : ''} onChange={e => look({ country: e.target.value })}><option value="">{tr('Tất cả')}</option>{places.map(c => <Nation key={c} c={c} />)}</select></label>}
        <label className="inline">{tr('Xếp theo')}<select value={view.sort} onChange={e => look({ sort: e.target.value as Sort })}><option value="">{tr('Thứ tự quét')}</option><option value="luc">{tr('Mới xong nhất')}</option><option value="video">{tr('Nhiều video nhất')}</option><option value="ten">{tr('Tên')}</option></select></label>{!plain && <button type="button" className="ghost" onClick={() => look({ text: '', state: '', country: '', sort: '' })}><Icon n="clear" />{tr('Bỏ lọc')}</button>}</div>
      {!shown.length && <p className="empty">{tr('Không có mục nào khớp. Bấm Bỏ lọc để xem lại cả danh sách.')}</p>}
      {groups.map(g => <Group key={g.name} g={g} named={named} s={s} toggle={() => { if (!shut.delete(g.name)) shut.add(g.name); redraw(n => n + 1) }} merge={() => merge(g.every, g.name)} count={ready(g.every).length} excel={() => void excel(g.every)} again={() => again(g.every.filter(i => i.state !== 'cho').map(i => i.id))} rename={group => change(g.every.map(i => i.id), { group }, group ? tr`Đã đổi tên nhóm thành "${group}".` : tr('Đã bỏ nhóm, các từ khóa vẫn còn.'))} drop={() => drop(g.every.map(i => i.id))}>
        <ul className="q-list">{g.items.map(i => <QueueRow key={i.id} i={i} s={s} p={p} turn={turn.get(i.id)} drag={plain ? drag : null} open={open === i.id} setOpen={on => setOpen(on ? i.id : null)} edit={setEditing} split={(text, country) => setSplitting({ text, country })} change={change} drop={drop} again={again} />)}</ul></Group>)}
      <Batch p={p}>{ready(chosen).length > 1 && <button type="button" onClick={() => merge(chosen, tr`${ready(chosen).length} từ khóa`)}><Icon n="list" />{tr('Gộp kết quả')}</button>}<button type="button" onClick={() => { again(chosen.map(i => i.id)); p.done() }}><Icon n="refresh" />{tr('Quét lại')}</button><button type="button" onClick={() => setEditing(chosen)}><Icon n="sua" />{tr('Sửa')}</button><Menu icon="more" bare label={tr('Việc khác')} items={[{ icon: 'out', text: tr('Xuất Excel'), run: () => void excel(chosen) }, { icon: 'del', text: tr('Xóa khỏi danh sách'), run: () => { drop(chosen.map(i => i.id)); p.done() } }]} /></Batch></>
      : !adder && <div className="empty"><p>{tr('Danh sách đang trống.')}</p></div>}
    {editing && <QueueEdit items={editing} groups={names} onClose={() => setEditing(null)} onSave={c => { change(editing.map(i => i.id), c, editing.length > 1 ? tr`Đã sửa ${editing.length} mục.` : tr('Đã sửa.')); setEditing(null); setTicked(new Set()) }} />}
    {splitting && <SplitDialog text={splitting.text} country={splitting.country} opts={{ days: app.boot.prefs.scan.days, durations: app.boot.prefs.scan.durations, order: app.boot.prefs.scan.order }} result={null} onClose={() => setSplitting(null)} />}</>
}
const Head = ({ children }: { children?: ReactNode }) => <header className="head"><h1>{tr('Danh sách chờ quét')}</h1><p>{tr('App tự quét lần lượt rồi báo cho bạn.')}</p>{children && <div className="acts">{children}</div>}</header>

/** Kéo thả để đổi thứ tự quét. Mục vừa thả nằm ngay trước mục đang trỏ tới, và vào luôn nhóm của mục đó. */
function useDrag(line: QueueItem[], groups: Block[], on: boolean): Dragging {
  const app = useApp(), [from, setFrom] = useState<number | null>(null), [over, setOver] = useState<number | null>(null), end = () => { setFrom(null); setOver(null) }, go = (id: number, before: number | null) => void app.run(() => call('queueMove', id, before))
  const a0 = line.findIndex(i => i.id === from), b0 = line.findIndex(i => i.id === over), after = a0 >= 0 && a0 < b0 && line[a0]!.group === line[b0]!.group
  return { from, over, after, end, start: setFrom, hover: id => { if (id !== over) setOver(id) },
    // Kéo xuống thì thả vào sau mục đang trỏ tới, kéo lên thì thả vào trước, đúng như mắt thấy.
    drop: () => { const id = from; end(); if (!on || id === null || a0 < 0 || b0 < 0 || a0 === b0) return; go(id, after ? line[b0 + 1]?.id ?? null : line[b0]!.id) },
    step: (id, by) => { const a = line.findIndex(i => i.id === id), to = by < 0 ? line[a - 1] : line[a + 1]; if (on && to) go(id, by < 0 ? to.id : line[a + 2]?.id ?? null) } }
}

/** Bảng tiến độ: app đang làm gì, xong tới đâu, còn bao lâu. Các con số bấm được để lọc. */
function Progress({ s, state, pick, children }: { s: QueueStatus; state: Show; pick(s: Show): void; children: ReactNode }) {
  const app = useApp(), [now, setNow] = useState(Date.now), on = s.items.find(i => i.id === s.running), many = (f: (i: QueueItem) => boolean) => s.items.filter(f).length, waiting = many(i => i.state === 'cho'), ready = many(i => i.id !== s.running && due(i, now)), done = s.items.length - waiting, rest = left(s, now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), s.running === null ? 30_000 : 1000); return () => clearInterval(t) }, [s.running === null])
  const next = s.items.map(nextTime).filter((t): t is number => t !== null && t > now).sort((a, b) => a - b)[0], act = (name: string, ...a: unknown[]) => void app.run(() => call(name, ...a)), fails = many(i => i.state === 'loi')
  const title = on ? tr`Đang quét “${nameOf(on.query)}”` : s.wait && waiting ? tr('Đang nghỉ, sẽ tự chạy tiếp') : s.paused && waiting ? tr('Đang tạm dừng') : ready ? tr('Sắp quét mục tiếp theo') : waiting ? tr('Đang chờ tới giờ hẹn') : fails ? tr`Đã quét hết, ${fails} mục bị lỗi` : tr('Đã quét hết danh sách')
  const note = on ? [stepText(s.step), s.got ? tr`Đã thấy ${fmt(s.got)} video.` : '', s.paused && waiting > 1 ? tr('Xong mục này thì tạm dừng.') : ''].filter(Boolean).join(' ') : s.wait && waiting ? tr`${s.wait.message} App tự chạy tiếp lúc ${dateTime(s.wait.until)}.` : s.paused && waiting ? tr('Bấm Chạy tiếp để quét các mục còn lại.') : ready ? tr('App quét lần lượt, bạn cứ làm việc khác.') : next ? tr`Lần quét tới: ${dateTime(next)}, khi app đang mở hoặc chạy nền.` : fails ? tr('Bấm Lỗi để xem và thử lại.') : tr('Bấm Xem nhanh ở từng từ khóa, hoặc Gộp kết quả để xem chung một bảng.')
  const tabs: [Show, string, number][] = [['', tr('Tất cả'), s.items.length], ['cho', tr('Đang chờ'), waiting], ['xong', tr('Xong'), many(i => i.state === 'xong')], ['loi', tr('Lỗi'), fails], ['moi', tr('Có video mới'), many(i => !!i.fresh)], ['it', tr('Ra ít video'), many(isFew)]]
  return <section className="q-now" data-on={on ? true : undefined} aria-label={tr('Tiến độ quét')}>
    <div className="q-now-top"><span className="q-mark">{on ? <i className="spin" aria-hidden="true" /> : <Icon n={s.wait && waiting ? 'gio' : s.paused && waiting ? 'pause' : waiting ? 'lich' : fails ? 'loi' : 'check'} />}</span><div className="q-now-text" role="status"><b>{title}</b><p>{note}</p></div>
      <div className="acts">{s.wait && waiting > 0 && <button type="button" onClick={() => act('queuePause', false)}><Icon n="refresh" />{tr('Thử lại ngay')}</button>}{(waiting > 0 || s.paused) && <button type="button" className={s.paused ? 'primary' : undefined} onClick={() => act('queuePause', !s.paused)}><Icon n={s.paused ? 'play' : 'pause'} />{s.paused ? tr('Chạy tiếp') : tr('Tạm dừng')}</button>}{children}</div></div>
    {(waiting > 0 || on) && <div className="q-meter"><progress max={s.items.length} value={done} aria-label={tr('Số mục đã quét')} /><span className="clock">{tr`${done} trong ${s.items.length} mục`}{rest !== null && <>, {rest < 3 ? tr('sắp xong') : tr`còn khoảng ${spanText(rest)}`}</>}</span></div>}
    <div className="tabs" role="group" aria-label={tr('Lọc theo trạng thái')}>{tabs.filter(([k, , n]) => !k || n > 0 || k === state).map(([k, t, n]) => <button type="button" key={k} aria-pressed={state === k} onClick={() => pick(k)}>{t} <small>{fmt(n)}</small></button>)}</div></section>
}

/** Một nhóm từ khóa: gấp mở được, có tiến độ riêng. Chưa chia nhóm nào thì chỉ hiện danh sách. */
function Group({ g, named, s, toggle, merge, count, excel, again, rename, drop, children }: { g: Block; named: boolean; s: QueueStatus; toggle(): void; merge(): void; count: number; excel(): void; again(): void; rename(name: string | null): void; drop(): void; children: ReactNode }) {
  const [name, setName] = useState<string | null>(null), [more, setMore] = useState(false), shutNow = named && shut.has(g.name), here = g.every.some(i => i.id === s.running), title = g.name || tr('Chưa có nhóm')
  const gap = <button type="button" className="ghost" aria-expanded={more} onClick={() => setMore(!more)}><Icon n={more ? 'up' : 'ai'} />{tr('Tìm góc còn thiếu')}</button>
  return <section className="q-group">{named && <header><button type="button" className="asbtn" aria-expanded={!shutNow} onClick={toggle}><Icon n={shutNow ? 'right' : 'down'} /><b>{title}</b></button>
      {name !== null ? <form className="join" onSubmit={e => { e.preventDefault(); if (name.trim()) rename(name.trim()); setName(null) }}><input autoFocus aria-label={tr('Tên nhóm')} value={name} maxLength={60} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setName(null) } }} /><button disabled={!name.trim()}><Icon n="save" />{tr('Lưu')}</button></form>
        : <><span className="q-part">{here && <i className="spin" aria-hidden="true" />}<progress max={g.all} value={g.done} aria-label={tr`Tiến độ của nhóm ${title}`} /><small>{tr`${g.done} trong ${g.all} xong`}</small></span><span className="grow" />{gap}{count > 1 && <button type="button" className="ghost" onClick={merge}><Icon n="list" />{tr('Gộp kết quả')}</button>}
          <Menu label={tr`Việc cho nhóm ${title}`} items={[{ icon: 'sua', text: g.name ? tr('Đổi tên nhóm') : tr('Đặt tên nhóm'), run: () => setName(g.name) }, { icon: 'refresh', text: tr('Quét lại cả nhóm'), run: again }, { icon: 'out', text: tr('Xuất Excel nhóm này'), run: excel }, ...(g.name ? [{ icon: 'clear', text: tr('Bỏ nhóm'), note: tr('từ khóa vẫn còn'), run: () => rename(null) } as Action] : []), { icon: 'del', text: tr('Xóa cả nhóm'), run: drop }]} /></>}</header>}
    {!named && g.every.length > 1 && <div className="q-under q-more">{gap}</div>}{more && <Missing g={g} onDone={() => setMore(false)} />}{!shutNow && children}</section>
}
/** AI đọc các từ khóa của nhóm rồi viết những góc chưa có, dùng đúng cách quét của nhóm. */
function Missing({ g, onDone }: { g: Block; onDone(): void }) {
  const app = useApp(), { name: who } = useAi(), a = useAsk<Word[]>('thieu', `thieu:${g.name}`), base = g.every[0]!.query, country = place(base), list = (a.shown as Word[] | null) ?? [], [off, setOff] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false)
  const words = g.every.map(i => nameOf(i.query)).slice(0, 100), ask = () => void a.ask({ words, country }).then(r => { if (r) app.mew(tr`Tìm thêm được ${(r as Word[]).length} góc mới rồi!`) }), take = list.filter(w => !off.has(w.text))
  useEffect(() => { if (who && !a.busy && !a.got && !a.error) ask() }, [])
  const add = async () => {
    setBusy(true); const q = (t: string): Query => ({ ...base, terms: Object.fromEntries(Object.keys(base.terms).map(c => [c, t])) })
    await app.run(async () => { const { added, undo } = await call<{ added: number; undo: number }>('queueFill', take.map(w => ({ list: [q(w.text)], extra: { ...(g.name && { group: g.name }), mean: w.vi } }))); app.undo(added ? tr`Đã thêm ${added} mục vào danh sách chờ.` : tr('Các mục này đã có trong danh sách chờ.'), undo, tr('Đã bỏ các mục vừa thêm.')); a.clear(); onDone() }); setBusy(false)
  }
  return <section className="q-help" aria-busy={a.busy}><p>{tr`AI đọc ${words.length} từ khóa của bạn rồi viết những góc chưa có. Bỏ dấu từ nào thì từ đó không được thêm.`}</p>
    {!who && <div className="q-under"><AskButton text={tr('Tìm góc còn thiếu')} run={ask} /></div>}<AskState a={a} sent={tr`Đã gửi ${words.length} từ khóa cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang viết góc thứ ${list.length}…`} />
    {list.length > 0 ? <Words list={list} writing={a.busy} has={t => !off.has(t)} flip={(t, on) => setOff(x => { const n = new Set(x); if (on) n.delete(t); else n.add(t); return n })} /> : a.busy && <Blank n={4} two />}
    {list.length > 0 && !a.busy && <div className="q-under"><button type="button" className="primary" disabled={!take.length || busy} onClick={() => void add()}><Icon n="add" />{g.name ? tr`Thêm ${take.length} từ vào nhóm` : tr`Thêm ${take.length} từ`}</button><button type="button" className="ghost" onClick={ask}><Icon n="ai" />{tr('Viết lại')}</button><p className="muted">{tr`Quét như các từ đang có: ${Object.keys(base.terms).map(countryName).join(', ')}.`}</p></div>}</section>
}
