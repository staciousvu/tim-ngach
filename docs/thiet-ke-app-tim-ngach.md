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
Chỉ có lời giải thích và link xin phép Google (từ 1.27.0 nằm trong Cài đặt). Bản này không chứa công thức chấm điểm ẩn, cũng không có nút mở khóa. Khi được duyệt, phần này sẽ được thiết kế theo đúng phạm vi Google cho phép. Google có thể không duyệt app cá nhân.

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

## Bổ sung bản 1.2.0 (đã duyệt 29/12/2026)

Sáu mục lấy ý từ phần Research của vidIQ. Tất cả chỉ dùng số gốc; phần chấm điểm vẫn khóa.

1. **Tab Kênh** trong kết quả quét: mỗi kênh một dòng, lọc theo sub, tổng view, số video, ngày tạo. Không đếm số video tìm thấy và không tính trung bình.
2. **Trang Từ khóa**: gợi ý lấy từ thẻ và tiêu đề, lọc theo số chữ, câu hỏi, chứa từ vừa quét; danh sách từ khóa đã lưu. Không đếm hay xếp hạng gợi ý.
3. **Dạng lưới**: ảnh giữ nguyên tỷ lệ, không cắt, không đè chữ lên ảnh.
4. **Menu trên từng video**: tìm tương tự, soi kênh, mở YouTube. Tìm tương tự chỉ điền vào ô tìm, người dùng bấm Quét mới tốn lượt.
5. **Bộ lọc thêm**: view tối đa, độ dài theo phút, đúng cụm từ, lưu bộ lọc.
6. **Nhập CSV**: giữ nguyên cột trong file, nằm ở tab riêng và luôn ghi nguồn. File nhập và bộ lọc dùng chung cho bản mẫu và bản thật; từ khóa đã lưu thì tách riêng.

## Thay đổi bản 1.3.0 (30/12/2026)

- **Lấy thêm video:** lấy trang tiếp theo của YouTube cho mỗi nước và độ dài, tối đa 50 video mỗi trang, nối vào kết quả đang có. Bộ lọc giữ nguyên.
- **Bỏ phần đếm lượt** theo yêu cầu của chủ app: không hiện số lượt, không tự chặn. Thay cho các yêu cầu hiện lượt ở trên. Hạn mức 100 lượt tìm/ngày do YouTube áp dụng vẫn còn; khi hết, app báo lỗi YouTube trả về.

## Trang Dành cho bạn, bản 1.4.0 (30/12/2026)

- Trang đầu tiên khi mở app, tự có nội dung theo nước, số ngày và tối đa 4 chủ đề đã chọn. Không có Shorts. Mỗi mục có "Xem tất cả".
- **Từ khóa đang lên:** nguồn RSS công khai của Google Trends, 10 từ mỗi nước, giữ 1 giờ trong bộ nhớ. Luôn ghi rõ là số của Google, không trộn với số YouTube.
- **Video đang nhiều view:** tìm video trên 4 phút theo chủ đề, xếp theo view gốc. Không dùng bảng mostPopular vì từ 21/7/2025 bảng này chỉ còn Nhạc, Phim và Game. Mỗi chủ đề dùng 2 lượt tìm của YouTube, dùng lại kết quả trong 24 giờ.
- **Kênh mới nhiều view:** kênh tạo trong 12 tháng qua nằm trong kết quả trên, xếp theo tổng view gốc.
- Không có số "x lần", view mỗi giờ hay phần trăm tăng, vì đó là chỉ số tự tính từ số YouTube.

## Bổ sung 1.4.1: khoảng cách và độ tương phản

Khoảng cách trong giao diện là bội số của 4, cỡ chữ chỉ dùng 12, 14, 16, 20. Bài thử kiểm tra hai điều này và độ tương phản 4,5:1 cho chữ.

## Bổ sung 1.5.0: cây thể loại nhiều cấp

- `src/core/categories.ts` giữ cây thể loại: 302 mục trong file của chủ app, thêm 2 mục có sẵn từ bản cũ (Bí ẩn chưa lời giải; Địa lý, đất nước). Tổng 304 mục trong 17 nhóm lớn, sâu tối đa 4 cấp. Mỗi mục chỉ nằm ở một nhóm.
- `src/ui/CategoryPicker.tsx` là bảng chọn dùng chung: "Dành cho bạn" chọn tối đa 4 mục, "Tìm ngách" chọn 1 mục để điền từ khóa. Ô tìm nhận chữ không dấu, tiếng Việt và tiếng Anh.
- Chọn thể loại chỉ là điền từ khóa để tìm. App không tự gán thể loại cho video hay kênh.
- 12 thể loại cũ có từ khóa đủ 8 ngôn ngữ. Các mục còn lại có tiếng Việt cho Việt Nam và tiếng Anh cho nước khác. Lựa chọn lưu từ bản cũ được đổi sang tên mới khi đọc.

## Bổ sung 1.6.0: kênh theo dõi, tìm trong kho, bình luận

- **Kênh theo dõi**: bảng `follow` chỉ giữ mã kênh. Mỗi lần cập nhật đọc danh sách video (1 điểm mỗi kênh) và số liệu (1 điểm mỗi 50 mục), không dùng lượt tìm. Dùng lại trong 24 giờ, bấm Cập nhật thì lấy lại phần cũ hơn một giờ. Lỗi thì hiện số đã có trong máy.
- **Tìm trong kho**: lọc mọi video trên 3 phút còn trong máy (tối đa 30 ngày), mỗi video một dòng, kèm các nước đã tìm thấy. Không gọi YouTube.
- **Đọc bình luận**: tối đa 100 bình luận mỗi lần (1 điểm), không lưu vào máy, không gửi cho Claude. Lọc chữ, lọc câu hỏi, xếp theo số gốc.
- **Khi YouTube chặn**: mã 429 được đọc kỹ để phân biệt hết lượt ngày và gọi quá nhanh. Đã bị chặn thì dừng mọi lượt gọi còn lại trong lần đó và giữ kết quả của 24 giờ qua. "Làm mới" chỉ lấy lại phần cũ hơn một giờ.

## Bổ sung 1.7.0: danh sách chờ, dịch từ khóa, ý tưởng video, so ảnh và tiêu đề

- **Danh sách chờ** (`src/core/queue.ts`, bảng `queue`): quét lần lượt, nghỉ hai giây giữa hai mục. Hết lượt ngày thì chờ tới nửa đêm giờ California, bị chặn vì gọi nhanh thì chờ mười phút, key lỗi thì chờ một giờ. Trạng thái nằm trong máy nên đóng mở app vẫn tiếp tục. "Mở kết quả" đọc lại số trong máy, tối đa 30 ngày.
- **Dịch bằng Claude**: chỉ gửi từ khóa hoặc tên thể loại, tên ngôn ngữ và nước. Trả lời theo mẫu JSON cố định. Bản dịch thể loại được nhớ trong `prefs.db` và dùng cho mọi trang; bản dịch từ khóa gõ tay chỉ điền vào ô để người dùng xem lại.
- **Ý tưởng video** (bảng `idea`): bốn bước, kéo thả hoặc dùng menu. Chỉ giữ chữ tự viết và mã video mẫu; số liệu video mẫu vẫn theo quy tắc 30 ngày và được cập nhật hằng ngày cho tới khi đăng.
- **So ảnh, tiêu đề**: lưới ảnh, lọc theo kiểu tiêu đề và cụm chữ lặp lại. App dùng tần suất để chọn cụm chữ nào hiện ra nhưng không hiện con số hay điểm.

**1.7.1**: quét được khi không chọn nước (mã `ALL`): app không gửi nước hay ngôn ngữ cho YouTube, dòng kết quả không gắn nước. Thêm dòng "Created by vunb" dưới nút Cài đặt.

**1.8.1**: nút phụ có nền xanh nhạt và biểu tượng; nút chính vẫn xanh đậm. Cờ nước là ảnh SVG từ gói flag-icons (MIT), chỉ chép cờ của các nước trong danh sách. Thẻ video xếp lại: kênh và sub, view, độ dài, ngày đăng, nước. Rê chuột thì ảnh phóng nhẹ, tắt khi Windows bật giảm chuyển động.

## Bổ sung 1.9.0: độ bền chủ đề, thử ảnh bìa, sao lưu

- **Độ bền chủ đề** (`src/core/wiki.ts`, `src/ui/Durable.tsx`, `src/ui/Chart.tsx`): lượt đọc từng tháng của bài Wikipedia từ 7/2015 tới hết tháng trước. Đây là số mở nên app được phép tính toán; không trộn với số YouTube. Nhận xét bằng quy tắc cố định, so theo phần của chủ đề trong tổng lượt đọc của cả Wikipedia cùng ngôn ngữ. Bài từng đổi tên thì cộng số ở tên cũ. App gọi lần lượt và đợi đúng thời gian Wikipedia yêu cầu; số được giữ lại tới khi sang tháng mới.
- **Thử ảnh bìa** (`src/ui/ThumbTest.tsx`): ảnh chỉ nằm trong bộ nhớ của cửa sổ app, không lưu và không gửi đi. App đo ô chữ đang hiện để biết tiêu đề có bị cắt không; không chấm điểm ảnh.
- **Sao lưu** (`src/core/backup.ts`): một file JSON gồm ngách, mẫu (chỉ mã), mốc báo, từ khóa, kênh theo dõi, mục đang chờ, ý tưởng, bộ lọc, bản dịch và file CSV đã nhập. Không có API key và số liệu YouTube. Tự lưu mỗi 7 ngày, giữ 5 bản mới nhất, chỉ xóa file do app đặt tên. Khôi phục thì thay toàn bộ, trước đó giữ một bản của dữ liệu hiện tại trong `truoc-khi-khoi-phuc.json`.

Các chỗ sửa cho hợp lý:

- "Lấy số mới" và "Làm mới" lấy lại cả view và sub; giờ ghi cạnh số là giờ của số cũ nhất đang hiện. YouTube chặn thì vẫn hiện số còn trong máy và báo rõ.
- Số để so của mẫu trong ngách cách khoảng một ngày; bấm cập nhật liên tiếp không làm mất.
- Kênh đăng nhiều Shorts: đọc thêm trang tới khi đủ 50 video dài, tối đa 200 video gần nhất.
- Mốc báo phải cao hơn số hiện tại và không trùng. Bộ lọc lưu nhớ ngày theo khoảng cách tới hôm nay.
- Ý tưởng nằm một chỗ: trang ngách hiện các ý tưởng gắn với ngách đó; bước Đã đăng có link và ngày đăng.
- Ngách ở trạng thái Bỏ nói rõ là app không cập nhật nữa. Lưu vào ngách đã có lần quét khác thì được chọn thay.

## Bổ sung 1.10.0: đánh dấu video mới

