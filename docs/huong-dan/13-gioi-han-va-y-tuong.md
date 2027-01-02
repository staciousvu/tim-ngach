# 13. Giới hạn đang có và ý tưởng để dành

- [Giới hạn do bên ngoài](#giới-hạn-do-bên-ngoài)
- [Giới hạn do cách dựng app](#giới-hạn-do-cách-dựng-app)
- [Điểm cần để mắt](#điểm-cần-để-mắt)
- [Ý tưởng đã nêu, chưa làm](#ý-tưởng-đã-nêu-chưa-làm)
- [Đã làm rồi bỏ](#đã-làm-rồi-bỏ)
- [Các mốc phát triển](#các-mốc-phát-triển)

## Giới hạn do bên ngoài

| Giới hạn | Vì sao |
|---|---|
| Không biết một từ được tìm bao nhiêu lần | YouTube không cho số này qua API. vidIQ và các bên tương tự tự gom hoặc tự ước tính |
| Không có view mỗi ngày, điểm bùng nổ, khả năng bật kiếm tiền tự động | Chính sách API cấm tạo chỉ số mới. Chờ Google cho phép |
| Không biết kênh đã bật kiếm tiền chưa, thu nhập bao nhiêu | YouTube không công bố |
| Không lấy được gợi ý trong ô tìm của YouTube | API không có phần này. Ô tìm của họ dùng một địa chỉ riêng không công bố cho app ngoài. App gợi ý từ nguồn khác, xem [Gợi ý khi gõ](02-su-dung.md#gợi-ý-khi-gõ) |
| Không lấy được danh sách video gợi ý của YouTube | API đã bỏ phần này. App tìm theo cụm chữ thay thế |
| Không lấy thẳng được phụ đề của video người khác | API chỉ cho chủ kênh. App nhờ Gemini đọc |
| Không tự chọn giúp tiếng lồng có sẵn | Trình phát nhúng không có lệnh chọn tiếng |
| Giọng AI có thể lệch hình vài giây | Kịch bản do Gemini lấy chỉ có giây thật ở đầu mỗi đoạn, giây của từng câu là ước tính |
| Mỗi trang tìm tối đa 50 video, tổng thường ít hơn con số YouTube báo | Cách API hoạt động |
| Số sub là số làm tròn, có kênh ẩn | YouTube làm tròn và cho ẩn |
| Google Trends chỉ có từ đang lên trong ngày theo nước | Nguồn RSS công khai chỉ có vậy |
| Số Wikipedia bắt đầu từ tháng 7/2015 | Wikipedia chỉ có từ đó |

## Giới hạn do cách dựng app

- Chỉ chạy trên Windows. Biểu tượng, phông chữ, thông báo, mã hóa key đều dựa vào Windows.
- Mỗi máy một người dùng, không có tài khoản. Không đồng bộ; chuyển máy bằng file sao lưu, đưa một ngách cho người khác bằng file ngách.
- App không có máy chủ nên không tự nhận được báo lỗi: người dùng phải tự sao chép rồi gửi.
- Chỉ video dài.
- Việc hằng ngày và danh sách chờ chỉ chạy khi app đang mở hoặc chạy nền.
- Bộ cài không có chữ ký số.
- Bài hướng dẫn trong khung của mèo hỗ trợ chỉ có tiếng Việt. App để tiếng Anh thì tên mục đổi sang tiếng Anh, nội dung vẫn tiếng Việt và có dòng báo.
- Giao diện chỉ có tiếng Việt và tiếng Anh. Kịch bản của video và bài bạn tự viết thì dịch được sang 20 tiếng của 30 nước trong app.
- AI viết kịch bản không tra mạng, chỉ viết theo trí nhớ và tài liệu bạn dán vào. Vì vậy mới có phần Chỗ cần kiểm tra.
- Trợ lý chat không tra mạng, không xem số liệu YouTube trong app và không tự bấm gì giúp bạn. Claude không đọc được Word, Excel, PowerPoint và không tạo được ảnh.
- Tạo ảnh luôn tốn tiền, cả ChatGPT lẫn Gemini đều không có mức miễn phí cho phần này. Giá app báo là ước tính.
- App chỉ biết một model hết lượt sau khi model đó từ chối một lần, vì các hãng không cho hỏi trước số lượt còn lại.
- Cửa sổ hẹp tới mức bảng phải cuộn ngang thì tên cột không đứng yên khi cuộn dọc. Dạng lưới không bị.

## Điểm cần để mắt

Những chỗ có thể hỏng mà không do ai sửa mã:

| Chỗ | Vì sao dễ hỏng | Dấu hiệu |
|---|---|---|
| Lấy kịch bản bằng Gemini | Google còn đang thử nghiệm phần đọc link YouTube | Mọi video đều báo "không đọc được" |
| Google Trends | Không phải API chính thức | Phần Từ khóa đang lên trống ở mọi nước |
| Tên model của ba AI | Hãng ngừng model cũ | Báo không dùng được model |
| Trình phát YouTube | YouTube đổi yêu cầu với app nhúng | Lỗi 153 ở mọi video |
| `node:sqlite` | Còn mới trong Node | Bài thử hỏng sau khi lên bản Electron |
| Mức miễn phí của Gemini | Google đổi chính sách | Hết lượt sớm hơn trước |
| Giọng đọc của Gemini | Google đổi model hoặc cách gọi | Bấm Nghe bản dịch thì đoạn nào cũng báo lỗi |
| Giọng đọc của Google Cloud | Google đổi giá, mức miễn phí, hoặc không nhận API key thường | Lưu key thì báo bị từ chối, hoặc bị tính tiền sớm hơn |
| Chữ "Bản âm thanh" trong trình phát | YouTube đổi tên mục đó | Hướng dẫn ở khung Lồng tiếng không khớp với màn hình |

## Ý tưởng đã nêu, chưa làm

Chưa cái nào được duyệt để dựng. Trước khi làm phải hỏi lại chủ app.

- **Bản tiếng Anh của tài liệu hướng dẫn**, để khung hỗ trợ đọc được khi app để tiếng Anh.
- **Số liệu kênh của bạn:** đăng nhập kênh của chính mình để xem số thật. Cần đăng nhập Google, là một phần việc lớn.
- **Soát kịch bản bằng AI** trước khi thu tiếng.
- **Bảng cảnh:** mỗi đoạn kịch bản cần hình gì, tìm ở đâu.
- **Giọng đọc và phụ đề** từ kịch bản đã viết, đưa vào CapCut.
- **Gói đăng:** tiêu đề, mô tả, thẻ cho từng video.
- **Lộ trình video đầu tiên** cho người mới.
- **Lịch đăng:** xem ý tưởng theo ngày.
- **Cây ý tưởng:** từ một video hay, đẻ ra nhiều ý tưởng con.
- **Kho tư liệu miễn phí:** tìm ảnh, phim tư liệu dùng được cho video không lộ mặt.
- **Người xem đang hỏi gì:** gom câu hỏi trong bình luận của nhiều video. Cần xét lại luật YouTube trước.
- **Báo khi kênh theo dõi đổi ảnh bìa.** Đổi tiêu đề đã có.
- **Danh sách kiểm tra trước khi đăng.**
- **Trọng số tự chấm mặc định**, **màu nhấn** trong Cài đặt.

## Đã làm rồi bỏ

- **Ghi chú theo phút** trong khung xem video: bỏ theo yêu cầu của chủ app. Không đưa lại.
- **Shorts:** bỏ hẳn khỏi tìm kiếm và danh sách kênh.
- **Đếm lượt và chặn khi gần hết:** bỏ vì mỗi người dùng key riêng của mình.
- **Hộp "Theo dõi ngách hằng ngày?"** lúc mở app lần đầu: thay bằng công tắc ở bước cuối của màn hình chào.
- **Nghe video theo từng đoạn để lấy kịch bản:** thay bằng một câu hỏi cho cả video.

## Các mốc phát triển

Đầy đủ ở [`build/release-notes.md`](../../build/release-notes.md) và lý do thiết kế ở [`docs/thiet-ke-app-tim-ngach.md`](../thiet-ke-app-tim-ngach.md).

| Bản | Có thêm |
|---|---|
| 1.0.0 | Quét, lọc, so nước, soi kênh, ngách, cập nhật hằng ngày, xuất file |
| 1.3.0 | Lấy thêm video, bỏ phần đếm lượt |
| 1.4.0 | Trang Dành cho bạn |
| 1.5.0 | Cây thể loại nhiều cấp |
| 1.6.0 | Kênh theo dõi, Tìm trong kho, đọc bình luận |
| 1.7.0 | Danh sách chờ, dịch từ khóa, Ý tưởng video, So ảnh và tiêu đề |
| 1.9.0 | Độ bền chủ đề, Thử ảnh bìa, sao lưu |
| 1.10.0 | Nhãn Mới cho video chưa từng thấy |
| 1.11.0 | Cá nhân hóa trong Cài đặt |
| 1.12.0 | Lấy thêm ở Dành cho bạn, trang Video tương tự |
| 1.13.0 | Tự báo và cài bản mới |
| 1.14.0 | Xem ảnh bìa lớn, phân tích ảnh |
| 1.15.0 | Xem video trong app, kịch bản dán tay, dịch |
| 1.16.0 đến 1.18.0 | Gemini tự lấy kịch bản |
| 1.19.0 | Ô chọn, ô đánh dấu, công tắc kiểu mới |
| 1.20.0 | Chia nhỏ ngách, chữ AI hiện dần |
| 1.21.0 | Chưa biết làm gì, Ghép ngách |
| 1.22.0 | ChatGPT, trang Cài đặt mới |
| 1.23.0 | Hiệu ứng chuyển động |
| 1.24.0 | Tiếng Anh |
| 1.25.0 | Chọn nơi lưu file tải về |
| 1.26.0 | Đổi tên thành Creator Manager (trước là Tìm Ngách) |
| 1.27.0 | Ô tìm thu gọn, bộ lọc và tên cột đứng yên, dấu Đã lưu và Đã xem, Tìm gần đây, khung chờ, chọn nhiều video, Hoàn tác, menu sắp lại, ô Đi nhanh và phím tắt, kênh vừa soi |
| 1.28.0 | Gợi ý 10 video, Viết kịch bản, Phân tích cách kể, chọn model cho từng AI |
| 1.29.0 | Gợi ý khi gõ ở ô Từ khóa |
| 1.30.0 | Lấy kịch bản từ menu ba chấm, key dự phòng cho ba AI |
| 1.31.0 | Hộp Kịch bản bốn thẻ (tìm chữ, song song, tải về, ý chính, hỏi AI, viết bài từ mẫu), hiện từng bước đang làm, gọi đúng AI và model đã chọn, nút nào cũng có biểu tượng |
| 1.32.0 | Dịch kịch bản của video sang 20 tiếng, mỗi tiếng một bản riêng, xem song ngữ trong hộp Kịch bản |
| 1.33.0 | Trang Chat với AI, nhóm Về bạn trong Cài đặt, đính kèm ảnh và tệp, khóa model chưa dùng được kèm lý do |
| 1.34.0 | Mèo hỗ trợ ở góc màn hình, màn hình chào và đồng ý điều khoản, gửi ngách cho người khác bằng file, nút Báo lỗi |
| 1.35.0 | Trang Chat với AI lần hai: câu hỏi tiếp, trả lời bằng model khác, sửa câu cũ, ghim và tìm, gõ `@` và `/`, lưu câu trả lời vào app, nút Hỏi AI ở ba trang |
| 1.36.0 | Sửa lệch nút ở Tìm ngách, chat trả lời mọi chủ đề, AI tự chọn độ dài, đổi phông chữ và cỡ chữ |
| 1.37.0 | Nghe bản dịch bằng giọng AI khi video dừng, mỗi nhân vật một giọng, nút Lồng tiếng chỉ chỗ bật tiếng có sẵn của YouTube |
| 1.38.0 | Giọng AI đọc theo video đang chạy, tắt tiếng gốc, tự nhanh chậm cho khớp |
| 1.39.0 | Giọng đọc gộp nhiều đoạn một lượt, tự đổi nguồn khi hết lượt, giữ tiếng trên máy, thêm giọng Google Cloud |
| 1.40.0 | Tạo và sửa ảnh trong trang Chat bằng ChatGPT hoặc Gemini, báo giá trước, menu dấu cộng ở ô nhắn tin |
| 1.40.1 | Nút Online với bảng tình trạng app, báo khi mất mạng, dòng bản quyền |
| 1.41.0 | Độ bền chủ đề lần hai: kết luận và điểm, mùa, nhánh nhỏ, so sánh, ngôn ngữ, chủ đề đang lên, theo dõi, nhờ AI, xuất báo cáo |
| 1.42.0 | Danh sách chờ lần hai: nhờ AI viết, dịch và chia nhóm từ khóa, mẫu quét, hẹn giờ, tiến độ, xem nhanh, gộp kết quả, chọn nhiều, xuất Excel, câu con mèo nói |
| 1.43.0 | Đồng hồ và giờ thế giới trên thanh tiêu đề, nền động 10 cảnh và theo mùa, mèo lâu lâu nói vui theo việc đang làm |
| 1.44.0 | Trang Dành cho bạn làm lại: bảng tin hôm nay, hàng video kéo ngang, bốn việc nhờ AI, việc hôm nay, mục tiêu tuần, chuỗi ngày, góc theo kiểu kênh; thanh lọc gọn một hàng |
| 1.45.0 | Trang Từ khóa làm lại: cụm đang nóng, ba ngách mỗi ngày, thẻ xem kỹ, mở rộng chủ đề, rổ của mèo, từ đã lưu xếp theo bộ |
| 1.45.1 | Phông mặc định là SF Pro Display; máy Windows chưa có thì dùng Segoe UI và được đề xuất tải phông. Cụm từ khóa không còn tên vô nghĩa như "born" |
| 1.46.0 | Trang So nước làm lại: gõ chủ đề, bản đồ mức quan tâm, sáu điều cần biết của từng nước, AI cân nhắc, hai nước cạnh nhau, chốt nước |
| 1.46.1 | Sửa lỗi trắng màn hình khi mèo chạy về chỗ cũ; trang hỏng không kéo cả app theo |
| 1.47.0 | So nước lúc mới vào có sẵn bản đồ sức mua, người dùng mạng, nước của bạn; chuyện đang lên ở từng nước; AI chọn chủ đề đáng so; các lần so gần đây |
| 1.48.0 | Trang Soi kênh mới: đếm video theo mốc view, lịch đăng, loạt video, kiểu tiêu đề, tường ảnh bìa; AI rút khuôn, mổ xẻ, gợi ý 10 video, xem độ khó; kết luận về kênh; dán nhiều link; so 2 đến 4 kênh |
| 1.49.0 | Trang Kênh theo dõi mới: điểm tin video chạm mốc, đề tài nhiều kênh cùng làm, kênh đổi tiêu đề, kênh im lâu; nhóm theo ngách, ghim, tạm ngưng, đã xử lý; AI tóm tắt, viết bản tin, so hai kênh; báo Windows khi video chạm mốc |
| 1.50.0 | Trang Soi kênh nói thẳng kênh làm thế nào, có bản đồ video thay bốn ô số; cột AI kể và trả lời mọi câu hỏi về kênh, bấm là tới đúng phút; mèo hỏi lại; gợi ý ngay dưới ô tìm kênh. Bỏ phần kết luận về kênh |
