import { type ClipboardEvent, useEffect, useRef, useState } from 'react'
import type { Channel } from '../core/types.ts'
import { call, fmt, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

const LIST = 'kenh-goi-y'
/** Ô tìm kênh, gõ tới đâu gợi ý tới đó: kênh trong máy hiện ngay, đúng @tên trên YouTube hiện khi vừa ngừng tay. Tìm rộng trên YouTube tốn lượt tìm nên chỉ chạy khi bấm dòng cuối. link: chữ đang gõ là link, không phải tên. */
export function SeekBox({ value, link, onChange, onPaste, open: pick, far }: { value: string; link: boolean; onChange(v: string): void; onPaste(e: ClipboardEvent<HTMLInputElement>): void; open(id: string): void; far(name: string): void }) {
  const t = value.trim(), typed = t.length >= 2 && !link, [open, setOpen] = useState(false), [here, setHere] = useState<Channel[]>([]), [guess, setGuess] = useState<{ for: string; c: Channel | null } | null>(null), [at, setAt] = useState(-1), list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!open || !typed) return; let live = true // thiếu gợi ý thì vẫn gõ và tìm được, nên hỏng cũng không báo lỗi
    const a = setTimeout(() => void call<Channel[]>('chanNamed', t).then(l => { if (live) setHere(l.slice(0, 6)) }, () => {}), 120), b = setTimeout(() => void call<Channel | null>('chanGuess', t).then(c => { if (live) setGuess({ for: t, c }) }, () => { if (live) setGuess({ for: t, c: null }) }), 450)
    return () => { live = false; clearTimeout(a); clearTimeout(b) }
  }, [open, t, typed])
  const same = guess?.for === t ? guess.c : null, rows = [...here, ...(same && !here.some(c => c.id === same.id) ? [same] : [])], shown = open && typed, n = rows.length + 1
  const close = () => { setOpen(false); setAt(-1) }, show = () => { setOpen(true); setAt(-1) }, take = (i: number) => { close(); if (rows[i]) pick(rows[i].id); else far(t) }
  const move = (by: number) => { const to = (at + 1 + by + n + 1) % (n + 1) - 1; setAt(to); list.current?.children[Math.max(0, to)]?.scrollIntoView({ block: 'nearest' }) } // -1 là chữ đang gõ
  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (shown) move(e.key === 'ArrowDown' ? 1 : -1); else show() }
    else if (e.key === 'Enter') { if (shown && at >= 0) { e.preventDefault(); take(at) } else close() }
    else if (e.key === 'Escape' && shown) { e.preventDefault(); e.stopPropagation(); close() }
  }
  return <div className="kseek"><input role="combobox" aria-label={tr('Tên hoặc link kênh')} autoComplete="off" spellCheck={false} aria-expanded={shown} aria-controls={LIST} aria-autocomplete="list" aria-activedescendant={shown && at >= 0 ? `${LIST}-${at}` : undefined} value={value} placeholder={tr('Gõ tên kênh, hoặc dán một hay nhiều link')} onClick={show} onBlur={close} onChange={e => { onChange(e.target.value); show() }} onPaste={onPaste} onKeyDown={key} />
    {shown && <div className="kguess" onMouseDown={e => e.preventDefault()}><ul ref={list} id={LIST} role="listbox" aria-label={tr('Gợi ý kênh')}>
      {rows.map((c, i) => <li key={c.id} id={`${LIST}-${i}`} role="option" aria-selected={i === at} onMouseMove={() => { if (at !== i) setAt(i) }} onClick={() => take(i)}>{c.thumb ? <img className="ava" src={c.thumb} alt="" /> : <span className="noimg ava" />}<span><b>{c.title}</b><small>{[c.handle, c.subs == null ? tr('Ẩn số sub') : tr`${fmt(c.subs)} sub`].filter(Boolean).join(', ')}</small></span><em>{c === same ? tr('Đúng @tên') : tr('Trong máy')}</em></li>)}
      <li id={`${LIST}-${n - 1}`} role="option" aria-selected={at === n - 1} onMouseMove={() => { if (at !== n - 1) setAt(n - 1) }} onClick={() => take(n - 1)}><Icon n="tim" /><span><b>{tr`Tìm "${t}" trên YouTube`}</b></span>{guess?.for !== t && <i className="spin" aria-hidden="true" />}</li></ul></div>}</div>
}