- App nhớ mã video đã từng thấy ở mỗi kênh theo dõi và mỗi ngách (bảng `spotted`), cùng lần xem gần nhất (bảng `looked`). Video mới là video chưa từng thấy, không dựa vào ngày đăng, nên không sót video đăng giữa hai lần lấy số.
- **Kênh theo dõi**: kênh vừa thêm thì chỉ ghi nhớ, không báo mới. Video cũ lọt vào danh sách vì một video khác bị gỡ cũng không tính. Nhãn Mới giữ nguyên trong một giờ kể từ lần nhìn gần nhất, để không mất khi đang xem dở.
- **Ngách tự quét**: so với kết quả của các lần quét trước. Phần quét được lần đầu chỉ ghi nhớ. Đổi từ khóa hay nước thì bắt đầu lại. Trang ngách hiện video mới trong 7 ngày qua và mọi video chưa xem.
- Chỉ tính là đã xem khi cửa sổ app đang hiện. Mã video không còn thấy trong 30 ngày thì tự xóa. Phần này không nằm trong bản sao lưu; khôi phục xong thì ghi nhớ lại từ đầu.
- Nhãn và con số ở menu chỉ đếm video chưa xem, không phải số liệu tính từ YouTube.

## Bổ sung 1.10.1: Dành cho bạn không bắt chọn

- Để trống thể loại thì app gửi lượt tìm không có từ khóa (vẫn lọc theo độ dài, ngày đăng, xếp theo view). Tốn 2 lượt tìm mỗi 24 giờ cho mỗi nước. Chọn Mọi nước thì không gửi nước và ngôn ngữ; phần Từ khóa đang lên cần một nước cụ thể vì Google Trends chia theo nước.
- Làm mới: bỏ chọn thể loại và lấy số mới. Áp dụng thể loại cũng lấy số mới nếu số đang có đã cũ hơn một giờ.
- Chưa từng chọn lần nào thì vẫn gợi ý sẵn ba thể loại.

## Bổ sung 1.11.0: cá nhân hóa

- Lựa chọn cá nhân nằm trong một mục `canhan` của `prefs.db`. `cleanPrefs` (`src/core/prefs.ts`) kiểm tra khi đọc và khi ghi; thiếu hoặc sai thì dùng mặc định. Mặc định giống cách app chạy trước 1.11.0, trừ báo video mới của Windows được bật sẵn.
- Mặc định khi quét áp dụng cho Tìm ngách và Danh sách chờ. Đổi mặc định thì hai trang này đổi theo ngay. Mở lại một lần quét cũ vẫn dùng đúng lựa chọn của lần đó.
- Mốc kênh mới, nhỏ dùng chung cho nút ở kết quả Video, nút ở danh sách Kênh và phần Kênh mới nhiều view của Dành cho bạn (phần này chỉ dùng số tháng).
- Trang mở đầu và Cài đặt không ẩn được. Trang đã ẩn mà đang mở qua một nút khác thì vẫn hiện trong menu cho tới khi rời đi.
- Kích thước, vị trí và trạng thái phóng to của cửa sổ nằm ở mục `cuaso`, không vào bản sao lưu. Màn hình cũ không còn thì chỉ giữ kích thước và mở trên màn hình chính.
- Báo video mới chỉ hiện khi lần cập nhật hằng ngày làm số video chưa xem tăng lên. App đang ở trước mặt thì chỉ báo trong app. Bấm vào thông báo thì mở đúng trang.
- Giờ yên tĩnh tắt sẵn. Khi bật, thông báo được giữ ở mục `chobao` và hiện khi hết giờ, kể cả sau khi tắt app. Mốc bị giữ quá 7 ngày thì bỏ. Tin video mới được đếm lại lúc hiện, nên không báo những video đã xem trong lúc chờ.
- Bản sao lưu có thêm lựa chọn cá nhân. Khôi phục từ bản cũ chưa có phần này thì giữ lựa chọn đang dùng.
- `tests/notice.mjs` chạy app thật với key giả và YouTube giả lập để thử phần báo.
- Sửa: chạy thử bản đóng gói từng xóa mục khởi động cùng Windows của app đang dùng. Nay app chạy với `TIMNGACH_DATA` không đụng tới mục đó, và app thật tự đăng ký lại nếu đang bật chạy nền mà mục bị mất.

## Bổ sung 1.12.0: lấy thêm video và trang Video tương tự

- **Lấy thêm ở Dành cho bạn**: trang Video đang nhiều view và Kênh mới nhiều view có nút lấy trang tiếp theo cho mỗi thể loại đang chọn. Mỗi thể loại tốn hai lượt tìm mỗi lần bấm. Thể loại nào hỏng thì vẫn giữ video đang có. Bộ lọc và cách xếp giữ nguyên. Mở lại trong 24 giờ vẫn đủ; bấm Làm mới khi số đã cũ hơn một giờ thì bắt đầu lại từ trang đầu.
- Nút Lấy thêm video ở mọi trang dùng chung `src/ui/More.tsx`, có ở cạnh dòng đếm và ở cuối danh sách. Video vừa thêm hiện luôn, không phải bấm Hiện thêm.
- **Video tương tự**: YouTube đã bỏ lệnh lấy video liên quan, nên app tìm theo cụm chữ. `similarWords` (`src/core/similar.ts`) chọn tối đa hai cụm: thẻ có trong tiêu đề, rồi cụm chính của tiêu đề, rồi thẻ nhiều chữ khác. Bỏ ngoặc, hashtag, tên kênh, thẻ chung chung và cụm quá ngắn.
- Mỗi cụm tốn hai lượt tìm (video 4 đến 20 phút và trên 20 phút), cùng nước với video gốc, trong một năm qua. Người dùng đổi được cụm chữ, nước và khoảng ngày rồi bấm Tìm lại.
- Sát chủ đề nhất là thứ tự YouTube trả về, lấy xen kẽ từng hạng của mỗi lần tìm. App chỉ tô chữ trùng, không đếm và không chấm điểm.
- Trang này nằm đè lên trang đang xem. Trang bên dưới còn nguyên, nên Quay lại là về đúng chỗ đang cuộn, đúng bộ lọc. Mở chồng được nhiều lớp. Bấm menu trái thì đóng hết.
- Menu ba chấm có thêm ở video mẫu của Ngách đã lưu và Ý tưởng video.
- Sửa: bản chạy thử từng làm biểu tượng Electron hiện trên thanh tác vụ thay cho biểu tượng của app. Nay bản chạy thử dùng mã nhận diện riêng (`vn.timngach.thu`) và tự dọn lối tắt.

## Bổ sung 1.13.0: app tự báo và cài bản mới

- App hỏi trang phát hành trên GitHub lúc mở và mỗi 6 giờ. Có bản mới thì tải ngầm, tải xong mới hiện nút Cập nhật trong menu. Bấm nút thì xem Có gì mới, bấm Cập nhật ngay thì app đóng, cài im lặng rồi tự mở lại. App không bao giờ tự đóng để cài, và không cài lúc thoát.
- `src/core/update.ts` giữ phần quyết định: so số bản, đọc Có gì mới, giữ nút khi kiểm tra lại, báo lỗi. `electron-updater` lo việc tải, kiểm tra mã SHA-512 và chạy bộ cài. File tải hỏng thì không được cài.
- Địa chỉ lấy bản mới là `releases/latest/download` trong mục `publish` của `package.json`. Lần đầu tải cả file (khoảng 110 MB), các lần sau chỉ tải phần thay đổi nếu được.
- Có gì mới nằm trong `build/release-notes.md`. Bài thử bắt buộc mục trên cùng trùng số bản, để không quên viết. Bỏ qua vài bản thì app hiện gộp các bản đó.
- App cài trong Program Files thì Windows hỏi quyền mỗi lần cập nhật. Bấm Không thì vẫn là bản cũ, mở lại app thì nút hiện lại mà không phải tải lại.
- File cài chưa có chữ ký số nên không kiểm tra được người phát hành. Ai chiếm được tài khoản GitHub thì có thể đăng bản giả, vì vậy tài khoản đó nên bật xác thực hai bước.
- Tắt tự kiểm tra được trong Cài đặt, phần Chung. Không gửi mã nhận diện máy cho GitHub. Bản chạy thử không tự cập nhật.
- `tests/update.mjs` đóng gói hai bản app thử có tên và chỗ cài riêng, cài bản cũ rồi cập nhật thật, sau đó tự gỡ.

## Bổ sung 1.14.0: xem, tải và phân tích ảnh bìa

- **Rê chuột** vào ảnh video thì hiện Xem ảnh và Mở video. Bấm vào chỗ khác trên ảnh vẫn mở video ở trình duyệt. Dạng bảng và ảnh nhỏ thì bấm vào ảnh là xem ảnh lớn. Menu ba chấm có thêm Xem ảnh bìa. Phần dùng chung nằm ở `src/ui/Cover.tsx` (`Shot`, `Peek`, `Viewer`).
- **Khung xem** là ảnh nổi trên nền tối, thanh nút tròn ở dưới. Có chuyển ảnh theo đúng danh sách đang lọc và đang xếp, phóng to bằng nút, con lăn, phím cộng trừ hoặc bấm đúp, kéo để xem góc khác. Bấm ra nền tối hoặc Esc thì đóng, con trỏ về đúng nút vừa bấm.
- **Ảnh lớn** lấy từ địa chỉ YouTube trả về kèm số liệu video (`big` trong `Video`), thường là 1280 × 720, video cũ có khi chỉ 480 × 360. Video lưu từ bản trước chưa có địa chỉ này thì app hỏi lại YouTube một lần, tốn 1 đơn vị, không tốn lượt tìm. App không tự đoán địa chỉ ảnh.
- **Tải ảnh** ghi nguyên file YouTube đưa vào `Ảnh\Tìm Ngách`, tên theo tiêu đề. Cùng tên mà khác ảnh thì giữ cả hai. App không tự giữ bản sao: ảnh lớn chỉ nằm trong bộ nhớ, tối đa 12 tấm.
- Điều khoản YouTube cấm app lưu nội dung nghe nhìn, phần đọc được không nói rõ ảnh bìa có thuộc loại đó không. Vì vậy chỉ tải từng tấm khi người dùng bấm, không có tải hàng loạt.
- **Phân tích** (`look`, `lookLines` trong `src/core/cover.ts`) chỉ tả điểm ảnh ngay trong máy: tối đa năm màu chính, độ sáng, tương phản, độ rực, chi tiết dồn về đâu, góc dưới phải có bị ô thời lượng che không. Không chấm điểm, không dùng số liệu video, không đoán lượt xem.
- Dữ liệu mẫu có ảnh vẽ sẵn để thử được phần này khi chưa có API key.

## Bổ sung 1.15.0: xem video trong app

