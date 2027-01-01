import { lang, tr } from './lang.ts'

/** Trình phát nhúng chính thức của YouTube. App nghe nó báo giờ và gửi lệnh phát, dừng, tua, tắt tiếng; không đụng vào hình hay quảng cáo. */
export const PLAYER = 'https://www.youtube.com'
/** Tên app báo cho YouTube qua Referer, theo dạng YouTube yêu cầu với app máy tính. Thiếu nó thì trình phát báo lỗi 153. */
export const APP_REFERER = 'https://vn.timngach.app/'
export const isVideoId = (s: string) => /^[\w-]{11}$/.test(s)
export const playerUrl = (id: string, from = 0) => `${PLAYER}/embed/${id}?` + new URLSearchParams({ enablejsapi: '1', autoplay: '1', rel: '0', playsinline: '1', hl: lang(), cc_lang_pref: lang(), ...(from >= 1 && { start: String(Math.floor(from)) }) })

export const PLAYING = 1, PAUSED = 2, BUFFERING = 3
export const ENDED = 0
/** App vừa bảo dừng: tới lúc nào thì lời báo "đang phát" vẫn là do trình phát tự chạy, chưa phải người xem bấm. Video còn đang tải thì chờ lâu hơn, vì tải xong nó mới tự chạy. */
export const hushedUntil = (state: number, now: number) => state === PAUSED || state === ENDED ? 0 : now + (state === PLAYING ? 1500 : 8000)
export interface Heard { time?: number; state?: number; video?: string; error?: number; rate?: number; muted?: boolean }
/** Đọc một lời báo của trình phát. null: không phải lời của trình phát. */
export function hear(data: unknown): Heard | null {
  if (typeof data !== 'string') return null
  let m: any; try { m = JSON.parse(data) } catch { return null }
  if (!m || typeof m.event !== 'string') return null
  if (m.event === 'onError') return { error: Number(m.info) || 0 }
  const i = m.info, o: Heard = {}
  if (m.event === 'onStateChange' && typeof i === 'number') o.state = i
  if (typeof i?.currentTime === 'number') o.time = i.currentTime
  if (typeof i?.playerState === 'number') o.state = i.playerState
  if (typeof i?.playbackRate === 'number') o.rate = i.playbackRate
  if (typeof i?.muted === 'boolean') o.muted = i.muted
  if (typeof i?.videoData?.video_id === 'string') o.video = i.videoData.video_id
  return o
}
export function playerFault(code: number): string {
  if (code === 101 || code === 150) return tr('Video này không cho phát ngoài YouTube, hoặc không còn xem được nữa.')
  if (code === 100) return tr('Video này đã bị xóa hoặc chuyển sang riêng tư.')
  return code ? tr`Trình phát YouTube báo lỗi ${code}, chưa phát được video này.` : tr('Trình phát YouTube báo lỗi, chưa phát được video này.')
}
