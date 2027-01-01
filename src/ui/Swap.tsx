import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Ai, instead } from '../core/prefs.ts'
import { type Boot, call, Icon, trouble, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Nút đổi sang AI hoặc model khác, đặt ngay sau câu báo lỗi. Chỉ hiện khi lỗi là tại key hoặc model đang chọn. App không bao giờ tự đổi: người dùng bấm thì Cài đặt đổi theo, rồi again làm lại việc vừa hỏng. link: việc vừa hỏng là đọc link YouTube, chỉ Gemini làm được. */
export function Swap({ error, again, link = false }: { error: string; again(name: string): void; link?: boolean }) {
  const { boot: b, setBoot, run } = useApp(), why = trouble(error), redo = useRef(again), [busy, setBusy] = useState(false); redo.current = again
  const list = why ? instead(b.prefs, { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }, why, link).slice(0, 2) : []
  if (!list.length) return null
  const take = async (ai: Ai, model: string, name: string) => {
    setBusy(true); const models = { ...b.prefs.models, [ai]: model }, next = await run(() => call<Boot>('setPrefs', link ? { models } : { ai, models })); setBusy(false)
    if (next) { flushSync(() => setBoot(next)); redo.current(name) } // vẽ lại xong mới làm lại, để việc đó thấy lựa chọn mới
  }
  return <span className="swap">{list.map(({ ai, model }) => <button type="button" key={model.id} disabled={busy} onClick={() => void take(ai, model.id, model.name)}><Icon n="doi" />{tr`Đổi sang ${model.name}`}</button>)}</span>
}
