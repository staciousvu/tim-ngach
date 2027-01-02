# 11. Khi có chuyện: tra triệu chứng và cách xử lý

- [YouTube và quét](#youtube-và-quét)
- [Dữ liệu và key](#dữ-liệu-và-key)
- [Kịch bản và AI](#kịch-bản-và-ai)
- [Xem video và ảnh bìa](#xem-video-và-ảnh-bìa)
- [Thông báo và chạy nền](#thông-báo-và-chạy-nền)
- [Cập nhật app](#cập-nhật-app)
- [Khi sửa mã và đóng gói](#khi-sửa-mã-và-đóng-gói)
- [Tìm nguyên nhân khi app báo "Có lỗi trong app"](#tìm-nguyên-nhân-khi-app-báo-có-lỗi-trong-app)

## YouTube và quét

| Thấy | Nguyên nhân | Cách xử lý |
|---|---|---|
| "YouTube báo key này đã dùng hết hạn mức…" | Hết hạn mức trong ngày của Google | Đợi tới khoảng 14 đến 15 giờ chiều giờ Việt Nam. Danh sách chờ tự chạy tiếp. Kết quả đã quét vẫn xem được |
| "App gọi YouTube quá nhanh…" | Giới hạn theo phút | Đợi một phút |
| "YouTube đang chặn bớt lượt gọi và không nói rõ lý do" | Google trả lỗi 429 mà không ghi rõ loại | Đợi vài phút; vẫn báo thì coi như hết lượt ngày |
| 'Dự án Google của key này chưa bật "YouTube Data API v3"' | Chưa bật API trong dự án | Bật ở Google Cloud, đợi vài phút |
| "YouTube không nhận API key này" | Key sai, bị xóa, hoặc bị giới hạn theo trang web | Xem lại phần giới hạn của key trong Google Cloud, hoặc tạo key mới |
| "YouTube không nhận trang tiếp theo này nữa" | Dấu trang của lần quét trước đã hết hạn | Quét lại, hoặc đổi khoảng ngày |
| Ít kết quả hơn 50 | YouTube chỉ có vậy, hoặc bộ lọc đang loại bớt | Bỏ bộ lọc, bấm Lấy thêm video |
| Không có kết quả khi lọc theo sub | Kênh ẩn số sub bị loại | Bỏ mốc sub để thấy lại |
| Có nước lỗi, nước khác vẫn ra | Đúng thiết kế | Bấm Quét lại, nước đã xong không tốn thêm lượt |
| Số trong app khác trên YouTube | Số lấy trước đó; app ghi giờ lấy cạnh số | Bấm Lấy số mới hoặc Cập nhật |

## Dữ liệu và key

**App trắng màn hình, bấm gì cũng không được.**
Giao diện gặp lỗi khi đang vẽ. Tắt app rồi mở lại, dữ liệu **vẫn nguyên**. Bản 1.46.0 bị lỗi này ở So nước và Từ khóa lúc mèo chạy về chỗ cũ, cập nhật lên 1.46.1 là hết. Từ 1.46.1, trang nào hỏng thì chỉ trang đó báo lỗi và có nút **Mở lại trang**.

**Mở app thấy dữ liệu trống hoặc "Dữ liệu mẫu", dù trước đó đã có ngách.**
Dữ liệu thật và dữ liệu mẫu nằm ở hai file. App dùng `data.db` khi đọc được key YouTube, ngược lại dùng `mau.db`. Key mất hoặc không giải mã được thì app chuyển sang bản mẫu, còn dữ liệu thật **vẫn nguyên** trong `data.db`. Thêm lại key YouTube là thấy.

**Key biến mất sau khi cài lại Windows, đổi tài khoản, hoặc chép thư mục sang máy khác.**
Đúng thiết kế: key mã hóa theo tài khoản Windows. Nhập lại key. File `Local State` trong thư mục dữ liệu giữ khóa giải mã, nên xóa file đó cũng mất key.

**Video mẫu hiện "Không còn dữ liệu".**
Quá 30 ngày chưa cập nhật, hoặc video đã bị gỡ. Bấm **Cập nhật số liệu**.

**Mở app chỉ thấy trang điều khoản.**
App hỏi đồng ý một lần trên mỗi máy, và hỏi lại khi điều khoản đổi. Bấm **Đồng ý và vào app**, dữ liệu vẫn nguyên. Bấm **Không đồng ý, thoát** thì app đóng và không xóa gì.

**"File này không phải file ngách…" hoặc "Đây là file ngách được gửi, không phải bản sao lưu".**
Có hai loại file `.json`. File ngách người khác gửi: mở ở **Ngách đã lưu**, nút **Mở ngách được gửi**. Bản sao lưu: mở ở Cài đặt, Dữ liệu, **Khôi phục từ file**. Đúng chỗ mà vẫn báo thì file bị hỏng lúc gửi, nhờ người gửi lưu lại.

**Mở ngách được gửi mà không thấy tên và số của video mẫu.**
File chỉ có link. App cần key YouTube để tự lấy số: thêm key, rồi bấm **Cập nhật số liệu**. Người gửi dùng dữ liệu mẫu thì file không có video mẫu.

**Lỡ khôi phục nhầm.**
Cài đặt, Dữ liệu, **Quay về trước lần khôi phục**. App giữ bản ngay trước lần khôi phục gần nhất.

**File `.db` hỏng, app không mở được.**
Thoát hẳn app, **chép** cả thư mục `%APPDATA%\TimNgach` ra chỗ khác để giữ lại. Đổi tên file `.db` bị hỏng cùng file `-wal`, `-shm` đi kèm. Mở app rồi khôi phục từ bản sao lưu.

**Bản sao lưu hằng tuần không chạy.**
Xem lời báo lỗi trong Cài đặt, Dữ liệu. Thường do thư mục đã chọn không còn (rút ổ USB, đổi tên). App trống thì cố ý không tự lưu.

## Kịch bản và AI

| Thấy | Nguyên nhân | Cách xử lý |
|---|---|---|
| "Google không nhận key Gemini này" ngay sau khi tạo | Key mới cần khoảng một phút | Đợi rồi thử lại |
| "Key Gemini đã hết lượt của hôm nay" | Hết mức miễn phí trong ngày | Bấm nút **Đổi sang …** cạnh lời báo, dán kịch bản bằng tay, [thêm key dự phòng](01-cai-dat-va-key.md#thêm-key-dự-phòng), hoặc đợi tới giờ Google mở lại ghi trong lời báo |
| "ChatGPT không nhận link YouTube…" | Đang chọn ChatGPT hoặc Claude, hai AI này không đọc được link | Dán kịch bản, hoặc bấm **Lấy bằng Gemini …** trong hộp đó |
| "… thử chọn Gemini Helium trong Cài đặt" | Model Gemini đang chọn không đọc được link này | Chọn Gemini Helium rồi lấy lại |
| "Cả … key Gemini đều chưa dùng được" | Mọi key của AI đó đều hết lượt, hết tiền hoặc bị từ chối | Mở Cài đặt, API key để xem từng key bị gì. Key cùng một dự án thì hết lượt cùng lúc |
| "Gemini không đọc được video này" | Video riêng tư, không công khai, hoặc Google đổi cách gọi | Thử một video công khai khác. Mọi video đều hỏng thì xem [file 6](06-ai-va-dich-vu-ngoai.md#gemini-lấy-kịch-bản) |
| "Gemini không chép đoạn này" | Google từ chối đoạn đó | Dán phần đó bằng tay nếu cần |
| "Gemini không đọc được đoạn này" | Google từ chối đoạn đó, hoặc trả về rỗng | Bấm **Thử lại**, hoặc bấm sang đoạn sau |
| "… tạm hết lượt, đang đọc bằng …" | Nguồn giọng đang chọn hết lượt miễn phí trong ngày, app đã tự đổi | Không cần làm gì. Không muốn tự đổi thì tắt ở **Chọn giọng** |
| "Mọi nguồn giọng đều chưa dùng được" | Cả Gemini lẫn Google Cloud (nếu có key) đều hết lượt | Đợi tới giờ ghi trong lời báo, hoặc [thêm key Google Cloud](01-cai-dat-va-key.md#key-google-cloud-cho-giọng-đọc). Video đã nghe rồi vẫn nghe lại được |
| "Dự án Google Cloud của key này chưa bật thanh toán" và các câu tương tự lúc lưu key | Thiếu một bước khi tạo key | Làm theo lời báo. Vừa bật xong thì đợi vài phút |
| Nghe bản dịch thì chữ bị cắt sang đoạn bên cạnh | Gemini đọc liền, không nghỉ đủ lâu giữa hai đoạn | Chọn nguồn Google Cloud ở **Chọn giọng** vì nguồn đó đọc từng đoạn riêng, rồi xóa **Tiếng đã đọc** trong Cài đặt |
| Nghe bản dịch thì hai người bị lẫn giọng | AI đoán ai nói dựa vào chữ | Bấm hình micro, **Chia lại nhân vật**, hoặc tắt **Mỗi nhân vật một giọng** |
| Đang nghe thì giọng AI tự tắt | Mục **Đọc theo video đang chạy** đang tắt mà video vừa được phát | Bấm **Chọn giọng**, bật lại mục đó, rồi bấm **Nghe bản dịch** |
| Giọng AI sớm hoặc muộn hơn hình vài giây | Kịch bản do Gemini lấy, giây của từng câu là ước tính | Xóa kịch bản rồi dán bản chép lời từ YouTube, bản đó có giây thật |
| Đang nghe thì video hay đứng chờ | Gemini tạo giọng chậm, hoặc câu dịch dài hơn câu gốc nhiều | Chờ vài giây video tự chạy. Hay bị thì bấm **Chọn giọng**, đổi sang model nhanh hơn |
| Mốc phút lệch vài giây | Giây từng câu là ước theo độ dài chữ | Đúng thiết kế |
| "Tài khoản OpenAI chưa có tiền…" | Gói ChatGPT Plus không gồm tiền dùng API | Nạp ở trang Billing của OpenAI |
| "Key này chưa dùng được …" | Tài khoản chưa được mở model đó, hoặc hãng đã đổi tên model | Chọn model khác ở Cài đặt, API key. Mọi model đều vậy thì [sửa danh sách model](12-cong-thuc-sua-app.md#đổi-model-hoặc-giá-của-ai) |
| "… không có mức miễn phí" | Đang chọn Gemini Carbon mà key chưa bật thanh toán | Chọn Gemini Helium hoặc Flash-Lite |
| Kịch bản AI viết có năm, con số sai | AI nhớ nhầm | Xem mục Chỗ cần kiểm tra. Dán nguồn vào **Tài liệu của bạn** ở bước 1 rồi bấm Viết lại |
| Chia nhỏ ra đúng kết quả cũ | Được nhớ tới hết tháng | Đổi cách gõ chủ đề, hoặc bấm Thêm ngách khác |
| AI trả lời bằng ngôn ngữ khác | Kết quả theo ngôn ngữ của app lúc hỏi | Đổi ngôn ngữ trong Cài đặt rồi hỏi lại |
| Trang Chat với AI, model bị mờ, không bấm được | Chưa có key, hết lượt, hết tiền, hoặc không đọc được tệp đang đính kèm. Lý do ghi ngay dưới tên model | Bấm **Đổi sang …**, hoặc bỏ tệp ra. Vừa nạp tiền thì bấm **Cho thử lại** |
| Chat báo không đọc được tệp đính kèm | Claude không nhận Word, Excel, PowerPoint; có model không nhận một loại ảnh | Lưu tệp thành PDF rồi thêm lại, hoặc đổi sang model app đề xuất |
| Tệp báo nặng quá | Quá 12 MB cho một câu hỏi | Bỏ bớt tệp, hoặc tách PDF ra từng phần |
| Trợ lý chat nói sai tên nút hoặc không biết một tính năng | Câu hỏi chưa trúng mục hướng dẫn nào | Nhắc đúng tên trang trong câu hỏi, ví dụ "ở trang Độ bền chủ đề…" |
| Trợ lý chat không biết ngách của tôi | **Cho AI đọc ngách, ý tưởng** đang tắt, hoặc chưa nhắc đúng tên ngách | Bấm dấu cộng ở ô nhắn tin để bật, và gõ tên ngách trong câu hỏi |
| Tạo ảnh báo không có mức miễn phí | Key Gemini chưa bật thanh toán | Đổi sang ChatGPT, hoặc bật thanh toán trong Google AI Studio |
| Tạo ảnh báo cần xác minh tài khoản | OpenAI đòi xác minh trước khi cho dùng model vẽ | Mở Settings, Organization trên trang OpenAI, bấm Verify, đợi vài phút rồi bấm **Vẽ lại** |
| AI từ chối vẽ vì nội dung | Lời tả có người thật, nhân vật có bản quyền, cảnh bạo lực… | Viết lại lời tả. Cùng lời tả đó thì bấm Vẽ lại thường vẫn bị từ chối |

## Xem video và ảnh bìa

| Thấy | Nguyên nhân | Cách xử lý |
|---|---|---|
| "Video này không cho phát ngoài YouTube…" (lỗi 101, 150) | Chủ kênh chặn nhúng | Mở ở trình duyệt. Không có cách khác |
| Lỗi 153 ở **mọi** video | Trình phát không nhận được `Referer` | Xem `playerRules` trong `main.ts` và `APP_REFERER` trong `player.ts` |
| Khung video trống | Mất mạng, hoặc phần mềm chặn quảng cáo cấp hệ thống | Kiểm tra mạng, thử tắt phần mềm chặn |
| "Không ghi được ảnh vào…" | Ổ đĩa đã chọn bị rút ra, hết chỗ, hoặc bị khóa ghi | Cắm lại ổ, dọn chỗ, hoặc đổi ở Cài đặt, Dữ liệu, **Nơi lưu file tải về** |
| Hộp lưu Excel, PDF mở ở Tài liệu dù đã chọn chỗ khác | Chỗ đã chọn đang không mở được | Như trên |
| Không thấy ảnh | Ảnh đã bị gỡ hoặc mạng chặn `i.ytimg.com` | Mở ảnh đó ở trình duyệt để so |

## Thông báo và chạy nền

**Không có thông báo.** Kiểm tra lần lượt: công tắc trong Cài đặt, Thông báo; giờ yên tĩnh; nút **Gửi thử một thông báo**; Cài đặt của Windows, Hệ thống, Thông báo, Creator Manager; Do Not Disturb của Windows. Cửa sổ app đang mở phía trước thì tin video mới chỉ hiện trong app.

**Cập nhật hằng ngày không chạy.** Chỉ chạy khi app đang mở hoặc đang chạy nền, và có key YouTube thật. Mỗi ngày một lần.

**App không tự mở cùng Windows.** Xem Task Manager, tab Startup apps: mục Creator Manager có thể đang bị tắt ở đó. App chỉ tạo lại mục đã mất, không bật lại mục bạn đã tắt.

**Biểu tượng hiện hình Electron thay vì con mèo.** Windows nhớ biểu tượng cũ, hoặc có lối tắt của bản chạy thử. Bỏ ghim rồi ghim lại từ menu Start.

**Đóng cửa sổ mà app vẫn chạy.** Đang bật chạy nền. Bấm chuột phải biểu tượng ở khay, chọn **Thoát**.

## Cập nhật app

| Thấy | Cách xử lý |
|---|---|
| Không thấy nút Cập nhật | Cài đặt, Giới thiệu, **Kiểm tra bản mới**. App tự hỏi mỗi 6 giờ |
| Báo không kiểm tra được | Kiểm tra mạng; mở thử [trang phát hành](https://github.com/staciousvu/tim-ngach/releases/latest) |
| Tải xong nhưng cài không được | Tải file cài từ trang phát hành, cài đè. Dữ liệu không mất |
| Đang ở bản trước 1.13.0 | Bản đó chưa có phần tự cập nhật, phải cài tay một lần |
| SmartScreen chặn file cài | Bộ cài không có chữ ký số. Chỉ bấm "More info", "Run anyway" với file tải từ đúng trang phát hành |

## Khi sửa mã và đóng gói

| Thấy | Nguyên nhân | Cách xử lý |
|---|---|---|
| electron-builder báo "could not open file" | Đường dẫn dự án quá dài | Đặt dự án ở thư mục ngắn, như `E:\Tim-ngach` |
| `npm start` không mở cửa sổ mới, app thật hiện lên | App thật đang mở, cùng khóa một phiên | Thoát app thật, hoặc đặt `TIMNGACH_DATA` ([file 9](09-kiem-thu.md#chuẩn-bị-máy-để-sửa-mã)) |
| Đóng gói báo thiếu `node_modules/electron/dist` | Chưa tải phần chạy của Electron | `npx install-electron` |
| Bài chạy app thật mở app cũ | Chưa build lại | `npm run build` |
| Bài thử báo câu chưa dịch | Thêm hoặc sửa câu tiếng Việt | Sửa `en.ts` ([công thức](12-cong-thuc-sua-app.md#thêm-hoặc-sửa-một-câu-chữ)) |
| Bài thử báo khoảng cách, cỡ chữ, độ tương phản | Sai quy tắc giao diện | Xem [file 8](08-giao-dien.md#những-con-số-bị-bài-thử-canh) |
| Kiểu dáng viết trong `style="..."` không ăn | CSP chặn | Đưa vào `style.css` |
| Lệnh mới báo "Lệnh không hợp lệ" | Chưa có tên trong `handlers`, hoặc chưa build lại | Thêm vào `main.ts` |
| Giao diện trắng trơn | Lỗi khi React dựng trang | App tắt menu nên không có phím mở DevTools. Tạm thêm `win.webContents.openDevTools()` ngay sau `win.setMenu(null)` trong `main.ts`, chạy từ mã nguồn, xem Console, xong thì bỏ dòng đó |

## Tìm nguyên nhân khi app báo "Có lỗi trong app"

Câu này nghĩa là lỗi **ngoài dự kiến**. Cách nhanh nhất: bấm **Báo lỗi** ngay cạnh lời báo, mở **Xem nội dung sẽ gửi**. Phần **Lỗi gần đây** ghi `tên lệnh: lời lỗi`, tìm tên đó trong `handlers` ở `src/main/main.ts`. Phần này chỉ nằm trong bộ nhớ, tắt app là mất.

Cần xem kỹ hơn thì chạy từ mã nguồn:

1. Ghi lại đang ở trang nào, bấm gì.
2. Thoát app thật. Chép cả thư mục dữ liệu ra chỗ khác để thử trên bản chép:

   ```powershell
   Copy-Item "$env:APPDATA\TimNgach" "$env:TEMP\timngach-dieu-tra" -Recurse
   ```

3. Chạy từ mã nguồn với bản chép đó:

   ```powershell
   $env:TIMNGACH_DATA="$env:TEMP\timngach-dieu-tra"; npm start
   ```

4. Làm lại thao tác gây lỗi. Tên lệnh và lời lỗi hiện trong cửa sổ PowerShell.
5. Tìm tên lệnh trong `handlers` ở `src/main/main.ts` rồi lần theo.
6. Viết bài thử tái hiện lỗi, rồi mới sửa.
7. Xong thì xóa thư mục chép ra, vì trong đó có dữ liệu và key (đã mã hóa) của bạn.

Lỗi mà người dùng tự xử lý được thì đổi thành `AppError` có lời hướng dẫn.
