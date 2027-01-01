import { type DragEvent, type KeyboardEvent, useEffect, useState } from 'react'
import { isFew, nameOf, type Patch, termOf, wider } from '../core/lineup.ts'
import { ANY } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import type { Word } from '../core/queueai.ts'
import type { Query, QueueItem, QueueStatus, Row } from '../core/types.ts'
import { Peek } from './Cover.tsx'
import { call, Country, dateTime, fmt, Icon, Link, New, useAi, useApp } from './lib.tsx'
import { type Action, Menu } from './Menu.tsx'
import { Tick, type usePicks } from './Pick.tsx'
import { everyText } from './QueueAdd.tsx'
import { AskButton, AskState, useAsk } from './QueueAi.tsx'
import { useCopy } from './Rich.tsx'
import { Blank } from './Split.tsx'
import { stepText } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

const PERIOD = Object.fromEntries(DAYS) as Record<number, string>, KEEP = 30 * 86_400_000
export const place = (q: Query) => Object.keys(q.terms)[0] ?? ANY
/** Kết quả quá 30 ngày thì app đã xóa theo quy định của YouTube, phải quét lại. */
export const stale = (i: QueueItem) => i.state === 'xong' && Date.now() - i.doneAt! > KEEP
export const wideText = (p: { kind: 'ngay' | 'nuoc' | 'dai'; patch: Patch }) => p.kind === 'ngay' ? tr`Tìm trong ${tr(PERIOD[p.patch.days!] ?? '')}` : p.kind === 'nuoc' ? tr('Tìm ở mọi nước') : tr('Lấy cả hai độ dài')
/** Việc kéo thả: mục đang kéo, mục đang được trỏ tới, và các tay cầm. null: đang lọc hoặc xếp kiểu khác nên không đổi thứ tự được. */
export interface Dragging { from: number | null; over: number | null; /** Thả thì nằm sau mục đang trỏ tới. */ after: boolean; start(id: number): void; hover(id: number): void; drop(): void; end(): void; step(id: number, by: 1 | -1): void }
interface Props { i: QueueItem; s: QueueStatus; /** Quét lượt thứ mấy. */ turn?: number; p: ReturnType<typeof usePicks>; drag: Dragging | null; open: boolean; setOpen(on: boolean): void; edit(l: QueueItem[]): void; split(text: string, country: string): void; change(ids: number[], patch: Patch & { group?: string | null; every?: number | null; after?: number | null }, done: string): void; drop(ids: number[]): void; again(ids: number[]): void }

