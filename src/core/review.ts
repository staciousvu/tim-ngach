import type { RatingKey, Ratings, Status } from './types.ts'

export const STATUS: Record<Status, string> = { xem: 'Đang xem', thu: 'Thử', lam: 'Làm', bo: 'Bỏ' }
export const CHECKLIST: { key: RatingKey; label: string; low: string; high: string; hints: string[] }[] = [
  { key: 'antoan', label: 'An toàn', low: 'Rất rủi ro', high: 'Rất an toàn', hints: [
    'Nội dung AI có góc nhìn, kịch bản riêng của bạn không, hay chỉ thay chữ trong một khuôn mẫu?',
    'Có phải dùng lại clip, nhạc hoặc hình của người khác không?',
    'Video có phải chỉ là ảnh ghép nối nhau, hoặc AI viết theo một khuôn cho mọi video không? YouTube không cho kiếm tiền kiểu này.',
    'Có dùng nhân vật AI đóng vai chuyên gia nói về sức khỏe, pháp lý, tài chính hoặc chính trị không? YouTube cũng không cho kiếm tiền.',
    'Có nhắm vào trẻ em, hoặc nói về sức khỏe, tài chính, chính trị, bi kịch thật không?'] },
  { key: 'nhucau', label: 'Nhu cầu', low: 'Ít người xem', high: 'Rất nhiều người xem', hints: [
    'Có nhiều kênh khác nhau cùng có video nhiều view, hay chỉ một kênh?', 'Kênh ít sub có video nhiều view không?'] },
  { key: 'doben', label: 'Độ bền', low: 'Trend ngắn', high: 'Xem được nhiều năm', hints: [
    'Một năm nữa còn ai tìm chủ đề này không?', 'Video đăng đã lâu trong ngách có nhiều view không?', 'Các kênh mẫu có còn đăng đều không?'] },
  { key: 'canhtranh', label: 'Dễ chen chân', low: 'Kênh lớn chiếm hết', high: 'Còn nhiều chỗ', hints: [
    'Kết quả toàn kênh lớn hay có cả kênh mới tạo?', 'Bạn làm tốt hơn hoặc khác đi ở điểm nào?'] },
  { key: 'bkt', label: 'Khả năng bật kiếm tiền', low: 'Khó', high: 'Dễ', hints: [
    'Nội dung có dễ bị coi là hàng loạt, lặp lại hoặc dùng lại không?', 'Bạn đăng đủ đều để đạt điều kiện sub và giờ xem không?'] },
  { key: 'khonglomat', label: 'Dễ làm không lộ mặt', low: 'Cần người thật', high: 'Rất phù hợp', hints: [
    'Các video mẫu dùng giọng đọc, hình minh họa hay cần người dẫn?', 'Bạn làm được một video trong bao lâu?'] },
]
export const PRESETS: Record<string, { label: string; weights: Record<RatingKey, number> }> = {
  antoan: { label: 'An toàn, lâu dài', weights: { antoan: 5, doben: 5, bkt: 4, nhucau: 3, canhtranh: 3, khonglomat: 3 } },
  trend: { label: 'Bắt trend nhanh', weights: { nhucau: 5, canhtranh: 5, khonglomat: 4, antoan: 3, bkt: 2, doben: 1 } },
}
/** Trung bình có trọng số của điểm do người dùng tự chấm. Không nhận dữ liệu YouTube. */
export function ownScore(r: Ratings, w: Record<RatingKey, number>): { score: number | null; rated: number; total: number } {
  let sum = 0, weight = 0, rated = 0
  for (const c of CHECKLIST) { const v = r[c.key]; if (v) { rated++; sum += v * w[c.key]; weight += w[c.key] } }
  return { score: weight ? sum / weight : null, rated, total: CHECKLIST.length }
}
/** Tính thử từ view mục tiêu và RPM người dùng tự nhập. */
export function ownIncome(views: number | null, low: number | null, high: number | null): [number, number] | null {
  if (views == null || (low == null && high == null)) return null
  const a = low ?? high!, b = high ?? low!
  return [views / 1000 * Math.min(a, b), views / 1000 * Math.max(a, b)]
}
