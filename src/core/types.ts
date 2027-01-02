import type { Draft } from './draft.ts'
export interface Video {
  id: string; channelId: string; channelTitle: string; title: string; publishedAt: string
  durationSec: number; views: number | null; likes: number | null; comments: number | null
  tags: string[]; thumb: string; fetchedAt: number
  /** Địa chỉ ảnh bìa cỡ lớn nhất. Rỗng: YouTube chỉ có ảnh nhỏ. Không có: video lưu từ bản cũ, chưa hỏi. */
  big?: string
}
export interface Channel {
  id: string; title: string; handle: string; createdAt: string
  subs: number | null; totalViews: number | null; videoCount: number | null
  uploads: string; thumb: string; fetchedAt: number
}
export interface Row { country: string; video: Video; channel: Channel | null
  /** Chỉ có khi một dòng đại diện cho video tìm thấy ở nhiều nước. */
  countries?: string[]
  /** Video mới từ lần xem trước, và lúc app thấy nó lần đầu. */
  fresh?: boolean; spottedAt?: number
  /** Lúc app thấy video này vượt mốc view của kênh, khi đã có mặt ở Kênh theo dõi từ trước. */
  hitAt?: number
  /** Các từ khóa đã ra video này, khi gộp nhiều mục trong danh sách chờ. */
  from?: string[] }
/** Video mới xuất hiện ở lần quét tự động của một ngách. fetchedAt: giờ của số cũ nhất. */
export interface News { rows: Row[]; fetchedAt: number | null }
/** Video mới chưa xem ở một ngách, hoặc ở kênh theo dõi khi niche bằng 0. */
export interface Fresh { niche: number; name: string; count: number; rows: Row[] }
/** Số video đáng xem mà chưa xem: vừa chạm mốc của kênh ở Kênh theo dõi, và video mới ở từng ngách. */
export interface Unseen { follow: number; niches: Record<number, number> }
export interface Comment { id: string; author: string; text: string; likes: number; replies: number; at: string }
export interface CommentPage { list: Comment[]; next: string | null }
/** Video mới của các kênh đang theo dõi. gone: kênh YouTube không còn trả về. */
export interface Feed { rows: Row[]; channels: Channel[]; gone: string[]; fetchedAt: number | null; error: string | null
  /** Lần xem trước. 0 nếu chưa xem lần nào. */
  since: number
  /** Các lần đổi tiêu đề app thấy trong 30 ngày qua. struck: video vừa chạm mốc ở lần đọc này. */
  titles: { id: string; old: string; now: string; at: number }[]; struck: string[] }
export type Duration = 'medium' | 'long'
export type Order = 'viewCount' | 'relevance' | 'date'
export interface Query {
  terms: Record<string, string> // mã nước -> từ khóa
  days: number; durations: Duration[]; order: Order
}
export interface ScanResult {
  rows: Row[]; done: string[]; failed: { country: string; message: string }[]; fetchedAt: number | null
  /** YouTube còn trang kết quả tiếp theo cho lần quét này. */
  more: boolean
  /** Lời báo khi YouTube không cho lấy số mới và app đang hiện số đã lưu trong máy. */
  stale?: string
}
/** Một lần quét ở Tìm ngách, để mở lại. */
export interface Recent { query: Query; at: number }
/** Đang hỏi YouTube về nước nào, là nước thứ mấy, đã thấy bao nhiêu video. null: tìm xong, đang đọc số của từng video. */
export type Step = { country: string; at: number; of: number; got: number } | null
/** Mục trong danh sách chờ quét. count: số video khác nhau tìm được. */
export interface QueueItem { id: number; query: Query; state: 'cho' | 'xong' | 'loi'; note: string; count: number | null; at: number; doneAt: number | null
  /** Tên nhóm. every: mấy ngày quét lại một lần. after: hẹn giờ, trước giờ đó thì không quét. pos: chỗ đứng sau khi đổi thứ tự, không có thì theo lúc thêm. */
  group?: string; every?: number; after?: number; pos?: number
  /** Nghĩa của từ khóa bằng tiếng của người dùng, để nhìn một từ tiếng Nhật vẫn biết mình đã thêm gì. */
  mean?: string
  /** Số video lần trước chưa có. Chỉ có từ lần quét thứ hai. */
  fresh?: number
  /** Người dùng bấm quét lại nên phải lấy số mới, không dùng kết quả trong ngày. */
  anew?: boolean }
/** step, got: đang hỏi nước nào, đã thấy bao nhiêu video. since: mục đang quét bắt đầu lúc nào. usual: một mục thường mất bao nhiêu giây. */
export interface QueueStatus { items: QueueItem[]; running: number | null; paused: boolean; wait: { until: number; message: string } | null; step: Step; got: number; since: number | null; usual: number | null }
export type Stage = 'ytuong' | 'kichban' | 'dung' | 'dang'
/** Ý tưởng do người dùng tự viết. refs là mã video mẫu; số liệu của video mẫu nằm riêng và tự xóa sau 30 ngày. */
export interface Idea { id: number; title: string; stage: Stage; notes: string; niche: number | null; refs: string[]; createdAt: number; updatedAt: number
  /** Link và ngày đăng (YYYY-MM-DD) của video đã làm xong. */
  link?: string; posted?: string
  /** Kịch bản đang viết. */
  draft?: Draft }
/** Lựa chọn của trang Dành cho bạn. country là ANY khi không chọn nước; topics rỗng là không chọn thể loại. */
export interface ForYouPrefs { country: string; topics: string[]; days: number }
export type Status = 'xem' | 'thu' | 'lam' | 'bo'
export type RatingKey = 'nhucau' | 'doben' | 'canhtranh' | 'bkt' | 'khonglomat' | 'antoan'
export type Ratings = Partial<Record<RatingKey, number>>
export interface Niche {
  id: number; name: string; status: Status; tags: string[]; notes: string; ideas: string
  ratings: Ratings; preset: string; weights: Record<RatingKey, number>
  targetViews: number | null; rpmLow: number | null; rpmHigh: number | null
  query: Query | null; autoScan: boolean; lastAutoScan: number | null; aiText: string
  createdAt: number; updatedAt: number
}
export type ItemKind = 'video' | 'channel'
export type Metric = 'views' | 'subs'
export interface Alert { id: number; kind: ItemKind; ref: string; metric: Metric; target: number; firedAt: number | null }
export interface NicheItem {
  kind: ItemKind; ref: string; video: Video | null; channel: Channel | null
  previous: { value: number | null; at: number } | null; alerts: Alert[]
}
export type ErrorCode = 'key' | 'quota' | 'slow' | 'network' | 'notfound' | 'input' | 'other'
/** Lỗi nằm ở chính key đang dùng, đổi key khác thì có thể được. phut: quá nhanh, đợi một phút. ngay: hết lượt hôm nay. tien: hết tiền hoặc chưa bật thanh toán. sai: bị từ chối. model: key này chưa dùng được model đang chọn. */
export type Rest = 'phut' | 'ngay' | 'thang' | 'tien' | 'sai' | 'model' | 'tep'
export class AppError extends Error {
  code: ErrorCode; rest?: Rest
  constructor(code: ErrorCode, message: string, rest?: Rest) { super(message); this.code = code; if (rest) this.rest = rest }
}
