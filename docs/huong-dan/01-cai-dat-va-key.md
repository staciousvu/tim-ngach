# 1. Cài app, thêm key và trang Cài đặt

Dành cho người dùng app. Không cần biết lập trình.

- [Cài app](#cài-app)
- [Lần mở đầu tiên](#lần-mở-đầu-tiên)
- [Lấy key YouTube](#lấy-key-youtube)
- [Lấy key AI](#lấy-key-ai)
- [Trang Cài đặt, từng nhóm](#trang-cài-đặt-từng-nhóm)
- [Sao lưu và khôi phục](#sao-lưu-và-khôi-phục)
- [Cập nhật app](#cập-nhật-app)
- [Về lại bản cũ, gỡ app, chuyển máy](#về-lại-bản-cũ-gỡ-app-chuyển-máy)

## Cài app

1. Mở [trang phát hành trên GitHub](https://github.com/staciousvu/tim-ngach/releases/latest).
2. Tải file `CreatorManager-Setup-<số bản>.exe`.
3. Mở file vừa tải. Windows có thể hiện khung xanh "Windows protected your PC" vì bộ cài chưa có chữ ký số trả tiền. Bấm **More info**, rồi **Run anyway**.
4. Chọn thư mục cài, bấm Install. Nếu cài vào `C:\Program Files`, Windows sẽ hỏi quyền: bấm **Yes**.

App chỉ chạy trên Windows. Cài đè lên bản cũ thì dữ liệu còn nguyên, vì dữ liệu nằm ở thư mục riêng `%APPDATA%\TimNgach`, không nằm trong thư mục cài.

## Lần mở đầu tiên

App đi cùng bạn qua bốn bước, khoảng 5 phút nếu làm đủ. Bước 2 và 3 bỏ qua được, sau này thêm trong Cài đặt.

1. **Chào mừng.** Chọn tiếng Việt hoặc English, đọc điều khoản và những gì app gửi ra ngoài, rồi bấm **Đồng ý và tiếp tục**. Bấm **Không đồng ý, thoát** thì app đóng lại. Chưa đồng ý thì app không hỏi YouTube gì cả.
2. **Key YouTube.** Có từng bước lấy key kèm link. Chưa muốn lấy thì bấm **Để sau, xem bằng dữ liệu mẫu**.
3. **Thêm AI.** Chọn Gemini, ChatGPT hoặc Claude rồi dán key. Không có AI thì app vẫn tìm ngách bình thường.
4. **Bắt đầu.** Chọn một trong bốn lối vào: chưa biết làm gì, đã có từ khóa, xem đang có gì hot, hoặc hỏi AI.

Lần sau mở app thì vào thẳng bên trong. Tắt app giữa chừng thì lần sau làm tiếp từ bước 2. Ai đã dùng app từ bản cũ chỉ thấy một trang điều khoản, đồng ý một lần là vào, dữ liệu còn nguyên.

Nên biết thêm:

- Chưa có key YouTube, app chạy bằng **dữ liệu mẫu**. Đầu trang có dòng "Dữ liệu mẫu. Kênh, video và số liệu đều là giả." Bạn bấm thử mọi nút được, không tốn gì.
- Ở bước 4 có công tắc **Cập nhật mỗi ngày, kể cả khi đóng cửa sổ**. Bật thì app khởi động cùng Windows và khi đóng cửa sổ sẽ thu về khay hệ thống (góc phải thanh tác vụ). Để tắt thì app vẫn cập nhật mỗi ngày một lần, nhưng chỉ lúc bạn mở app. Đổi lại được trong Cài đặt.
- Ngách, từ khóa lưu trong lúc dùng dữ liệu mẫu **không chuyển sang** phần dữ liệu thật. Thêm key xong là một kho mới, trống. Xóa key thì kho mẫu hiện lại.

## Lấy key YouTube

Miễn phí. Làm một lần, mất khoảng 5 phút. Trong app: **Cài đặt**, nhóm **API key**, mục YouTube cũng có các bước này kèm link bấm được.

1. Mở [trang tạo dự án của Google Cloud](https://console.cloud.google.com/projectcreate), đăng nhập, đặt tên tùy ý, bấm Create.
2. Mở [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), nhìn góc trên xem đã chọn đúng dự án vừa tạo chưa, rồi bấm **Enable**.
3. Mở [Credentials](https://console.cloud.google.com/apis/credentials), bấm **Create credentials**, chọn **API key**. Sao chép key.
4. Nên làm thêm: bấm vào key, phần **API restrictions**, chọn chỉ dùng cho **YouTube Data API v3**. Lỡ lộ key thì người khác cũng không dùng được vào việc khác.
5. Quay lại app, dán key, bấm **Lưu key**. App gọi thử một lệnh nhẹ; key sai hoặc chưa bật API thì app nói rõ.

Key được mã hóa bằng tài khoản Windows của bạn và chỉ nằm trên máy này. Không gửi key cho ai, không dán vào ghi chú, không đưa vào file sao lưu.

### Hạn mức của key

Mỗi key được Google cho một số lượt mỗi ngày, tính cho cả dự án. Hết lượt thì YouTube từ chối tới **nửa đêm giờ California, khoảng 14 đến 15 giờ chiều giờ Việt Nam**. App không tự đặt giới hạn nào; mọi lời báo "hết hạn mức" đều do YouTube trả về. Việc nào tốn lượt xem ở [bảng tốn lượt](03-nghiep-vu.md#việc-nào-tốn-lượt-của-youtube).

## Lấy key AI

Không bắt buộc. Có ít nhất một key AI thì dùng được: gợi ý chủ đề, gợi ý 10 video, viết kịch bản, chia nhỏ ngách, dịch, góp ý. Riêng **tự lấy kịch bản video** luôn cần key Gemini, vì hai AI kia không nhận link YouTube.

| | Gemini | ChatGPT | Claude |
|---|---|---|---|
| Tiền | Có mức miễn phí | Nạp trước, ít nhất 5 USD | Tính theo lượt dùng |
| Lấy key ở | [Google AI Studio](https://aistudio.google.com/api-keys) | [OpenAI, trang API keys](https://platform.openai.com/settings/organization/api-keys) | [Claude Console](https://platform.claude.com/settings/keys) |
| Tự lấy kịch bản | Được | Không | Không |
| Lưu ý | Mức miễn phí: tối đa 8 giờ video YouTube mỗi ngày; Google có thể dùng nội dung gửi lên để cải thiện sản phẩm | Gói ChatGPT Plus **không** gồm tiền dùng API | Dữ liệu được lưu 30 ngày phía Anthropic |

Các bước:

- **Gemini:** mở AI Studio, đồng ý điều khoản, bấm **Create API key**, chọn tạo dự án mới nếu được hỏi. Key này khác key YouTube.
- **ChatGPT:** vào trang [Billing](https://platform.openai.com/settings/organization/billing/overview) nạp tiền trước, rồi vào trang API keys bấm **Create new secret key**. Trang đó chỉ hiện key một lần, nên sao chép ngay.
- **Claude:** đăng nhập Claude Console, nạp tiền, tạo key.

Ở nhóm API key có ô **AI dùng trong app** để chọn AI làm việc. Chọn AI và model nào thì **mọi tính năng gọi đúng cái đó**. App không tự sang AI hay model khác:

- AI đã chọn mà chưa có key thì app báo thiếu key, và nêu AI bạn đã có key để bạn chọn.
- Model đang chọn hết lượt, hết tiền hoặc chưa dùng được thì cạnh lời báo lỗi có nút **Đổi sang …**. Bấm thì Cài đặt đổi theo và app làm lại việc vừa hỏng. Không bấm thì không có gì đổi.
- **ChatGPT và Claude không nhận link YouTube.** Chọn một trong hai thì app không tự lấy kịch bản. Bạn dán kịch bản vào, hoặc bấm **Lấy bằng Gemini …** trong hộp Kịch bản để nhờ riêng lần đó.

### Thêm key dự phòng

Mỗi AI thêm được nhiều key. Vào **Cài đặt**, nhóm **API key**, mở ô của AI đó, dán key vào phần **Thêm key dự phòng**. Key YouTube không có phần này, vì YouTube cấm dùng nhiều dự án để có thêm hạn mức.

- App dùng key chính trước. Key đó hết lượt, hết tiền hoặc bị từ chối thì app chuyển ngay sang key kế tiếp trong cùng lần bấm, rồi báo cho bạn. Key chính dùng lại được thì app quay về key chính.
- Danh sách ghi bốn ký tự cuối của từng key và tình trạng: **Đang dùng**, **Chờ sẵn**, hết lượt tới mấy giờ, hết tiền hay bị từ chối.
- Xóa key chính thì key dự phòng đầu tiên lên thay.
- **Với Gemini:** Google tính giới hạn theo dự án, không theo key, nên key cùng một dự án hết lượt cùng lúc. Điều khoản của Google cũng [không cho tìm cách lách giới hạn](https://developers.google.com/terms), và họ có quyền khóa key nếu cho là vi phạm. Cách đúng luật là dùng key dự phòng của một dự án có bật thanh toán: hết phần miễn phí thì mới sang key trả tiền.
- **Với ChatGPT, Claude:** các key cùng tài khoản thường dùng chung tiền, nên hết tiền thì hết cùng lúc.

### Key Google Cloud cho giọng đọc

Không bắt buộc. Chỉ dùng để đọc bản dịch thành tiếng, khi Gemini hết lượt miễn phí trong ngày. Miễn phí 1 triệu chữ mỗi tháng, chừng 80 video dài 12 phút. Trong app: **Cài đặt**, nhóm **API key**, mục **Giọng đọc**, có từng bước kèm link.

1. Mở Google Cloud, tạo **một dự án mới chỉ để đọc**. Đừng dùng chung dự án với key Gemini: bật thanh toán cho dự án đó thì Gemini cũng hết miễn phí.
2. Nối dự án với một tài khoản thanh toán. Google đòi bước này kể cả khi bạn chỉ dùng phần miễn phí, và thường hỏi thẻ.
3. Bật **Cloud Text-to-Speech API** cho dự án đó.
4. Tạo API key, giới hạn key cho Cloud Text-to-Speech API, dán vào app. App đọc thử một chữ ngay lúc lưu, không được thì nói rõ vì sao.

Quá 1 triệu chữ thì Google **tính tiền**, 30 USD cho mỗi triệu chữ tiếp theo. App đếm số chữ đã gửi và tự dừng ở 950.000, nhưng không biết phần bạn dùng key này ở nơi khác. Muốn chắc hơn thì đặt ngân sách và cảnh báo trong trang thanh toán của Google Cloud.

### Chọn model

Ngay dưới ô chọn AI là mục **Model của …**. Bấm vào để mở danh sách, chọn một dòng là xong. Mỗi AI nhớ model riêng.

| AI | Rẻ, nhanh | Nên dùng (chọn sẵn) | Kỹ nhất |
|---|---|---|---|
| Gemini | 3.5 Flash-Lite, có mức miễn phí | **Helium**, có mức miễn phí | Carbon, phải bật thanh toán |
| ChatGPT | GPT-6 Luna, GPT-6.1 Terra | **GPT-6.2 Sol** | GPT-6.3 Astra |
| Claude | Haiku 5.5, Sonnet 5.6 | **Opus 5.6** | Fable 5.2 |

- Giá ghi ở từng dòng, tính bằng USD cho mỗi triệu token. Token là mẩu chữ AI dùng để đếm; một kịch bản 10 phút chỉ vài nghìn token, nên với model chọn sẵn tốn vài xu.
- Mới dùng thì để nguyên. Muốn tiết kiệm khi gợi ý, dịch thì chọn model rẻ; muốn kịch bản chau chuốt hơn thì chọn model kỹ nhất.
- Key chưa dùng được model đã chọn thì app nói rõ và mời chọn model khác, không tự đổi.
- **Lấy kịch bản từ link YouTube dùng đúng model Gemini bạn chọn.** Các ví dụ của Google đều dùng Gemini Helium và không nói rõ model khác có nhận link không. Model khác không đọc được thì app nói rõ và khuyên thử Helium.

## Trang Cài đặt, từng nhóm

Bên trái là danh sách nhóm, bên phải là nội dung. Mọi lựa chọn được lưu ngay, không có nút Lưu chung.

### Chung

| Mục | Ý nghĩa |
|---|---|
| Trang hiện ra đầu tiên | Trang nào mở ra khi bật app. Ban đầu là Dành cho bạn |
| Khởi động cùng Windows và chạy nền | Bật thì đóng cửa sổ là app thu về khay hệ thống. Muốn tắt hẳn: bấm chuột phải biểu tượng ở khay, chọn Thoát |
| Màu nền | Theo Windows, Sáng, Tối |
| Ngôn ngữ (Language) | Tiếng Việt hoặc English. Cả app đổi ngay, riêng ô chọn ngày đổi ở lần mở app sau |
| Phông chữ | Chữ của cả app. Ban đầu là SF Pro Display, máy chưa có thì app dùng Segoe UI của Windows và đề xuất cài một lần: bấm **Tải phông** để tải thẳng file từ Apple, giải nén bằng 7-Zip, cài các file SF-Pro-Display rồi bấm **Mở lại app**. Bỏ qua thì vẫn cài sau được bằng nút **Cài SF Pro Display** ngay dưới dòng này. Ô chọn có các phông quen dùng; bấm **Phông khác** để tìm trong mọi phông của máy, bấm phông nào là đổi ngay. Chỉ hiện phông có đủ dấu tiếng Việt |
| Cỡ chữ | Từ 12 tới 18, ban đầu là 14. Nút và khoảng cách to nhỏ theo chữ. Chọn cỡ lớn khi cửa sổ đang nhỏ thì cửa sổ tự rộng ra. Đã đổi phông hay cỡ thì có nút **Về phông và cỡ chữ mặc định** |
| Hiệu ứng chuyển động | Tắt thì mọi thứ hiện ra ngay. Khi Windows tắt hiệu ứng thì app cũng tắt theo |
| Mèo hỗ trợ ở góc màn hình | Tắt thì mèo biến mất khỏi mọi trang. Xem [Mèo hỗ trợ](02-su-dung.md#mèo-hỗ-trợ) |
| Mèo lâu lâu nói vui | Mèo nói một câu ngắn theo việc bạn vừa làm, hỏi thăm khi bạn đi vắng. Hai câu cách nhau ít nhất 4 phút |
| Mục hiện trong menu | Bỏ chọn trang không dùng. Dữ liệu trang đó vẫn còn. Trang hiện ra đầu tiên và Cài đặt không ẩn được |
| Hiện đồng hồ trên thanh tiêu đề | Tắt thì đồng hồ biến mất khỏi thanh trên cùng |
| Hiện chuỗi ngày làm kênh | Chuỗi ngày và các chấm trong tuần ở thẻ Tuần này của trang Dành cho bạn. Xem [Ba việc mỗi ngày, mục tiêu tuần và chuỗi ngày](02-su-dung.md#ba-việc-mỗi-ngày-mục-tiêu-tuần-và-chuỗi-ngày) |
| Múi giờ, Kiểu giờ | Giờ nơi nào hiện trên thanh tiêu đề, kiểu 24 giờ hay 12 giờ |
| Cảnh nền | Nền động của cả app, ban đầu là Tắt. Đưa chuột vào từng ô để xem thử. Xem [Đồng hồ và nền động](02-su-dung.md#đồng-hồ-và-nền-động) |
| Dày hay thưa | Nền động có nhiều hay ít hạt: Ít, Vừa, Nhiều |

### Về bạn

Nói một lần cho AI biết bạn là ai, khỏi phải kể lại mỗi lần hỏi. Phần này chỉ dùng cho trang [Chat với AI](02-su-dung.md#chat-với-ai), được gửi kèm mỗi câu hỏi tới AI bạn đang chọn.

| Mục | Ý nghĩa |
|---|---|
| AI gọi bạn là | Ví dụ: Minh, anh Minh. Để trống cũng được |
| Về bạn và kênh của bạn | Bạn làm kênh gì, cho ai xem, đang ở bước nào |
| Dặn thêm | Cách xưng hô, giọng văn, điều nên tránh. Câu trả lời dài hay ngắn thì AI tự chọn theo câu hỏi; muốn lúc nào cũng ngắn thì ghi ở đây, muốn cho một câu thôi thì ghi ngay trong câu hỏi. Bấm **Câu dặn có sẵn** ở dưới ô để khỏi phải gõ |
| Đọc ngách, ý tưởng và bài viết của tôi | Bật thì hỏi được kiểu "góp ý bài tôi đang viết". Tắt thì AI chỉ đọc mục bạn nhắc bằng `@`. Chỉ gửi những gì bạn tự ghi, không gửi số liệu YouTube |

Gõ xong là được lưu. **Xóa phần Về bạn** đưa mọi ô về trống. Không nên ghi mật khẩu, số thẻ hay giấy tờ vào đây.

### Tìm kiếm

- **Mặc định khi quét:** nước, khoảng ngày, độ dài, cách ưu tiên mà Tìm ngách và Danh sách chờ mở ra sẵn. Ban đầu: Mỹ, 30 ngày, cả hai độ dài, Nhiều view.
- **Thế nào là kênh mới, nhỏ:** sub đến, view của video từ, kênh tạo trong mấy tháng. Ban đầu: 10.000 sub, 50.000 view, 12 tháng. Để trống ô sub hoặc view thì không giới hạn. Mốc này dùng cho nút "Kênh mới, nhỏ, view cao", nút "Kênh mới, ít sub" và phần Kênh mới nhiều view ở Dành cho bạn.

### Thông báo

- Năm công tắc: video hoặc kênh chạm mốc bạn đặt; kênh theo dõi có video chạm mốc; ngách tự quét có video mới; chủ đề theo dõi đổi chiều; danh sách chờ quét xong. Tắt báo thì nhãn **Mới** và con số trong menu vẫn còn.
- **Gửi thử một thông báo:** nếu không thấy, mở Cài đặt của Windows, vào Hệ thống, Thông báo, bật cho Creator Manager.
- **Giờ yên tĩnh:** thông báo tới trong khung giờ này được giữ lại, hết giờ mới hiện. Khung giờ vắt qua nửa đêm được (ví dụ 22 giờ đến 7 giờ).

### API key

Thêm, xóa key, thêm key dự phòng, chọn AI và model, như các phần ở trên. Mục **Giọng đọc** có key Google Cloud, số chữ đã đọc trong tháng, và **Tiếng đã đọc** đang giữ trên máy (nhiều nhất 1 GB, bấm **Xóa hết** để dọn).

### Dữ liệu

**Nơi lưu file tải về:** bấm **Chọn thư mục** rồi chọn ổ đĩa hoặc thư mục.

| | Chưa chọn | Đã chọn |
|---|---|---|
| Ảnh bìa | Vào `Ảnh\Creator Manager` | Vào thẳng chỗ đã chọn |
| Excel, PDF | Hộp lưu mở ở Tài liệu | Hộp lưu mở ở chỗ đã chọn, bạn vẫn đổi tên và chỗ được |

- Chọn cả ổ đĩa, ví dụ `D:\`, thì app tạo và dùng `D:\Creator Manager`.
- App thử ghi ngay lúc chọn. Chỗ nào không ghi được thì app báo và giữ chỗ cũ.
- Đổi chỗ không chuyển các file đã tải trước đó. **Về mặc định ban đầu** để quay lại như cũ.

Sao lưu và khôi phục có thư mục riêng, xem [phần dưới](#sao-lưu-và-khôi-phục).

### Chấm điểm tự động

Đang khóa. Mục này giải thích vì sao và cách xin Google cho phép. Lý do đầy đủ ở [Nghiệp vụ](03-nghiep-vu.md#vì-sao-phần-chấm-điểm-tự-động-bị-khóa).

### Giới thiệu

Số bản, nút Kiểm tra bản mới, công tắc **Tự kiểm tra và tải bản mới**, mục **Liên hệ** có nút [Báo lỗi](02-su-dung.md#báo-lỗi-hoặc-góp-ý), phần quyền riêng tư và mục **App gửi gì ra ngoài**.

## Sao lưu và khôi phục

Mọi thứ bạn làm ra chỉ nằm trên máy này. Hỏng ổ đĩa là mất, nên bật tự lưu.

1. Cài đặt, nhóm **Dữ liệu**, mục **Thư mục tự lưu**, bấm **Chọn thư mục**. Chọn thư mục trong OneDrive thì có luôn một bản ngoài máy.
2. App lưu một bản mỗi tuần, tên `TimNgach-YYYY-MM-DD.json`, giữ 5 bản mới nhất.
3. Muốn lưu ngay: bấm **Lưu một bản ngay**. Chưa chọn thư mục tự lưu thì app hỏi chỗ để lưu file.

| Có trong file | Không có trong file |
|---|---|
| Ngách, điểm tự chấm, ghi chú, mẫu, mốc báo | API key |
| Từ khóa đã lưu, ý tưởng, kênh theo dõi | Số liệu YouTube (app tự lấy lại) |
| Kịch bản và bản dịch, bài bạn đang viết, phân tích cách kể | Vị trí cửa sổ, chế độ chạy nền, thư mục sao lưu, nơi lưu file tải về |
| Danh sách chờ còn dở, bộ lọc đã lưu | Nhãn Mới của các video cũ |
| Lựa chọn trong Cài đặt (gồm phần Về bạn), bản dịch thể loại, file CSV đã nhập | Dấu Đã xem, danh sách Tìm gần đây |
| Các cuộc trò chuyện với AI | Ảnh và tệp đính kèm trong trò chuyện, chỉ còn tên |

File không đặt mật khẩu: ai mở được thư mục thì đọc được ghi chú và các cuộc trò chuyện của bạn.

**Khôi phục:** bấm **Khôi phục từ file**, xem trong file có gì, rồi xác nhận. Nội dung trong file **thay toàn bộ** ngách, từ khóa, ý tưởng, cuộc trò chuyện đang có, không gộp. File lưu từ bản chưa có Chat với AI thì các cuộc trò chuyện đang có được giữ nguyên. Trước khi thay, app giữ lại một bản của dữ liệu hiện tại, nên có nút **Quay về trước lần khôi phục**.

## Cập nhật app

- App hỏi GitHub vài giờ một lần (6 giờ), tự tải bản mới ở phía sau, rồi hiện nút **Cập nhật lên bản …** ở cuối menu trái.
- App chỉ đóng để cài khi bạn bấm nút đó rồi chọn **Cập nhật ngay**. Nó đóng, cài, tự mở lại, khoảng nửa phút. Windows hỏi quyền thì bấm Có (Yes).
- Không thấy nút: vào Cài đặt, Giới thiệu, bấm **Kiểm tra bản mới**. Vẫn không được thì tải file cài từ trang phát hành rồi cài đè.

## Về lại bản cũ, gỡ app, chuyển máy

**Về bản cũ.** Sao lưu ra một file trước. Tắt công tắc tự kiểm tra bản mới, tải file cài của bản cũ ở [trang phát hành](https://github.com/staciousvu/tim-ngach/releases), cài đè. App được viết để bản cũ vẫn mở được dữ liệu của bản mới; tính năng chưa có ở bản cũ thì chỉ không hiện ra.

**Gỡ app.** Gỡ trong Cài đặt của Windows như app thường. Dữ liệu **vẫn còn** ở `%APPDATA%\TimNgach`, cài lại là thấy. Muốn xóa sạch thì xóa thêm thư mục đó.

**Chuyển sang máy khác.** Máy cũ: Lưu một bản ngay, chép file `.json`. Máy mới: cài app, thêm lại key YouTube **trước**, rồi Khôi phục từ file. Key phải nhập lại vì được mã hóa riêng cho từng máy.