/** Một mục trong danh sách: đang ra sao, và việc nên bấm tiếp theo. */
export function QueueRow({ i, s, turn, p, drag, open, setOpen, edit, split, change, drop, again }: Props) {
  const app = useApp(), copy = useCopy(), q = i.query, name = nameOf(q), all = termOf(q), sub = [all === name ? '' : all.slice(name.length + 2), i.mean].filter(Boolean).join('. '), running = i.id === s.running, done = i.state === 'xong', few = isFew(i), old = stale(i), later = i.state === 'cho' && !!i.after && i.after > Date.now(), place1 = place(q), at = place1 === ANY ? '' : place1
  const niche = () => app.run(async () => { const n = await call<{ id: number }>('createNiche', name); await call('patchNiche', n.id, { query: q }); app.reload(true); app.toast(tr`Đã lưu thành ngách "${name}".`); app.openNiche(n.id) })
  const todo: Action[] = [
    ...(done ? [{ icon: 'refresh', text: tr('Quét lại'), note: tr('đánh dấu video mới'), run: () => again([i.id]) }, { icon: 'luu', text: tr('Lưu thành ngách'), run: () => void niche() }] as Action[] : []),
    ...(i.state === 'cho' && drag ? [{ icon: 'up', text: tr('Chuyển lên'), run: () => drag.step(i.id, -1) }, { icon: 'down', text: tr('Chuyển xuống'), run: () => drag.step(i.id, 1) }] as Action[] : []),
    { icon: 'chianho', text: tr('Chia nhỏ từ khóa này'), run: () => split(name, place1) }, { icon: 'ytuong', text: tr('10 video để làm'), run: () => app.pitch({ topic: name, country: at }) }, { icon: 'doben', text: tr('Xem độ bền chủ đề'), run: () => app.topic(name) },
    { icon: 'chep', text: tr('Chép từ khóa'), run: () => copy(all) }, { icon: 'sua', text: tr('Sửa từ khóa, cách quét, lịch'), run: () => edit([i]) }, ...(i.every ? [{ icon: 'clear', text: tr('Thôi quét lặp lại'), run: () => change([i.id], { every: null }, tr('Đã thôi quét lặp lại.')) }] as Action[] : []), { icon: 'del', text: tr('Xóa khỏi danh sách'), run: () => drop([i.id]) }]
  const over = drag && i.state === 'cho' && !running ? { onDragOver: (e: DragEvent) => { if (drag.from === null) return; e.preventDefault(); drag.hover(i.id) }, onDrop: (e: DragEvent) => { e.preventDefault(); drag.drop() } } : {}
  const keys = (e: KeyboardEvent) => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); drag!.step(i.id, e.key === 'ArrowUp' ? -1 : 1) }
  const look = running ? 'chay' : later ? 'hen' : few ? 'it' : i.state
  return <li className="q-row" data-look={look} data-over={drag?.over === i.id && drag.from !== i.id ? drag.after ? 'sau' : 'truoc' : undefined} data-from={drag?.from === i.id || undefined} {...over}>
    <div className="q-line">{drag && i.state === 'cho' && !running ? <button type="button" className="q-grip" draggable aria-label={tr`Đổi chỗ ${name}. Bấm mũi tên lên hoặc xuống`} title={tr('Kéo để đổi thứ tự')} onKeyDown={keys} onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); const li = e.currentTarget.closest('li')!; e.dataTransfer.setDragImage(li, 20, 20); drag.start(i.id) }} onDragEnd={drag.end}><Icon n="keo" /></button> : <span className="q-grip" />}
      <Tick p={p} id={String(i.id)} name={name} />
      <span className="q-mark">{running ? <i className="spin" aria-hidden="true" /> : <Icon n={look === 'loi' ? 'loi' : look === 'hen' ? 'lich' : look === 'cho' ? 'gio' : look === 'it' ? 'info' : 'check'} />}</span>
      <div className="q-name"><b>{name}</b>{sub && <span className="why q-mean">{sub}</span>}<span className="why"><Country list={Object.keys(q.terms)} max={3} /> {tr`Đăng trong ${tr(PERIOD[q.days] ?? '')}`}{i.every && <span className="q-every"><Icon n="refresh" />{everyText(i.every)}</span>}</span></div>
      <div className="q-state" aria-live={running ? 'polite' : undefined}>{running ? <><b>{stepText(s.step)}</b><span className="why">{s.got ? tr`Đã thấy ${fmt(s.got)} video` : tr('Đang hỏi YouTube')}</span></>
        : i.state === 'loi' ? <><b>{tr('Chưa quét được')}</b><span className="why">{i.note}</span></>
        : done ? <><b>{old ? tr('Kết quả đã hết hạn') : tr`${fmt(i.count)} video`}{!!i.fresh && !old && <mark className="new">{tr`${i.fresh} mới`}</mark>}</b><span className="why">{tr`Xong ${dateTime(i.doneAt!)}`}{i.note && tr`. Có nước chưa quét được: ${i.note}`}{i.every && tr`. Lần sau ${dateTime(i.doneAt! + i.every * 86_400_000)}`}</span></>
        : <><b>{later ? tr`Hẹn ${dateTime(i.after!)}` : turn === 1 ? tr('Tiếp theo') : tr('Đang chờ')}</b><span className="why">{[turn && turn > 1 && tr`Lượt thứ ${turn}`, i.doneAt && tr`Lần trước ${dateTime(i.doneAt)}`].filter(Boolean).join('. ')}</span></>}</div>
      <div className="rowacts">{running ? null : i.state === 'cho' ? <button type="button" onClick={() => app.run(() => call('queueFirst', i.id))}><Icon n="play" />{tr('Quét ngay')}</button> : i.state === 'loi' || old ? <button type="button" onClick={() => again([i.id])}><Icon n="refresh" />{i.state === 'loi' ? tr('Thử lại') : tr('Quét lại')}</button>
          : <><button type="button" aria-expanded={open} className={few ? 'soft' : undefined} onClick={() => setOpen(!open)}><Icon n={open ? 'up' : 'down'} />{open ? tr('Thu gọn') : few ? tr('Gỡ giúp') : tr('Xem nhanh')}</button>{!few && <button type="button" onClick={() => app.openQuery(q, true)}><Icon n="right" />{tr('Mở kết quả')}</button>}</>}
        {!running && <Menu label={tr`Việc khác với ${name}`} items={todo} />}</div></div>
    {open && done && !old && <div className="q-open">{few && <Widen i={i} change={change} />}<Look i={i} /></div>}</li>
}
/** Năm video nhiều view nhất của một mục, đọc từ kết quả đã có trong máy. */
function Look({ i }: { i: QueueItem }) {
  const app = useApp(), [got, setGot] = useState<{ rows: Row[]; all: number } | null | undefined>(undefined)
  useEffect(() => { let live = true; setGot(undefined); void app.run(() => call<{ rows: Row[]; all: number } | null>('queueLook', i.id)).then(r => { if (live) setGot(r ?? null) }); return () => { live = false } }, [i.id, i.doneAt])
  if (got === undefined) return <Blank n={2} />
  if (!got?.rows.length) return i.count ? <p className="muted">{tr('Kết quả này không còn trong máy. Bấm Quét lại để lấy số mới.')}</p> : null
  return <><div className="q-under"><h4>{got.all > got.rows.length ? tr`${got.rows.length} video nhiều view nhất` : tr('Các video tìm thấy')}</h4><span className="grow" /><button type="button" className="text" onClick={() => app.openQuery(i.query, true)}>{tr`Mở cả ${fmt(got.all)} video`}</button></div>
    <ul className="q-top">{got.rows.map(r => <li key={r.video.id}><Peek r={r} rows={got.rows} /><div><Link href={`https://www.youtube.com/watch?v=${r.video.id}`} className="title">{r.fresh && <New />}{r.video.title}</Link><small><b>{tr`${fmt(r.video.views)} view`}</b><button type="button" className="chan" onClick={() => app.openChannel(r.video.channelId)}>{r.video.channelTitle}</button></small></div></li>)}</ul></>
}
/** Mục ra ít video: các cách nới, bấm là quét lại ngay. */
function Widen({ i, change }: Pick<Props, 'i' | 'change'>) {
  const { name: who } = useAi(), first = Object.values(i.query.terms)[0] ?? '', a = useAsk<Word[]>('ngan', `ngan:${i.id}`), list = (a.shown as Word[] | null) ?? []
  const use = (t: string) => change([i.id], { terms: Object.fromEntries(Object.keys(i.query.terms).map(c => [c, t])) }, tr`Đã đổi thành "${t}". App đang quét lại.`)
  return <section className="q-help" aria-busy={a.busy}><p><b>{i.count ? tr`Chỉ ra ${i.count} video.` : tr('Không ra video nào.')}</b> {first.split(' ').length > 3 ? tr('Từ khóa dài thì ít video khớp. Thử một cách dưới đây, app quét lại ngay.') : tr('Thử một cách dưới đây, app quét lại ngay.')}</p>
    <div className="q-under">{wider(i.query).map(w => <button type="button" key={w.kind} onClick={() => change([i.id], w.patch, tr('Đã nới rộng. App đang quét lại.'))}><Icon n={w.kind === 'ngay' ? 'lich' : w.kind === 'nuoc' ? 'nuoc' : 'gio'} />{wideText(w)}</button>)}{!a.busy && <AskButton text={list.length ? tr('Viết cách khác') : tr('Nhờ AI viết ngắn lại')} run={() => void a.ask({ word: first, country: place(i.query), had: list.map(w => w.text) })} />}</div>
    <AskState a={a} sent={tr`Đã gửi từ khóa cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang viết từ khóa ngắn hơn…`} />
    {list.length > 0 && <ul className="q-short">{list.map((w, k) => { const half = a.busy && !!a.part && k === list.length - 1; return <li key={k}><button type="button" disabled={half} onClick={() => use(w.text)}><Icon n="refresh" /><span><b className={half ? 'typing' : undefined}>{w.text}</b>{w.vi && <small>{w.vi}</small>}</span></button></li> })}</ul>}</section>
}
