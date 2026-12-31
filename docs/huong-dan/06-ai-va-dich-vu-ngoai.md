# 6. AI và các dịch vụ bên ngoài

App gọi thẳng từ máy người dùng tới từng nơi, không qua máy chủ trung gian nào.

- [Danh sách nơi app gọi tới](#danh-sách-nơi-app-gọi-tới)
- [YouTube Data API](#youtube-data-api)
- [Ba AI](#ba-ai)
- [Gửi gì cho AI](#gửi-gì-cho-ai)
- [Gemini lấy kịch bản](#gemini-lấy-kịch-bản)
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
| Gemini | `generativelanguage.googleapis.com/v1beta` | Khi có key | `gemini.ts` |
| OpenAI | `api.openai.com/v1` | Khi có key | `openai.ts` |
| Anthropic | `api.anthropic.com` | Khi có key | `ai.ts` |
| Wikipedia | `<ngôn ngữ>.wikipedia.org`, `wikimedia.org/api/rest_v1` | Độ bền chủ đề | `wiki.ts` |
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
| Model | `gemini-helium` | `gpt-6.2-sol` | `claude-opus-5-6` |
| Hằng số cần sửa khi đổi | `GEMINI_MODEL` | `GPT_MODEL`, `PRICE` | `AI_MODEL`, `PRICE` |
| Giá mỗi triệu token gửi, nhận | Có mức miễn phí | 2 USD, 10 USD | 4 USD, 20 USD |
| Đường gọi | Interactions API, `Api-Revision: 2026-05-20`, trả dần | Responses API, trả dần | Messages API qua SDK chính thức, trả dần |
| Bên kia có lưu lại không | `store: false` | `store: false` | Model này cần lưu dữ liệu 30 ngày phía Anthropic |
| Thử key | Hỏi danh sách model, không tốn lượt | Xem model, không tốn tiền | Không thử được miễn phí nên chỉ kiểm tra dạng key |
| Khi đang bận | Đợi 5 giây, rồi 30 giây | Như Gemini, trừ khi đã viết ra chữ | SDK tự thử lại |
| Im lặng quá lâu | 300 giây thì bỏ | 300 giây thì bỏ | Theo SDK |

**Chọn AI nào:** `writer()` trong `prefs.ts` lấy AI đã chọn; chưa có key thì lấy AI đầu tiên có key theo thứ tự Gemini, ChatGPT, Claude.

**Giá nằm ở hai chỗ:** hằng `PRICE` trong mã để tính tiền đã tốn, và câu chữ trong `Settings.tsx` (kèm bản tiếng Anh trong `en.ts`). Đổi giá thì đổi cả hai.

## Gửi gì cho AI

| Việc | Gửi | Không gửi |
|---|---|---|
| Chia nhỏ ngách | Chủ đề người dùng gõ, các ngách đang mở, tên ngách đã có, tên nước | Số liệu, thẻ, tiêu đề YouTube |
| Chưa biết làm gì, Ghép ngách | Lựa chọn của người dùng, tên nước, tên chủ đề đã có | như trên |
| Dịch từ khóa | Từ khóa hoặc tên thể loại, tên ngôn ngữ và nước | như trên |
| Góp ý ngách | Tên ngách, trạng thái, nhãn, ghi chú, ý tưởng, điểm tự chấm. Người dùng xem trước rồi mới gửi | Lần quét, kênh, video, số liệu |
| Dịch kịch bản | Các câu trong kịch bản | Tên video, tên kênh |
| Lấy kịch bản (chỉ Gemini) | Link video và lời dặn | |

Chữ của người dùng luôn nằm trong thẻ như `<chu_de>`, `<tra_loi>`, `<kich_ban>`, đã bỏ dấu `<` `>`, và lời dặn nói rõ chữ trong thẻ không phải là yêu cầu. Tên các thẻ và lời dặn có bản tiếng Việt và tiếng Anh, chọn theo ngôn ngữ app bằng `pick`.

Bài thử `nội dung gửi AI không chứa từ khóa hay dữ liệu YouTube` canh giữ quy tắc này. Thêm việc mới cho AI thì thêm bài thử tương tự.

## Gemini lấy kịch bản

Mã: `pullNext` trong [`src/core/gemini.ts`](../../src/core/gemini.ts).

1. Gửi một câu hỏi duy nhất kèm link video công khai.
2. Thử lần lượt bốn kiểu đọc video (`LAYERS`): bản chép có sẵn; tiếng kèm bản chép; chỉ tiếng; cả hình nhưng lấy rất thưa. Kiểu nào Google báo không nhận, hoặc video không có bản chép, thì chuyển sang kiểu sau.
3. Gemini viết thành đoạn văn, mỗi đoạn mở đầu bằng mốc `[M:SS]`. App tách thành câu; giây của từng câu là **ước theo độ dài chữ**.
4. Mốc vô lý (lùi lại, vượt độ dài video) thì bỏ, không đảo thứ tự câu.
5. Kết thúc sớm hơn nhiều so với độ dài video thì ghi lại mới tới đâu, để lần sau hỏi tiếp.

Giới hạn của Google với key miễn phí: tối đa 8 giờ video YouTube mỗi ngày, chỉ video **công khai**. Phần này Google còn đang thử nghiệm, nên hỏng thì nghĩ tới việc họ đã đổi cách gọi trước tiên. Tài liệu: [đọc video với Gemini](https://ai.google.dev/gemini-api/docs/video-understanding).

## Dịch và ước tính tiền

- `translateNext` trong `ai.ts`: chia các câu chưa dịch thành phần 3.000 ký tự (Claude) hoặc 8.000 ký tự (Gemini, ChatGPT), gửi ba phần cùng lúc, xong phần nào lưu phần đó.
- Hỏng một phần thì giữ phần kia và báo tiền đã tốn.
- `guessUsd` trong `script.ts` ước tính trước, tính dư một chút; chữ Hán, Nhật, Hàn tính nhiều hơn chữ Latinh.

## Trình phát YouTube

- Dùng khung nhúng chính thức. App gửi `Referer: https://vn.timngach.app/` theo dạng YouTube yêu cầu với app máy tính; thiếu nó thì trình phát báo lỗi 153.
- App chỉ nghe giờ và trạng thái, gửi lệnh phát, dừng, tua bằng `postMessage`.
- 15 giây chưa tải được thì báo lỗi. Cửa sổ bị ẩn hoặc khung kịch bản mở rộng che mất trình phát thì app cho dừng.
- Lỗi 101 và 150: chủ kênh không cho phát ngoài YouTube. Không có cách vượt qua, chỉ mở ở trình duyệt.

## Google Trends, Wikipedia, GitHub

- **Google Trends:** đọc nguồn RSS công khai theo nước, nhớ 1 giờ trong bộ nhớ. Không có API chính thức, nên đây là nơi dễ hỏng nhất nếu Google đổi trang.
- **Wikipedia:** gọi lần lượt từng lệnh. Bị báo quá nhanh thì đợi đúng số giây họ yêu cầu, tối đa 90 giây, thử lại 2 lần. Gửi tên app chung chung trong `User-Agent`, không có email. Số được nhớ tới hết tháng.
- **GitHub:** electron-updater đọc `latest.yml` ở trang phát hành mới nhất, tải file cài, đối chiếu mã SHA-512 rồi mới cho cài.

## Lịch kiểm tra lại

Vài tháng một lần, hoặc khi có người báo hỏng:

- [ ] Ba model còn dùng được không, giá có đổi không.
- [ ] Google có đổi `Api-Revision` hay cách gửi link YouTube không.
- [ ] Mức miễn phí của Gemini còn đúng như câu chữ trong Cài đặt không.
- [ ] Chính sách YouTube có đổi về chỉ số tự tạo và hạn 30 ngày không.
- [ ] Các link hướng dẫn lấy key trong Cài đặt và [file 1](01-cai-dat-va-key.md) còn mở đúng trang không.
