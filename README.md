# Tìm Ngách

App Windows tìm và chọn ngách YouTube video dài, dùng số gốc của YouTube.

- Cài: chạy `release/TimNgach-Setup-1.12.0.exe`.
- Chạy từ mã nguồn: `npm install`, rồi `npm start`.
- Kiểm tra: `npm test`; chạy thử app thật bằng dữ liệu mẫu: `npm run build`, rồi `node tests/e2e.mjs`. Thử phần báo video mới với YouTube giả lập: `node tests/notice.mjs`.
- Đóng gói: `npm run dist`. Đặt dự án ở thư mục có đường dẫn ngắn, nếu không công cụ đóng gói sẽ báo "could not open file".

Dữ liệu và key (đã mã hóa) nằm ở `%APPDATA%\TimNgach`. Gỡ app không xóa thư mục này.
