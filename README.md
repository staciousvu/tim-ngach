# Creator Manager

App Windows tìm và chọn ngách YouTube video dài, dùng số gốc của YouTube.

**Tài liệu đầy đủ** về cách dùng, nghiệp vụ, công nghệ và cách sửa app: [docs/huong-dan](docs/huong-dan/README.md).

- Cài lần đầu: chạy file `CreatorManager-Setup-….exe` mới nhất ở [trang phát hành](https://github.com/staciousvu/tim-ngach/releases/latest). Từ bản 1.13.0, app tự tải bản mới và hiện nút Cập nhật.
- Chạy từ mã nguồn: `npm install`, rồi `npm start`.
- Kiểm tra: `npm test`; chạy thử app thật bằng dữ liệu mẫu: `npm run build`, rồi `node tests/e2e.mjs`. Thử phần báo video mới với YouTube giả lập: `node tests/notice.mjs`. Thử cập nhật thật bằng một app riêng: `node tests/update.mjs`.
- Ra bản mới: tăng số bản trong `package.json`, thêm mục cùng số vào `build/release-notes.md`, rồi đẩy thẻ `v<số bản>`. GitHub tự chạy thử, đóng gói và đăng (`.github/workflows/phat-hanh.yml`).
- Đóng gói trên máy: `npm run dist`. Đặt dự án ở thư mục có đường dẫn ngắn, nếu không công cụ đóng gói sẽ báo "could not open file".

Dữ liệu và key (đã mã hóa) nằm ở `%APPDATA%\TimNgach`. Gỡ app không xóa thư mục này.
