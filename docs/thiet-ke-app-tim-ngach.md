# Thiết kế: app tìm ngách YouTube

Ngày: 2026-12-29. Trạng thái: chờ duyệt.

## Mục đích

App Windows cá nhân giúp tìm và chọn ngách **video dài** để tự làm kênh **không lộ mặt, dùng AI**, ở nhiều nước.

**Thành công là:** từ một từ khóa, kênh hoặc chủ đề, bạn xem được video và kênh liên quan ở từng nước, lọc nhanh, soi đối thủ, rồi ra quyết định làm hay bỏ có ghi lại lý do.

**Không làm:** Shorts, bán app, nhiều người dùng, Google Sheets, cào dữ liệu trang YouTube.

**Coi là thất bại nếu:** app trình bày số tự tính như số của YouTube, hoặc hết lượt tìm mà không báo trước.

## Ràng buộc

- Không tạo chỉ số mới từ dữ liệu API. Không có view/ngày, điểm bùng nổ, xác suất BKT hay doanh thu tính từ view của YouTube.
- Số liệu công khai lưu tối đa 30 ngày, sau đó phải làm mới hoặc xóa.
- 100 lượt tìm/ngày; các lệnh khác dùng chung 10.000 đơn vị/ngày. Đặt lại lúc nửa đêm giờ Thái Bình Dương.
- Nội dung bạn tự nhập luôn tách khỏi số của YouTube và có nhãn "Đánh giá của bạn, không phải từ YouTube".

## Các hướng đã xét

| Hướng | Đánh đổi | Kết quả |
|---|---|---|
| Số gốc trước, chấm điểm khóa | Đúng điều khoản; bạn phải tự đánh giá | **Bạn chọn** |
| Đủ điểm ngay | Tiện hơn; vi phạm điều khoản, có thể mất key | Bỏ |
| Mua dữ liệu bên thứ ba | Có thể có sẵn điểm; tốn phí, chưa rõ điều khoản | Bỏ |

## Màn hình

```
+-----------+--------------------------------------------------+
| Tìm ngách | [Từ khóa | Link kênh | Chủ đề]  [____________]   |
| So nước   | Nước [US][JP][DE]  Đăng từ [30 ngày]             |
| Đã lưu    | Độ dài [4-20 phút] [>20 phút]                    |
| Cài đặt   | Tốn 3 lượt, còn 84/100                   [Quét]  |
|           |--------------------------------------------------|
|           | Lọc: view | sub | ngày đăng | ngày tạo kênh      |
|           | Video        Kênh    Nước  View  Sub  Đăng  [Lưu]|
+-----------+--------------------------------------------------+
```

### 1. Tìm ngách
- **Từ khóa:** tìm theo từng nước và ngôn ngữ. Có thể nhập bản dịch riêng cho mỗi nước.
- **Link kênh:** đọc tiêu đề và thẻ của các video gần đây, bạn chọn từ khóa trong đó rồi quét. YouTube không cung cấp danh sách "kênh tương tự".
- **Chủ đề:** bộ từ khóa gợi ý có sẵn, sửa được, cộng với bảng video phổ biến theo nước. Bảng này có thể chỉ phủ vài thể loại, cần thử bằng key thật.
- Luôn hiện số lượt sẽ tốn trước khi quét. Cùng một lượt tìm trong 24 giờ thì dùng kết quả đã lưu.
- Lọc và sắp xếp theo view, like, bình luận, sub, tổng số video, ngày đăng, ngày tạo kênh, độ dài. Muốn tìm kênh mới có video lớn: đặt sub thấp, kênh mới tạo, view cao.
- Kênh ẩn sub hiện "Ẩn", không hiện 0.

### 2. So nước
Cùng một ngách, mỗi nước một cột với danh sách kết quả gốc. Bạn tự nhận xét mức cạnh tranh; app không chấm thay. Có ghi chú: kết quả là nội dung tìm thấy ở nước đó, không phải nơi ở của người xem.

### 3. Soi kênh
Hồ sơ kênh và tối đa 50 video gần nhất: ngày đăng, độ dài, tiêu đề, view. Sắp xếp để tự nhìn ra lịch đăng, mẫu tiêu đề và video nổi trội.