- **Khung xem** của 1.14.0 có thêm nút chuyển Ảnh bìa và Video. Rê chuột vào ảnh thì nút Mở video đổi thành Xem video; bấm vào chỗ khác trên ảnh vẫn mở ở trình duyệt. Menu ba chấm và video mẫu trong Ý tưởng video cũng có Xem video. Qua ảnh bìa rồi quay lại thì xem tiếp từ chỗ cũ.
- **Trình phát** là trình phát nhúng chính thức của YouTube (`src/ui/Player.tsx`, `src/core/player.ts`). Nút của app nằm ngoài khung video, không đè lên. Khung không nhỏ hơn 480 × 270. Thu nhỏ hay ẩn app thì video dừng, vì YouTube không cho phát khi người xem không nhìn thấy. Không chặn quảng cáo, không có nút tải video.
- YouTube đòi app tự xưng tên, nếu không thì báo lỗi 153. `playerRules` trong `src/main/main.ts` gắn tên app vào đúng yêu cầu mở trình phát, không gắn vào chỗ khác.
- Trình phát không đăng nhập, nên video giới hạn tuổi không xem được. Video chủ kênh không cho nhúng thì app báo và có nút Mở ở trình duyệt. Quá 15 giây chưa tải được thì có nút Thử lại.
- Khung trang chỉ được mở địa chỉ YouTube, link trong trình phát mở ở trình duyệt. Trình phát có thể để lại cookie, nên các lệnh hỏi số liệu của app không gửi kèm cookie.
- **Bình luận** mở cạnh video ngay trong khung xem.
- **Kịch bản** (`src/ui/Script.tsx`, `src/core/script.ts`): người dùng mở Bản chép lời trên YouTube, bấm Ctrl+A, Ctrl+C rồi dán vào. App không tự lấy, vì YouTube chỉ cho tải phụ đề của video mình có quyền sửa và không cho đọc trang bằng cách khác.
- `readScript` tìm đoạn chép lời trong cả trang vừa dán. Dấu hiệu chắc nhất là chữ dành cho máy đọc màn hình dính sau mốc phút ("6:426 phút, 42 giây"). Không có chữ đó thì chỉ nhận khi các câu cách nhau trung bình không quá 30 giây, để không nhầm với danh sách phân cảnh hay độ dài của video gợi ý.
- Kịch bản lưu theo video trong bảng `script`, không theo hạn 30 ngày vì do người dùng tự đưa vào, và có trong bản sao lưu. Khôi phục bản sao lưu cũ chưa có phần này thì kịch bản đang có vẫn giữ nguyên.
- **Dịch** (`translateNext` trong `src/core/ai.ts`): chia mỗi phần tối đa 3.000 ký tự, dịch ba phần một lượt, xong phần nào lưu phần đó. Hỏng giữa chừng thì bấm Dịch tiếp, không phải trả tiền lại cho phần đã xong. Chỉ gửi các câu trong kịch bản, không gửi tên hay số liệu video. Kịch bản vốn là tiếng Việt thì không mời dịch.
- Tiền dịch: ước tính theo số ký tự, khoảng 0,2 USD cho 13.000 ký tự (video nói liên tục 14 phút). Số báo sau khi dịch tính từ lượng chữ Anthropic trả về, theo bảng giá tháng 12/2026.
- Ghi chú theo phút đã làm thử rồi bỏ theo yêu cầu, không có trong bản phát hành nào.
- `tests/e2e.mjs` dùng trình phát giả nói cùng kiểu với YouTube, nên thử được khi không có mạng.

## Bổ sung 1.16.0: app tự lấy kịch bản

- Mở ô Kịch bản thì app tự gửi link video cho Gemini của Google, Gemini nghe rồi trả về từng câu có mốc phút và bản dịch tiếng Việt (`src/core/gemini.ts`). Đây là tính năng chính thức của Google cho video YouTube công khai. App không đọc trang YouTube, không dùng dịch vụ lấy phụ đề của bên thứ ba, vì điều khoản YouTube cấm cả hai.
- Cần key Gemini riêng của người dùng, nhập ở Cài đặt, mã hóa trên máy như hai key kia. Khi lưu, app thử key bằng lệnh hỏi danh sách model.
- **Chỉ gửi** link video và lời dặn chép lời, kèm `store: false`. Không gửi tên hay số liệu video. Ở gói miễn phí, Google có thể dùng nội dung gửi lên để cải thiện sản phẩm; phần Cài đặt có ghi rõ.
- Video dài được chia đều thành đoạn tối đa 10 phút, lấy lần lượt, xong đoạn nào lưu đoạn đó. Bảng `script_until` ghi đã nghe tới giây nào; không có dòng nào nghĩa là đã đủ. Để ở bảng riêng thì bản app cũ vẫn đọc được bảng `script`.
- Gemini có thể đếm phút từ đầu đoạn hoặc từ đầu video, app tự nhận ra theo mốc nằm giữa. Mốc vô lý thì lấy theo câu trước, không đổi thứ tự câu.
- Kiểu gửi: nghe tiếng kèm bản chép có mốc phút; Google không nhận thì chỉ nghe tiếng; cuối cùng là cả hình nhưng lấy rất thưa.
- Lỗi: đang bận thì đợi 5 giây rồi 30 giây; hết lượt trong ngày, key sai, hết tiền thì báo ngay. Đoạn bị từ chối vì bản quyền hoặc nội dung nhạy cảm thì ghi "Gemini không chép đoạn này" và đi tiếp. Video không có lời thì báo, không lưu gì.
- Kịch bản đã có thì không lấy lại. Người dùng dán hoặc xóa trong lúc app đang lấy thì giữ theo người dùng. Bấm Dừng là dừng ngay, đoạn đang nghe dở vẫn được lưu cho lần sau.
- Cách dán tay của 1.15.0 vẫn còn, và phần dịch bằng Claude vẫn dùng cho kịch bản dán vào.
- Mức miễn phí lúc viết (tháng 12/2026): tối đa 8 giờ video YouTube mỗi ngày. Google ghi tính năng này đang thử nghiệm, có thể đổi giá và giới hạn.
- Đã thử với máy chủ thật bằng key bịa để kiểm tra cách đọc lỗi. Bài thử tự động dùng Gemini giả lập; phần chép lời thật do người dùng chạy thử bằng key của mình trước khi đăng.

## Bổ sung 1.17.0: đọc kịch bản thành bài văn

- Ô Kịch bản có hai kiểu xem: **Đoạn văn** (mặc định) và **Theo phút** (kiểu cũ). Lựa chọn nằm trong `Prefs.script`, nên app nhớ và có trong bản sao lưu.
- `paragraphs` trong `src/core/script.ts` ghép các câu đã lưu thành đoạn. Kịch bản có dấu `p` của Gemini thì ngắt theo dấu đó, trừ khi đang giữa câu hoặc đoạn trước chưa tới 200 ký tự. Không có dấu thì ngắt ở cuối câu khi đoạn đủ 600 ký tự. Không có cả dấu câu thì ngắt ở 1.000 ký tự. Chữ Nhật, Trung tính gấp đôi và viết liền, không chèn dấu cách.
- Lời dặn Gemini thêm ba điều: dùng dấu câu bình thường, viết tên người, nơi chốn, sách, phim theo cách viết quen thuộc, và đánh dấu câu mở đoạn mới. Dấu lưu ngay trong từng câu (`Line.p`), bản app cũ đọc vẫn được vì bỏ qua phần không biết.
- Kiểu đoạn văn chỉ hiện một thứ tiếng, có nút đổi giữa bản dịch và bản gốc. Sao chép ra đúng thứ đang hiện, không kèm số phút.
- **Mở rộng**: ô kịch bản rộng tối đa 860 điểm ảnh. YouTube không cho che trình phát hay phát khi người xem không thấy, nên app dừng video rồi giấu khung, không đặt gì đè lên. Thu gọn thì chỉ phát tiếp nếu trước đó đang phát. Esc thu gọn trước, bấm lần nữa mới đóng khung xem.
- Bấm vào câu thì tua video; đang bôi đen chữ để sao chép thì không tua.

## Bổ sung 1.18.0: hỏi một lần cho cả video, chữ hiện dần

- Mở ô Kịch bản thì app gửi **một** câu hỏi cho cả video, không chia đoạn 10 phút nữa. Câu trả lời là bài văn thường: các đoạn cách nhau một dòng trống, mỗi đoạn mở đầu bằng mốc `[phút:giây]`, chỉ có thứ tiếng gốc. Không bắt Gemini trả về JSON hay dịch cùng lúc, vì cả hai làm nó viết lâu hơn.
- Nhận trả lời dần (`stream: true`, `listen` trong `src/core/gemini.ts`). Tối đa năm lần mỗi giây, app gửi phần đã có sang giao diện qua sự kiện `script`. Phần này chỉ để hiện, xong cả bài mới lưu.
- Thứ tự cách gửi: chỉ đọc bản chép lời; nghe tiếng kèm bản chép; chỉ nghe tiếng; cả hình nhưng rất thưa. Chuyển sang cách sau khi Google không nhận kiểu gửi, hoặc khi cách đầu trả về `[NONE]`, trống, hay một câu không phải kịch bản. Tài liệu Google có kiểu chỉ đọc bản chép nhưng không ghi rõ có dùng được với link YouTube hay không.
- `readSaid` đổi bài văn thành từng câu. Câu đầu mỗi đoạn có mốc thật, các câu sau được ước theo độ dài chữ giữa hai mốc. Mốc vô lý thì bỏ, không đổi thứ tự câu.
- Bị cắt vì quá dài hoặc rớt mạng: bỏ đoạn đang viết dở, lưu phần trước đó kèm `until`, lần sau hỏi tiếp từ đó. Gemini báo xong mà còn thiếu hơn 2 phút và hơn một phần mười video thì hỏi tiếp một lần nữa. Bị từ chối giữa chừng thì ghi "Gemini không chép đoạn này", bỏ qua 30 giây rồi đi tiếp.
- Dịch là bước riêng sau khi có đủ bài. `translateNext` nhận bên hỏi là Claude hoặc Gemini (`askGemini`); có key Gemini thì dùng Gemini, mỗi phần 8.000 ký tự, ba phần một lượt, chỉ gửi các câu trong bài. Không có key Gemini thì vẫn dùng Claude và vẫn báo số tiền.
- Có key Gemini thì bài tiếng nước ngoài còn câu chưa dịch được dịch tự động khi lấy xong, khi mở lại và khi dán vào. Đóng rồi mở lại lúc đang lấy hoặc đang dịch thì đợi chung, không gửi trùng.
- Đã thử đường mạng thật của Electron với một máy chủ trên máy này: chữ tới dần đúng nhịp, rớt giữa chừng thì phần đã có vẫn được lưu. Bài thử tự động dùng Gemini giả lập; tốc độ và độ đúng với Gemini thật do người dùng thử bằng key của mình trước khi đăng.

## Bổ sung 1.19.0: nút, ô chọn, ô đánh dấu và ô ngày

