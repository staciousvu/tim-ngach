import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { advice, locked, type Now, offers } from '../core/choice.ts'
import type { Model } from '../core/models.ts'
import { type Ai, AI_NAME, instead } from '../core/prefs.ts'
import { type Boot, call, Icon, trouble, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Model nào đang dùng được, để không mời đổi sang một model cũng đang hỏng. */
export const nowOf = (b: Boot, kinds: Now['kinds'] = [], refused: string[] = [], draw = false): Now => ({ has: { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }, down: b.down, kinds, refused, now: Date.now(), draw })
/** Các nút đổi sang AI hoặc model khác. link: chỉ đổi model Gemini, không đổi AI đang chọn. again làm tiếp việc đang dở với tên model mới. name: tên ghi trên nút, không có thì là tên model. */
export function Trade({ list, again, link = false }: { list: { ai: Ai; model: Model; name?: string }[]; again(name: string): void; link?: boolean }) {
  const { boot: b, setBoot, run } = useApp(), redo = useRef(again), [busy, setBusy] = useState(false); redo.current = again
  const take = async (ai: Ai, model: string, name: string) => {
    setBusy(true); const models = { ...b.prefs.models, [ai]: model }, next = await run(() => call<Boot>('setPrefs', link ? { models } : { ai, models })); setBusy(false)
    if (next) { flushSync(() => setBoot(next)); redo.current(name) } // vẽ lại xong mới làm lại, để việc đó thấy lựa chọn mới
  }
  return list.length ? <span className="swap">{list.map(({ ai, model, name = model.name }) => <button type="button" key={model.id} disabled={busy} onClick={() => void take(ai, model.id, name)}><Icon n="doi" />{tr`Đổi sang ${name}`}</button>)}</span> : null
}
/** Model nên đổi sang ở trang chat: dùng được ngay, và đọc được các tệp đang đính kèm. Đang tạo ảnh thì gọi bằng tên AI, vì model vẽ khác model trả lời. */
export const better = (b: Boot, now: Now): { ai: Ai; model: Model; name?: string }[] => advice(offers(b.prefs, now)).map(x => now.draw ? { ...x, name: AI_NAME[x.ai] } : x)
/** Nút đổi sang AI hoặc model khác, đặt ngay sau câu báo lỗi. Chỉ hiện khi lỗi là tại key hoặc model đang chọn. App không bao giờ tự đổi: người dùng bấm thì Cài đặt đổi theo, rồi again làm lại việc vừa hỏng. link: việc vừa hỏng là đọc link YouTube, chỉ Gemini làm được. */
export function Swap({ error, again, link = false }: { error: string; again(name: string): void; link?: boolean }) {
  const { boot: b } = useApp(), why = trouble(error), now = nowOf(b)
  return <Trade list={why ? instead(b.prefs, now.has, why, link).filter(x => locked(now, x.ai, x.model.id) === null).slice(0, 2) : []} again={again} link={link} />
}
