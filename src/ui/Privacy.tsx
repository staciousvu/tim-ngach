import { Link } from './lib.tsx'
import { trx } from './trx.ts'
import { tr } from '../core/lang.ts'

/** Câu về điều khoản YouTube và Google. YouTube yêu cầu app luôn có các link này. */
export const Rules = () => <p>{trx`App dùng YouTube API Services. Khi dùng app, bạn đồng ý với ${<Link href="https://www.youtube.com/t/terms">{tr('Điều khoản dịch vụ của YouTube')}</Link>}; Google xử lý dữ liệu theo ${<Link href="https://policies.google.com/privacy">{tr('Chính sách quyền riêng tư của Google')}</Link>}. App không thuộc YouTube hay Google.`}</p>
/** Sửa danh sách này theo hướng gửi thêm gì ra ngoài thì tăng TERMS trong terms.ts để hỏi lại người dùng. */
export const Sent = () => <ul>
  <li>{tr('YouTube: từ khóa khi bạn quét, thể loại bạn chọn ở Dành cho bạn, các kênh bạn theo dõi. Danh sách chờ tự quét khi app đang mở. Bình luận chỉ được đọc khi bạn mở và không lưu lại.')}</li>
  <li>{tr('Trình phát YouTube: khi bạn xem video trong app, YouTube biết bạn xem video đó như khi xem trên web.')}</li>
  <li>{tr('Google Trends: tên nước, để lấy từ khóa đang lên. Wikipedia và Wikidata: chữ bạn gõ ở ô Từ khóa của Tìm ngách, ở Độ bền chủ đề và So nước.')}</li>
  <li>{tr('AI bạn chọn, nếu đã thêm key: từ khóa, điều bạn nhờ ở Danh sách chờ, câu trả lời của bạn trong hộp gợi ý, câu cần dịch, ghi chú bạn xin góp ý và những gì bạn nhập ở trang Viết kịch bản. Ở Dành cho bạn, AI nhận câu bạn hỏi, từ đang lên của Google Trends, chủ đề đang lên của Wikipedia, phần Về bạn, cùng tên ngách và tên ý tưởng nếu bạn cho đọc. Trang Từ khóa cũng gửi như vậy, kèm chủ đề bạn gõ và các từ đã lưu khi bạn nhờ xếp thành bộ. Ở So nước, AI nhận chủ đề, tên nước, số của Wikipedia, Google Trends và Ngân hàng Thế giới, phần Về bạn, cùng tên ngách nếu bạn cho đọc. Ở Độ bền chủ đề, AI nhận tên chủ đề và số của Wikipedia; khi gợi ý video thì thêm tên các ý tưởng đã lưu. Dùng Ý chính, Cách kể, Hỏi AI hoặc Nghe bản dịch thì AI nhận kịch bản của video đó và câu bạn hỏi. Ở Chat với AI, AI nhận câu bạn hỏi, tệp bạn đính kèm, phần Về bạn, cùng ngách, ý tưởng và bài viết của bạn nếu bạn cho đọc. Gemini nhận thêm link video để lấy kịch bản khi bạn mở ô Kịch bản, và bản dịch để tạo giọng đọc khi bạn bấm Nghe bản dịch. Có key Google Cloud thì bản dịch đó có thể gửi tới Google Cloud thay cho Gemini.')}</li>
  <li>{tr('GitHub: app hỏi xem có bản mới không và tải về. Bạn tắt được ở Cài đặt, Giới thiệu.')}</li>
  <li>{tr('Gửi ngách và Báo lỗi: app chỉ ghi ra file hoặc sao chép chữ. Bạn là người gửi đi.')}</li></ul>