- Người dùng chọn mẫu A (kiểu Windows 11) trong hai mẫu đã xem. Đợt này chỉ đổi kiểu dáng, không đổi tính năng.
- **Ô chọn** vẫn là `select` thật, vẽ lại bằng `appearance: base-select` và `::picker(select)` của Chromium. Nhờ vậy phím mũi tên, gõ chữ để nhảy tới mục và trình đọc màn hình vẫn dùng được, app không phải tự viết danh sách riêng. Danh sách cao tối đa 364px, mở xuống dưới nếu đủ chỗ; cửa sổ thấp thì co lại và cuộn (`@position-try --thap`). Nước trong ô chọn dùng chung `Nation` ở `src/ui/lib.tsx` để có cờ.
- **Ô đánh dấu** dành cho việc chọn nhiều thứ. **Công tắc** (`Switch`, `role="switch"`) dành cho việc bật hoặc tắt một điều: các mục trong Cài đặt, tự tải bản mới, tự quét lại mỗi ngày.
- **Ba bậc nút**: `.primary` nền xanh đậm; nút thường nền trắng có viền; `.ghost` chỉ có chữ xanh, dùng cho Bỏ lọc. Nền xanh nhạt trước đây trên các nút phụ được bỏ vì quá nhiều nút cùng nổi như nhau.
- **Ô ngày** hiện theo tiếng của app, nên app luôn mở với `lang=vi`, kể cả khi Windows để tiếng Anh.
- Bài thử riêng phần này: `node tests/e2e.mjs --giao-dien` (nền sáng, nền tối, cửa sổ nhỏ nhất).

## Bổ sung 1.20.0: Chia nhỏ ngách

- **Vấn đề**: người dùng chỉ nhớ ra chủ đề lớn, còn người xem gõ chi tiết hơn nhiều. Người dùng duyệt cách dùng cả hai nguồn và hiện trong một hộp lớn.
- **Nguồn 1, Gemini** (`src/core/split.ts`): chia theo người xem là ai và đang gặp chuyện gì, mỗi lần 8 ngách, mỗi ngách 6 cụm bằng tiếng của nước đã chọn, kèm nghĩa tiếng Việt. Cụm đã là tiếng Việt thì không lặp nghĩa. Không chọn nước thì viết cùng tiếng với từ khóa. Đi sâu tối đa 5 cấp, mỗi cấp tối đa khoảng 32 ngách. Chưa có key Gemini mà có key Claude thì dùng Claude.
- **Chỉ gửi** chữ người dùng gõ, tên các ngách đang mở, tên các ngách đã có (khi xin thêm) và tên nước. Không gửi dữ liệu YouTube. Lời dặn cấm nêu số lượt tìm, vì Gemini không có số đó.
- **Nguồn 2, chữ thật** (`longPhrases` ở `src/core/words.ts`): thẻ từ 3 chữ trở lên và tiêu đề dạng câu hỏi của lần quét gần nhất. Để riêng với phần Gemini, ghi rõ nguồn, không đếm và không xếp hạng. Phần này không có nghĩa tiếng Việt vì muốn dịch thì phải gửi dữ liệu YouTube cho bên khác.
- Không lấy gợi ý trong ô tìm của YouTube vì không có đường chính thức. App cũng không biết lượt tìm của từng cụm và nói rõ điều đó trong hộp.
- Kết quả nhớ trong máy đến hết tháng (chung bảng `wiki`), mở lại không hỏi lại. Đóng hộp lúc đang hỏi rồi mở lại thì đợi chung một câu hỏi.
- **Quét**: một cụm thì quét ngay ở Tìm ngách; nhiều cụm thì xếp vào Danh sách chờ với khoảng ngày, độ dài và thứ tự đang chọn ở trang Tìm ngách. Quét xong mở lại hộp thì về đúng cây đang xem.
- Bài thử riêng phần này: `node tests/e2e.mjs --chia-nho`, dùng Gemini giả lập.

### Chữ của AI hiện dần

- **Yêu cầu**: chỗ nào chờ Gemini hay Claude thì hiện chữ ngay lúc AI đang viết. Lấy kịch bản đã làm vậy từ trước; bản này thêm chia nhỏ ngách, dịch kịch bản, góp ý từ Claude, dịch từ khóa và dịch thể loại.
- **Cách làm**: `askGemini` và `askClaude` nhận câu trả lời từng mẩu, báo chữ đã có qua `show`. Câu trả lời theo khuôn JSON được `loose` (`src/core/live.ts`) đọc ngay cả khi còn dở. `paced` giữ nhịp tối đa khoảng 12 lần mỗi giây. Bên chính gửi qua kênh `ai` kèm tên của lần hỏi, giao diện nhận bằng `callLive`.
- **Phần dở không được lưu.** Chỉ khi AI trả lời trọn vẹn app mới ghi vào kho. Đứt giữa chừng thì báo lỗi và trả lại đúng những gì có trước đó.
- **Thứ đang viết dở thì chưa dùng được**: cụm từ cuối chưa chọn được, nút Quét khóa trong lúc dịch từ khóa. Bản dịch kịch bản chỉ hiện câu đã dịch trọn. Từ khóa người dùng sửa ở nước khác trong lúc chờ được giữ.
- **Không giật**: đang đọc ngách nào thì ở yên ngách đó khi ngách sau tới. Góp ý dài thêm thì trang đi theo, trừ khi người dùng đã cuộn lên. Chưa có chữ nào thì hiện khung chờ. Máy đặt giảm chuyển động thì con trỏ và khung chờ đứng yên.
- Claude nhường model khác giữa chừng thì chữ đã hiện vẫn được viết tiếp, nên không cần xóa; nếu cuối cùng vẫn từ chối thì bỏ hết và báo lỗi.
- Bài thử: `tests/live.test.ts`, cùng `--chia-nho` và `--kich-ban` với câu trả lời giả tới từng mẩu (`tests/e2e-ai.mjs`).

## Bổ sung 1.21.0: Chưa biết làm gì và Ghép ngách

- **Vấn đề**: có người muốn làm YouTube nhưng trong đầu chưa có chủ đề nào, nên ô từ khóa và nút Chia nhỏ chưa giúp được gì. Người dùng duyệt làm cả hai cách trong cùng một hộp.
- **Trả lời vài câu** (`way: 'hoi'`): bốn câu bấm chọn là hay xem gì, người xem ở đâu, làm được kiểu nào, muốn tránh gì. Câu nào cũng để trống được. Câu đầu gõ thêm được thứ khác.
- **Ghép ngách** (`way: 'ghep'`): hai ô, chọn sẵn hoặc tự gõ. Lời dặn yêu cầu chủ đề nằm đúng chỗ hai thứ gặp nhau, bỏ một thứ đi thì không còn chủ đề nữa.
- **Mỗi lần khoảng 10 chủ đề**, có tên và lý do hợp với chính người này, kèm điều cần cẩn thận nếu có. Chủ đề phải đủ cho ít nhất 30 video dài mà không lặp khuôn, vì YouTube hạn chế nội dung làm hàng loạt. Bấm Gợi ý thêm thì nối vào sau, tối đa 40.
- **Chỉ gửi** những gì người dùng chọn hoặc gõ, tên nước và tên các chủ đề đã có (khi xin thêm). Không gửi dữ liệu YouTube. Lời dặn cấm nêu view, thu nhập, mức cạnh tranh hay chủ đề đang lên, và hộp nói rõ Gemini không biết view thật.
- **Đi tiếp**: nút Chia nhỏ ở mỗi chủ đề mở hộp Chia nhỏ ngách với chủ đề đó và nước đã chọn, chọn Mọi nước thì mở với Mỹ. Trong hộp đó có đường quay lại Chủ đề gợi ý.
- **Nhớ**: mỗi bộ câu trả lời nhớ kết quả trong máy tới hết tháng (chung bảng `wiki`, khóa `goiy:`). Bấm chọn theo thứ tự khác vẫn là cùng một bộ. Câu trả lời lần trước của mỗi cách nằm ở `setting` khóa `goiy`. Đóng hộp lúc đang hỏi rồi mở lại thì đợi chung một câu hỏi.
- Đổi câu trả lời thì danh sách cũ còn đó, có dòng nhắc, tới khi bấm Gợi ý chủ đề.
- Phần lõi ở `src/core/spark.ts`, giao diện ở `src/ui/Spark.tsx`. Bài thử: `tests/spark.test.ts` và `node tests/e2e.mjs --goi-y`, dùng Gemini giả lập.

## Bổ sung 1.22.0: ChatGPT và bố cục Cài đặt mới

### Chọn AI

- **Yêu cầu**: thêm key ChatGPT, chọn Gemini hoặc ChatGPT trong Cài đặt. Key Claude đã có từ trước nên cũng nằm trong ô chọn.
- **Một lựa chọn cho mọi việc** (`Prefs.ai`, mặc định Gemini): gợi ý chủ đề, ghép ngách, chia nhỏ, dịch từ khóa, dịch thể loại, dịch kịch bản và góp ý. `writer(want, has)` ở `src/core/prefs.ts` lấy AI đã chọn, chưa có key thì lấy AI đầu tiên có key theo thứ tự Gemini, ChatGPT, Claude. Trang Cài đặt nói rõ khi đang tạm dùng AI khác.
- **Tự lấy kịch bản luôn dùng Gemini** vì API của OpenAI không nhận link YouTube.
- **Gọi ChatGPT** (`src/core/openai.ts`): Responses API, model `gpt-6.2-sol`, `store: false`, nhận chữ dần. Thêm key thì chỉ hỏi thông tin model để kiểm tra, không tốn tiền. Quá tải mà chưa hiện chữ nào thì tự thử lại sau 5 giây và 30 giây.
- **AI tính tiền** (ChatGPT, Claude): dịch kịch bản không tự chạy, app báo giá ước tính và đợi bấm. Gemini vẫn tự dịch.
- Kết quả đã nhớ của Chia nhỏ và gợi ý chủ đề dùng chung cho mọi AI, nên đổi AI không phải trả tiền hỏi lại. Bấm Thêm ngách khác hoặc Gợi ý thêm thì hỏi AI đang chọn.

### Bố cục Cài đặt

- Theo ảnh mẫu người dùng gửi: tên trang và danh sách nhóm bên trái, nội dung nhóm bên phải, mỗi mục một dòng (`src/ui/Row.tsx`) gồm biểu tượng, tên, lời giải thích và nút chỉnh. Công tắc có chữ Bật hoặc Tắt.
- Sáu nhóm: Chung, Tìm kiếm, Thông báo, API key, Dữ liệu, Giới thiệu. Phiên bản và quyền riêng tư nằm ở Giới thiệu.
- Mỗi key là một ô đóng mở được, đầu ô ghi đã có key hay chưa. Vừa chọn một AI chưa có key thì ô của nó tự mở.
- Cuộn trang thì danh sách nhóm vẫn ở trong tầm mắt. Cửa sổ hẹp thì nút chỉnh xuống dưới chữ, riêng công tắc vẫn ở bên phải.
- Bài thử: `tests/openai.test.ts` và `node tests/e2e.mjs --cai-dat`, dùng ChatGPT và Gemini giả lập.

## Bổ sung 1.22.1: logo mới

