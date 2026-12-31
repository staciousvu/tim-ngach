import type { ScanResult } from '../core/types.ts'
import { type AppCtx, fmt, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Lấy thêm trang kết quả từ YouTube cho danh sách đang xem. note: nút này làm gì. */
export interface Fetch { what?: 'video' | 'kenh'; more: boolean; busy: boolean; adding: boolean; run(): void; note: string }
export const FetchButton = ({ f }: { f: Fetch }) => f.more ? <button disabled={f.busy || f.adding} onClick={f.run}><Icon n="add" />{f.adding ? tr('Đang lấy thêm…') : f.what === 'kenh' ? tr('Lấy thêm kênh') : tr('Lấy thêm video')}</button> : null
export const FetchEnd = ({ f }: { f: Fetch }) => <div className="fetch">{f.more ? <><FetchButton f={f} /><p className="muted">{f.note}</p></> : <p className="muted">{tr('Đã lấy hết kết quả YouTube trả về cho lần quét này.')}</p>}</div>
/** Báo số dòng vừa thêm. Bị lỗi giữa chừng thì nói luôn lý do. */
export function tell(app: AppCtx, had: number, now: number, r: ScanResult, what: 'video' | 'kenh' = 'video') {
  const n = now - had, bad = r.failed[0]?.message
  if (n > 0) app.toast((what === 'kenh' ? tr`Đã thêm ${fmt(n)} kênh, đang có ${fmt(now)}.` : tr`Đã thêm ${fmt(n)} video, đang có ${fmt(now)}.`) + (bad ? tr` Chưa lấy đủ: ${bad}` : ''), !!bad)
  else if (bad) app.toast(bad, true)
  else app.toast(what === 'kenh' ? tr('Các video lấy thêm không có kênh nào mới.') : tr('YouTube không trả thêm video mới nào.'))
}
