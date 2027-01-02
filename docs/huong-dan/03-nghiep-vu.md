# 3. Nghiệp vụ: app được làm gì, không được làm gì, tính toán ra sao

Đọc file này **trước khi thêm hay sửa tính năng**. Đa số quy tắc ở đây là quyết định của chủ app hoặc điều khoản của YouTube, không phải thói quen lập trình.

- [App dành cho ai](#app-dành-cho-ai)
- [Luật YouTube: phần không được phá](#luật-youtube-phần-không-được-phá)
- [Những điều chủ app đã chốt](#những-điều-chủ-app-đã-chốt)
- [Việc nào tốn lượt của YouTube](#việc-nào-tốn-lượt-của-youtube)
- [Quy tắc quét](#quy-tắc-quét)
- [Danh sách chờ](#danh-sách-chờ)
- [Cập nhật hằng ngày và mốc báo](#cập-nhật-hằng-ngày-và-mốc-báo)
- [Thế nào là video mới](#thế-nào-là-video-mới)
- [Thông báo](#thông-báo)
- [Dành cho bạn](#dành-cho-bạn)
- [Video tương tự](#video-tương-tự)
- [Bộ lọc và số bị ẩn](#bộ-lọc-và-số-bị-ẩn)
- [Tự chấm điểm và tính thử thu nhập](#tự-chấm-điểm-và-tính-thử-thu-nhập)
- [Độ bền chủ đề](#độ-bền-chủ-đề)
- [Kịch bản](#kịch-bản)
- [Gợi ý 10 video, viết kịch bản](#gợi-ý-10-video-viết-kịch-bản)
- [Chia nhỏ ngách, Chưa biết làm gì](#chia-nhỏ-ngách-chưa-biết-làm-gì)
- [Sao lưu](#sao-lưu)
- [Đồng ý điều khoản](#đồng-ý-điều-khoản)
- [File ngách để gửi](#file-ngách-để-gửi)
- [Bản báo lỗi](#bản-báo-lỗi)
- [Từ điển](#từ-điển)

## App dành cho ai

Người tự làm kênh YouTube **video dài, không lộ mặt, có dùng AI**, ở nhiều nước. Chủ app dùng cho mình và chia sẻ cho bạn bè; mỗi người dùng trên máy của mình, với key của mình. App không bán, không có tài khoản, không có máy chủ riêng, không thu thập gì.

Thành công là: từ một từ khóa, một kênh hoặc một chủ đề, xem được video và kênh ở từng nước, lọc nhanh, soi đối thủ, rồi quyết định làm hay bỏ và ghi lại lý do.

## Luật YouTube: phần không được phá

App dùng YouTube Data API nên phải theo [chính sách dành cho nhà phát triển](https://developers.google.com/youtube/terms/developer-policies). Vi phạm thì có thể mất key. Các điểm dưới đây là cách hiểu của app khi đọc chính sách vào tháng 12/2026. **Chính sách có thể đổi**, nên đọc lại trang gốc trước khi nới bất kỳ điểm nào.

| Quy tắc | Nghĩa trong app |
|---|---|
| Không tạo chỉ số mới từ số của YouTube | Không có view mỗi ngày, điểm bùng nổ, tỉ lệ view trên sub, trung bình, tăng trưởng, xác suất bật kiếm tiền, doanh thu tính từ view. Kể cả trong file Excel, PDF và thông báo |
| Chỉ hiện số gốc, kèm giờ lấy | Cạnh số luôn ghi lấy lúc nào. Giờ hiện ra không được mới hơn số thật |
| Số công khai giữ tối đa 30 ngày | `Store.purge` xóa trước khi hiện. File Excel có dòng nhắc xóa hoặc xuất lại trong 30 ngày |
| Tách số YouTube với nội dung khác | Phần tự chấm có nhãn "Đánh giá của bạn, không phải từ YouTube" và màu vàng riêng. Số từ Wikipedia, Google Trends, file CSV đều ghi rõ nguồn |
| Không cào trang YouTube | Chỉ dùng API chính thức, ảnh từ `i.ytimg.com` do API trả địa chỉ, và trình phát nhúng chính thức |
| Không đụng vào trình phát | Không che, không chặn quảng cáo, không lấy tiếng hay hình. Trình phát bị khuất thì app cho dừng |
| Không đưa số YouTube cho AI | Lời gửi AI chỉ có chữ người dùng gõ, lựa chọn, tên nước, và tệp người dùng tự đính kèm ở Chat với AI. Xem [file 6](06-ai-va-dich-vu-ngoai.md#gửi-gì-cho-ai) |

**Được phép:** xếp theo số gốc, lọc theo số gốc, đặt hai số gốc của hai thời điểm cạnh nhau, báo khi số gốc chạm mốc người dùng đặt, tô chữ trùng trong tiêu đề, tả điểm ảnh của ảnh bìa, tính toán trên số **người dùng tự nhập** và trên **số mở của Wikipedia**.

Câu tự hỏi trước khi thêm một con số lên màn hình: *số này có đúng y như YouTube trả về không?* Nếu phải cộng, chia, so phần trăm thì không được làm.

### Vì sao phần chấm điểm tự động bị khóa

Mục **Chấm điểm tự động** trong Cài đặt chỉ có lời giải thích và link xin phép. Trong mã **không có** công thức ẩn nào và không có công tắc mở. Khi Google duyệt, phần này phải được thiết kế mới theo đúng phạm vi được cho phép. Google có thể không duyệt app cá nhân. Trong lúc chờ, người dùng chấm tay sáu mục.

### Khi chia sẻ app cho người khác

- **Mỗi người một key YouTube.** Chính sách cấm đưa key của mình cho người khác dùng và cấm để key trong mã nguồn mở. Kho mã này công khai nên không bao giờ được có key thật.
- **Người dùng phải đồng ý trước khi dùng**, có link tới Điều khoản của YouTube và Chính sách quyền riêng tư của Google, và có chỗ liên hệ. Xem [Đồng ý điều khoản](#đồng-ý-điều-khoản).
- Chính sách không có ngoại lệ cho app cá nhân hay app ít người dùng. Muốn phát rộng rãi thì nên nộp đơn kiểm duyệt của Google và mua chữ ký số cho bộ cài.

## Những điều chủ app đã chốt

Đừng đảo lại các điểm này nếu chủ app chưa nói.

- **Chỉ video dài, không Shorts.** Tìm kiếm chỉ dùng hai mức độ dài của YouTube: 4 đến 20 phút và trên 20 phút. Danh sách kênh đăng thì bỏ video từ 3 phút trở xuống (`LONG = 181` giây).
- **Không đếm lượt, không tự chặn.** Mỗi người dùng key riêng. Chỉ khi YouTube báo hết lượt thì app mới dừng.
- **Không bắt chọn nước hay thể loại.** Để trống là một lựa chọn hợp lệ.
- **Bỏ phần ghi chú theo phút trong khung xem video.** Đã làm rồi bỏ theo yêu cầu, không đưa lại.
- **Giao diện kiểu Windows 11**, chữ tiếng Việt thường ngày, không thuật ngữ. Mọi lời báo lỗi phải nói cách xử lý.
- **App không tự đóng để cập nhật.** Chỉ cài khi người dùng bấm.
- **Key dự phòng** chỉ có cho ba AI, không có cho YouTube: chính sách của YouTube cấm dùng nhiều dự án để có thêm hạn mức. Điều khoản API chung của Google (mục 2.d, áp dụng cho cả Gemini) cũng cấm lách giới hạn, nên app khuyên dùng key dự phòng của dự án có bật thanh toán và không hướng dẫn gom nhiều key miễn phí.
- **Chọn AI và model nào thì mọi tính năng gọi đúng cái đó.** Chủ app chốt điều này ngày 1/1/2027. App không tự đổi AI hay model, chỉ đề xuất bằng nút bấm khi cái đang chọn không dùng được. Lời báo lỗi phải nói đúng AI đang làm việc.
- **Model chưa dùng được thì không cho chọn**, ghi rõ lý do và đề xuất model khác. Trợ lý chat đọc được phần người dùng tự ghi trong app, trả lời được mọi chuyện. Nút Chat với AI nằm ngay trên Cài đặt. Chủ app chốt ngày 1/1/2027.
- **Kịch bản tự lấy** khi mở ô Kịch bản, đang chọn Gemini và đã có key; chọn AI khác thì chỉ lấy bằng Gemini khi người dùng tự bấm. Vẫn giữ cách dán tay.
- **Chia sẻ app cho bạn bè** thì cần màn hình chào, đồng ý điều khoản, nút báo lỗi và gửi ngách bằng file. Chủ app duyệt bốn mục này ngày 1/1/2027. App không tự gửi gì, người dùng là người gửi.
- **Nghe video bằng tiếng mình:** chỉ chỗ chọn tiếng lồng có sẵn của YouTube, và giọng AI đọc bản dịch theo video đang chạy. Chủ app chốt ngày 1/1/2027, cho riêng mình dùng. Không làm tiện ích Chrome riêng.
- **AI tính tiền thì hỏi trước**, AI miễn phí thì tự chạy.
- **Viết kịch bản: AI viết từng đoạn, người dùng duyệt.** Không có nút làm một phát ra cả video.
- **Viết tiếng Việt trước, rồi dịch** sang tiếng khác bằng một nút.
- **Chỗ AI có thể nhớ nhầm phải được đánh dấu**, có nút tìm Google.
- **Video mẫu chỉ để học cách kể**, không chép lời.
- **Độ dài chọn sẵn 8 đến 10 phút.** Giọng kể chọn cho từng video, app nhớ lần chọn trước.
- Tính năng mới do người viết đề xuất phải được duyệt trước khi dựng. Mỗi bản phát hành cần chủ app đồng ý riêng.

## Việc nào tốn lượt của YouTube

Google tính hai loại hạn mức cho mỗi dự án: **lượt tìm** (mặc định 100 mỗi ngày) và **đơn vị** cho các lệnh còn lại (mặc định 10.000 mỗi ngày). Con số do Google đặt và có thể đổi; xem số thật của mình ở trang Quotas trong Google Cloud. Mở lại lúc nửa đêm giờ California.

| Việc | Lượt tìm | Đơn vị |
|---|---|---|
| Quét 1 từ khóa ở 1 nước, 1 độ dài | 1 | 1 cho mỗi 50 video, 1 cho mỗi 50 kênh |
| Quét 1 từ, 3 nước, cả hai độ dài | 6 | như trên |
| Lấy thêm video | 1 cho mỗi cặp nước và độ dài còn trang sau | như trên |
| Dành cho bạn, mỗi thể loại | 2 | như trên |
| Dành cho bạn, không chọn thể loại | 2 | như trên |
| Video tương tự, mỗi cụm chữ | 2 (tối đa 2 cụm là 4) | như trên |
| Soi kênh, Kênh theo dõi | 0 | 1 cho mỗi trang 50 video, tối đa 4 trang mỗi kênh, cộng số liệu |
| Tìm kênh theo tên trên YouTube | 1 | 1 |
| Tìm kênh giống vậy | như một lần quét không chọn nước | như trên |
| Cập nhật mẫu hằng ngày | 0 | 1 cho mỗi 50 mục |
| Tự quét ngách hằng ngày | như một lần quét | như trên |
| Đọc 100 bình luận | 0 | 1 |
| Bảng video phổ biến | 0 | 1, cộng kênh |
| Tìm trong kho, So nước, xếp, lọc, xuất file | 0 | 0 |

## Quy tắc quét

Mã: [`src/core/service.ts`](../../src/core/service.ts).

1. Một lần quét được chẻ thành **việc nhỏ**: mỗi nước × mỗi độ dài là một việc. Khóa nhớ của mỗi việc là `[từ khóa viết thường, nước, độ dài, số ngày, cách ưu tiên]`.
2. Kết quả của mỗi việc được nhớ và dùng lại trong **24 giờ**. Bấm **Lấy số mới** thì chỉ lấy lại phần cũ hơn **1 giờ**.
3. Mở lại kết quả cũ (từ Danh sách chờ, từ ngách, từ Tìm gần đây) thì chấp nhận dữ liệu tới 30 ngày, không gọi YouTube. Phần nào đã bị xóa thì mới phải hỏi lại.
4. Nước nào hỏng thì ghi lại, nước khác vẫn chạy tiếp. Kết quả đã có không bao giờ bị mất vì một nước hỏng.
5. **Cổng chặn (`Gate`)**: gặp lỗi key, hết lượt, gọi quá nhanh hoặc mất mạng thì dừng **mọi** lượt gọi còn lại trong lần đó, vì gọi nữa cũng gặp đúng lỗi ấy.
6. Lấy số video, kênh bị chặn nhưng trong máy còn số cũ thì hiện số cũ kèm dòng "Đang hiện số đã lưu trong máy".
7. Có chọn nước thì gửi mã nước và ngôn ngữ của nước đó. Không chọn nước (`ANY = 'ALL'`) thì không gửi gì về nước hay ngôn ngữ, và dòng kết quả không gắn nước.
8. Trang sau phải dùng đúng mốc ngày của trang đầu, nên dấu trang được lưu dạng `mốc ngày|mã trang`.
9. Mỗi trang của YouTube tối đa 50 video. YouTube tự quyết khi nào hết, thường sớm hơn con số tổng họ báo.

### Tìm gần đây, Đã lưu, Đã xem, Kênh vừa soi

- **Tìm gần đây** giữ 8 lần tìm **thành công** mới nhất (`RECENTS`). Tìm lại đúng như cũ thì đưa lên đầu, không thêm dòng. Mục do Danh sách chờ tự quét không vào đây, trừ khi bạn bấm **Mở kết quả**.
- **Đã lưu** tính ngay từ mẫu đang có trong các ngách, không lưu riêng. Xóa ngách hay bỏ mẫu là hết dấu.
- **Đã xem** được ghi khi mở video ở trình duyệt hoặc phát trong app. Chỉ giữ mã video và lúc xem, 365 ngày (`SEEN_DAYS`). Đây là dấu của người dùng, không phải số liệu YouTube, nên không theo hạn 30 ngày.
- **Kênh vừa soi** giữ 12 kênh gần nhất (`PEEKS`), chỉ nhớ mã kênh. Tên, ảnh, số đọc từ dữ liệu đang có trong máy, nên quá 30 ngày không gặp lại thì kênh tự biến khỏi danh sách. Mở trang này không gọi YouTube.
- Cả bốn chỉ nằm trên máy, không gửi đi đâu, không dùng để chấm điểm hay đổi thứ tự xếp.

### Gợi ý khi gõ từ khóa

Mã: [`hints.ts`](../../src/core/hints.ts).

- Tối đa 10 dòng: 7 dòng đầu từ trong máy (3 đã tìm, 3 đã lưu, còn lại là thẻ video), phần còn lại từ Wikipedia. Wikipedia trả lời sau nên luôn nối vào cuối, để dòng đang chọn không nhảy.
- **Chỉ xếp theo chữ:** cụm bắt đầu đúng như đang gõ đứng trước, rồi tới cụm ngắn. Không xếp theo view hay số lần gặp, vì như vậy là tạo chỉ số mới từ số liệu YouTube.
- Mỗi chữ đang gõ phải mở đầu một chữ trong cụm: gõ `cat` không ra `education`. Tiếng Nhật, Trung, Thái không có khoảng trắng nên tìm ở giữa cụm cũng được.
- Thẻ dài hơn 60 ký tự thì bỏ. Tên bài Wikipedia bỏ phần trong ngoặc.
- Không có dòng nào khớp thì hiện 3 tên gần giống nhất Wikipedia đoán, dùng khi gõ sai chính tả.
- Hỏi Wikipedia theo tiếng của nước đầu tiên đang chọn; gõ tiếng Việt thì luôn hỏi bản tiếng Việt; chưa chọn nước thì hỏi bản tiếng Anh.
- Mất mạng hoặc Wikipedia chặn thì chỉ mất phần đó, không báo lỗi.

### Chọn nhiều mục và Hoàn tác

- Việc hàng loạt **chỉ đụng tới mục đang khớp bộ lọc**. Mục đã đánh dấu mà bị lọc ẩn thì chờ, thanh nút ghi số còn ẩn. Không bao giờ làm lặng lẽ trên thứ không có trong danh sách.
- Lưu nhiều mục: mục đã có sẵn trong ngách thì giữ nguyên và lời báo nói có mấy mục như vậy.
- **Hoàn tác** chép lại đúng những dòng đã mất, giữ nguyên mã và thứ tự. Mốc báo của một video còn nằm ở ngách khác thì không mất khi xóa ngách này, nên cũng không bị chép thành hai.
- Hoàn tác một lần lưu chỉ bỏ các mục vừa thêm. Nếu lần lưu đó cũng gắn lần quét vào ngách thì lần quét cũ của ngách được trả lại.
- App chỉ nhớ **một** việc gần nhất, trong lúc app đang mở. Đổi giữa dữ liệu mẫu và thật, khôi phục sao lưu hay tắt app là quên. Vì vậy xóa ngách và xóa ý tưởng vẫn hỏi lại trước.

## Danh sách chờ

Mã: [`src/core/queue.ts`](../../src/core/queue.ts) chạy và lưu, [`src/core/lineup.ts`](../../src/core/lineup.ts) sắp xếp, lọc, ước tính, [`src/core/queueai.ts`](../../src/core/queueai.ts) nhờ AI.

- Tối đa 500 mục **đang đợi**. Mục y hệt đang đợi thì không thêm lần nữa.
- Chạy lần lượt, nghỉ 2 giây giữa hai mục.
- Bị chặn thì đợi rồi tự chạy tiếp từ đúng mục đó:

| Lỗi | Đợi |
|---|---|
| Hết lượt ngày | Tới nửa đêm California, cộng 2 phút |
| Gọi quá nhanh, mất mạng | 10 phút |
| Key sai | 1 giờ |

- Mục hỏng vì lý do riêng (từ khóa lạ) thì ghi lỗi và đi tiếp mục sau.
- Trạng thái nằm trong cơ sở dữ liệu nên tắt app không mất.
- Thêm key YouTube mới thì bỏ thời gian đợi và chạy ngay.
- **Thứ tự:** mục đợi đứng theo `pos`, chưa có thì theo mã. Thả vào giữa nhóm nào thì vào nhóm đó. **Quét ngay** lúc đang tạm dừng chỉ chạy đúng một mục rồi dừng tiếp.
- **Hẹn giờ và lặp lại:** chưa tới giờ hẹn thì bỏ qua, không chặn mục sau. Chỉ cho lặp 1, 7 hoặc 14 ngày, vì sau 30 ngày app phải xóa mã video cũ nên không còn gì để so ra video mới.
- **Video mới:** mỗi lần quét lại, app so mã video với các lần trước của chính mục đó. Lần đầu không có nhãn Mới.
- **Ra ít video** là dưới 10 (`FEW`). Đây là đếm số kết quả, không phải chỉ số tính từ view.
- **Ước tính còn bao lâu** lấy từ thời gian thật của các mục trước, mục gần đây nặng hơn, cộng 2 giây nghỉ mỗi mục. Chưa có mục nào thì không đoán.
- **Gộp kết quả** chỉ đọc số đã có trong máy, không tốn lượt YouTube. Mục đã quá hạn thì báo tên để quét lại.
- **AI chỉ nhận chữ:** từ khóa, điều người dùng nhờ, tên nước. Số video tìm được và mọi số của YouTube không gửi đi, kể cả khi nhờ viết lại từ ra ít video.
- Sửa nước, số ngày, độ dài, cách ưu tiên hay chữ của từ khóa thì mục đó quét lại. Sửa nhóm hoặc lịch thì giữ kết quả.
- Sao lưu giữ mục đang đợi và mục lặp lại, cùng nhóm, lịch và nghĩa của từ khóa. Mẫu quét cũng có trong bản sao lưu.

## Cập nhật hằng ngày và mốc báo

Mã: [`src/core/monitor.ts`](../../src/core/monitor.ts). Chạy một lần mỗi **ngày theo giờ máy**, khi app đang mở hoặc chạy nền, chỉ với dữ liệu thật.

Thứ tự: xóa dữ liệu quá hạn, cập nhật mẫu, ghi "hôm nay đã chạy", đọc kênh theo dõi, tự quét các ngách đã bật, lấy lại số của các video mới đã rơi khỏi kết quả. Lỗi ở bước cập nhật mẫu thì **không** ghi "đã chạy", để lần sau thử lại.

**Mục được cập nhật:** video, kênh mẫu của ngách chưa ở trạng thái Bỏ, và video mẫu của ý tưởng chưa Đã đăng.

**Số lần trước** (để đặt cạnh số mới): chỉ thay khi số cũ đã cách đây ít nhất khoảng một ngày. Bấm cập nhật liên tiếp không làm mất số của hôm qua. App đặt hai số cạnh nhau, **không tính hiệu số**.

**Mốc báo:** mỗi mốc báo đúng một lần. Không cho đặt mốc thấp hơn số hiện có. Video dùng view, kênh dùng sub.

**Nội dung bị gỡ:** YouTube không trả về nữa thì xóa số liệu, giữ mục và ghi chú.

## Thế nào là video mới

"Mới" là **app chưa từng thấy** ở chỗ đó, không phải "đăng gần đây".

- **Kênh theo dõi:** video dài chưa từng thấy ở kênh đó và đăng sau video cũ nhất app đã biết. Lần đầu theo dõi thì video có sẵn không tính là mới. Video cũ lọt vào danh sách vì một video khác bị gỡ cũng không tính.
- **Ngách tự quét:** video chưa từng có trong kết quả các lần trước của ngách đó. Nước nào quét được lần đầu thì chỉ ghi nhớ, chưa tính là mới. Đổi lần quét đã lưu thì quên hết và bắt đầu lại.
- **Hết mới khi nào:** khi bạn mở trang xem. Quay lại trong vòng một giờ vẫn tính là cùng một lần xem, để nhãn không mất khi đang xem dở.
- Trang ngách hiện video mới trong **7 ngày** qua và mọi video chưa xem.
- App tắt hơn 30 ngày thì trí nhớ về video cũ hết hạn; khi đó app so với ngày đăng và lần đọc trước.

## Thông báo

- Năm loại, tắt mở riêng: chạm mốc, kênh theo dõi có video chạm mốc, ngách tự quét có video mới, chủ đề theo dõi đổi chiều, danh sách chờ quét xong.
- Đang nhìn vào app thì tin có video mới và tin danh sách chờ quét xong chỉ hiện trong app, không bật thông báo Windows.
- Kênh theo dõi: mỗi video vừa chạm mốc một tin; quá ba video thì gộp thành một tin.
- Ngách tự quét: chỉ báo khi có **thêm** video mới so với lần trước, không nhắc lại mỗi ngày.
- Giờ yên tĩnh: giữ lại, kể cả khi tắt app, hết giờ mới hiện. Tin chạm mốc giữ quá 7 ngày thì bỏ.
- Bấm thông báo thì mở đúng trang.

## Dành cho bạn

- Tối đa 4 thể loại. Lần đầu tiên gợi ý sẵn: Lịch sử, Bí ẩn chưa lời giải, Không gian & khám phá (mã `History`, `Unsolved mysteries`, `Space & exploration`). Người dùng đã bỏ hết thì giữ đúng là không chọn.
- Dùng tìm kiếm theo view, không dùng bảng phổ biến của YouTube, vì bảng đó từ 21/7/2025 chỉ còn Nhạc, Phim và Game.
- Google Trends chỉ có số theo từng nước, nên không chọn nước thì phần từ khóa trống. Số nhớ 1 giờ trong bộ nhớ.
- "Kênh mới" là kênh trong các video vừa lấy, tạo trong số tháng ở Cài đặt. App không tìm kênh riêng.

Phần của riêng người dùng: mã ở [`src/core/today.ts`](../../src/core/today.ts), việc nhờ AI ở [`src/core/todayai.ts`](../../src/core/todayai.ts).

- **Nhật ký** ghi mỗi ngày đã làm việc gì, kèm mã: `xem`, `quet`, `ytuong`, `viet`, `bai`, `luu`, `theo`, `dang`. Main ghi sau khi lệnh chạy xong (bảng `DEED_OF` trong `main.ts`), nên làm ở trang nào cũng tính. Viết xong một bài và đăng một video chỉ tính một lần.
- **Việc hôm nay** chọn một lần rồi giữ tới hết ngày. Thứ tự: xem video mới, viết tiếp, bắt đầu từ ý tưởng, rồi tới các việc cho người mới.
- **Chuỗi ngày** cho nghỉ `REST` = 2 ngày liền. Hôm nay chưa làm gì thì chuỗi chưa đứt.
- **Nhãn Mới** so với danh sách của lần xem trước, không so với ngày đăng. Trong vòng một giờ vẫn tính là cùng một lần xem. Trang kết quả lấy thêm không bị coi là mới. Mã video cũ hơn 30 ngày thì xóa, như mọi dữ liệu YouTube khác.
- **Không tính điểm từ số liệu YouTube.** Chủ đề hôm nay dựa trên Google Trends, Wikipedia và phần Về bạn. Số liệu YouTube không đi vào câu hỏi gửi AI.

## Từ khóa và cụm đang nóng

Mã: [`src/core/hunt.ts`](../../src/core/hunt.ts), việc nhờ AI ở [`src/core/huntai.ts`](../../src/core/huntai.ts).

- **Nguồn** là Google Trends và bảng bài được đọc nhiều của Wikipedia. Đây là dữ liệu mở nên được tính, được xếp thứ tự và được gửi cho AI.
- **Đang lên hay xuống:** trung bình 3 tháng gần nhất so với 3 tháng cùng kỳ năm trước, **đã trừ phần cả Wikipedia của thứ tiếng đó cùng tăng hay giảm**. Cuối 2026 Wikipedia tiếng Việt giảm 36% người đọc trong một năm, tiếng Anh giảm 16%, không trừ ra thì chủ đề nào cũng bị coi là đi xuống. Hơn 15% là lên, kém 15% là xuống.
- **Bền hay bùng** dùng chung cách đọc với trang Độ bền chủ đề (`read` trong `lasting.ts`).
- **Thứ tự cụm:** vừa đang lên vừa bền đứng đầu. Thứ hạng chỉ để xếp, không hiện thành điểm.
- **Chưa có AI xếp giúp** thì chủ đề nóng gom theo chữ chung trong lời giải thích của Wikipedia, ít nhất 3 chủ đề mới thành cụm. Bỏ phần trong ngoặc (năm sinh, năm mất), quốc tịch và chữ quá chung như "born", "series". Tiếng Việt gom theo cặp tiếng, ví dụ "ca sĩ".
- **Từ của lần quét YouTube** chỉ gom theo chữ chung, làm ngay trong máy. Không gửi cho AI.
- **Nhắc từ bỏ quên:** lưu từ 7 ngày trở lên, chưa quét, chưa chờ, chưa vào ngách hay ý tưởng nào. Mỗi ngày một từ.

## So nước

Mã: [`src/core/lands.ts`](../../src/core/lands.ts), việc nhờ AI ở [`src/core/landai.ts`](../../src/core/landai.ts).

- **Mức quan tâm** là lượt đọc chủ đề trong 1 triệu lượt đọc của thứ tiếng đó, chia thành 5 mức: kém nước đứng đầu một nửa thì tụt một mức.
- **Nước đáng xem nhất** phải giữ được người quan tâm nhiều năm và không đang đi xuống, rồi mới xét mức quan tâm. Không nước nào đủ thì app nói thẳng là chưa có.
- **Kênh mới còn cửa không** chỉ đếm số gốc của YouTube: kênh dưới 10.000 sub, kênh tạo chưa tới một năm. Không tính điểm, không tính trung bình, không gửi cho AI.
- **Sức mua** lấy từ Ngân hàng Thế giới (CC BY 4.0), lấy lại mỗi tháng. App không nêu số tiền kiếm được.
- **Chốt nước** ghi lý do và các con số vào ghi chú của ngách, bỏ chốt thì ngách vẫn còn.

Lúc chưa gõ gì, mã ở [`src/core/landstart.ts`](../../src/core/landstart.ts):

- **Màu bản đồ** chia 5 mức như mức quan tâm: kém nước đứng đầu một nửa thì tụt một mức. Sức mua là thu nhập bình quân một người, người dùng mạng là số dân nhân tỷ lệ dùng internet.
- **Đang được đọc nhiều lên ở một nước** lấy 150 bài lên mạnh nhất tháng của Wikipedia ở thứ tiếng nước đó, rồi bỏ người đang nổi, phim, thể thao, đảng phái, công ty, trang web. Người mất trước năm 1950 thì giữ. Bài phải có ở ít nhất 3 thứ tiếng để còn có cái mà so.
- **Bộ lọc** đọc lời giải thích tiếng Anh của Wikidata, vì bài ở thứ tiếng nào cũng có. Muốn chặn thêm loại nào thì thêm chữ vào `PASSING` hoặc `FAMOUS` trong `lands.ts`.
- **Chủ đề AI chọn** chỉ hiện khi tìm ra bài Wikipedia thật. Nước nên xem trước mà chưa có bài thì bỏ khỏi thẻ.
- **Nước mở sẵn** là nước có mặt trong nhiều lần quét nhất, rồi tới nước hay quét, rồi tới nước đã chốt.

## Soi kênh

Mã: [`src/core/channel.ts`](../../src/core/channel.ts), các câu nói cách kênh làm ở [`src/core/chanhow.ts`](../../src/core/chanhow.ts), cột hỏi đáp ở [`src/core/chantalk.ts`](../../src/core/chantalk.ts), các việc nhờ AI khác ở [`src/core/chanai.ts`](../../src/core/chanai.ts).

- **Mọi con số là đếm video thật** so với mốc view người dùng đặt. Không tính view mỗi ngày, không tính trung bình, không chấm điểm.
- **Mốc điền sẵn** (`markFor`) lấy theo số sub, làm tròn theo nấc 1, 2, 5. Người dùng đổi thì nhớ riêng từng kênh.
- **Kênh này làm thế nào** (`facts`) là các câu rút từ phép đếm, không phải nhận xét của AI. Điều nào không đủ số thì bỏ hẳn câu đó, không ghi "chưa rõ".
- **Lúc đầu mất bao lâu** chỉ trả lời khi app đọc hết kênh (`whole`). Kênh tới 1.000 video thì app đọc hết; nhiều hơn thì đọc 200 video gần nhất.
- **Bản đồ video** xếp view theo nấc nhân 10, để video vài nghìn view và video vài triệu view cùng thấy được. Mốc luôn nằm trong khung.
- **Loạt video** là các tên có chung phần đầu hoặc phần cuối, từ 3 video trở lên. **Cụm chữ** cũng đếm theo số video có cụm đó.
- **Kênh đáng soi trong máy** (`finds`) dùng ngưỡng kênh mới trong Cài đặt, trên số đã có, không gọi YouTube.
- **Mốc view và lý do theo dõi** là dấu của người dùng, chỉ gắn với mã kênh, nên không theo hạn 30 ngày và có trong bản sao lưu.
- **AI** chỉ nhận lời nói của video, phần Về bạn, câu hỏi và tên các ý tưởng người dùng đã lưu. Không nhận tên video, tên kênh hay số liệu.
- **Câu hỏi về số liệu:** AI chỉ trả về mã của mục cần xem (`see`), app tự ghi số của mình dưới câu trả lời.
- **Tự kể khi mở kênh** chỉ với AI miễn phí, mỗi kênh một lần trong một lần mở app. AI tính phí thì chờ người dùng bấm.
- **Mèo hỏi lại** mỗi chuyện một lần cho mỗi kênh, hai lần hỏi cách nhau ít nhất 40 giây.
- **Gợi ý khi gõ tên kênh** dùng kênh trong máy và lệnh đọc kênh theo @tên (1 đơn vị). Lệnh tìm (tốn lượt tìm) chỉ chạy khi người dùng bấm.

## Kênh theo dõi

- **Chạm mốc:** view gốc của video so với mốc của kênh. Mốc là số người dùng đặt ở Soi kênh hoặc ở thẻ kênh; chưa đặt thì lấy nấc tròn theo số sub. Không tính tỉ lệ, trung bình hay tốc độ tăng.
- **Vừa chạm:** app ghi lúc thấy video qua mốc. Lần đầu đọc với một mốc thì các video đã qua sẵn không tính là vừa chạm, nên đổi mốc không làm hiện ra một loạt tin.
- Con số ở menu chỉ đếm video vừa chạm mốc sau lần xem trước. Ở điểm tin, video vừa chạm đứng trước, rồi tới video của kênh ghim, rồi tới video mới hơn.
- **Cùng đề tài:** cụm chữ trong tiêu đề có ở ít nhất hai kênh, đăng trong 30 ngày. Cụm mà một kênh dùng đi dùng lại thì bỏ, vì đó là tên loạt hay câu cửa miệng. Các cụm chỉ cùng một nhóm video thì giữ cụm dài nhất.
- **Im lâu:** video dài gần nhất đã qua 30 ngày. Kênh app chưa thấy video nào thì không kể.
- **Đổi tiêu đề:** chỉ ghi cho kênh đang theo dõi, khác nhau về chữ chứ không chỉ khác viết hoa. Giữ 30 ngày. Đổi rồi trả lại tên cũ thì không kể.
- Kênh tạm ngưng không được đọc, không lên điểm tin, không báo. Bỏ theo dõi thì quên cả ghim và tạm ngưng.
- AI chỉ nhận lời nói trong video, phần Về bạn và tên ý tưởng đã lưu.

## Video tương tự

Mã: [`src/core/similar.ts`](../../src/core/similar.ts). API không còn cho xem video liên quan, nên app tìm theo chữ:

1. Bỏ ngoặc, hashtag, tên kênh và chữ để hỏi ở đầu tiêu đề.
2. Ưu tiên thẻ nhiều chữ có mặt trong tiêu đề, rồi cụm chữ rõ nhất của tiêu đề, rồi thẻ khác.
3. Lấy tối đa 2 cụm. Tìm cả hai độ dài, ưu tiên Sát từ khóa, 1 năm qua, cùng nước với video gốc.
4. Giữ thứ tự của YouTube: hạng nhất của mỗi lần tìm, rồi hạng nhì. Bỏ video gốc và video trùng.

Chữ trùng trong tiêu đề được tô để nhìn. Không đếm, không chấm độ giống.

## Bộ lọc và số bị ẩn

Mã: [`src/core/filters.ts`](../../src/core/filters.ts).

- Chủ kênh có thể ẩn sub, ẩn like. App lưu là `null`, hiện chữ "Ẩn". **Không bao giờ coi là 0.** Đang lọc theo số đó thì dòng bị loại; xếp thì luôn ở cuối, cả khi xếp tăng dần.
- Tìm chữ: đủ các chữ là khớp, không cần dấu và thứ tự. Đúng cụm từ: liền nhau, đúng dấu, không phân biệt hoa thường.
- Bộ lọc đã lưu nhớ ngày dưới dạng "cách đây bao nhiêu ngày", và không nhớ nước.

## Tự chấm điểm và tính thử thu nhập

Mã: [`src/core/review.ts`](../../src/core/review.ts). Đây là số **của người dùng**, nên được phép tính.

`điểm = tổng(điểm từng mục × trọng số) / tổng trọng số của các mục đã chấm`

| Mục | An toàn, lâu dài | Bắt trend nhanh |
|---|---|---|
| An toàn | 5 | 3 |
| Nhu cầu | 3 | 5 |
| Độ bền | 5 | 1 |
| Dễ chen chân | 3 | 5 |
| Khả năng bật kiếm tiền | 4 | 2 |
| Dễ làm không lộ mặt | 3 | 4 |

Mục chưa chấm không kéo điểm xuống; app ghi rõ đã chấm mấy mục trên sáu.

Thu nhập thử: `view mục tiêu / 1000 × RPM`, từ RPM thấp đến RPM cao. Cả ba số do người dùng gõ. Không điền sẵn view từ YouTube.

## Độ bền chủ đề

Mã: [`src/core/wiki.ts`](../../src/core/wiki.ts). Lượt đọc Wikipedia là số mở nên được phép tính. Xét **lần lượt từ trên xuống**, khớp dòng nào thì dừng:

| Thứ tự | Nhận xét | Quy tắc |
|---|---|---|
| 1 | Chưa đủ dữ liệu | Dưới 24 tháng |
| 2 | Ít người đọc | Trung bình dưới 200 lượt mỗi tháng, cả gần đây lẫn cả quãng |
| 3 | Bùng lên rồi tắt | Một quãng 6 tháng cao hơn 5 lần mức 12 tháng qua và chiếm hơn 30% tổng lượt đọc, đã kết thúc ít nhất 6 tháng trước |
| 4 | Theo mùa | Từ 1 đến 4 tháng trong năm, mỗi tháng cao từ 1,5 lần mức giữa quanh nó ở ít nhất 75% số năm, và có từ 3 năm số liệu |
| 5 | Đang bùng lên | 3 tháng qua hơn 3 lần mức giữa của 24 tháng trước đó |
| 6 | Đang tăng, Đang giảm | 12 tháng qua cao hoặc thấp hơn 30% so với 3 năm trước đó |
| 7 | Đang giảm | Dưới một nửa mức giữa của cả quãng |
| 8 | Đều, nhưng còn mới | Còn lại, dưới 5 năm số liệu |
| 9 | Bền | Còn lại, từ 5 năm trở lên |

- Từ dòng 4, số được chia cho tổng lượt đọc của **cả Wikipedia** thứ tiếng đó, để khỏi nhầm "cả Wikipedia giảm" thành "chủ đề giảm".
- Bài từng đổi tên thì số cũ nằm ở tên cũ. App đọc lịch sử bài để tìm tên cũ (tối đa 2 tên) và cộng vào.
- Chỉ lấy tới tháng đã trọn. Hai ngày đầu tháng vẫn coi tháng trước là chưa xong. Wikimedia tính chưa xong tháng vừa qua thì bỏ tháng đó, không coi là không ai đọc.

**Điểm, mùa, đỉnh, ước đoán** nằm ở [`src/core/lasting.ts`](../../src/core/lasting.ts). Chỉ tính trên số Wikipedia, **không bao giờ** trộn số YouTube vào.

| Phần | Cách tính |
|---|---|
| Nhu cầu | Theo lượt đọc chủ đề trên mỗi triệu lượt đọc của Wikipedia thứ tiếng đó, chia theo cấp mười lần |
| Ổn định | Theo mức lệch thường thấy so với đường xu hướng, sau khi bỏ mùa |
| Xu hướng | 12 tháng qua so với 3 năm trước đó. 50 là đứng yên |
| Kết luận | Từ nhận xét ở bảng trên và điểm. Đang giảm thì "Nên cân nhắc", chỉ khi còn chừng một nửa hoặc ít hơn mới "Nên tránh" |
| Mùa | Cần từ 36 tháng. Tháng đông là tháng từ 1,2 lần mức thường ở ít nhất 70% số năm. Nên đăng từ 42 đến 14 ngày trước mùa |
| Đỉnh | Tháng cao hơn hẳn mức thường quanh nó, sau khi bỏ mùa. Nhiều nhất 6 đỉnh |
| Ước đoán | Cần từ 48 tháng. Lặp lại mùa và xu hướng cũ. Đoán thử các năm trước để biết thường lệch bao nhiêu rồi ghi ngay dưới biểu đồ |
| Đường xu hướng | Bỏ tháng vọt rồi trung bình 13 tháng. Ở hai mép mượn số cùng tháng của năm liền kề để mùa vừa qua không làm đường ngóc lên |
| Gợi ý điểm Độ bền cho ngách | Từ 1 đến 5 theo ổn định và xu hướng. **Chỉ điền khi người dùng tự đánh dấu đồng ý** |

- **Chủ đề đang lên** (`rising.ts`): lấy bảng 1000 bài đọc nhiều nhất tháng, giữ bài gấp từ 1,5 lần cả tháng trước lẫn cùng tháng năm trước. Bỏ trang chính, trang của Wikipedia và trang người lớn. Trước đó bài chưa vào bảng thì ghi "hơn", vì chỉ biết mức thấp nhất.
- **Nhánh nhỏ:** tìm bài gần nghĩa ở Wikipedia tiếng Anh rồi lấy tên bài ở tiếng đang xem, vì chỗ tìm bài gần nghĩa của các tiếng khác kém hơn hẳn. Có dưới 5 bài thì dùng các bài tiếng Anh và nói rõ.
- **Chủ đề theo dõi** (`topics.ts`): tối đa 50. App xem lại sau khi mở 40 giây rồi mỗi 3 giờ, chỉ hỏi Wikipedia khi đã sang tháng mới.

## Kịch bản

- Lấy bằng Gemini, vì Google cho gửi link video công khai cho Gemini. API của YouTube chỉ cho chủ kênh tải phụ đề của mình.
- **Bảo Gemini lấy kịch bản, không bảo nó xem hay nghe video.** Chủ app chốt điều này ngày 1/1/2027. Lời dặn ngắn, chỉ thêm cách trình bày để app tách được đoạn và mốc phút.
- **Một câu hỏi cho cả video.** Đọc bản chép có sẵn trước; video không có bản chép thì Gemini mới phải nghe tiếng, nên lâu hơn; cuối cùng là cả hình nhưng lấy rất thưa.
- Bị cắt, rớt mạng thì giữ phần đã có và ghi đã tới giây nào. Lần sau lấy tiếp từ đó.
- Gemini từ chối một đoạn thì ghi "Gemini không chép đoạn này" và đi tiếp.
- Người dùng dán kịch bản trong lúc app đang lấy thì giữ bản đã dán.
- Kịch bản không theo hạn 30 ngày: đó là chữ do người dùng dán vào hoặc AI chép lại, không phải số liệu của YouTube Data API.
- Dịch: ba phần một lượt, xong phần nào lưu phần đó. Dịch được sang 20 tiếng (tiếng của mọi nước trong app), mỗi tiếng một bản riêng.
- Tiếng chọn sẵn để dịch: bản dịch đã có, rồi tới tiếng dịch lần trước, rồi tới ngôn ngữ của app. Không bao giờ chọn sẵn tiếng của chính video. App chỉ nhận ra video tiếng Việt, Anh, Nhật, Hàn, Thái; tiếng khác mà dịch sang chính nó thì báo kịch bản vốn đã là tiếng đó.
- Tự dịch luôn chỉ khi AI miễn phí, video khác tiếng cần dịch và chưa có bản dịch nào. Người dùng chỉ đổi ô chọn tiếng thì chưa gửi gì, phải bấm **Dịch**.
- Ý chính, Cách kể, Hỏi AI: miễn phí thì mở thẻ là làm, tính tiền thì đợi bấm. Kết quả lưu theo video, xóa kịch bản thì xóa theo.
- AI chỉ trả lời dựa trên kịch bản; kịch bản không nói tới thì phải nói là không có. Mốc phút quá độ dài video thì không thành nút bấm.
- Ước tính thời gian đọc thành tiếng chỉ dành cho lời kể, không phải độ dài video.
- **Giọng AI và tiếng gốc không bao giờ cùng kêu.** Đọc theo video thì app tắt tiếng trình phát, xong thì bật lại. Người xem đã tự tắt tiếng từ trước thì để nguyên. Tắt mục **Đọc theo video đang chạy** thì bắt đầu đọc là video dừng, video chạy là giọng tắt.
- **Video là nhịp chính, giọng theo sau.** Mỗi đoạn đọc nhanh hay chậm (0,9x tới 1,6x) để vừa hết lúc video sang câu sau. Giọng lố quá 2 giây, hoặc chưa tạo xong tiếng, thì video mới chờ.
- **Trước khi chia sẻ app cho người khác phải xem lại mục này.** Đối chiếu với chính sách của YouTube về tiếng của video (mục III.I.7).
- App không tự chọn được tiếng lồng có sẵn: trình phát nhúng không có lệnh nào cho việc đó, nên chỉ hướng dẫn người dùng bấm.
- Mỗi đoạn đọc là một tệp tiếng riêng sau khi cắt (khoảng 20 giây, không trộn hai người nói, không đọc liền qua chỗ người nói nghỉ trên 4 giây khi đọc theo video), nên chữ đang sáng luôn đúng với lời đang nghe.
- Người nói nhiều nhất dùng giọng quen của tiếng đó nếu hợp nam nữ; những người còn lại được gán giọng khác nhau. Không chia được nhân vật thì vẫn đọc bằng một giọng và nói rõ vì sao.
- Giọng đọc dùng key Gemini hoặc Google Cloud vì hai AI kia không có giọng đọc dùng được. Chia nhân vật thì do AI người dùng chọn.
- **Giọng đọc là việc duy nhất được tự đổi nguồn** khi hết lượt, theo yêu cầu của chủ app. Mọi việc khác vẫn gọi đúng AI đã chọn. Lúc nào cũng phải nói đang đọc bằng nguồn nào, và phải có chỗ tắt việc tự đổi.
- Google tính mức miễn phí của Gemini theo **số lượt**, không theo độ dài, nên app gộp nhiều đoạn vào một lượt rồi cắt ra. Tiếng đã đọc giữ trên máy để không xin lại.
- Google Cloud tính theo **số chữ** và tự tính tiền khi quá mức, nên app đếm trước khi gửi và dừng ở 950.000 chữ mỗi tháng, kể cả khi lượt đó hỏng.
- **Viết bài từ mẫu này** chỉ chép cách kể sang bài mới, không chép lời. Người dùng phải tự đặt tên video.

## Gợi ý 10 video, viết kịch bản

Mã: [`pitch.ts`](../../src/core/pitch.ts), [`draft.ts`](../../src/core/draft.ts), [`write.ts`](../../src/core/write.ts), [`telling.ts`](../../src/core/telling.ts).

Vì sao bắt có góc nhìn riêng: YouTube không cho bật kiếm tiền với nội dung làm hàng loạt theo một khuôn, ảnh ghép nối nhau, hay nhân vật AI đóng vai chuyên gia nói về sức khỏe, pháp lý, tài chính, chính trị ([chính sách kiếm tiền](https://support.google.com/youtube/answer/1311392)). Vì vậy app không viết khi người dùng chưa nói gì của riêng mình.

- **10 video:** mỗi lần 10, tối đa 40 cho một chủ đề. Xếp dễ trước trong từng đợt; đợt sau nối vào cuối, đợt trước giữ nguyên chỗ. Tên trùng ý tưởng đã có thì bỏ. Không nêu view hay thu nhập.
- **Số đoạn** theo độ dài: `phút × 0,45 + 2`, làm tròn, từ 3 đến 14. Tốc độ đọc tính 200 chữ mỗi phút với tiếng Việt, 150 với tiếng Anh. Tiếng khác thì không ước tính.
- **Chỗ cần kiểm tra** gồm câu do AI tự báo và mọi con số lớn, năm, phần trăm app tự tìm trong bài. Chỗ nào có trong Tài liệu của bạn thì bỏ qua. Đã đánh dấu đúng thì viết lại cũng không hỏi lại.
- **Dấu đã kiểm tra là do người dùng bấm.** App không tự nói điều gì là đúng.
- Viết lại thì giữ một bản trước. Chỉ một bản, để nút **Đổi về bản trước** không gây rối.
- **Bản dịch** nhớ kèm câu gốc lúc dịch. Câu gốc đổi thì phần đó thành "cần dịch lại".
- Có chữ trong bài thì ý tưởng tự sang bước Kịch bản. Sang bước Dựng thì người dùng bấm.
- **Phân tích cách kể** gửi kịch bản đã có trong máy cho AI, chỉ giữ cấu trúc: mở đầu, các phần, chỗ giữ người xem, điều học được. Khi viết, app gửi phần cấu trúc này, không gửi lời của video mẫu.

## Chia nhỏ ngách, Chưa biết làm gì

- AI **không biết** lượt tìm hay view thật. Lời dặn cấm AI nêu số, và app nói rõ điều này trên màn hình.
- Chia nhỏ: 8 ngách mỗi lần, 6 cụm mỗi ngách, tối đa 5 cấp và 32 ngách mỗi cấp.
- Gợi ý: 10 chủ đề mỗi lần, tối đa 40 cho một bộ câu trả lời.
- Kết quả được nhớ tới hết tháng, riêng cho từng nước, từng cấp, từng ngôn ngữ của app. Hỏi lại y như cũ thì lấy từ máy, không tốn lượt AI.
- Trả lời hỏng hoặc đứt giữa chừng thì báo lỗi và **không nhớ** phần dở.

## Chat với AI

Mã: [`assistant.ts`](../../src/core/assistant.ts), [`typing.ts`](../../src/core/typing.ts), [`pieces.ts`](../../src/core/pieces.ts), [`guide.ts`](../../src/core/guide.ts), [`room.ts`](../../src/core/room.ts), [`choice.ts`](../../src/core/choice.ts), [`attach.ts`](../../src/core/attach.ts).

- **Cách dùng app:** mỗi câu hỏi được so với từng mục trong file 1, 2 và 11 của tài liệu này, lấy tối đa 4 mục hợp nhất, cộng lại 14.000 ký tự. Câu không liên quan tới app thì không gửi mục nào. Không có trong hướng dẫn thì AI phải nói là không chắc, không bịa ra nút.
- **Chủ đề nào cũng trả lời:** lời dặn gửi AI (`SYSTEM` trong `assistant.ts`) mở đầu là trợ lý đa năng, không được từ chối hay lái về app khi câu hỏi nằm ngoài app. Các quy tắc về app và việc làm kênh nằm ở cuối, ghi rõ chỉ dùng khi câu hỏi chạm tới.
- **Độ dài câu trả lời** do AI tự chọn. App không dặn ngắn hay dài, chỉ bảo AI làm theo nếu người dùng dặn.
- **Phần của người dùng:** chỉ gửi danh sách tên (tối đa 40 ngách, 40 ý tưởng) khi câu hỏi chạm tới việc làm kênh: có các từ trong `MAKING`, có tên một mục đã lưu, có `@`, hoặc là câu ngắn nối tiếp một câu như vậy. Câu khác thì không gửi gì của người dùng ngoài phần Về bạn. Nội dung chỉ gửi của thứ được nhắc tên, tối đa 3 ngách và 2 ý tưởng. Hỏi về "kịch bản", "mở đầu" mà không nói tên thì lấy bài sửa gần nhất.
- **Nhắc bằng `@`:** mục được nhắc luôn được đọc, tối đa 5 ngách và 4 ý tưởng cho một câu hỏi, tính cả thứ app tự nhận ra từ tên. Tắt quyền đọc thì chỉ gửi đúng các mục được nhắc, không gửi danh sách tên. Xóa chữ `@Tên` khỏi câu thì thôi không gửi.
- **Các câu trước:** tối đa 12 lượt, cộng lại 12.000 ký tự, lấy từ câu gần nhất trở về.
- **Giới hạn:** câu hỏi 8.000 ký tự, câu trả lời 40.000 ký tự, 10 tệp và 12 MB mỗi câu, chữ trong các tệp chữ 200.000 ký tự.
- **Model bị khóa** khi AI đó chưa có key, mọi key của nó đang nghỉ với model đó, hoặc không đọc được loại tệp đang đính kèm. Model từ chối tệp sau khi đã thử thì khóa cho tới khi đổi tệp. Hết giờ nghỉ thì tự mở.
- **Đề xuất đổi:** hai nút, nút đầu là model khác của cùng AI, nút sau là một AI khác đang dùng được. Không có AI khác thì cả hai là model cùng AI.
- **Trả lời lại** giữ các bản cũ, tối đa 4 bản. Quá 4 thì bỏ bản cũ nhất, bản bị dừng giữa chừng thì được thay. Câu hỏi sau dựa vào bản đang hiện. Chọn model khác ở đây chỉ dùng cho lượt đó, Cài đặt không đổi.
- **Sửa câu hỏi cũ** bỏ câu trả lời và mọi câu sau nó, hoàn tác được. Dừng giữa chừng thì giữ phần đã viết.
- **Ba câu hỏi tiếp và tên cuộc trò chuyện** nằm trong cùng lượt gọi với câu trả lời, không gọi AI thêm lần nào. AI chỉ đặt tên khi người dùng chưa tự đổi tên.
- **Tách câu trả lời thành ý tưởng:** có từ 2 mục trở lên trong danh sách hoặc các đề mục thì tách. Không thì lưu cả câu vào ghi chú của một ý tưởng.
- Hỏi ở đây tốn lượt của AI như mọi tính năng khác. Người dùng bấm Gửi thì mới gọi, không có gì tự chạy.

### Tạo ảnh

Mã: [`draw.ts`](../../src/core/draw.ts), phần `paint` trong [`room.ts`](../../src/core/room.ts).

- **Dùng đúng AI đang chọn.** Mỗi AI có một model vẽ riêng (`BRUSH`), đổi model trả lời của cùng AI không đổi model vẽ. Claude không vẽ được nên bị khóa.
- **Báo giá trước khi gửi.** Giá là ước tính cho một ảnh ở cỡ app xin. Vẽ xong thì ghi lại số tiền tấm đó hết khoảng bao nhiêu.
- **Tự bật khi câu mở đầu là lời nhờ vẽ** (`wantsArt`), ví dụ "vẽ cho tôi", "tạo ảnh". Nhận nhầm là người dùng mất tiền, nên câu chỉ nhắc tới ảnh, hoặc nhờ vẽ bảng, biểu đồ, sơ đồ thì không bật.
- **Chỉ gửi lời tả và ảnh gốc.** Không gửi các câu trước, ngách, ý tưởng hay phần Về bạn.
- **Nhắn tiếp là sửa:** ảnh vừa vẽ thay mọi tệp đang gửi kèm và thành ảnh gốc của câu sau. Vẽ lại thì dùng đúng ảnh gốc của lần trước.
- **Đề xuất đổi** lúc tạo ảnh: mỗi AI một nút, ChatGPT đứng trước vì key Gemini miễn phí không vẽ được. Không còn AI nào thì mời thêm key ChatGPT.
- Bấm **Dừng** thì app bỏ kết quả, nhưng hãng có thể vẫn tính tiền tấm đang vẽ.

## Sao lưu

Mã: [`src/core/backup.ts`](../../src/core/backup.ts).

- Chỉ gồm nội dung người dùng làm ra. Không có key, không có số YouTube.
- Khôi phục là **thay toàn bộ**, làm trọn vẹn hoặc không làm gì. Trước khi thay phải lưu được bản dự phòng, không lưu được thì không khôi phục.
- App trống thì không tự lưu, để không đẩy mất các bản cũ còn dữ liệu.
- Trong thư mục người dùng chọn, app chỉ xóa file đúng tên `TimNgach-YYYY-MM-DD.json`, và luôn giữ 5 bản mới nhất.
- File có thể bị sửa tay: phần nào sai thì bỏ phần đó, file lạ thì từ chối.

## Đồng ý điều khoản

Mã: [`src/core/terms.ts`](../../src/core/terms.ts), [`src/ui/Welcome.tsx`](../../src/ui/Welcome.tsx), câu chữ ở [`src/ui/Privacy.tsx`](../../src/ui/Privacy.tsx).

- Chưa đồng ý thì app chỉ hiện màn hình chào. Danh sách chờ và việc hằng ngày cũng không chạy, kể cả khi app mở cùng Windows; lúc đó cửa sổ hiện ra để hỏi.
- App nhớ **số bản** của điều khoản đã đồng ý (`TERMS`). Tăng số này thì mọi người được hỏi lại một lần.
- **Phải tăng `TERMS`** khi app bắt đầu gửi thêm thứ gì ra ngoài, gửi tới một nơi mới, hoặc khi chính sách YouTube đòi người dùng đồng ý điều mới. Sửa câu chữ cho dễ hiểu thì không tăng.
- Đồng ý tính theo máy, không theo bản sao lưu.

## File ngách để gửi

Mã: [`src/core/gift.ts`](../../src/core/gift.ts), [`src/ui/Gift.tsx`](../../src/ui/Gift.tsx).

| Luôn có | Người gửi chọn | Không bao giờ có |
|---|---|---|
| Tên ngách, nhãn, mẫu trọng số, lần quét đã lưu (từ khóa và lựa chọn, không có kết quả) | Ghi chú (gồm cả phần Ý tưởng ghi trước đây), điểm tự chấm, ý tưởng (tên, ghi chú, mã video tham khảo), mã kênh và video mẫu, tên người gửi | API key; số, tiêu đề lấy từ YouTube; view mục tiêu và RPM; góp ý của AI; mốc báo; bài đang viết; link và ngày đăng |

- Mở file là **thêm một ngách mới**, trạng thái Đang xem, tắt tự quét. Không gộp, không đè. Hoàn tác được.
- Dữ liệu mẫu có mã video giả nên không đưa mã vào file.
- File từ người khác là dữ liệu lạ: phần nào sai thì bỏ phần đó, quá 50 MB thì từ chối.

## Bản báo lỗi

Mã: [`src/core/report.ts`](../../src/core/report.ts), [`src/ui/Report.tsx`](../../src/ui/Report.tsx).

- App giữ 8 lỗi gần nhất **trong bộ nhớ**, tắt app là hết. Người dùng nhập sai (`AppError` mã `input`) thì không ghi.
- Bản báo có thể được dán ở nơi công khai, nên `mask` che tên tài khoản Windows trong đường dẫn, email và chuỗi giống API key. Người dùng đọc được hết trước khi gửi.
- Không kèm tên ngách, từ khóa, ghi chú, hay số liệu. Thêm thứ gì vào bản báo thì phải tự hỏi: dán lên GitHub có sao không?

## Từ điển

| Từ | Nghĩa |
|---|---|
| Ngách | Một chủ đề hẹp để làm kênh |
| Quét | Hỏi YouTube tìm video theo từ khóa, nước, độ dài, khoảng ngày |
| Lượt tìm | Đơn vị Google đếm riêng cho lệnh tìm kiếm |
| Kho | Mọi video, kênh app đã gặp và còn giữ trong 30 ngày |
| Mẫu | Video hoặc kênh được lưu vào một ngách |
| Mốc | Số view hoặc sub người dùng muốn được báo khi đạt |
| Số ẩn | Số chủ kênh không cho xem |
| BKT | Bật kiếm tiền |
| RPM | Tiền nhận được trên mỗi 1.000 view |
| Thẻ | Tags người đăng gắn cho video |
| Kịch bản | Toàn bộ lời nói trong video |
| Dữ liệu mẫu | Số giả để thử app khi chưa có key |