- Người dùng chọn logo con mèo đen từ một hình có sẵn, bỏ nền và bóng, thêm viền trắng mỏng. Hình được vẽ lại bằng nét ở `assets/icon.svg`; `assets/icon.png` (512×512, nền trong suốt) xuất ra từ đó.
- Viền trắng dày khoảng 4% khung hình: mảnh hơn thì ở cỡ 16 điểm trên nền tối không còn thấy hình con mèo.
- Thanh tác vụ, góc cửa sổ, khay hệ thống và bộ cài đều dùng chung `assets/icon.png`. Góc cửa sổ bỏ bo góc và tăng từ 16 lên 20 điểm để không cắt mất tai mèo.

## Bổ sung 1.23.0: hiệu ứng chuyển động

- Người dùng chọn mẫu mượt cho cả app, kèm công tắc. Công tắc nằm ở Cài đặt, Chung, Giao diện (`Prefs.motion`, mặc định bật).
- Mỗi chuyển động không quá 0,3 giây và không chặn thao tác. Phần lớn viết bằng CSS trong `src/ui/style.css`; phần phải tính vị trí nằm trong `src/ui/motion.ts`.
- Tắt công tắc hoặc Windows tắt hiệu ứng thì thẻ `html` có dấu `data-still`, một luật CSS tắt hết, và `moving()` trả về false cho phần viết bằng mã.
- Trang: nội dung trượt lên 8 điểm. Thẻ: tám thẻ đầu nối nhau cách 25 ms, từ thẻ thứ 25 thì có ngay để danh sách dài không nặng máy.
- Hộp thoại đóng thật ngay lập tức, con trỏ về nút vừa bấm và phía sau bấm được liền. Phần mờ dần là hình còn lại trong lớp `.leaving`, không nhận chuột hay bàn phím. Khung xem video bỏ trình phát ra trước khi mờ, nên tiếng dừng ngay.
- Menu ba chấm giữ bảng thêm 0,12 giây để mờ đi. Menu chỉ đóng theo lần cuộn khi nút ba chấm thật sự đổi chỗ.
- Bài thử: `node tests/e2e.mjs --hieu-ung`, có cả bấm liên tiếp, đóng rồi mở lại ngay, tắt công tắc và Windows tắt hiệu ứng.

## Bổ sung 1.24.0: tiếng Anh

- Người dùng yêu cầu thêm tiếng Anh cho cả app và chỉnh trong Cài đặt. Ô chọn nằm ở Cài đặt, Chung, Giao diện (`Prefs.lang`, `vi` hoặc `en`, mặc định `vi`). Đổi là áp dụng ngay, kể cả phần chạy nền; riêng ô chọn ngày của trình duyệt đổi ở lần mở app sau.
- Câu tiếng Việt trong mã chính là khóa. Bản tiếng Anh nằm trong `src/core/en.ts`. Câu mới viết bằng `tr('…')`, câu có chỗ điền viết bằng `` tr`…${x}` ``, câu có thẻ bên trong viết bằng `trx` (`src/ui/trx.ts`).
- Chỗ điền trong tiếng Anh là `{0}`, `{1}`; số ít và số nhiều viết `{0} {0|video|videos}`. Một từ tiếng Việt có hai cách nói tiếng Anh thì dùng `trs`: tên trang số nhiều, tên bước làm video.
- Không gọi `tr` khi file vừa được nạp, vì lúc đó chưa biết ngôn ngữ. Hằng số giữ câu tiếng Việt, lúc hiện mới gọi `tr`.
- Lời dặn gửi AI có bản riêng cho từng ngôn ngữ (`pick({ vi, en })`), trừ lời dặn dịch từ khóa sang tiếng của từng nước. Bản dịch kịch bản lưu riêng cho tiếng Việt và tiếng Anh. Kết quả chia nhỏ và gợi ý nhớ riêng theo ngôn ngữ.
- Dữ liệu mẫu đổi chữ theo ngôn ngữ (`Service.relabel`). Dữ liệu thật và những gì người dùng tự nhập không bị đụng tới.
- Tên app, thư mục `Ảnh\Tìm Ngách` và tên file sao lưu giữ nguyên ở cả hai thứ tiếng.
- `tests/lang.test.ts` báo lỗi khi có câu chưa dịch, có chữ Việt nằm ngoài `tr`, hoặc có chữ Việt trong bản tiếng Anh. `node tests/e2e.mjs --ngon-ngu` mở app thật, đi qua mọi trang bằng tiếng Anh, tìm chữ Việt sót và chữ bị tràn.

## Bổ sung 1.25.0: chọn nơi lưu file tải về

- Người dùng muốn tự chọn ổ đĩa để lưu những gì tải về. Dòng **Nơi lưu file tải về** nằm ở Cài đặt, Dữ liệu, tách khỏi thư mục sao lưu.
- Ảnh bìa ghi thẳng vào chỗ đã chọn. Excel và PDF vẫn qua hộp lưu của Windows để đặt tên, chỉ mở sẵn ở chỗ đó. Chưa chọn thì giữ cách cũ.
- Chọn gốc ổ đĩa thì dùng thư mục con `Tìm Ngách` (`saveFolder`): file không nằm rải ở gốc, và Windows thường không cho ghi file ở gốc ổ C.
- App ghi thử một file rồi xóa ngay lúc chọn, nên chỗ không ghi được bị từ chối trước khi lưu lựa chọn.
- Ổ đĩa bị rút: tải ảnh báo lỗi và nói chỗ đổi, không tự lưu sang nơi khác để người dùng khỏi phải đi tìm. Excel và PDF thì hộp lưu mở ở Tài liệu, vì người dùng nhìn thấy chỗ lưu.
- Bài thử: `node tests/e2e.mjs --tai-ve`.

## Bổ sung 1.26.0: đổi tên thành Creator Manager

- Người dùng muốn đổi tên. Tên định dùng lúc đầu là Youtube Manager System, nhưng quy định thương hiệu của YouTube không cho đặt YouTube hay YT trong tên app dùng API. Người dùng chọn **Creator Manager**.
- Đổi mọi chỗ nhìn thấy: cửa sổ, lối tắt, thông báo, khay hệ thống, danh sách app đã cài, file cài, tiêu đề bản phát hành, thư mục ảnh mặc định, câu chữ hai thứ tiếng.
- Giữ `appId`, `name`, `TimNgach.exe`, thư mục `%APPDATA%\TimNgach`, tên file sao lưu và địa chỉ kho mã. Bộ cài lấy tên file chạy làm tên thư mục cài, nên app nâng cấp tại chỗ, lối tắt cũ được đổi tên và mục khởi động cùng Windows vẫn đúng.
- Không tự chuyển ảnh từ `Ảnh\Tìm Ngách` sang thư mục mới, vì đó là file của người dùng.
- `tests/update.mjs` cài bản mang tên cũ rồi cập nhật lên bản mang tên mới, kiểm tra chỗ cài và lối tắt.

## Bổ sung 1.27.0: trang kết quả gọn hơn

- Người dùng hỏi cách cải thiện giao diện, được đưa 10 ý, chọn làm 4 ý đầu, rồi thêm Chọn nhiều và Hoàn tác, cuối cùng là 4 ý còn lại (menu, hai cột, thẻ đều nhau và Soi kênh, phím tắt).
- **Ô tìm thu gọn.** Trước đây ô tìm và bộ lọc chiếm hơn nửa màn hình, phải cuộn mới thấy video. Giờ có kết quả là ô tìm còn một dòng, thêm nút Chia nhỏ và Sửa. Ô tìm mở lại khi bấm Sửa hoặc khi lần quét hỏng, và từ đang gõ dở không mất.
- **Đứng yên khi cuộn.** Bộ lọc bám ở trên cùng, tên cột ngay dưới. Hai trường hợp cố ý không bám: thanh lọc cao hơn một phần ba vùng nội dung (cửa sổ thấp), và bảng phải cuộn ngang (cửa sổ hẹp).
- **Đã lưu** tính từ mẫu trong các ngách nên luôn đúng, không có bản ghi riêng để lệch. Nút vẫn bấm được vì một video có thể nằm ở nhiều ngách.
- **Đã xem** ghi khi mở ở trình duyệt hoặc phát trong app, không ghi khi chỉ xem ảnh bìa, vì xem ảnh là để cân nhắc có mở hay không. Bỏ dấu được. Giữ 365 ngày.
- **Tìm gần đây** giữ 8 lần, bấm là mở kết quả đã lưu nên không tốn lượt. Chỉ ghi lần tìm thành công do chính người dùng bấm; Danh sách chờ có trang riêng.
- Hai thứ này là dấu vết sử dụng trên máy, không phải công sức của người dùng, nên không đưa vào file sao lưu.
- **Khung chờ** có hình gần giống nội dung sắp hiện để trang không nhảy. Câu báo ghi đang quét nước thứ mấy; nước nào đã có sẵn trong máy thì không đếm, để con số khớp với việc thật sự đang làm.
- **Chọn nhiều mục.** Ô chọn nằm trong cột đầu, trước ảnh bìa, nên không thêm cột làm bảng rộng ra. Thanh nút nổi ở đáy để danh sách không nhảy. Mục bị lọc ẩn thì không bị đụng tới nhưng vẫn được nhớ, để có thể lọc theo từ này đánh dấu vài video, đổi sang từ khác đánh dấu tiếp, rồi bỏ lọc và lưu một lần.
- **Lưu thành ý tưởng** với nhiều video là gộp thành mẫu của **một** ý tưởng, không tạo mỗi video một ý tưởng.
- **Hoàn tác** ghi lại đúng các dòng vừa mất trong bộ nhớ, không thêm bảng thùng rác. Chỉ giữ việc gần nhất vì lời báo cũng chỉ có một. Hộp hỏi lại trước khi xóa ngách, xóa ý tưởng vẫn giữ, vì hết lời báo là hết đường lấy lại.
- **Menu** tách làm hai: các trang cuộn được, còn Cài đặt ghim ở đáy. Chấm điểm tự động đang khóa thì không đáng một chỗ trong menu, nên thành một nhóm của Cài đặt. Lựa chọn cũ trỏ tới trang này tự về mặc định. Ở cửa sổ 900 × 600 cả menu vừa khít.
- **Biểu tượng** đổi ở những chỗ một hình mang hai nghĩa: đồng hồ là độ dài video nên Danh sách chờ dùng bảng kẹp giấy; con mắt là số view nên Soi kênh dùng thẻ người.
- **Từ khóa đang lên** ở trang tổng là ô gọn hai cột, 6 từ, để thấy video sớm hơn. Bảng đầy đủ kèm tin tức vẫn ở Xem tất cả. Cửa sổ hẹp giữ hai cột bằng cách cho nút chỉ còn hình.
- **Thẻ video** cho số view đứng riêng một dòng. Trước đây view, độ dài, ngày đăng xếp nối nhau nên thẻ có số dài thì ngày đăng rớt dòng, các thẻ lệch nhau.
- **Soi kênh** lúc trống hiện kênh vừa soi và kênh theo dõi bằng số có sẵn trong máy, không gọi YouTube. Chỉ nhớ mã kênh, số liệu vẫn theo hạn 30 ngày.
- **Đi nhanh (Ctrl+K)** tìm trang, nhóm cài đặt, ngách, ý tưởng, kênh; dòng cuối đưa chữ đang gõ vào ô tìm chứ không quét ngay, vì quét tốn lượt. Có nút trên thanh tiêu đề để người không nhớ phím vẫn thấy. **Ctrl+F** tới ô lọc; chỗ đó cũng ghi sẵn "Ctrl+F" làm chữ mờ.
- Bài thử: `node tests/e2e.mjs --ket-qua`, `--chon` và `--menu`.

