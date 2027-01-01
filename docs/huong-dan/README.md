# Tài liệu app Creator Manager

Mọi thứ cần biết để dùng, sửa và giữ app chạy lâu dài. Viết theo bản **1.33.0** (01/01/2027).

Tới bản 1.25.0 app tên là **Tìm Ngách**. Vì vậy kho mã, thư mục dữ liệu, file `TimNgach.exe` và file sao lưu vẫn mang tên cũ. [Đừng đổi những tên đó](12-cong-thuc-sua-app.md#đổi-tên-app).

## App là gì

App Windows cho một người dùng, tìm và chọn ngách YouTube **video dài, không lộ mặt**, ở 30 nước. App lấy số gốc của YouTube, lọc và đặt cạnh nhau để bạn tự quyết định; giữ ngách, từ khóa, ý tưởng trên máy; nhờ Gemini, ChatGPT hoặc Claude gợi ý chủ đề, dịch và lấy kịch bản.

Ba điều làm nên cách app được viết:

1. **Đúng luật YouTube trước.** App không tự tính chỉ số từ số của YouTube.
2. **Dữ liệu nằm trên máy bạn.** Không có máy chủ, không có tài khoản.
3. **Phần xử lý tách khỏi giao diện**, nên thử được bằng máy trong vài giây.

## Mục lục

| File | Có gì | Ai cần |
|---|---|---|
| [1. Cài app, key, Cài đặt](01-cai-dat-va-key.md) | Cài, lấy key YouTube và AI, từng mục Cài đặt, sao lưu, cập nhật, chuyển máy | Người dùng, trợ lý chat |
| [2. Cách dùng từng trang](02-su-dung.md) | Từng trang, từng nút, phím tắt, quy trình gợi ý | Người dùng, trợ lý chat |
| [3. Nghiệp vụ](03-nghiep-vu.md) | Luật YouTube, quy tắc tính, giới hạn, quyết định đã chốt, từ điển | **Mọi người sửa app** |
| [4. Công nghệ và kiến trúc](04-cong-nghe-va-kien-truc.md) | Bộ công nghệ, ba lớp, danh sách lệnh, việc chạy nền, bảo mật | Người sửa mã |
| [5. Dữ liệu](05-du-lieu.md) | File trên máy, bảng, khóa, quy tắc đổi cấu trúc | Người sửa mã |
| [6. AI và dịch vụ ngoài](06-ai-va-dich-vu-ngoai.md) | YouTube, Gemini, ChatGPT, Claude, Wikipedia, Google Trends | Người sửa mã |
| [7. Bản đồ mã nguồn](07-ban-do-ma-nguon.md) | Tính năng nào ở file nào | Người sửa mã |
| [8. Giao diện](08-giao-dien.md) | Màu, chữ, nút, hiệu ứng, hai ngôn ngữ | Người sửa giao diện |
| [9. Kiểm thử](09-kiem-thu.md) | Chuẩn bị máy, các bài thử, sửa gì chạy nấy | Người sửa mã |
| [10. Phát hành](10-phat-hanh.md) | Ra bản mới từng bước, khi đăng hỏng | Người phát hành |
| [11. Khi có chuyện](11-su-co.md) | Tra theo triệu chứng | Mọi người |
| [12. Công thức sửa app](12-cong-thuc-sua-app.md) | Thêm trang, nước, thể loại, lựa chọn, AI, đổi model | Người sửa mã |
| [13. Giới hạn và ý tưởng](13-gioi-han-va-y-tuong.md) | Điều app không làm được, việc để dành, các mốc | Mọi người |

## Đọc gì trước

- **Chỉ dùng app:** 1, rồi 2.
- **App đang hỏng:** 11.
- **Lần đầu sửa mã:** 3, 4, 7, rồi 9.
- **Biết mình muốn thêm gì:** 12, rồi mở đúng file được nhắc tới.
- **Muốn biết vì sao một tính năng được làm như vậy:** [nhật ký thiết kế](../thiet-ke-app-tim-ngach.md), chia theo từng bản.

## Bắt đầu nhanh cho người sửa mã

```powershell
npm ci
```

```powershell
npm test
```

```powershell
$env:TIMNGACH_DATA="$env:TEMP\timngach-thu"; npm start
```

Dòng cuối mở app với dữ liệu riêng, không đụng tới app đang dùng.

## Quy tắc cập nhật tài liệu

**Thêm hoặc sửa tính năng thì sửa luôn tài liệu, trong cùng một bản.** Chưa sửa tài liệu thì tính năng chưa xong.

- Tài liệu nói về app **hiện tại**. Chuyện của từng bản thì ghi vào nhật ký thiết kế và phần Có gì mới.
- Thấy tài liệu và mã khác nhau thì mã đúng: sửa tài liệu ngay lúc đó.
- Tên nút, tên trang viết y như trên màn hình tiếng Việt.
- Kho mã công khai: không ghi email, key, đường dẫn cá nhân hay dữ liệu thật vào tài liệu.
- Đổi tên một mục thì tìm các link trỏ tới mục đó.

### Sửa phần nào thì cập nhật file nào

| Vừa làm gì | Sửa file |
|---|---|
| Bất kỳ tính năng nào | [2](02-su-dung.md); `build/release-notes.md`; thêm mục của bản mới vào [nhật ký thiết kế](../thiet-ke-app-tim-ngach.md) |
| Thêm, bỏ, đổi tên trang hay nút | [2](02-su-dung.md); [11](11-su-co.md) nếu có nhắc nút đó |
| Đổi quy tắc tính, giới hạn, thời gian nhớ, số lượt tốn | [3](03-nghiep-vu.md) |
| Chủ app chốt hoặc đổi một quyết định | [3, mục Những điều chủ app đã chốt](03-nghiep-vu.md#những-điều-chủ-app-đã-chốt) |
| Thêm mục trong Cài đặt | [1](01-cai-dat-va-key.md); [5, bảng Lựa chọn cá nhân](05-du-lieu.md#lựa-chọn-cá-nhân) |
| Thêm lệnh, sự kiện, việc chạy nền, thư viện | [4](04-cong-nghe-va-kien-truc.md) |
| Thêm bảng, khóa, file trên máy, đổi file sao lưu | [5](05-du-lieu.md); [1, bảng Sao lưu](01-cai-dat-va-key.md#sao-lưu-và-khôi-phục) |
| Đổi model, giá, cách gọi AI, thêm nơi app gọi tới | [6](06-ai-va-dich-vu-ngoai.md); [1](01-cai-dat-va-key.md#lấy-key-ai) nếu đổi giá hay cách lấy key |
| Thêm, xóa, đổi tên file mã | [7](07-ban-do-ma-nguon.md) |
| Đổi màu, cỡ chữ, kiểu nút, hiệu ứng, cách dịch | [8](08-giao-dien.md) |
| Thêm bài thử hay cờ chạy riêng | [9](09-kiem-thu.md) |
| Đổi cách đóng gói, phát hành | [10](10-phat-hanh.md) |
| Sửa một lỗi người dùng có thể gặp lại | [11](11-su-co.md) |
| Đổi tên một mục trong file 1, 2, 11 | `ALSO` trong `src/core/guide.ts`, vì trợ lý chat đọc ba file này |
| Việc sửa có nhiều chỗ dễ quên | [12](12-cong-thuc-sua-app.md) |
| Làm xong hoặc bỏ một ý tưởng, gặp giới hạn mới | [13](13-gioi-han-va-y-tuong.md) |
| Ra bản mới | Số bản ở đầu file này; [13, Các mốc phát triển](13-gioi-han-va-y-tuong.md#các-mốc-phát-triển) nếu là bản lớn |

## Liên kết

- Kho mã: [github.com/staciousvu/tim-ngach](https://github.com/staciousvu/tim-ngach)
- Bản cài mới nhất: [trang phát hành](https://github.com/staciousvu/tim-ngach/releases/latest)
- Chính sách YouTube API: [developer policies](https://developers.google.com/youtube/terms/developer-policies)
