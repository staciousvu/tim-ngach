# 5. Dữ liệu: cái gì nằm ở đâu

- [Các file trên máy](#các-file-trên-máy)
- [Các bảng trong cơ sở dữ liệu](#các-bảng-trong-cơ-sở-dữ-liệu)
- [Các khóa trong bảng setting](#các-khóa-trong-bảng-setting)
- [Lựa chọn cá nhân](#lựa-chọn-cá-nhân)
- [Hạn 30 ngày](#hạn-30-ngày)
- [Quy tắc đổi cấu trúc](#quy-tắc-đổi-cấu-trúc)
- [File sao lưu](#file-sao-lưu)
- [File ngách để gửi](#file-ngách-để-gửi)
- [Mở dữ liệu ra xem](#mở-dữ-liệu-ra-xem)

## Các file trên máy

Thư mục `%APPDATA%\TimNgach` (thường là `C:\Users\<tên>\AppData\Roaming\TimNgach`):

| File | Bên trong |
|---|---|
| `data.db` | Dữ liệu khi có key YouTube thật |
| `mau.db` | Dữ liệu khi chạy bản mẫu. Không bao giờ trộn với `data.db` |
| `prefs.db` | Phần dùng chung cho cả hai: lựa chọn cá nhân, bộ lọc đã lưu, file CSV đã nhập, số Wikipedia, kết quả AI đã nhớ, các cuộc trò chuyện với AI |
| `keys.json` | Bốn key chính: `youtube`, `gemini`, `chatgpt`, `claude`, thêm `cloud` là key Google Cloud cho giọng đọc, và `duphong` chứa các key dự phòng của từng AI. Key chính nằm đúng chỗ cũ nên bản app trước 1.30 vẫn đọc được. Mã hóa bằng tài khoản Windows, chép sang máy khác không dùng được |
| `tieng\` | Tiếng đã đọc, mỗi đoạn một tệp `.wav`, tên là mã băm của giọng và lời. Nhiều nhất 1 GB, đầy thì bỏ tệp lâu không nghe. Xóa được, chỉ tốn lượt đọc lại. Không vào bản sao lưu |
| `truoc-khi-khoi-phuc.json` | Dữ liệu trước lần khôi phục gần nhất |
| `*.db-wal`, `*.db-shm` | File phụ của SQLite. **Đừng xóa khi app đang mở** |
| `Local State` | Của Chromium, có chứa khóa để giải mã `keys.json`. **Xóa file này là mất key** |
| Các file và thư mục khác | Của Chromium: bộ nhớ tạm, cookie của trình phát YouTube, `localStorage` |

Ngoài thư mục đó:

- Ảnh bìa tải về: `Ảnh\Creator Manager`, hoặc nơi người dùng chọn (khóa `noiluu`).
- Bản sao lưu: thư mục người dùng chọn.
- Bản cập nhật đang tải: `%LOCALAPPDATA%\tim-ngach-youtube-updater`.

Trong cửa sổ, giao diện nhớ vài thứ nhỏ bằng `localStorage`: `slim` (menu thu gọn), `phong` (đã nhắc cài phông), `grid` (dạng lưới), `wiki` (ngôn ngữ Wikipedia), `chude` (8 chủ đề xem gần đây), `sosanh` (các chủ đề trong thẻ So sánh), `bieudo` (khoảng thời gian và công tắc của biểu đồ), `ai:<việc>` (lần trước AI viết bao nhiêu chữ, mất bao lâu, để ước tính). `sessionStorage.told` giữ một câu báo qua lần tải lại trang sau khi khôi phục.

## Các bảng trong cơ sở dữ liệu

Cả ba file `.db` dùng chung một lược đồ (`SCHEMA` trong [`src/core/db.ts`](../../src/core/db.ts)); file nào không dùng bảng nào thì bảng đó trống.

**Dữ liệu từ YouTube, tự xóa sau 30 ngày:**

| Bảng | Cột | Ý nghĩa |
|---|---|---|
| `video` | id, json, at | Một video. `at` là lúc lấy số |
| `channel` | id, json, at | Một kênh |
| `prev` | kind, ref, value, at | Số view hoặc sub của lần trước, để đặt cạnh số mới |
| `search` | key, ids, at | Kết quả một lượt tìm: `{ids, next}`. Khóa là `[từ, nước, độ dài, ngày, cách ưu tiên]`, hoặc `uploads:<mã kênh>` cho danh sách video của kênh theo dõi |
| `spotted` | scope, video, first, last | Video đã từng thấy ở một kênh (`kenh:<mã>`) hay một ngách (`ngach:<số>`). `first = 0` là có sẵn từ đầu, không tính là mới |

**Nội dung người dùng, không tự xóa:**

| Bảng | Cột | Ý nghĩa |
|---|---|---|
| `niche` | id, json | Ngách, xem kiểu `Niche` trong `types.ts` |
| `item` | niche, kind, ref | Video hoặc kênh mẫu của ngách. Xóa ngách thì tự xóa theo |
| `alert` | id, kind, ref, metric, target, fired | Mốc báo. `fired` là lúc đã báo |
| `idea` | id, json | Ý tưởng video. Bài đang viết nằm trong trường `draft`, xem kiểu `Draft` trong `draft.ts` |
| `keyword` | id, text, country, at, bo | Từ khóa đã lưu. `bo` là tên bộ, rỗng là chưa xếp |
| `follow` | channel, at | Kênh theo dõi, chỉ giữ mã kênh |
| `queue` | id, json | Danh sách chờ, kiểu `QueueItem`. Trường tùy chọn: `group` (nhóm), `every` (lặp mấy ngày), `after` (hẹn lúc nào), `pos` (thứ tự), `mean` (nghĩa của từ khóa), `fresh` (số video mới lần quét lại) |
| `script` | video, json, at | Kịch bản: mảng các câu `{at, text, p, head}`, kèm bản dịch theo mã tiếng trong `TONGUES`: `vi`, `en`, `ja`, `zh-Hant`… Bản app trước 1.32.0 chỉ hiện `vi` và `en`, các tiếng khác vẫn nằm yên |
| `telling` | video, json, at | Cách kể của một video, kiểu `Telling` trong `telling.ts` |
| `script_until` | video, sec | Mới lấy tới giây nào. Không có dòng nghĩa là đã đủ |
| `script_by` | video, model | Model đã chép kịch bản, `tay` là người dùng dán vào. Kịch bản lấy trước bản này thì không có dòng |
| `points` | video, json | Ý chính của video: mảng `{at, say}`, `at` là giây hoặc `null` |
| `chats` | video, json | Các câu đã hỏi về video: mảng `{ask, say}`, giữ 30 câu gần nhất |
| `vai` | video, json | Ai nói câu nào, kiểu `Cast` trong `voice.ts`, kèm giọng người dùng chọn cho từng người. Số câu của kịch bản đổi thì bản này bị bỏ qua. **Không có trong bản sao lưu**, vì nhờ AI chia lại là có |
| `looked` | scope, cut, at | Lần xem gần nhất của Kênh theo dõi và từng ngách |

**Dấu vết sử dụng, tự dọn và không có trong bản sao lưu:**

| Bảng | Cột | Ý nghĩa |
|---|---|---|
| `retitled` | video, old, now, at | Lần đổi tiêu đề của video thuộc kênh theo dõi. Giữ 30 ngày |
| `seen` | video, at | Video đã xem. Giữ 365 ngày |
| `recent` | key, json, at | 8 lần tìm mới nhất. `json` là `Query` |

**Bốn khóa của Soi kênh trong bảng `setting` của `data.db` và `mau.db`:** `kenhghi` là mốc view và lý do theo dõi theo mã kênh; `kenhnoi` là lời AI kể và các câu hỏi đáp theo mã kênh, tối đa 60 kênh, mỗi kênh 30 câu; `khuon` là danh sách khuôn kịch bản (nội dung nằm ở bảng `telling`, mã `khuon-…`); `kenhai` là các câu AI đã trả lời ở thẻ AI, tối đa 60. Ba khóa đầu có trong bản sao lưu.

**Hai khóa của Kênh theo dõi trong bảng `setting`:** `theodoi` là ghim, tạm ngưng theo mã kênh và các video đã xử lý (tối đa 2000), có trong bản sao lưu; `theodoiai` là các câu AI đã trả lời, không có trong bản sao lưu.

**Chỉ dùng trong `prefs.db`:**

| Bảng | Cột | Ý nghĩa |
|---|---|---|
| `imported` | id, name, source, at, json | File CSV đã nhập |
| `wiki` | key, month, json | Bộ nhớ theo tháng. Khóa `bai:`, `tong:`, `tieng:`, `gan:`, `len:`, `kelau:`, `noi:`, `timbai:` là Wikipedia; `sucmua` là Ngân hàng Thế giới; `khuyen:` là câu AI trả lời ở Độ bền chủ đề; `chia:` là Chia nhỏ ngách; `goiy:` là Chưa biết làm gì; `muoi:` là 10 video để làm |
| `setting` | k, v | Các lựa chọn, xem dưới |
| `talk` | id, json | Cuộc trò chuyện với AI, kiểu `Talk` trong `assistant.ts`: tên, lúc hỏi gần nhất, các lượt hỏi đáp, `keep` là các tệp còn gửi kèm, `pin` là đã ghim, `auto` là tên do AI đặt. Mỗi lượt có câu hỏi, `refs` (mục được nhắc bằng `@`), câu trả lời đang hiện kèm model, số mili giây, ba câu hỏi tiếp; `alts` và `spot` giữ các bản trả lời khác. Lượt nhờ vẽ có thêm `draw` (khổ ảnh, mã các ảnh gốc) và `art` (mã tệp ảnh đã vẽ, số tiền); bản sao lưu chỉ giữ khổ ảnh và số tiền. Không tự xóa |
| `talk_file` | id, talk, name, kind, mime, data | Ảnh và tệp đã đính kèm. Xóa cuộc trò chuyện thì xóa theo, hoàn tác thì lấy lại đủ. Không vào bản sao lưu vì nặng |

Bảng `wiki` xóa hết dòng của tháng cũ mỗi khi ghi dòng của tháng mới. Vì vậy kết quả AI được nhớ tới hết tháng.

`setting` có ở mọi file, mỗi file giữ các khóa khác nhau.

## Các khóa trong bảng setting

| Khóa | File | Giá trị |
|---|---|---|
| `canhan` | prefs | Lựa chọn cá nhân, JSON. `asks` trong đó là các câu dặn mẫu người dùng tự lưu |
| `danhcho` | prefs | Lựa chọn của Dành cho bạn: `{country, topics, days}` |
| `dich` | prefs | Từ khóa thể loại đã nhờ AI dịch: `{thể loại: {ngôn ngữ: từ}}` |
| `filters` | prefs | Bộ lọc đã lưu |
| `theme` | prefs | `auto`, `light`, `dark` |
| `background` | prefs | `1` hoặc `0`. Chưa có nghĩa là chưa hỏi người dùng |
| `dongy` | prefs | Đã đồng ý điều khoản bản nào, lúc nào: `{v, at}`. Chưa có, hoặc `v` nhỏ hơn `TERMS`, thì app hỏi lại. Không vào bản sao lưu: mỗi máy tự đồng ý |
| `chudetheo` | prefs | Các chủ đề đang theo dõi, kiểu `Watched` trong `topics.ts`. Có trong bản sao lưu |
| `saoluu` | prefs | `{dir, last, error}` |
| `noiluu` | prefs | Thư mục lưu file tải về. Rỗng là theo mặc định. Đường dẫn chỉ đúng trên máy này nên không có trong bản sao lưu |
| `cuaso` | prefs | Chỗ và cỡ cửa sổ, đang phóng to hay không |
| `chobao` | prefs | Thông báo đang giữ trong giờ yên tĩnh |
| `phienban` | prefs | Bản app lần mở trước, để báo "Đã cập nhật" một lần |
| `giongcloud` | prefs | Số chữ đã gửi Google Cloud trong tháng, tính tháng theo giờ California. Không vào bản sao lưu |
| `goiy` | prefs | Câu trả lời lần trước ở hộp Chưa biết làm gì |
| `lastDaily` | data | Ngày đã cập nhật gần nhất theo giờ máy. Tháng và ngày một chữ số thì không thêm số 0, ví dụ `2027-1-5` |
| `vuasoi` | data, mau | Mã của các kênh vừa soi, mới nhất đứng trước. Không có trong file sao lưu |
| `mauquet` | prefs | Các mẫu quét đã lưu, kiểu `Kit` trong `lineup.ts`. Có trong bản sao lưu |
| `hangcho.lau` | data, mau | Một mục thường quét mấy giây, để ước tính còn bao lâu |
| `nhatky` | data, mau | Nhật ký ngày nào làm việc gì, giữ 400 ngày. Có trong sao lưu |
| `viechomnay` | data, mau | Ba việc đã chọn cho hôm nay: `{day, jobs}` |
| `homnay` | data, mau | Câu trả lời của AI ở Dành cho bạn trong ngày, sang ngày mới thì bỏ |
| `sanngach` | data, mau | Trang Từ khóa trong ngày: cụm và ba ngách AI chọn cho từng nước, ngách nào đã giữ hay bỏ. `had` giữ 60 tên đã gợi ý để không lặp |
| `ro` | data, mau | Các từ đang nằm trong rổ |
| `tubo` | data, mau | Từ người dùng đã ẩn. Không có trong file sao lưu |
| `nghiatu` | data, mau | Lời giải nghĩa từ khóa của AI, để mở lại không phải hỏi lần nữa |
| `nhactu` | data, mau | Từ đang được nhắc trong ngày và lần bấm Giữ gần nhất của từng từ |
| `chotnuoc` | data, mau | Nước đã chốt cho từng chủ đề: từ khóa, ngách giữ lý do, nước dự phòng, các con số lúc chốt. Có trong file sao lưu |
| `nuocai` | data, mau | Câu trả lời của AI về các nước trong tháng này, sang tháng thì bỏ |
| `nuocxem` | data, mau | 12 chủ đề so gần nhất: lúc nào, nghiêng về nước nào, do AI hay app chọn. Có trong file sao lưu |
| `nuocgoi` | data, mau | Chủ đề đáng so AI chọn trong ngày: `{day, got, had}`. `had` giữ 60 tên đã gợi ý để không lặp |
| `thay` | data, mau | Mã đã hiện ở lần xem trước của từng danh sách, để gắn nhãn Mới. Giữ 30 ngày |
| `hangcho.dung` | data, mau | `1` là đang tạm dừng danh sách chờ |
| `hangcho.doi` | data, mau | `{until, message}`: đang đợi tới lúc nào và vì sao |

## Lựa chọn cá nhân

Kiểu `Prefs` trong [`src/core/prefs.ts`](../../src/core/prefs.ts). Đọc luôn qua `cleanPrefs`: thiếu hoặc sai thì dùng mặc định, nên thêm trường mới không làm hỏng bản cũ.

| Trường | Mặc định | Nghĩa |
|---|---|---|
| `lang` | `vi` | Ngôn ngữ app |
| `scan` | Mỹ, 30 ngày, cả hai độ dài, `viewCount` | Mặc định khi quét |
| `fresh` | 10.000 sub, 50.000 view, 12 tháng | Thế nào là kênh mới nhỏ |
| `start` | `danhcho` | Trang mở đầu |
| `hidden` | trống | Trang ẩn khỏi menu. Trang mở đầu và Cài đặt không bao giờ bị ẩn |
| `tell` | mốc, kênh, ngách, chủ đề theo dõi, danh sách chờ (`queue`) đều bật; yên tĩnh tắt, 22 đến 7 | Thông báo |
| `update` | bật | Tự kiểm tra bản mới |
| `script` | `doan` | Xem kịch bản theo đoạn văn, hoặc `phut` (theo phút), `song` (song ngữ) |
| `ai` | `gemini` | AI đã chọn |
| `models` | model Nên dùng của từng AI | Model đã chọn, riêng cho từng AI. Mã lạ thì về mặc định |
| `tone` | `ke` | Giọng kể chọn lần trước khi viết kịch bản |
| `into` | rỗng | Tiếng chọn lần trước khi dịch kịch bản của video. Rỗng là theo ngôn ngữ của app |
| `voice` | Gemini 3.8 Flash TTS, tự đổi nguồn, đọc theo video, tốc độ 1, mỗi nhân vật một giọng | Giọng đọc: `model` (nguồn dùng trước), `turn` (tự đổi nguồn khi hết lượt), `along` (đọc theo video đang chạy), `speed` (chỉ dùng khi video dừng), `many`, và `by` là giọng quen dùng của từng tiếng |
| `motion` | bật | Hiệu ứng chuyển động |
| `cat` | bật | Mèo hỗ trợ ở góc màn hình |
| `banter` | bật | Mèo lâu lâu nói một câu vui |
| `aim` | chưa đặt, hiện chuỗi | Mục tiêu tuần: `what` là đếm gì (`bai`, `ytuong`, `dang`), `n` là mấy cái (0 là chưa đặt), `chain` là hiện chuỗi ngày |
| `clock` | bật, giờ của máy, 24 giờ | Đồng hồ trên thanh tiêu đề: `on`, `zone` (rỗng là giờ của máy), `h12` |
| `scene` | tắt, vừa | Nền động: `kind` là cảnh, `level` là dày hay thưa |
| `font` | rỗng | Phông chữ của app. Rỗng là SF Pro Display, máy không có thì là Segoe UI của Windows. Chọn đúng SF Pro Display cũng lưu thành rỗng. Dấu nháy, ngoặc nhọn và chấm phẩy bị bỏ đi vì tên phông được ghép vào kiểu dáng |
| `fontSize` | 14 | Cỡ chữ thường, 12 tới 18 |
| `me` | trống, được đọc | Phần Về bạn: `name`, `about`, `how`, `read` là cho AI đọc ngách, ý tưởng, bài viết. Bản 1.33.0 tới 1.35.0 có thêm `size`, nay bỏ qua |

## Hạn 30 ngày

`Store.purge` xóa các dòng `video`, `channel`, `search`, `prev` có `at` quá 30 ngày và các dòng `spotted` không còn thấy trong 30 ngày. Dòng `seen` thì sau 365 ngày. Nó chạy lúc mở kho, mỗi lần tới lượt cập nhật hằng ngày, và trước khi hiện hay xuất ngách, ý tưởng, kho.

Ngách, ghi chú, mã video mẫu vẫn còn. Mẫu hết số thì hiện "Không còn dữ liệu", bấm **Cập nhật số liệu** để lấy lại.

## Quy tắc đổi cấu trúc

App **không có** bước nâng cấp cơ sở dữ liệu. Để bản cũ vẫn mở được dữ liệu của bản mới (người dùng có thể quay về bản cũ), theo các quy tắc sau:

1. Chỉ thêm bảng bằng `create table if not exists`. Không xóa bảng, không đổi tên, không thêm cột vào bảng cũ.
2. Thông tin mới của ngách, ý tưởng, video thì thêm **trường tùy chọn** trong JSON. Mã đọc phải chịu được khi trường đó không có.
3. Thông tin mới gắn với một dòng cũ mà bản cũ không hiểu thì để bảng riêng. Ví dụ `script_until` đứng ngoài `script`.
4. Ghi nhiều dòng liên quan nhau thì bọc trong `whole` để làm trọn vẹn hoặc không làm gì.
5. Lệnh xóa nội dung người dùng thì đi qua `erase` trong `db.ts` và trả về hàm hoàn tác. Khai đủ các bảng có thể mất dòng theo, kể cả bảng bị xóa dây chuyền; thiếu bảng nào thì hoàn tác sẽ thiếu phần đó.
6. Nội dung người dùng mới thêm phải vào cả sao lưu: xem [công thức thêm bảng](12-cong-thuc-sua-app.md#thêm-một-loại-dữ-liệu-của-người-dùng).

## File sao lưu

JSON, kiểu `Backup` trong [`src/core/backup.ts`](../../src/core/backup.ts):

```
{
  app: "timngach", format: 1, version: "1.26.0", at: <mili giây>,
  real:   { niches, items, alerts, keywords, follows, queue, ideas, scripts, tellings, points, chats, notes, molds } hoặc null,
  sample: { ...như trên } hoặc null,
  shared: { settings: { filters, danhcho, dich, theme, canhan, chudetheo }, files: [CSV đã nhập], talks: [cuộc trò chuyện] }
}
```

- `real` là phần của `data.db`, `sample` là phần của `mau.db`.
- Đọc file thì đi qua `unpack`: bỏ phần sai, từ chối file lạ. `format` khác 1 thì báo cần cập nhật app.
- Chỉ tăng `format` khi bản cũ đọc file mới sẽ **hiểu sai**. Thêm trường tùy chọn thì không tăng.
- `talks` là trường tùy chọn. File không có trường này thì khôi phục không đụng tới các cuộc trò chuyện đang có.

## File ngách để gửi

JSON, kiểu `Gift` trong [`src/core/gift.ts`](../../src/core/gift.ts). Tên file là `Creator Manager - <tên ngách>.json`:

```
{
  app: "creator-manager-ngach", format: 1, version: "1.50.0", at: <mili giây>, by: <tên người gửi hoặc rỗng>,
  niche: { name, tags, query, notes, ideas, ratings, preset, weights },
  items: [["video", <mã>], ["channel", <mã>]],
  ideas: [{ title, notes, refs: [mã video] }]
}
```

- `app` **cố ý khác** `timngach`. Nếu giống, bản app cũ sẽ tưởng là bản sao lưu và thay toàn bộ dữ liệu của người nhận.
- Mở nhầm chỗ thì mỗi bên chỉ sang nút của bên kia: file ngách ở **Khôi phục từ file**, bản sao lưu ở **Mở ngách được gửi**.
- `open` đọc và làm sạch, `put` ghi vào kho trong một lần trọn vẹn và trả về hàm hoàn tác.

## Mở dữ liệu ra xem

Tắt hẳn app trước (bấm chuột phải biểu tượng ở khay, chọn Thoát), chép file ra chỗ khác rồi mở bản chép bằng [DB Browser for SQLite](https://sqlitebrowser.org/). Hoặc xem nhanh số dòng của từng bảng bằng Node:

```powershell
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.env.APPDATA+'/TimNgach/data.db',{readOnly:true});for(const t of d.prepare('select name,type from sqlite_master').all().filter(t=>t.type=='table'))console.log(t.name,d.prepare('select count(*) n from '+t.name).get().n)"
```

Sửa tay dữ liệu thật thì luôn sao lưu trước.