## Bổ sung 1.28.0: từ chủ đề tới kịch bản

- Người dùng nhờ nhìn app bằng mắt của người muốn làm YouTube mà chưa biết bắt đầu. Hai chỗ kẹt lớn nhất là không biết video đầu tiên nói về gì, và không biết viết kịch bản. Trước khi dựng, người dùng trả lời 8 câu hỏi chọn; các câu trả lời nằm ở phần Những điều chủ app đã chốt.
- **10 video để làm** nối ngay sau Chưa biết làm gì. Chủ đề vẫn còn quá rộng để bắt tay vào, còn tên một video cụ thể thì làm được. Có độ khó kèm lý do vì người mới hay chọn trúng video khó nhất rồi bỏ cuộc.
- **Viết kịch bản là một trang lớn, có bước bên trái**, không phải hộp thoại, vì người dùng sẽ ngồi ở đây lâu. Nút xanh ở đáy luôn chỉ có một việc nên làm tiếp.
- **Viết từng đoạn chứ không ra cả bài.** Đọc và sửa một đoạn thì ai cũng làm được, còn nhận cả bài 1.800 chữ thì thường không ai đọc lại. Cách này cũng giữ cho video có phần của riêng người làm, đúng điều chính sách kiếm tiền đòi hỏi.
- **Chỗ cần kiểm tra** ghép hai nguồn: AI tự báo, và app tự tìm số trong bài. AI hay quên báo, nên không dựa vào một mình nó.
- Ô viết gồm hai lớp chữ chồng khít nhau: lớp dưới tô nền, lớp trên là ô gõ bình thường. Nhờ vậy vẫn gõ, bôi đen, hoàn tác bằng Ctrl+Z như mọi ô khác.
- **Bài đang viết nằm trong ý tưởng**, không thêm bảng, nên sao lưu, xóa và hoàn tác dùng luôn cách đã có. Cách kể của video mẫu thì có bảng riêng vì gắn với video, dùng được cho nhiều bài.
- Giao diện gửi lên từng **thay đổi**, không gửi cả bài. AI viết xong một đoạn trong lúc người dùng đang sửa đoạn khác thì hai bên không đè nhau.
- Rời trang lúc AI đang viết thì phần đó vẫn được viết xong và lưu. Quay lại thì đợi chung câu trả lời cũ, không hỏi lần nữa.
- Mở trang viết thì ẩn lời báo đang hiện: nút Hoàn tác của lần thêm ý tưởng sẽ xóa đúng bài vừa mở.
- **Chọn model** theo yêu cầu của người dùng. Trước đây tên model nằm rải ở ba file và giá chép tay trong câu chữ; giờ gom về một danh sách. Lấy kịch bản từ link giữ nguyên Gemini Helium.
- **Sửa chỗ cũ:** thẻ ý tưởng có nút cho việc nên làm tiếp, sáu mục tự chấm có nút dẫn tới nơi tìm câu trả lời, mục An toàn nhắc thêm hai kiểu nội dung không được kiếm tiền, kịch bản của video có Phân tích cách kể.
- Bài thử: `node tests/e2e.mjs --viet`.

## Bổ sung 1.29.0: gợi ý khi gõ từ khóa

- Người dùng muốn ô Từ khóa gợi ý ngay khi gõ như YouTube. API của YouTube không có phần này. Địa chỉ mà ô tìm của YouTube dùng không được công bố cho app ngoài, nên giữ quyết định ở bản 1.20.0: không gọi vào đó.
- Thay bằng bốn nguồn: đã tìm, đã lưu, thẻ của video trong kho, tên bài Wikipedia. Mỗi dòng ghi rõ nguồn.
- Không nhờ AI gợi ý theo từng chữ gõ: chậm hơn tay gõ, tốn lượt, và nút Chia nhỏ ngay bên cạnh đã làm việc đó kỹ hơn.
- **Chọn gợi ý thì chỉ điền, chưa quét.** Một lần quét tốn lượt tìm và còn phụ thuộc nước, khoảng ngày, nên người dùng bấm Enter thêm một lần. Dòng nhắc phím ở đáy danh sách nói rõ.
- Cụm trong máy được đọc một lần khi con trỏ vào ô rồi lọc ngay trong cửa sổ, nên gõ tới đâu ra tới đó. Chỉ Wikipedia là phải chờ mạng.
- Danh sách nằm đè lên nút Quét, giống YouTube. Bài chạy thử app tự đóng danh sách khi cần bấm thứ nằm bên dưới.
- Bài thử: `node tests/e2e.mjs --go-tu`.

## Bổ sung 1.30.0: Lấy kịch bản từ menu ba chấm

- Người dùng muốn lấy kịch bản ngay ở danh sách, không phải mở video trước. Mục **Lấy kịch bản** nằm trong menu ba chấm của mọi danh sách video, kể cả video mẫu trong Ý tưởng.
- Dùng lại `ScriptPanel`: có `film` thì nằm cạnh trình phát, có `onClose` thì thành hộp riêng. Nhờ vậy dịch, sao chép, kiểu xem, phân tích cách kể và cách dán tay giống nhau ở hai chỗ.
- **Chữ hiện dần** bằng đường có sẵn (`onScript`). Hộp cuộn theo chữ mới, người dùng kéo lên thì thôi cuộn.
- **Câu gửi cho Gemini rút còn một câu lấy kịch bản.** Người dùng không muốn app bảo Gemini "xem video rồi đọc". Yêu cầu đầu tiên vốn đã chỉ xin bản chép (`content_layers: transcript`); nghe tiếng là đường lùi khi video không có bản chép.
- Đóng hộp giữa chừng thì phần đang trả lời vẫn được lưu, mở lại thấy tiếp, không gửi câu hỏi thứ hai.
- Bài thử: `node tests/e2e.mjs --lay-kich-ban`.

## Bổ sung 1.30.0: key dự phòng cho ba AI

Chủ app hay hết lượt key Gemini và muốn nhập thêm key để app tự chuyển.

- Mỗi AI có một key chính và nhiều key dự phòng, dùng lần lượt theo thứ tự thêm vào. Không chia đều câu hỏi cho các key: dùng hết key chính rồi mới sang key kế, để key trả tiền chỉ bị dùng khi cần.
- Chuyển ngay trong lần bấm đó, người dùng không phải bấm lại. Chỉ báo đã chuyển khi key mới trả lời được, và đợi đóng hộp thoại rồi mới báo.
- Không làm cho key YouTube vì chính sách của YouTube cấm. Điều khoản API chung của Google cũng cấm lách giới hạn, nên phần thêm key Gemini ghi rõ nên dùng key của dự án có bật thanh toán.
- Key chính giữ nguyên chỗ cũ trong `keys.json` để quay về bản app cũ vẫn dùng được.

## Bổ sung 1.31.0: gọi đúng AI và model đã chọn

- Lỗi gặp thật: Cài đặt chọn ChatGPT nhưng hộp Kịch bản vẫn tự gọi Gemini rồi báo Gemini hết lượt.
- Quy tắc mới: chọn AI và model nào thì mọi việc gọi đúng cái đó. Bỏ việc tự sang AI khác khi thiếu key, bỏ model riêng cho phần lấy kịch bản.
- ChatGPT, Claude không nhận link YouTube: hộp Kịch bản nói rõ, chỉ cách dán, và có nút nhờ Gemini lấy riêng lần đó.
- Lỗi do key hoặc model thì có nút **Đổi sang …** ngay cạnh, bấm mới đổi. Gemini hết lượt thì ghi giờ Google mở lại.
- Đồng hồ trong hộp Kịch bản: đã chờ bao lâu, rồi còn khoảng bao lâu theo tốc độ 30 giây gần nhất.
- Nút hành động nào trong app cũng có biểu tượng, có bài thử canh giữ.

## Bổ sung 1.31.0: hộp Kịch bản đủ việc

- Chủ app duyệt bảy mục: tìm chữ, tải về, ý chính, viết bài từ mẫu, xem song song, hỏi AI, dòng thông tin.
- Xếp thành bốn thẻ (Toàn bài, Ý chính, Cách kể, Hỏi AI) thay vì thêm nút, để hộp không rối. Nút chính của hộp là **Viết bài từ mẫu này**, vì đó là việc nên làm tiếp.
- Song song chỉ có ở hộp lớn và khi mở rộng: ô cạnh video quá hẹp cho hai cột.
- Ở cửa sổ nhỏ, ô cạnh video rút nút còn biểu tượng để chừa chỗ cho chữ.
- Trong lúc chờ thì hiện từng bước thật app đang làm, theo ý chủ app muốn thấy app "đang làm gì".

## Bổ sung 1.32.0: dịch kịch bản sang nhiều tiếng, xem song ngữ

- Lỗi gặp thật: app để tiếng Anh, video cũng tiếng Anh thì app tưởng không cần dịch và giấu cả nút dịch lẫn kiểu xem hai cột.
- Ô **Dịch sang** cạnh bốn thẻ, kiểu ô chọn và nút **Dịch** giống trang Viết kịch bản. Danh sách là tiếng của mọi nước trong app, trừ tiếng của chính video.
- Mỗi tiếng giữ một bản ngay trong từng câu, cùng chỗ với `vi` và `en` cũ, nên không phải đổi bảng dữ liệu và sao lưu có sẵn.
- **Song song** đổi tên thành **Song ngữ** và luôn hiện ở hộp lớn. Chưa có bản dịch thì bản gốc vẫn đọc được, cột bên kia mời dịch.
- Video đã có bản dịch thì mở bản đó, không tự dịch thêm khi người dùng đổi tiếng ở video khác.
- Đổi kiểu xem thì vẫn đứng đúng câu đang đọc, không bị dòng tên cột che.

## Bổ sung 1.33.0: Chat với AI

