# 6. AI và các dịch vụ bên ngoài

App gọi thẳng từ máy người dùng tới từng nơi, không qua máy chủ trung gian nào.

- [Danh sách nơi app gọi tới](#danh-sách-nơi-app-gọi-tới)
- [YouTube Data API](#youtube-data-api)
- [Ba AI](#ba-ai)
- [Gửi gì cho AI](#gửi-gì-cho-ai)
- [Gemini lấy kịch bản](#gemini-lấy-kịch-bản)
- [Gemini tạo giọng đọc](#gemini-tạo-giọng-đọc)
- [Google Cloud tạo giọng đọc](#google-cloud-tạo-giọng-đọc)
- [Dịch và ước tính tiền](#dịch-và-ước-tính-tiền)
- [Trình phát YouTube](#trình-phát-youtube)
- [Google Trends, Wikipedia, GitHub](#google-trends-wikipedia-github)
- [Lịch kiểm tra lại](#lịch-kiểm-tra-lại)

Tên model, giá và giới hạn ghi ở đây là của **tháng 12/2026**. Các bên này đổi thường xuyên: trước khi sửa mã, mở trang tài liệu gốc xem lại.

## Danh sách nơi app gọi tới

| Nơi | Địa chỉ | Khi nào | File |
|---|---|---|---|
| YouTube Data API v3 | `www.googleapis.com/youtube/v3` | Quét, soi kênh, bình luận, cập nhật | `youtube.ts` |
| Ảnh YouTube | `i.ytimg.com`, `*.ggpht.com` | Hiện ảnh bìa và ảnh kênh | `cover.ts`, CSP |
| Trình phát YouTube | `www.youtube.com/embed` | Xem video trong app | `player.ts` |
| Google Trends | `trends.google.com/trending/rss` | Dành cho bạn, khi có chọn nước | `trends.ts` |
| Wikidata | `www.wikidata.org/w/api.php` | So nước: tên, lời giải thích và các thứ tiếng có bài | `wiki.ts` |
| Ngân hàng Thế giới | `api.worldbank.org/v2` | So nước, mỗi tháng một lần | `market.ts` |
| Gemini | `generativelanguage.googleapis.com/v1beta` | Khi có key | `gemini.ts` |
| Google Cloud | `texttospeech.googleapis.com/v1` | Đọc bản dịch, khi có key Google Cloud | `cloud.ts` |
| OpenAI | `api.openai.com/v1` | Khi có key | `openai.ts` |
| Anthropic | `api.anthropic.com` | Khi có key | `ai.ts` |
| Wikipedia | `<ngôn ngữ>.wikipedia.org`, `wikimedia.org/api/rest_v1` | Độ bền chủ đề, gợi ý khi gõ từ khóa | `wiki.ts` |
| GitHub | `github.com/staciousvu/tim-ngach/releases` | Kiểm tra bản mới | `main.ts`, `update.ts` |

Mọi lệnh hỏi số liệu dùng mạng của Chromium (`net.fetch`) nên theo proxy của Windows, không gửi cookie, luôn gửi `Accept-Language: en-US` để dữ liệu trả về không đổi theo ngôn ngữ của app.

## YouTube Data API

Các lệnh dùng: `search`, `videos`, `channels`, `playlistItems`, `videoCategories`, `commentThreads`. Mỗi lệnh chờ tối đa 20 giây.

- `videos` và `channels` hỏi 50 mã một lần.
- Ảnh bìa lớn: lấy `maxres`, không có thì `standard`, rồi `high`.
- Lỗi 429 của YouTube dùng chung cho "hết lượt ngày" và "gọi quá nhanh"; app đọc phần mô tả để phân biệt.
- Tài liệu: [tham khảo API](https://developers.google.com/youtube/v3/docs), [cách tính hạn mức](https://developers.google.com/youtube/v3/determine_quota_cost), [chính sách](https://developers.google.com/youtube/terms/developer-policies).

Muốn chạy không cần mạng thì dùng `SampleYouTube` trong `sample.ts`: cùng một bộ hàm (`interface YouTube`), số liệu giả cố định theo từng nước.

## Ba AI

Cả ba được gói thành cùng một dạng hàm `Asker` (khai báo trong `ai.ts`):

```ts
(system, prompt, schema, spent, show?) => Promise<string>   // trả về JSON theo khuôn
```

`spent` nhận số tiền đã tốn, `show` nhận chữ đang viết dở. Nhờ vậy phần Chia nhỏ, Gợi ý, Dịch không cần biết đang dùng AI nào.

| | Gemini | ChatGPT | Claude |
|---|---|---|---|
| File | `gemini.ts` | `openai.ts` | `ai.ts` |
| Model chọn sẵn | `gemini-helium` | `gpt-6.2-sol` | `claude-opus-5-6` |
| Đường gọi | Interactions API, `Api-Revision: 2026-05-20`, trả dần | Responses API, trả dần | Messages API qua SDK chính thức, trả dần |
| Bên kia có lưu lại không | `store: false` | `store: false` | Model này cần lưu dữ liệu 30 ngày phía Anthropic |
| Thử key | Hỏi danh sách model, không tốn lượt | Xem model, không tốn tiền | Không thử được miễn phí nên chỉ kiểm tra dạng key |
| Khi đang bận | Đợi 5 giây, rồi 30 giây | Như Gemini, trừ khi đã viết ra chữ | SDK tự thử lại |
| Im lặng quá lâu | 300 giây thì bỏ | 300 giây thì bỏ | Theo SDK |

**Chọn AI nào:** đúng AI và model trong Cài đặt. `writer()` trong `prefs.ts` trả về AI đã chọn, hoặc `null` khi chưa có key của nó; `chosen()` ở `main.ts` cũng theo đúng quy tắc đó. Không có chỗ nào tự sang AI khác.

**Đề xuất đổi:** `instead()` trong `prefs.ts` chọn ra AI và model nên thử theo loại lỗi (`rest`), chỉ nêu thứ đã có key. Nút bấm là `Swap` trong `src/ui/Swap.tsx`, đặt ngay sau câu báo lỗi. Các trang chỉ giữ câu chữ của lỗi, nên `call` trong `lib.tsx` nhớ câu nào thuộc loại nào (`trouble`).

**Biết model nào đang dùng được:** `Spares.down()` gom các model mà mọi key đều đang nghỉ, `boot` đưa sang giao diện, rồi `locked()` và `offers()` trong `choice.ts` quyết định khóa model nào và đề xuất model nào. Chỉ biết sau khi AI đã từ chối một lần; app không hỏi trước vì ba hãng đều không cho hỏi số lượt còn lại.

### Ảnh và tệp đính kèm

Hàm `Asker` nhận thêm các tệp đã mã hóa base64. Tệp chữ thì app tự đọc rồi đưa vào lời hỏi, nên AI nào cũng nhận được.

| | Gemini | ChatGPT | Claude |
|---|---|---|---|
| Ảnh | `image` | `input_image` | `image`, chỉ JPEG, PNG, GIF, WebP |
| PDF | `document` | `input_file` | `document` |
| Word, Excel, PowerPoint | `document` | `input_file` | Không nhận, app khóa sẵn |
| Mức trần của hãng | 20 MB cho cả lượt hỏi | 50 MB | 10 MB mỗi ảnh, PDF 600 trang |

- App đặt 12 MB cho cả câu hỏi: base64 làm dữ liệu phình thêm một phần ba, 12 MB thành 16 MB, vẫn dưới mức của Gemini.
- Hãng từ chối tệp thì báo lỗi loại `tep`. Lỗi này không làm key phải nghỉ, chỉ khóa model đó với đúng các tệp đang đính kèm.

### Tạo ảnh

Mã: `drawChatgpt` trong `openai.ts`, `drawGemini` trong `gemini.ts`, tên và giá ở `BRUSH` trong `draw.ts`. Đọc từ trang của hai hãng ngày 1/1/2027.

| | ChatGPT | Gemini |
|---|---|---|
| Model | `gpt-image-2.5-flare` | `gemini-nano-banana-3` |
| Đường gọi | `images/generations`, có ảnh gốc thì `images/edits` | `interactions`, `response_format` kiểu `image` |
| App xin | Mức vừa, JPEG, `1536x864`, `1024x1024` hoặc `1024x1536` | Cỡ 1K, JPEG, 16:9, 1:1 hoặc 2:3 |
| Giá ước tính một ảnh | 0,0132 USD, vẽ xong thì tính lại theo số token | 0,0336 USD |
| Mức miễn phí | Không | Không |

- Model vẽ nghỉ riêng với model trả lời: key Gemini chưa bật thanh toán thì chỉ phần tạo ảnh bị khóa, chat vẫn dùng được.
- OpenAI có thể đòi xác minh tài khoản trước khi cho tạo ảnh. Lỗi này thành loại `model`, không khóa phần chat.
- Gemini gửi kèm vài bản nháp trong phần suy nghĩ (`thought`); app chỉ lấy ảnh ở `model_output`.
- Hai hãng không ghi rõ dạng lỗi khi từ chối nội dung hay khi key miễn phí gọi model vẽ. App nhận ra các dạng đã biết, dạng lạ thì báo lỗi chung.
- Không hiện ảnh dần: hãng trả ảnh một lần khi vẽ xong, nên thời gian còn lại được ước theo lần vẽ trước.

### Key dự phòng

`Spares` trong `spare.ts` giữ thứ tự key và nhớ key nào đang nghỉ. Mọi lần hỏi AI đều đi qua `spares.use` hoặc `spares.asker` ở `main.ts`.

Lỗi nào tại chính key thì `AppError` có thêm `rest`, và chỉ những lỗi này mới đổi key:

| `rest` | Nghĩa | Key nghỉ tới |
|---|---|---|
| `phut` | Hỏi quá nhanh | Một phút sau |
| `ngay` | Hết lượt trong ngày | Nửa đêm giờ California |
| `tien` | Hết tiền, chưa bật thanh toán | Một giờ sau |
| `sai` | Bị từ chối | Mười phút sau |
| `model` | Key chưa dùng được model đang chọn | Mười phút sau |

- Mất mạng, máy chủ quá tải, nội dung bị từ chối thì không đổi key, vì key nào cũng gặp đúng lỗi ấy.
- Còn key khác thì không ngồi đợi key đang bận. Key cuối cùng mới đợi 5 rồi 30 giây như trước.
- Nghỉ tính riêng từng model, vì Google đếm lượt theo model.
- Mọi key đều đang nghỉ thì vẫn thử lại hết, key sắp dùng được thử trước. Nhờ vậy vừa nạp tiền là dùng được ngay.
- Chỉ nhớ trong lúc app mở. Mở lại app thì thử từ key chính.
- Lấy kịch bản đang dở mà hết lượt thì key kế lấy tiếp từ chỗ đó.
- Giao diện chỉ nhận bốn ký tự cuối của key.

### Các model chọn được

Tên, mã và giá nằm **một chỗ duy nhất**: `MODELS` trong [`src/core/models.ts`](../../src/core/models.ts). Màn hình chọn model, tiền đã tốn và lời báo lỗi đều đọc từ đó.

| AI | Model | Giá mỗi triệu token gửi, nhận (USD) | Miễn phí |
|---|---|---|---|
| Gemini | `gemini-3.5-flash-lite` | 0,3 và 2,5 | Có |
| | `gemini-helium` (chọn sẵn) | 1,5 và 7,5 | Có |
| | `gemini-4-carbon` | 4 và 20 | Không |
| ChatGPT | `gpt-6-luna` | 0,1 và 0,5 | |
| | `gpt-6.1-terra` | 1 và 5 | |
| | `gpt-6.2-sol` (chọn sẵn) | 2 và 10 | |
| | `gpt-6.3-astra` | 8 và 40 | |
| Claude | `claude-haiku-5-5` | 0,1 và 0,5 | |
| | `claude-sonnet-5-6` | 2 và 10 | |
| | `claude-opus-5-6` (chọn sẵn) | 4 và 20 | |
| | `claude-fable-5-2` | 8 và 40 | |

- Mọi model đều được gọi giống nhau: mức suy nghĩ thấp, trả lời theo khuôn JSON, chữ trả dần.
- Key không dùng được model đã chọn thì báo `noModel`; model không có mức miễn phí mà key chưa bật thanh toán thì báo `needPay`. App không tự đổi sang model khác.
- **Lấy kịch bản từ link** dùng model Gemini đã chọn, qua `linkModel()` trong `prefs.ts`. Đang chọn AI khác thì hàm này trả về `null`, trừ khi giao diện gửi kèm `byHand` vì người dùng đã bấm nhờ Gemini. Tài liệu Google chỉ có ví dụ với `gemini-helium`, nên model khác không đọc được link thì lời báo khuyên thử Helium.
- OpenAI chỉ nhận file video tải lên, không có chỗ gửi link YouTube (đọc tài liệu ngày 1/1/2027).

## Gửi gì cho AI

| Việc | Gửi | Không gửi |
|---|---|---|
| Chia nhỏ ngách | Chủ đề người dùng gõ, các ngách đang mở, tên ngách đã có, tên nước | Số liệu, thẻ, tiêu đề YouTube |
| Chưa biết làm gì, Ghép ngách | Lựa chọn của người dùng, tên nước, tên chủ đề đã có | như trên |
| 10 video để làm | Chủ đề, tên nước, tên các ý tưởng đã có và các video đã gợi ý | như trên |
| Nhờ AI ở Độ bền chủ đề | Tên chủ đề, ngôn ngữ, số của Wikipedia và điểm app đã tính. Gợi ý video thì thêm tên các ý tưởng đã lưu để khỏi trùng | Mọi thứ lấy từ YouTube |
| Nhờ AI ở Dành cho bạn | Câu hỏi hoặc từ cần giải nghĩa, phần Về bạn, từ đang lên của Google Trends kèm tựa tin, tên chủ đề trên Wikipedia, tên nước. Thêm tên ngách và tên ý tưởng nếu được đọc | Tên kênh, tên video, view, sub, mọi thứ lấy từ YouTube |
| Nhờ AI ở Từ khóa | Chủ đề đang nóng của Google Trends và Wikipedia, chủ đề người dùng gõ, từ đã lưu khi nhờ xếp bộ, phần Về bạn, tên nước. Thêm tên ngách nếu được đọc | Từ lấy từ thẻ và tiêu đề video, kết quả quét, mọi thứ lấy từ YouTube |
| Nhờ AI ở So nước | Chủ đề, tên nước, số của Wikipedia, Google Trends và Ngân hàng Thế giới, phần Về bạn. Chọn chủ đề đáng so thì gửi tên các bài đang lên, tên chủ đề đã gợi ý hoặc đã so, thêm tên ngách nếu được đọc | Video, kênh và mọi con số của YouTube. Câu "Kênh mới còn cửa không?" dựa vào YouTube nên không gửi |
| Nhờ AI ở Danh sách chờ | Điều người dùng gõ, các từ khóa trong danh sách hoặc trong nhóm, tên nước và tên ngôn ngữ | Số video tìm được, kết quả quét, mọi thứ lấy từ YouTube |
| Viết kịch bản | Tên video, góc kể, điều muốn nói, giọng, độ dài, tài liệu người dùng dán vào (tối đa 60.000 ký tự), dàn ý, phần cuối của đoạn trước, cách kể của video mẫu | Lời của video mẫu, số liệu, thẻ |
| Dịch bài đã viết | Tên video và các đoạn chưa dịch, khoảng 6.000 ký tự một lượt | như trên |
| Phân tích cách kể | Kịch bản của video, kèm mốc phút (tối đa 200.000 ký tự) | Tên video, tên kênh, số liệu |
| Ý chính | Kịch bản của video, kèm mốc phút (tối đa 200.000 ký tự) | như trên |
| Hỏi AI về kịch bản | Kịch bản như trên, câu hỏi (tối đa 1.000 ký tự) và bốn câu hỏi đáp gần nhất của video đó | như trên |
| Soi kênh: kể cách kênh làm, hỏi đáp | Lời nói của 1 đến 4 video. Khi hỏi gửi thêm câu hỏi (tối đa 1.000 ký tự), bốn câu hỏi đáp gần nhất của kênh đó và phần Về bạn | Tên video, tên kênh, số liệu |
| Soi kênh: rút khuôn, 10 ý tưởng, độ khó | Lời nói của 1 đến 3 video, phần Về bạn. Việc 10 ý tưởng gửi thêm tên các ý tưởng đã lưu | Tên video, tên kênh, số liệu |
| Kênh theo dõi: tóm tắt, bản tin, so hai kênh | Lời nói của 1 đến 5 video, phần Về bạn, tên các ý tưởng đã lưu | Tên video, tên kênh, số liệu |
| Chat với AI | Câu hỏi, các câu trước, phần Về bạn, mục hướng dẫn hợp với câu hỏi, số bản app, tên model, số ngách và ý tưởng đã lưu, đã có key YouTube hay chưa. Nếu được phép đọc và câu hỏi chạm tới việc làm kênh: tên ngách, ý tưởng; ghi chú, điểm tự chấm, bài viết của thứ được nhắc tới. Không được phép đọc thì chỉ gửi mục người dùng nhắc bằng `@`. Ảnh và tệp người dùng đính kèm | Từ khóa và lần quét của ngách, video mẫu, kênh, số liệu, tài liệu dán vào để viết bài |
| Tạo ảnh | Lời tả và ảnh gốc, nếu có | Các câu trước, phần Về bạn, ngách, ý tưởng, số liệu |
| Dịch từ khóa | Từ khóa hoặc tên thể loại, tên ngôn ngữ và nước | như trên |
| Góp ý ngách | Tên ngách, trạng thái, nhãn, ghi chú, ý tưởng, điểm tự chấm. Người dùng xem trước rồi mới gửi | Lần quét, kênh, video, số liệu |
| Dịch kịch bản | Các câu gốc trong kịch bản, tên tiếng cần dịch sang | Tên video, tên kênh, bản dịch các tiếng khác |
| Lấy kịch bản (chỉ Gemini) | Link video và lời dặn | |
| Chia nhân vật | Lời gốc của kịch bản kèm số dòng (tối đa 200.000 ký tự) | Tên video, tên kênh, số liệu |
| Tạo giọng đọc (Gemini hoặc Google Cloud) | Bản dịch của các đoạn cần đọc, tên giọng. Gemini nhận tối đa chừng 2.400 chữ một lượt | như trên |

Chữ của người dùng luôn nằm trong thẻ như `<chu_de>`, `<tra_loi>`, `<kich_ban>`, đã bỏ dấu `<` `>`, và lời dặn nói rõ chữ trong thẻ không phải là yêu cầu. Tên các thẻ và lời dặn có bản tiếng Việt và tiếng Anh, chọn theo ngôn ngữ app bằng `pick`.

Tệp đính kèm là do người dùng tự đưa, app không xem được trong đó có số liệu YouTube hay không. File Excel, PDF xuất từ app thì có, nên [hướng dẫn](02-su-dung.md#chat-với-ai) dặn không đính kèm loại đó.

Bài thử `nội dung gửi AI không chứa từ khóa hay dữ liệu YouTube` canh giữ quy tắc này. Thêm việc mới cho AI thì thêm bài thử tương tự.

## Gemini lấy kịch bản

Mã: `pullNext` trong [`src/core/gemini.ts`](../../src/core/gemini.ts).

1. Gửi link video công khai kèm đúng một câu: `Get the transcript of this video.` Lời dặn hệ thống (`PROMPT`) dài bốn dòng: chép đủ từng chữ, giữ nguyên ngôn ngữ, chia đoạn có mốc phút, không có lời thì trả `[NONE]`.
2. Thử lần lượt bốn kiểu đọc video (`LAYERS`): bản chép có sẵn; tiếng kèm bản chép; chỉ tiếng; cả hình nhưng lấy rất thưa. Kiểu nào Google báo không nhận, hoặc video không có bản chép, thì chuyển sang kiểu sau.
3. Gemini viết thành đoạn văn, mỗi đoạn mở đầu bằng mốc `[M:SS]`. App tách thành câu; giây của từng câu là **ước theo độ dài chữ**.
4. Mốc vô lý (lùi lại, vượt độ dài video) thì bỏ, không đảo thứ tự câu.
5. Kết thúc sớm hơn nhiều so với độ dài video thì ghi lại mới tới đâu, để lần sau hỏi tiếp.

Giới hạn của Google với key miễn phí: tối đa 8 giờ video YouTube mỗi ngày, chỉ video **công khai**. Phần này Google còn đang thử nghiệm, nên hỏng thì nghĩ tới việc họ đã đổi cách gọi trước tiên. Tài liệu: [đọc video với Gemini](https://ai.google.dev/gemini-api/docs/video-understanding).

## Gemini tạo giọng đọc

Mã: `speakGemini` trong [`src/core/gemini.ts`](../../src/core/gemini.ts), danh sách giọng và model trong [`src/core/voice.ts`](../../src/core/voice.ts).

- Gọi `POST /interactions` như các việc khác nhưng **không** gửi `Api-Revision`, theo đúng ví dụ trên trang của Google. Trả về một tệp WAV trọn vẹn, 24 kHz, một kênh.
- Hai model: `gemini-3.8-flash-tts` (chọn sẵn, giá 1 và 18 USD mỗi triệu token) và `gemini-3.8-flash-lite-tts` (1 và 12 USD). Cả hai có mức miễn phí; trang của Google không ghi con số. Trên [diễn đàn của Google](https://discuss.ai.google.dev/t/ai-studio-generate-speech-gemini-tts-11-3/198051) người dùng nói khoảng **10 lượt mỗi ngày cho mỗi model**, 3 lượt mỗi phút. Giới hạn tính theo dự án, không theo key. Flash-Lite không đọc được tiếng Thái và Thụy Điển.
- Chữ gửi đi được đọc nguyên văn. Dấu `<` `>` bị bỏ vì Gemini coi đó là lệnh diễn tả, ghi chú như [Âm nhạc] cũng bỏ.
- Trang giọng đọc của Gemini không ghi giọng nào nam hay nữ. Phần đó lấy từ bảng giọng Chirp 3 HD của Google Cloud, cùng tên.
- **Gộp lượt:** `lots.ts` chọn các đoạn đi chung một lượt. Mỗi lượt tối đa hai giọng, vì Gemini chỉ nhận hai người nói; người thứ ba để lượt sau. Đang phải đợi thì xin ngắn để có tiếng sớm, còn dư tiếng thì xin dài. Đọc theo video thì luôn có sẵn chừng 120 giây phía trước. Chạy giả lập một video 12 phút có bốn nhân vật: 8 lượt, cách cũ là 101 lượt.
- **Cắt ra:** Gemini không trả mốc giờ. App chèn `<long pause>` giữa các đoạn, rồi `cutWav` trong `wav.ts` so dấu câu trong lời với các quãng im trong tiếng để tìm chỗ cắt. Đã thử với giọng có sẵn của Windows; quãng nghỉ giữa hai đoạn mà ngắn cỡ 0,25 giây thì có chỗ cắt lệch nửa giây.
- Tiếng trả về ngắn hơn lời quá nhiều thì coi là bị cụt và báo lỗi, không giữ lại.
- **Xoay nguồn:** `recite.ts` lấy tiếng có sẵn trong `tapes.ts` trước, phần thiếu thì hỏi lần lượt các nguồn qua `Spares.round`. Nguồn nào hết lượt thì được ghi nhớ tới lúc có lại, lần sau đi thẳng tới nguồn kế.
- Vì sao không dùng nơi khác (xem ngày 1/1/2027): các model giọng đọc của OpenAI ngừng ngày 6/1/2027, Claude không có giọng đọc, ElevenLabs cần thêm một key riêng và mức miễn phí chỉ 10.000 ký tự mỗi tháng.
- Tài liệu: [giọng đọc của Gemini](https://ai.google.dev/gemini-api/docs/speech-generation).

## Google Cloud tạo giọng đọc

Mã: [`src/core/cloud.ts`](../../src/core/cloud.ts). Dùng giọng **Chirp 3 HD**, có đủ 30 tên giọng như Gemini nên đổi nguồn vẫn giữ được giọng.

- Gọi `POST /v1/text:synthesize`, mỗi đoạn một lượt, bốn đoạn cùng lúc. Trả về WAV 24 kHz. Một lượt tối đa 5.000 byte nên đoạn dài được chia đôi rồi nối lại.
- Giá: miễn phí 1 triệu ký tự mỗi tháng, sau đó 30 USD mỗi triệu. Dấu cách cũng tính. Phải bật thanh toán. `Meter` đếm trước khi gửi và dừng ở 950.000.
- **Chưa chắc:** trang của Google không nói rõ API key thường có dùng được cho dịch vụ này không. Vì vậy `checkCloud` đọc thử một chữ lúc lưu key và báo ngay nếu bị từ chối.
- Tài liệu: [giá](https://cloud.google.com/text-to-speech/pricing), [giọng Chirp 3 HD](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd).

## Dịch và ước tính tiền

- `translateNext` trong `ai.ts`: chia các câu chưa dịch thành phần 3.000 ký tự (Claude) hoặc 8.000 ký tự (Gemini, ChatGPT), gửi ba phần cùng lúc, xong phần nào lưu phần đó.
- Hỏng một phần thì giữ phần kia và báo tiền đã tốn.
- `guessUsd` trong `script.ts` ước tính trước, tính dư một chút; chữ Hán, Nhật, Hàn tính nhiều hơn chữ Latinh.

## Trình phát YouTube

- Dùng khung nhúng chính thức. App gửi `Referer: https://vn.timngach.app/` theo dạng YouTube yêu cầu với app máy tính; thiếu nó thì trình phát báo lỗi 153.
- App nghe giờ, trạng thái, tốc độ xem và việc tắt tiếng; gửi lệnh phát, dừng, tua, tắt và bật tiếng bằng `postMessage`.
- `Pacer` trong [`src/core/sync.ts`](../../src/core/sync.ts) giữ giọng AI đi cùng video. Nó chỉ nhận giờ và gọi lệnh qua `Band`, không đụng màn hình hay âm thanh, nên `tests/sync.test.ts` chạy thử được bằng đồng hồ giả.
- YouTube nhớ việc tắt tiếng cho video mở sau, nên khung bị gỡ lúc đang tắt tiếng thì khung sau bật lại (`muffled` trong `Player.tsx`).
- Không đặt gì đè lên trình phát. Hộp chọn giọng mở ra thì trình phát được giấu đi cho tới khi đóng hộp (`veil` trong `Cover.tsx`).
- App bảo dừng mà trình phát còn báo đang chạy thì `hushedUntil` trong `player.ts` phân biệt: video tự chạy thì bảo dừng lần nữa, người xem bấm phát thì cho chạy; giọng AI đọc tiếp nếu đang đọc theo video, còn không thì tắt.
- 15 giây chưa tải được thì báo lỗi. Cửa sổ bị ẩn hoặc khung kịch bản mở rộng che mất trình phát thì app cho dừng.
- Lỗi 101 và 150: chủ kênh không cho phát ngoài YouTube. Không có cách vượt qua, chỉ mở ở trình duyệt.

## Google Trends, Wikipedia, GitHub

- **Google Trends:** đọc nguồn RSS công khai theo nước, nhớ 1 giờ trong bộ nhớ. Không có API chính thức, nên đây là nơi dễ hỏng nhất nếu Google đổi trang.
- **Wikipedia:** gọi lần lượt từng lệnh. Bị báo quá nhanh thì đợi đúng số giây họ yêu cầu, tối đa 90 giây, thử lại 2 lần. Gửi tên app chung chung trong `User-Agent`, không có email. Số được nhớ tới hết tháng, số từng ngày chỉ nhớ tới khi đóng app. Mỗi lệnh chừng 0,7 giây, nên 12 nhánh mất khoảng 10 giây, mọi ngôn ngữ khoảng 25 giây.
- **Wikipedia, gợi ý khi gõ:** dùng lệnh `rest.php/v1/search/title`, là lệnh Wikipedia làm ra cho ô tìm gợi ý. Ngừng gõ 0,18 giây mới hỏi, gửi chữ đang gõ và không gửi gì khác. Phần này không xếp hàng chung với Độ bền chủ đề; bị báo quá nhanh thì thôi hỏi cho tới hết số giây họ yêu cầu.
- **GitHub:** electron-updater đọc `latest.yml` ở trang phát hành mới nhất, tải file cài, đối chiếu mã SHA-512 rồi mới cho cài.

## Lịch kiểm tra lại

Vài tháng một lần, hoặc khi có người báo hỏng:

- [ ] Ba model còn dùng được không, giá có đổi không. Hai model vẽ ảnh trong `BRUSH` cũng vậy.
- [ ] Google có đổi `Api-Revision` hay cách gửi link YouTube không.
- [ ] Mức miễn phí của Gemini còn đúng như câu chữ trong Cài đặt không.
- [ ] Ba AI có đổi loại tệp hay cỡ tệp nhận được không (`takes`, `MAX_BYTES` trong `attach.ts`).
- [ ] Chính sách YouTube có đổi về chỉ số tự tạo và hạn 30 ngày không.
- [ ] Các link hướng dẫn lấy key trong Cài đặt và [file 1](01-cai-dat-va-key.md) còn mở đúng trang không.
