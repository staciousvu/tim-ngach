import { dayTime, tr } from './lang.ts'
import type { QueueStatus, Rest } from './types.ts'
import type { UpdateStatus } from './update.ts'

/** tot: đang chạy tốt. nhac: cần người dùng để ý. loi: hỏng. yen: không có gì để báo. */
export type Tone = 'tot' | 'nhac' | 'loi' | 'yen'
export interface Sign { k: 'mang' | 'youtube' | 'ai' | 'hangcho' | 'ban'; tone: Tone; name: string; note: string }
/** ai, model: tên AI và model đang chọn. rest: vì sao mọi key của AI đó đang nghỉ. until: danh sách chờ đang đợi tới lúc nào. */
export interface Facts { online: boolean; sample: boolean; ai: string; model: string; ready: boolean; rest: Rest | null; waiting: number; running: boolean; paused: boolean; until: number | null; version: string; update: Pick<UpdateStatus, 'state' | 'version' | 'percent'> | null }

export const queueFacts = (q: QueueStatus | null) => ({ waiting: q?.items.filter(i => i.state === 'cho').length ?? 0, running: q?.running != null, paused: q?.paused ?? false, until: q?.wait?.until ?? null })

function aiSign({ ai, model, ready, rest }: Facts): [Tone, string] {
  if (!ready) return ['nhac', tr`Chưa có key ${ai}`]
  if (!rest) return ['tot', `${ai}, ${model}`]
  return ['nhac', rest === 'ngay' ? tr`${ai} đã hết lượt hôm nay` : rest === 'thang' ? tr`${ai} đã hết lượt tháng này` : rest === 'tien' ? tr`${ai} đã hết tiền hoặc chưa bật thanh toán` : rest === 'sai' ? tr`${ai} từ chối key này` : rest === 'model' ? tr`Key ${ai} chưa dùng được ${model}` : tr`${ai} đang nghỉ một lát`]
}
function queueSign({ waiting: n, running, paused, until }: Facts): [Tone, string] {
  if (running) return ['tot', n ? tr`Đang quét, còn ${n} mục chờ` : tr('Đang quét')]
  if (!n) return ['yen', tr('Trống')]
  return paused ? ['nhac', tr`Đang tạm dừng, còn ${n} mục`] : until ? ['nhac', tr`Quét tiếp lúc ${dayTime(until)}`] : ['tot', tr`Còn ${n} mục đang chờ`]
}
/** Chỉ nói là bản mới nhất khi vừa hỏi được GitHub. */
function versionSign({ version: v, update: u }: Facts): [Tone, string] {
  return u?.state === 'ready' ? ['nhac', tr`Bản ${u.version} đã tải xong, bấm để cập nhật`] : u?.state === 'loading' ? ['yen', tr`Đang tải bản ${u.version}: ${u.percent}%`] : u?.state === 'none' ? ['tot', tr`${v}, mới nhất`] : ['yen', v]
}
/** Các dòng trong bảng Tình trạng app. Chỉ nói điều app biết chắc, không gọi thử ra ngoài nên không tốn lượt nào. */
export function signs(f: Facts): Sign[] {
  const row = (k: Sign['k'], name: string, [tone, note]: [Tone, string]): Sign => ({ k, name, tone, note })
  return [row('mang', tr('Mạng'), f.online ? ['tot', tr('Có kết nối')] : ['loi', tr('Mất mạng. Phần đã lưu vẫn xem được.')]),
    row('youtube', 'YouTube', f.sample ? ['nhac', tr('Chưa có key, đang hiện dữ liệu mẫu')] : ['tot', tr('Đã có key')]),
    row('ai', tr('AI đang dùng'), aiSign(f)), row('hangcho', tr('Danh sách chờ'), queueSign(f)), row('ban', tr('Phiên bản'), versionSign(f))]
}
const BORN = 2026
/** Dòng bản quyền, từ năm app ra đời tới năm nay. */
export const rights = (now: number) => { const y = new Date(now).getFullYear(); return `© ${y > BORN ? `${BORN}–${y}` : BORN} vunb` }