- Chủ app muốn một chỗ nhắn tin như ChatGPT, Claude, Gemini: hỏi cách dùng app, hỏi về ngách của mình, hoặc hỏi chuyện bất kỳ. Nút ở đáy menu, ngay trên Cài đặt.
- **Trợ lý đọc chính tài liệu này.** File 1, 2 và 11 được chép vào app lúc đóng gói, mỗi câu hỏi chỉ gửi vài mục hợp nhất. Sửa hướng dẫn là trợ lý biết theo, không có bản chép thứ hai để quên.
- **Không đưa số YouTube cho AI** vẫn giữ. Trợ lý chỉ thấy chữ người dùng tự ghi: tên ngách, ghi chú, ý tưởng, bài viết. Hỏi tới view thì nó chỉ sang trang để tự xem.
- **Về bạn** trong Cài đặt thay cho việc kể lại mỗi lần. Chỉ dùng cho trang chat để các tính năng khác không đổi kết quả ngoài ý muốn.
- **Model chưa dùng được thì khóa** và ghi lý do, thay vì cho chọn rồi mới báo lỗi. Hai nút đề xuất đi hai hướng: model khác của cùng AI, và một AI khác, vì hết lượt ở một AI thì đổi model cùng AI có khi vẫn kẹt.
- Ghi câu hỏi trước, gọi AI sau. Mất mạng hay đóng app giữa chừng thì câu hỏi vẫn còn, bấm **Hỏi lại** là xong.
- Các dòng "đang làm gì" lấy từ việc có thật: mục hướng dẫn nào đã đọc, tệp nào, viết được mấy chữ.
- Ảnh và tệp nằm trong máy, xóa cuộc trò chuyện là xóa theo, không vào bản sao lưu vì nặng.

## Bổ sung 1.34.0: sẵn sàng đưa app cho người khác dùng

- Chủ app muốn chia sẻ cho bạn bè. Bốn mục được duyệt: màn hình chào, đồng ý điều khoản, nút báo lỗi, gửi ngách cho bạn.
- **Màn hình chào thay cho hộp hỏi chạy nền.** Người mới trước đây rơi thẳng vào dữ liệu mẫu rồi phải tự tìm chỗ thêm key. Giờ có bốn bước, hai bước bỏ qua được, bước cuối hỏi muốn bắt đầu từ đâu.
- **Đồng ý trước khi dùng** là điều chính sách YouTube đòi. Người đang dùng app chỉ thấy một trang, không phải đi lại bốn bước. Chưa đồng ý thì việc chạy nền cũng dừng, không chỉ ẩn giao diện.
- **Mỗi người một key.** Không nhúng key của chủ app vào bộ cài: chính sách cấm, và kho mã đang công khai.
- **Báo lỗi không tự gửi.** App không có máy chủ, và lời hứa "người làm app không nhận được gì" phải giữ nguyên. Người dùng đọc hết nội dung rồi tự gửi. Email, tên tài khoản Windows, key được che vì có thể bị dán lên GitHub.
- **Gửi ngách bằng file** thay vì mã chia sẻ hay đồng bộ, vì hai cách sau cần máy chủ. File mang dấu riêng, khác bản sao lưu, để bản app cũ không hiểu nhầm rồi thay hết dữ liệu của người nhận.
- **Không gửi số liệu YouTube**, chỉ gửi mã video và kênh. App của người nhận tự lấy bằng key của họ, vừa đúng chính sách vừa có số mới.
- Người gửi chọn từng phần đem theo. Ghi chú bật sẵn nhưng có lời nhắc, vì đó là phần dễ có chuyện riêng nhất.

## Bổ sung 1.34.0: mèo hỗ trợ ở góc màn hình

- Chủ app muốn logo nổi ở góc dưới bên phải, bấm vào thì mở hướng dẫn và các việc hay cần, và con mèo phải "như có linh hồn". Đã duyệt: mèo ngồi trên vạch, đủ danh sách, đủ cử động.
- **Một chỗ để hỏi, không phải thêm một menu.** Việc đầu tiên trong khung luôn là cách dùng trang đang mở, vì người bấm vào mèo thường đang kẹt ở đúng trang đó.
- Bài hướng dẫn lấy thẳng từ file 1, 2 và 11, cùng nguồn với trợ lý chat, nên không có bản chép thứ hai để quên sửa.
- **Hỏi AI chỉ viết sẵn câu hỏi, không tự gửi**, vì mỗi lần gửi tốn một lượt của người dùng.
- Khung không chặn app: đọc tới đâu làm theo tới đó. Các màn khác thì bấm ra ngoài là đóng.
- Mèo vẽ bằng nét chứ không dùng ảnh, để từng phần (tai, mắt, đuôi) cử động riêng. Ban đầu cử động mượt liên tục tốn khoảng 20% một nhân dù không ai nhìn, nên lúc thường chỉ nhích vài lần mỗi giây, chuột lại gần mới mượt.
- Ở trang Chat với AI góc dưới là nút Gửi, nên mèo nhảy lên ngồi trên ô nhắn tin.
- Có công tắc tắt, vì có người không thích thứ gì động đậy khi làm việc.

## Bổ sung 1.35.0: trang Chat với AI, lần hai

- Chủ app thấy bản đầu còn sơ khai và duyệt làm tiếp 14 ý cải thiện. Mục tiêu: câu trả lời gọn mắt hơn, trò chuyện dễ tìm lại hơn, và nói xong thì đưa được vào app.
- **Nút phụ chỉ còn hình.** Mỗi câu có bốn nút có chữ thì trang dài toàn nút. Nút chính (Gửi, Cuộc trò chuyện mới) vẫn có màu nổi.
- **Câu hỏi tiếp và tên cuộc đi chung một lượt với câu trả lời.** Gọi riêng thì mỗi câu tốn gấp đôi, gấp ba lượt miễn phí.
- **Trả lời lại thì giữ cả các bản**, vì người dùng bấm nút này để so chứ không để xóa. Model chọn ở đó chỉ dùng một lần; đổi cho cả app thì đã có nút tên model.
- **Sửa câu cũ thì bỏ các câu sau nó**, vì chúng dựa trên câu trả lời không còn đúng. Số câu bị bỏ được báo trước và hoàn tác được, thay cho việc rẽ nhánh khó hiểu với người mới.
- **`@` mạnh hơn nút con mắt.** Người dùng đã gọi đích danh một mục thì mục đó được đọc, kể cả khi tắt quyền đọc chung. Các mục khác vẫn không gửi.
- **Lưu vào app luôn qua một hộp xem lại**, không lưu thẳng: AI có thể viết dài hoặc sai, người dùng sửa tên, bỏ bớt ý trước khi lưu.
- **Nút Hỏi AI ở các trang chỉ viết sẵn câu hỏi**, giống con mèo hỗ trợ, vì mỗi lần gửi tốn một lượt.

## Bổ sung 1.36.0: sửa lệch giao diện, chat trả lời mọi chủ đề, phông và cỡ chữ

Người dùng gửi ảnh: hai nút dưới hàng ô lọc ở Tìm ngách bị kéo lên đè vào ô nhập. Nguyên nhân là lớp `tools` tôi đặt cho hàng nút của trang Chat với AI ở 1.35.0 trùng tên với hàng nút lọc đã có từ trước.

- Đổi tên lớp của trang Chat, thêm bài kiểm tra báo đỏ khi một tên lớp mới trùng với file khác, thêm biến `SO_VOI` để so từng màn hình với kiểu dáng của bản cũ.
- Cửa sổ nhỏ: bốn nút của một ngách nằm cùng một dòng; ở Viết kịch bản, nút Hỏi AI đứng cùng dòng với số phút.

Người dùng muốn nhắn mọi chủ đề, không giới hạn ở app, và bỏ lựa chọn trả lời ngắn hay dài.

- Lời dặn gửi AI viết lại: trước hết là trợ lý đa năng, quy tắc về app chỉ dùng khi câu hỏi nói về app hoặc làm kênh.
- Câu hỏi ngoài chuyện làm kênh thì không gửi danh sách ngách, ý tưởng. Dùng danh sách từ để nhận ra, không tốn thêm lượt AI. Nhận sót thì người dùng gõ `@`, và AI được dặn mời họ làm vậy.
- Bỏ mục Độ dài câu trả lời trong Cài đặt. AI tự chọn, người dùng muốn khác thì ghi trong câu hỏi.

Người dùng muốn đổi được phông và cỡ chữ của app, có mức mặc định.

- Cỡ chữ: phóng cả cửa sổ chứ không đổi từng số px. Đổi riêng chữ thì nút, ô nhập và hàng bảng bị chật ở khoảng hai trăm chỗ đang tính theo px.
- Phông: chỉ đưa ra phông có trong máy và đủ dấu tiếng Việt, vì phông thiếu dấu làm một chữ trộn hai kiểu. Ô chọn có sẵn mười phông quen dùng, phần còn lại nằm trong hộp tìm.
- Mặc định giữ nguyên như cũ: Segoe UI, cỡ 14.

## Bổ sung 1.37.0: nghe video bằng tiếng của mình

Người dùng muốn nghe video nước ngoài bằng tiếng mẹ đẻ, chọn được giọng, nhiều nhân vật thì nhiều giọng, tiếng gốc không kêu cùng lúc, lời đọc phải khớp với câu. Người dùng chọn hai cách, đều nằm trong app.

- Tiếng lồng có sẵn của YouTube: chỉ hướng dẫn chỗ bấm, vì trình phát nhúng không có lệnh chọn tiếng.
- Giọng AI đọc bản dịch: chỉ đọc khi video dừng. Chính sách YouTube cấm app thay hay thêm tiếng cho video đang phát, nên không đọc theo video đang chạy.
- Mỗi đoạn đọc là một tệp riêng của một người nói. Làm vậy tốn nhiều lượt gọi hơn một tệp dài, đổi lại chữ sáng không thể lệch với lời và được bao nhiêu giọng cũng được.
- Chia nhân vật bằng chữ chứ không bằng tiếng: dùng lại kịch bản đã có, không phải cho AI nghe lại video.
- Dùng Gemini vì đó là nơi duy nhất có giọng đọc hay, có mức miễn phí và dùng chung key người dùng đã có.
- Không làm: lồng tiếng cho file video trong máy, tiện ích Chrome riêng.

## Bổ sung 1.38.0: giọng AI đọc theo video đang chạy

Bản 1.37.0 bắt video dừng trong lúc đọc. Người dùng muốn video vẫn chạy, tiếng gốc tắt, giọng tự nhanh chậm theo nhịp gốc. Phần này làm cho riêng người dùng; trước khi chia sẻ app thì đọc lại mục III.I.7 của chính sách YouTube.

- Video là nhịp chính, giọng chạy theo. Làm ngược lại thì video phải dừng liên tục, đúng thứ người dùng phàn nàn.
- Chỉnh tốc độ cho cả đoạn, trong khoảng 0,9x tới 1,6x. Nhanh hơn nữa thì khó nghe, nên phần còn lại để video chờ.
- Giọng được lố sang câu sau tối đa 2 giây trước khi video phải chờ. Lố ngắn thì đoạn sau tự đuổi kịp.
- Người xem bấm phát lúc video đang chờ thì cho chạy luôn, có tiếng thì giọng vào đúng chỗ.
- Giữ cách cũ thành một lựa chọn, vì vẫn cần khi mở rộng kịch bản hoặc nghe trong hộp không có video.
- Bộ giữ nhịp tách riêng khỏi giao diện để thử được mọi tình huống (quảng cáo, mạng nghẽn, tua, xem nhanh) bằng đồng hồ giả.

