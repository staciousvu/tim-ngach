import { type ClipboardEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MAX_ASK } from '../core/assistant.ts'
import { fold } from '../core/filters.ts'
import { MAX_SAYINGS, type Saying } from '../core/prefs.ts'
import { fill, type Ref, type Typing, typing } from '../core/typing.ts'
import type { Idea, Niche } from '../core/types.ts'
import { type Boot, call, Dialog, Icon, type IconName, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Câu dặn có sẵn, để người mới thấy ngay dấu / dùng làm gì. Câu kết thúc bằng @ thì chọn xong hiện luôn danh sách ngách và ý tưởng. */
const SAMPLES: [name: string, text: string][] = [
  ['Viết gọn lại', 'Viết lại câu trả lời vừa rồi cho gọn, chỉ giữ ý chính.'],
  ['Giải thích cho người mới', 'Giải thích lại cho người mới, kèm một ví dụ đời thường.'],
  ['Ý tưởng cho một ngách', 'Nghĩ 10 ý tưởng video dài, mỗi ý một dòng giải thích, cho ngách @'],
  ['Góp ý phần mở đầu', 'Góp ý phần mở đầu và viết lại cho cuốn hơn: bài @'],
  ['Đặt tiêu đề', 'Viết 10 tiêu đề đúng với nội dung, không giật tít, cho video về '],
  ['So sánh rồi chọn', 'Lập bảng so sánh, rồi nói nên chọn cái nào và vì sao: '],
]
interface Row { key: string; icon: IconName; title: string; note?: string; take(): void }
/** Ô nhắn tin. Gõ / ở đầu câu để chọn câu dặn mẫu, gõ @ để nhắc đúng một ngách hay ý tưởng. menu: nút Câu dặn mẫu vừa được bấm, mở danh sách mà không cần gõ. */
export function AskBox({ box, text, refs, label, hint, change, send, paste, menu, setMenu, manage }: { box: RefObject<HTMLTextAreaElement | null>; text: string; refs: Ref[]; label: string; hint: string; change(text: string, ref?: Ref): void; send(): void; paste(e: ClipboardEvent): void; menu: boolean; setMenu(on: boolean): void; manage(): void }) {
  const app = useApp(), { asks } = app.boot.prefs, [caret, setCaret] = useState(0), [at, setAt] = useState(0), [shut, setShut] = useState(''), [near, setNear] = useState(false), [own, setOwn] = useState<Ref[] | null>(null), list = useRef<HTMLUListElement>(null), want = useRef<number | null>(null)
  const typed = near ? typing(text, Math.min(caret, text.length), refs) : null, t: Typing | null = menu ? { sign: '/', from: 0, q: '' } : typed && shut !== `${typed.sign}${typed.from}` ? typed : null, sign = t?.sign
  useEffect(() => { if (sign === '@') void app.run(async () => { const [n, i] = await Promise.all([call<Niche[]>('niches'), call<Idea[]>('ideas')]); setOwn([...n.map((x): Ref => ({ kind: 'ngach', id: x.id, title: x.name })), ...i.map((x): Ref => ({ kind: 'ytuong', id: x.id, title: x.title }))]) }) }, [sign])
  useEffect(() => { if (shut && !typed) setShut('') }, [shut, typed]); useEffect(() => setAt(0), [t?.sign, t?.q])
  useLayoutEffect(() => { if (want.current === null) return; const n = want.current; want.current = null; box.current?.focus(); box.current?.setSelectionRange(n, n); setCaret(n) }, [text])
  const put = (x: { text: string; caret: number }, ref?: Ref) => { want.current = x.caret; setMenu(false); change(x.text.slice(0, MAX_ASK), ref); if (x.text === text) want.current = null }
  /** Bấm nút lúc đang soạn dở thì nối vào sau, không xóa chữ đang có. */
  const say = (s: string) => { const all = menu && text.trim() ? `${text.trimEnd()}\n${s}` : menu ? s : fill(text, t!, s).text; put({ text: all, caret: all.length }) }
  const fits = (s: string) => fold(s).includes(fold(t?.q.trim() ?? '')), saying = (own: boolean) => ({ name, text }: Saying): Row => ({ key: `${own}${name}${text}`, icon: own ? 'toi' : 'dan', title: name, note: text, take: () => say(text) })
  const rows: Row[] = !t ? [] : t.sign === '/' ? [...asks.filter(a => fits(a.name) || fits(a.text)).map(saying(true)), ...SAMPLES.map(([n, s]) => ({ name: tr(n), text: tr(s) })).filter(a => fits(a.name)).map(saying(false))]
    : (own ?? []).filter(r => fits(r.title)).sort((a, b) => Number(!fold(a.title).startsWith(fold(t.q))) - Number(!fold(b.title).startsWith(fold(t.q)))).slice(0, 30).map((r): Row => ({ key: `${r.kind}${r.id}`, icon: r.kind === 'ngach' ? 'luu' : 'ytuong', title: r.title, note: r.kind === 'ngach' ? tr('Ngách đã lưu') : tr('Ý tưởng video'), take: () => put(fill(text, t, `@${r.title}`), r) }))
  const close = () => { setMenu(false); if (typed) setShut(`${typed.sign}${typed.from}`) }, move = (by: number) => { const to = (at + by + rows.length) % rows.length; setAt(to); list.current?.children[to]?.scrollIntoView({ block: 'nearest' }) }
  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return // đang gõ dở một chữ có dấu
    if (t && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close() }
    if (rows.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); return move(e.key === 'ArrowDown' ? 1 : -1) }
    if (rows[at] && (e.key === 'Enter' && !e.shiftKey || e.key === 'Tab')) { e.preventDefault(); return rows[at].take() }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }
  // Đóng hộp thoại thì con trỏ tự về ô này mà React không báo onFocus, nên mỗi lần gõ hay đưa con trỏ đều nhìn lại
  const look = () => { setNear(document.activeElement === box.current); setCaret(box.current?.selectionStart ?? 0) }, name = t?.sign === '@' ? tr('Nhắc tới ngách hoặc ý tưởng') : tr('Câu dặn mẫu')
  const plain = t?.sign === '@' && !rows.length && /\s/.test(t.q) && !!own?.length // dấu @ trong câu thường, không phải đang tìm tên
  return <>{t && !plain && <div className="sug" onMouseDown={e => e.preventDefault()}><p>{name}</p>{rows.length > 0 ? <ul ref={list} id="chon-nhanh" role="listbox" aria-label={name}>{rows.map((r, i) => <li key={r.key} id={`chon-nhanh-${i}`} role="option" aria-selected={i === at} onMouseMove={() => { if (at !== i) setAt(i) }} onClick={r.take}><Icon n={r.icon} /><span><b>{r.title}</b>{r.note && <small>{r.note}</small>}</span></li>)}</ul>
      : <p className="muted">{t.sign === '/' ? tr('Không có câu dặn nào khớp.') : !own ? tr('Đang đọc danh sách của bạn') : own.length ? tr('Không có ngách hay ý tưởng nào khớp.') : tr('Bạn chưa lưu ngách hay ý tưởng nào.')}</p>}
      <footer><small>{tr('Mũi tên để chọn, Enter để điền, Esc để đóng')}</small>{t.sign === '/' && <button type="button" className="ghost" onClick={() => { close(); manage() }}><Icon n="sua" />{tr('Thêm, sửa câu dặn')}</button>}</footer></div>}
    <textarea ref={box} rows={1} value={text} maxLength={MAX_ASK} aria-label={label} placeholder={hint} aria-autocomplete="list" aria-controls={rows.length ? 'chon-nhanh' : undefined} aria-activedescendant={rows.length ? `chon-nhanh-${at}` : undefined} onFocus={look} onBlur={() => { setNear(false); setMenu(false) }} onSelect={look} onChange={e => { setMenu(false); look(); change(e.target.value) }} onPaste={paste} onKeyDown={key} /></>
}
/** Thêm, sửa, bỏ câu dặn của người dùng. start: chữ đang soạn, điền sẵn để lưu lại cho nhanh. */
export function Sayings({ start, onClose }: { start: string; onClose(): void }) {
  const app = useApp(), list = app.boot.prefs.asks, [edit, setEdit] = useState<number | null>(null), [name, setName] = useState(''), [text, setText] = useState(start.startsWith('/') ? '' : start), [cut, setCut] = useState<{ at: number; was: Saying } | null>(null), first = useRef<HTMLInputElement>(null)
  const save = (asks: Saying[]) => app.run(async () => { app.setBoot(await call<Boot>('setPrefs', { asks })); return true }), blank = () => { setEdit(null); setName(''); setText('') }, full = edit === null && list.length >= MAX_SAYINGS
  const ok = async () => { const x = { name: name.trim(), text: text.trim() }; if (!x.name || !x.text || full) return; if (await save(edit === null ? [...list, x] : list.with(edit, x))) { blank(); setCut(null); first.current?.focus() } }
  return <Dialog title={tr('Câu dặn mẫu của bạn')} wide onClose={onClose}><p className="muted">{tr('Lưu những câu bạn hay nhờ AI. Ở ô nhắn tin, gõ / rồi chọn là điền xong.')}</p>
    {list.length > 0 && <ul className="sayings">{list.map((a, i) => <li key={i} data-on={edit === i || undefined}><span><b>{a.name}</b><small>{a.text}</small></span><button type="button" className="tool" aria-label={tr`Sửa câu dặn ${a.name}`} title={tr('Sửa')} onClick={() => { setEdit(i); setName(a.name); setText(a.text); first.current?.focus() }}><Icon n="sua" /></button><button type="button" className="tool" aria-label={tr`Bỏ câu dặn ${a.name}`} title={tr('Bỏ')} onClick={() => { blank(); setCut({ at: i, was: a }); void save(list.filter((_, n) => n !== i)) }}><Icon n="del" /></button></li>)}</ul>}
    {cut && <p className="muted" role="status">{tr`Đã bỏ câu dặn "${cut.was.name}".`} <button type="button" className="text" onClick={() => { void save(list.toSpliced(cut.at, 0, cut.was)); setCut(null) }}>{tr('Hoàn tác')}</button></p>}
    <form onSubmit={e => { e.preventDefault(); void ok() }}><label className="block">{tr('Tên ngắn')}<input ref={first} autoFocus value={name} maxLength={60} placeholder={tr('Ví dụ: Giọng kể chậm')} onChange={e => setName(e.target.value)} /></label>
      <label className="block">{tr('Câu dặn')}<textarea rows={4} value={text} maxLength={4000} placeholder={tr('Ví dụ: Viết lại bằng giọng kể chậm, câu ngắn, không dùng từ khó.')} onChange={e => setText(e.target.value)} /></label>{full && <p className="muted">{tr`Lưu được tối đa ${MAX_SAYINGS} câu dặn. Bỏ bớt một câu rồi thêm.`}</p>}
      <div className="acts">{edit !== null && <button type="button" onClick={blank}><Icon n="back" />{tr('Thôi, không sửa')}</button>}<button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button type="submit" className="primary" disabled={!name.trim() || !text.trim() || full}><Icon n="save" />{edit === null ? tr('Thêm câu dặn') : tr('Lưu')}</button></div></form></Dialog>
}