### 4. Ngách đã lưu
- Trạng thái: Đang xem → Thử → Làm → Bỏ. Có ghi chú, nhãn, kênh mẫu và video mẫu.
- **Checklist bạn tự chấm 1–5:** nhu cầu, độ bền, cạnh tranh, khả năng BKT, dễ làm không lộ mặt, an toàn. Mỗi mục có câu hỏi gợi ý.
- Mục an toàn hỏi đầu tiên về nội dung AI hàng loạt hoặc thiếu góc nhìn riêng, sau đó là reup, bản quyền, trẻ em và chủ đề nhạy cảm.
- Mẫu trọng số "An toàn, lâu dài" và "Bắt trend nhanh" chỉ áp lên điểm bạn tự nhập.
- **Tính thử thu nhập:** bạn nhập view mục tiêu và khoảng RPM của mình. App không lấy view từ YouTube để điền vào.

### 5. Theo dõi hằng ngày
- Làm mới video và kênh đã lưu mỗi ngày một lần khi app chạy nền. Lần đầu mở, app hỏi có muốn khởi động cùng Windows không.
- Hiện số lần trước và lần này cạnh nhau, không tính tốc độ.
- Báo khi một số gốc vượt mốc bạn đặt, ví dụ "view đạt 100.000".
- Không tự dùng lượt tìm, trừ khi bạn bật cho từng ngách.

### 6. AI, mặc định tắt
Dùng Claude với API key riêng của bạn. Chỉ gửi ghi chú, checklist và ý tưởng bạn tự viết; không gửi dữ liệu YouTube. App cho xem nội dung trước khi gửi. Kết quả: câu hỏi phản biện, rủi ro cần kiểm tra, gợi ý ý tưởng video.

### 7. Xuất file
Excel cho bảng kết quả và ngách đã lưu; PDF cho từng ngách. File ghi ngày lấy số, nguồn YouTube và nhắc xóa hoặc xuất lại sau 30 ngày.

### 8. Chấm điểm tự động: khóa
Chỉ có một trang giải thích và link xin phép Google. Bản này không chứa công thức chấm điểm ẩn, cũng không có nút mở khóa. Khi được duyệt, phần này sẽ được thiết kế theo đúng phạm vi Google cho phép. Google có thể không duyệt app cá nhân.

## Xử lý lỗi

- Key sai, hết lượt, mất mạng: báo riêng từng loại bằng tiếng Việt và nêu cách xử lý.
- Quét nhiều nước mà lỗi giữa chừng: giữ kết quả đã có, ghi rõ nước nào chưa xong.
- Video hoặc kênh bị xóa: xóa số liệu cũ, giữ ghi chú của bạn.
- Dữ liệu quá 30 ngày bị xóa khi mở app, trước khi hiển thị.

## Cách dựng (do mình quyết)

- Electron, TypeScript, React; SQLite trên máy. Giao diện tiếng Việt, có nền sáng và tối.
- Key được mã hóa bằng cơ chế của Windows, không nằm trong file xuất hay nhật ký.
- Link về video, kênh gốc; hiện nguồn YouTube, điều khoản và trang quyền riêng tư trong app.
- Đóng gói thành bộ cài `.exe`. Vì chưa có chữ ký số, Windows có thể hiện cảnh báo khi cài.
- Có dữ liệu mẫu ghi rõ "Dữ liệu mẫu" để thử app khi chưa có key.

## Kiểm tra trước khi giao

- Test tự động: bộ lọc, đếm lượt, bộ nhớ tạm, xóa sau 30 ngày, lỗi giữa chừng, số bị ẩn, checklist.
- Chạy app thật với dữ liệu mẫu, xuất thử Excel và PDF, cài thử file `.exe`.
- Quét thật cần API key do bạn tự tạo và tự nhập vào app.

## Thứ tự dựng

1. Tìm, lọc, lưu ngách, checklist, soi kênh, so nước, Excel.
2. Theo dõi hằng ngày, thông báo, PDF, AI.