## Bổ sung 1.39.0: giọng đọc không còn hết lượt sau một phút

Mức miễn phí của Gemini cho mỗi model chỉ chừng 10 lượt mỗi ngày, mà bản 1.38.0 xin mỗi đoạn ngắn một lượt: video 12 phút cần 101 lượt. Người dùng chọn gộp lượt, thêm giọng Google Cloud, và cho app tự xoay giữa các nguồn.

- Gộp nhiều đoạn vào một lượt rồi tự cắt. Google tính theo lượt nên đây là chỗ tiết kiệm nhiều nhất: 101 còn 8 lượt khi chạy giả lập.
- Chỗ cắt dựa vào dấu câu so với quãng im, không chỉ tìm quãng im dài, vì chỗ nghỉ giữa hai câu dài ngang chỗ nghỉ giữa hai đoạn. Cách đầu tiên cắt sai khoảng 18%.
- Giữ tiếng trên máy theo giọng và lời, không theo nguồn, nên nguồn nào đọc cũng dùng lại được.
- Tự đổi nguồn là ngoại lệ chỉ của giọng đọc. Có dòng nói rõ đang đọc bằng gì, và công tắc để tắt.
- Google Cloud tính tiền khi quá mức miễn phí nên app dừng sớm ở 950.000 chữ. Key này không có key dự phòng.
- Gửi lời đọc tới một nơi mới nên điều khoản được hỏi lại một lần.

## Bổ sung 1.40.0: tạo ảnh trong trang Chat

Người dùng nhắn nhờ vẽ mà AI chỉ trả lời bằng chữ. Người dùng chọn: làm ngay trong chat, vẽ bằng ChatGPT hoặc Gemini, báo giá trước, có nút tải về.

- Nút **Tạo ảnh** luôn hiện cạnh ô nhắn tin, và có trong menu dấu cộng cùng ba việc khác, theo kiểu menu của các app chat quen thuộc: hình, tên, một dòng giải thích.
- Dùng AI đang chọn. AI không vẽ được thì khóa, nói lý do và mời đổi; không tự đổi.
- Lời mời đổi ghi tên AI thay vì tên model, vì model vẽ khác model trả lời.
- Giá hiện trước khi gửi vì đây là phần đầu tiên của trang chat luôn tốn tiền, kể cả với người đang dùng Gemini miễn phí.
- Chỗ trống đúng khổ ảnh trong lúc chờ, để ảnh hiện ra không làm nhảy trang.
- Ảnh vừa vẽ tự thành ảnh gốc của câu sau, vì phần lớn lần nhắn tiếp là để sửa.
- Chưa thử với key thật. Dạng lỗi của hai hãng lấy từ tài liệu, có chỗ tài liệu không ghi rõ.
- Không làm: gửi thẳng ảnh sang Thử ảnh bìa, lời tả sẵn cho Google Flow.

## Bổ sung 1.40.1: nút Online và dòng bản quyền

Người dùng muốn có nút Online với chấm xanh lan tỏa ở thanh tiêu đề và một dòng bản quyền ở dưới cùng cho app trông chuyên nghiệp.

- Nút báo đúng tình trạng thật: mất mạng thì chấm xám và có lời báo, không để chấm xanh chỉ để trang trí.
- Bấm vào thì có ích: năm dòng tình trạng, mỗi dòng dẫn tới chỗ sửa.
- Vòng lan tắt cùng công tắc hiệu ứng trong Cài đặt.

## Bổ sung 1.41.0: Độ bền chủ đề lần hai

Người dùng thấy trang Độ bền chủ đề quá đơn giản: chỉ có một biểu đồ và một câu nhận xét. Chọn làm cả 16 đề xuất.

- **Mở ra thấy kết luận trước, số sau.** Kết luận nói thẳng nên làm hay không và có nút cho việc nên làm tiếp. Chi tiết nằm trong sáu thẻ.
- **Chưa nhập gì vẫn có việc để bấm:** chủ đề đang lên và chủ đề đang theo dõi.
- Mọi điểm chỉ tính từ số Wikipedia, là số mở. Không đụng tới quy định cấm tự tạo chỉ số từ dữ liệu YouTube.
- Một trục đứng cho mọi biểu đồ. Cỡ các chủ đề chênh nhau quá thì so nhịp lên xuống, không vẽ hai trục.
- Ước đoán luôn là nét đứt, có khoảng dao động, và ghi mức lệch khi đoán thử các năm trước.
- AI chỉ nói thêm điều con số chưa nói được. Kết luận và điểm do app tính, không có key AI vẫn dùng được đủ.
- Điểm Độ bền của ngách là phần người dùng tự chấm, nên app chỉ gợi ý và chờ người dùng tự đánh dấu đồng ý.
- Điều khoản ghi thêm phần gửi cho AI ở trang này nên `TERMS` tăng lên 3, app hỏi đồng ý lại một lần.

## Bổ sung 1.42.0: Danh sách chờ lần hai

Người dùng thấy trang Danh sách chờ quá sơ khai: một ô gõ và một bảng. Chọn làm cả 16 đề xuất, và muốn chỗ nào dùng AI được thì dùng, mọi việc đều hiện trực tiếp lên màn hình.

- **Ba phần, từ trên xuống:** thêm từ khóa, tiến độ, danh sách theo nhóm. Danh sách trống thì mở sẵn phần thêm.
- **Mỗi dòng nói ngay việc nên bấm tiếp:** đang đợi thì Quét ngay, xong thì Xem nhanh, ra ít video thì Gỡ giúp, lỗi thì Thử lại. Việc ít dùng nằm trong dấu ba chấm.
- Việc nào chờ lâu cũng cho biết app đang làm gì và tới đâu: quét, dịch, chia nhóm, gộp kết quả, xuất Excel.
- AI chỉ nhận chữ người dùng gõ, từ khóa và tên nước. Nhờ viết lại từ ra ít video cũng không gửi số video.
- AI không tự thêm gì vào danh sách. Người dùng đánh dấu từng từ, xem lại bản dịch và tên nhóm rồi mới thêm.
- Quét lặp lại tối đa 14 ngày một lần, vì mã video cũ chỉ được giữ 30 ngày nên lâu hơn thì không so ra video mới.
- Con mèo chỉ nói khi có việc vừa xong. Mới mở app thì không kể chuyện cũ.
- Phần gửi cho AI cùng loại với Tìm ngách và Chia nhỏ ngách (từ khóa, lời người dùng gõ), nên `TERMS` giữ nguyên 3. Câu trong phần riêng tư đã ghi thêm trang này.

## Bổ sung 1.43.0: Đồng hồ, nền động, mèo nói vui

Người dùng muốn phần trống trên thanh tiêu đề có đồng hồ đổi được múi giờ, app có nền động vui mắt bật tắt được, và con mèo lâu lâu nói câu gì đó dễ thương theo việc đang làm.

- **Đồng hồ** nằm cạnh nút Online. Bảng giờ thế giới cho biết ngày hay đêm và chênh bao nhiêu, vì người dùng cần canh giờ đăng video cho người xem ở nước khác.
- **Nền động tắt sẵn.** Ai thích thì bật, có ô xem thử từng cảnh. Cảnh nằm sau nội dung chứ không rơi đè lên chữ.
- **Theo mùa** để app tự mới mỗi dịp mà không phải vào chỉnh.
- **Mèo nói thưa:** hai câu cách nhau ít nhất 4 phút, hết bộ mới lặp, đang xem video hay mở hộp thoại thì im. Câu hỏi lúc vắng giữ trên màn hình tới khi người dùng quay lại, vì lúc đó mới có người đọc.
- Câu của mèo viết sẵn trong app, không gọi AI nên không tốn lượt và không gửi gì ra ngoài.

## Bổ sung 1.44.0: Dành cho bạn làm lại thành bảng tin hôm nay

Trang Dành cho bạn là thứ người dùng thấy đầu tiên, nên phải có ngay việc để làm và lý do để mai mở lại.

- **Đầu trang là chuyện của người dùng,** không phải bộ lọc: lời chào, ô hỏi AI, chủ đề hôm nay, việc hôm nay, tuần này. Nước, khoảng ngày và thể loại gom vào một nút.
- **Hàng video kéo ngang** để một màn thấy được nhiều phần. Rê chuột thì thẻ hiện thêm số và nút, không đổi cỡ nên hàng không nhảy.
- **AI tự chọn chủ đề một lần mỗi ngày,** chỉ với AI miễn phí. AI tính tiền thì đợi người dùng bấm. Hỏng thì không tự thử lại.
- **Không gửi số liệu YouTube cho AI.** Đầu vào là Google Trends, Wikipedia và phần Về bạn, vì đây là dữ liệu mở hoặc của chính người dùng.
- **Chuỗi ngày cho nghỉ hai ngày** và tắt được, để nó nhắc nhẹ chứ không gây áp lực.
- **Việc hôm nay tự đánh dấu** theo việc thật sự làm trong app, người dùng không phải bấm tay.
- **Nhãn Mới** so với lần xem trước. So theo ngày đăng thì video nhiều view nào cũng thành mới.
- **Thanh lọc ở Xem tất cả** gọn còn một hàng để thấy video ngay. Phần lọc theo số liệu mở ra khi cần.

## Bổ sung 1.45.0: Từ khóa làm lại thành nơi tìm ngách mới

Trang cũ chỉ là ba bảng chữ dài: nhiều từ rác, không biết từ nào đáng làm, lưu xong rồi quên.

- **Việc chính là tìm ngách mới,** nên trang mở ra là thấy thứ đang nóng, không phải danh sách từ của lần quét cũ.
- **Cụm thay cho danh sách.** Một cụm là một ngách có thể làm, mười từ rời thì không. Dạng bảng vẫn còn cho ai cần.
- **Đáng làm là đang lên và bền,** theo đúng hai điều người dùng tin. Cả hai đọc từ Wikipedia, là số mở nên được tính.
- **AI gợi ý sẵn, người dùng duyệt.** AI miễn phí tự chạy một lần mỗi ngày, AI tính tiền thì đợi bấm. AI chưa từng tự lưu hay tự quét.
- **Con mèo làm việc thật,** không chỉ để ngắm: giữ rổ, chỉ cụm đáng xem nhất, tát từ rác, nhắc từ bỏ quên. Tắt hiệu ứng thì mọi việc vẫn làm được, chỉ không có hình chạy.
- **Rổ đi theo sang trang khác** vì từ hay gặp ở khắp nơi: tên video, bình luận, câu trả lời của AI.
- **Mỗi từ có một con đường:** lưu, quét, ngách, ý tưởng, viết. Thẻ xem kỹ chỉ ra đang ở đâu để bước tiếp.
- **Từ của YouTube không gửi cho AI,** nên phần Vừa quét chỉ gom theo chữ chung.
