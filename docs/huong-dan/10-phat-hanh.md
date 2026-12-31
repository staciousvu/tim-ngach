# 10. Phát hành bản mới

- [Cách hoạt động](#cách-hoạt-động)
- [Đánh số bản](#đánh-số-bản)
- [Các bước](#các-bước)
- [Viết phần Có gì mới](#viết-phần-có-gì-mới)
- [Kiểm tra sau khi đăng](#kiểm-tra-sau-khi-đăng)
- [Khi đăng hỏng](#khi-đăng-hỏng)
- [Rút lại một bản có lỗi](#rút-lại-một-bản-có-lỗi)
- [Lên bản Electron và thư viện](#lên-bản-electron-và-thư-viện)

## Cách hoạt động

```
Đẩy thẻ v1.27.0 lên GitHub
  -> GitHub Actions (phat-hanh.yml): kiểm tra kiểu, chạy bài thử, đóng gói
  -> tạo trang phát hành kèm 3 file: bộ cài .exe, .blockmap, latest.yml
  -> app đã cài đọc latest.yml, thấy bản mới, tải về, hiện nút Cập nhật
```

- Kho mã: [github.com/staciousvu/tim-ngach](https://github.com/staciousvu/tim-ngach), để **công khai**. App tải bản mới không cần đăng nhập nên kho phải công khai.
- Địa chỉ cập nhật nằm ở `package.json`, mục `build.publish`. Đổi tên kho hay tài khoản thì các bản đã cài sẽ không tìm thấy bản mới nữa.
- Bộ cài **không có chữ ký số**, nên Windows SmartScreen có thể hỏi khi cài tay. Có chữ ký thì phải mua chứng chỉ.

## Đánh số bản

`lớn.vừa.nhỏ`: tính năng mới thì tăng số giữa (1.24.0 lên 1.25.0), chỉ sửa lỗi thì tăng số cuối (1.24.0 lên 1.24.1). Bản mới phải **lớn hơn** bản đang có, app không bao giờ lùi bản.

Chỉ sửa tài liệu thì không cần ra bản mới, không cần thẻ.

## Các bước

Thay `1.27.0` bằng số bản thật.

1. **Tăng số bản** trong cả `package.json` lẫn `package-lock.json`:

   ```powershell
   npm version 1.27.0 --no-git-tag-version
   ```

2. **Viết mục `## 1.27.0`** ở đầu `build/release-notes.md`, đủ hai thứ tiếng. Bài thử báo lỗi nếu thiếu.
3. **Sửa tài liệu** theo [bảng "Sửa phần nào thì cập nhật file nào"](README.md#sửa-phần-nào-thì-cập-nhật-file-nào).
4. **Kiểm tra:** `npm run check`, `npm test`, và phần chạy app thật có liên quan ([file 9](09-kiem-thu.md#sửa-phần-nào-thì-chạy-phần-nào)).
5. **Đóng gói thử trên máy** và thử đúng bản đóng gói:

   ```powershell
   npm run dist
   ```

6. **Xem lại những gì sắp lưu.** Không được có key, email, đường dẫn cá nhân, file dữ liệu:

   ```powershell
   git status
   ```

   ```powershell
   git diff
   ```

7. **Lưu vào Git:**

   ```powershell
   git add -A
   ```

   ```powershell
   git commit -m "Creator Manager 1.27.0"
   ```

8. **Đẩy lên nhánh `main`.** Nếu đang làm ở nhánh khác (hiện là `giao-dien-windows-11`) thì đưa `main` tới đúng chỗ đó trước:

   ```powershell
   git fetch . giao-dien-windows-11:main
   ```

   ```powershell
   git push origin main
   ```

9. **Gắn thẻ và đẩy thẻ.** Đây là lúc bản mới được đăng thật:

   ```powershell
   git tag -a v1.27.0 -m "Creator Manager 1.27.0"
   ```

   ```powershell
   git push origin v1.27.0
   ```

Bước 8 và 9 là đăng công khai: chủ app đồng ý cho **từng bản** rồi mới làm.

## Viết phần Có gì mới

`build/release-notes.md` được đọc ở hai nơi: trong app (hộp hỏi trước khi cập nhật) và trên trang phát hành.

```
## 1.27.0
- Câu tiếng Việt, nói người dùng làm được gì mới và bấm ở đâu.
* The same line in English.
```

- Dòng `- ` là tiếng Việt, dòng `* ` là tiếng Anh, số dòng bằng nhau.
- Viết cho người dùng, không viết tên hàm, tên thư viện.
- Người dùng bỏ qua vài bản thì app hiện mọi mục mới hơn bản đang dùng, nên đừng sửa mục của bản cũ.

## Kiểm tra sau khi đăng

- [ ] Tab **Actions** trên GitHub: việc "Phát hành" có dấu xanh.
- [ ] [Trang phát hành](https://github.com/staciousvu/tim-ngach/releases/latest) đúng số bản, đủ ba file, phần chữ đúng.
- [ ] Trong app: Cài đặt, Giới thiệu, bấm **Kiểm tra bản mới**, thấy nút Cập nhật.

## Khi đăng hỏng

| Chuyện xảy ra | Làm gì |
|---|---|
| Thẻ không trùng số bản trong `package.json` | Sửa số bản, lưu, rồi xóa thẻ sai và gắn lại (dưới đây) |
| Bài thử hỏng trên GitHub nhưng máy mình đạt | Đọc nhật ký trong Actions. Thường do múi giờ hoặc thiếu file chưa đưa vào Git |
| Trang phát hành chưa được tạo | Sửa xong thì gắn lại thẻ, hoặc bấm **Re-run** nếu chỉ là lỗi mạng |
| Trang phát hành đã tạo nhưng thiếu file | Xóa trang đó trên GitHub rồi chạy lại |

Gắn lại thẻ, **chỉ khi chưa ai tải bản đó**:

```powershell
git push origin :refs/tags/v1.27.0
```

```powershell
git tag -d v1.27.0
```

Rồi làm lại bước 9.

## Rút lại một bản có lỗi

App không tự lùi bản. Cách đúng là **ra bản mới hơn** có phần sửa: lỗi ở 1.25.0 thì sửa rồi đăng 1.25.1.

Trong lúc chờ, vào GitHub sửa trang phát hành lỗi thành "pre-release" để `latest` trỏ về bản trước. App nào chưa cập nhật sẽ không thấy bản lỗi; app đã cập nhật thì vẫn ở bản lỗi tới khi có bản mới hơn.

Người dùng muốn quay về bản cũ thì cài tay từ trang phát hành, xem [file 1](01-cai-dat-va-key.md).

## Lên bản Electron và thư viện

Electron mang theo Chromium nên cần lên bản vài tháng một lần để vá lỗi bảo mật.

1. Xem có gì mới: `npm outdated`. Đọc [các thay đổi phá vỡ của Electron](https://www.electronjs.org/docs/latest/breaking-changes) giữa hai bản.
2. Lên từng thứ một, mỗi thứ một lần thử.
3. Chạy đủ: `npm run check`, `npm test`, cả bài chạy app thật, `tests/notice.mjs`, `tests/update.mjs`, và mở bản đóng gói xem tận mắt.
4. Chỗ dễ hỏng: `node:sqlite` (còn mới), ô chọn tự vẽ (`base-select`), thanh tiêu đề tự vẽ, thông báo và lối tắt của Windows, trình phát YouTube.
