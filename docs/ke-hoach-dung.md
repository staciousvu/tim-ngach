# Kế hoạch dựng app tìm ngách

**Mục tiêu:** app Windows theo `docs/thiet-ke-app-tim-ngach.md`, đủ đợt 1 và 2.

**Kiến trúc:** `src/core` là phần xử lý thuần, chạy test bằng Node, không phụ thuộc Electron. `src/main` nối core với Electron (IPC, key mã hóa, khay hệ thống, xuất file). `src/ui` là React, chỉ gọi qua `window.api`.

**Công cụ:** Electron, TypeScript, React, esbuild, `node:sqlite`, exceljs, `@anthropic-ai/sdk`, electron-builder, `node --test`.

## Ràng buộc chung

- Không tính chỉ số mới từ dữ liệu YouTube ở bất kỳ đâu, kể cả file xuất và thông báo.
- Dữ liệu YouTube quá 30 ngày bị xóa trước khi hiển thị; ghi chú của người dùng được giữ.
- 100 lượt tìm/ngày, 10.000 đơn vị/ngày, đặt lại nửa đêm giờ `America/Los_Angeles`.
- AI chỉ nhận chữ người dùng tự nhập.
- Key không xuất hiện trong nhật ký, thông báo lỗi, file xuất hay giao diện sau khi lưu.

## Các phần việc

1. **Kho dữ liệu và hạn mức** (`db.ts`, `quota.ts`): bảng video, kênh, lượt tìm, ngách, mốc báo, hạn mức. Test: đổi ngày theo giờ Thái Bình Dương; xóa sau 30 ngày mà giữ ghi chú.
2. **Gọi YouTube** (`youtube.ts`): tìm, đọc video, kênh, danh sách tải lên, bảng phổ biến; phân loại lỗi. Test: sub ẩn là `null`; lỗi key, hết lượt, mất mạng; key không lọt vào lỗi.
3. **Dịch vụ tìm** (`service.ts`): báo trước số lượt, nhớ 24 giờ, quét nhiều nước, giữ kết quả khi lỗi giữa chừng. Test cho từng ý.
4. **Lọc và checklist** (`filters.ts`, `review.ts`): lọc số gốc; điểm có trọng số chỉ từ điểm tự chấm; tính thử thu nhập từ số tự nhập.
5. **Giao diện:** Tìm ngách, So nước, Soi kênh, Ngách đã lưu, Cài đặt, trang khóa chấm điểm.
6. **Theo dõi** (`monitor.ts`): làm mới một lần/ngày, giữ số lần trước và lần này, báo mốc đúng một lần.
7. **Xuất file và AI:** Excel, PDF, Claude có xem trước nội dung gửi.
8. **Kiểm tra:** test tự động, chạy app thật bằng dữ liệu mẫu, chụp màn hình, đóng gói, chạy thử bản đóng gói.

## Các tình huống dễ gây lỗi, đều phải có test

- Kênh ẩn sub khi lọc theo sub: không coi là 0.
- Hết lượt ở nước thứ hai: giữ kết quả nước thứ nhất.
- Video đã lưu bị xóa trên YouTube: xóa số, giữ ghi chú.
- Tiêu đề bắt đầu bằng `=` khi xuất Excel: phải là chữ, không phải công thức.
- Link kênh sai hoặc không hỗ trợ: báo rõ cách sửa.
