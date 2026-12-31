import { useEffect, useState } from 'react'
import { AI_NAME } from '../core/prefs.ts'
import { catName } from './CategoryPicker.tsx'
import { call, callLive, Icon, useAi, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'
import { trx } from './trx.ts'

/** Nút dịch bằng AI đang dùng. Chưa có key AI nào thì chỉ đường tới Cài đặt. */
export function TranslateButton({ text, busy, onClick }: { text: string; busy: string; onClick(): void }) {
  const app = useApp(), { name, fee, want } = useAi()
  return name ? <button type="button" disabled={!!busy} title={tr`Gửi từ khóa và tên ngôn ngữ cho ${name}.${fee}`} onClick={onClick}><Icon n="dich" />{busy || text}</button>
    : <button type="button" className="text" onClick={() => app.go('caidat', 'key', want)}>{tr`Thêm key ${AI_NAME[want]} để dịch`}</button>
}
/** Nhắc khi có thể loại phải tìm bằng tiếng Anh ở nước đang chọn, và dịch một lần cho mọi trang. */
export function TranslateTopics({ ids, countries, onDone }: { ids: string[]; countries: string[]; onDone(): void }) {
  const app = useApp(), { name } = useAi(), [gaps, setGaps] = useState<string[]>([]), [busy, setBusy] = useState(''), [draft, setDraft] = useState(''), key = ids.join() + '|' + countries.join()
  const look = async () => { const l = ids.length ? await app.run(() => call<string[]>('gaps', ids, countries)) : []; setGaps(l ?? []) }
  useEffect(() => { let live = true; void (async () => { const l = ids.length ? await app.run(() => call<string[]>('gaps', ids, countries)) : []; if (live) setGaps(l ?? []) })(); return () => { live = false } }, [key])
  if (!gaps.length) return null
  async function go() {
    let n = 0
    for (const id of gaps) { setBusy(tr`Đang dịch ${n + 1}/${gaps.length}…`); setDraft(`${catName(id)}: `); if (!await app.run(() => callLive<unknown, Record<string, string>>(`tukhoa:${id}`, r => setDraft(`${catName(id)}: ${[...new Set(Object.values(r))].join(', ')}`), 'translate', '', countries, id).then(() => true))) break; n++ }
    setBusy(''); setDraft(''); if (n) { app.toast(tr`Đã dịch ${n} thể loại. App nhớ bản dịch cho lần sau.`); await look(); onDone() }
  }
  const names = gaps.slice(0, 3).map(catName).join('; ')
  return <div className="bar gap"><p className="muted">{draft ? <span className="typing">{draft}</span> : <>{trx`Chưa có từ khóa bản xứ, đang dùng tiếng Anh: ${names}${gaps.length > 3 && tr` và ${gaps.length - 3} thể loại nữa`}.`}</>}</p><TranslateButton text={tr`Dịch bằng ${name}`} busy={busy} onClick={go} /></div>
}
