# 4. Công nghệ và kiến trúc

Dành cho người sửa mã. Nên đọc [Nghiệp vụ](03-nghiep-vu.md) trước.

- [Bộ công nghệ](#bộ-công-nghệ)
- [Ba lớp của app](#ba-lớp-của-app)
- [Đường đi của một cú bấm](#đường-đi-của-một-cú-bấm)
- [Các lệnh giao diện gọi được](#các-lệnh-giao-diện-gọi-được)
- [Các sự kiện gửi ngược về giao diện](#các-sự-kiện-gửi-ngược-về-giao-diện)
- [Lỗi](#lỗi)
- [Khi app khởi động](#khi-app-khởi-động)
- [Việc chạy nền](#việc-chạy-nền)
- [Chữ của AI hiện dần](#chữ-của-ai-hiện-dần)
- [Bảo mật](#bảo-mật)
- [Biến môi trường](#biến-môi-trường)

## Bộ công nghệ

| Thứ | Bản đang dùng | Dùng để | Vì sao chọn |
|---|---|---|---|
| [Electron](https://www.electronjs.org/docs/latest) | 45 | Vỏ app Windows, mang theo Chromium và Node | Một mã cho cả giao diện lẫn phần đọc ghi máy |
| TypeScript | 7 | Kiểm tra kiểu | Chỉ kiểm tra, không sinh file; esbuild và Node tự bỏ phần kiểu |
| React | 19 | Giao diện | Không dùng thư viện giao diện nào khác, không có router hay kho trạng thái |
| esbuild | 0.28 | Gộp mã thành ba file | Nhanh, không cần cấu hình dài |
| `node:sqlite` | có sẵn trong Electron | Cơ sở dữ liệu | Không phải biên dịch thư viện riêng cho Windows |
| exceljs | 4 | Xuất Excel | |
| `@anthropic-ai/sdk` | 1 | Gọi Claude | Gemini và ChatGPT gọi bằng `fetch` thường |
| electron-builder | 26 | Đóng gói bộ cài NSIS | |
| electron-updater | 6 | Tải và cài bản mới | |
| flag-icons | 7.10.0 | Ảnh cờ các nước | Windows không hiện cờ dạng emoji |
| playwright-core | 1 | Chạy thử app thật | Chỉ dùng khi kiểm thử |

Tất cả nằm trong `devDependencies`: esbuild gộp hết vào `dist`, nên bộ cài **không** mang theo `node_modules`. Số bản chính xác xem `package.json` và `package-lock.json`.

Node 26 trở lên để chạy bài thử (Node đọc thẳng file `.ts`). GitHub Actions cũng dùng Node 26.

### Các luật của TypeScript trong dự án

`tsconfig.json` bật những thứ ảnh hưởng cách viết:

- `erasableSyntaxOnly`: không dùng `enum`, `namespace`, hay `constructor(private x)`. Khai báo trường riêng rồi gán.
- `verbatimModuleSyntax`: kiểu thì phải `import type` hoặc `import { type X }`.
- `allowImportingTsExtensions`: import phải ghi đủ đuôi, `./types.ts`, `./lib.tsx`.
- `strict`, `noEmit`.

## Ba lớp của app

```
src/ui      React, chạy trong cửa sổ. Không đọc file, không gọi mạng, không biết key
   |  window.api.call('tên lệnh', ...)        ^  sự kiện: ai, script, queue, update, changed, go
   v                                          |
src/main    main.ts + preload.ts, chạy trong Node của Electron.
            Giữ key, cửa sổ, khay hệ thống, hộp chọn file, thông báo, lịch chạy nền
   |
   v
src/core    Phần xử lý thuần: quét, lọc, cơ sở dữ liệu, AI, Wikipedia, dịch.
            Không import Electron, nên chạy thử được bằng Node trong vài giây
```

Quy tắc phân lớp:

1. `src/core` **không** được import từ `electron`, `src/main` hay `src/ui`. Cần giờ, mạng hay chờ thì nhận qua tham số (`clock`, `http`, `wait`), để bài thử điều khiển được.
2. `src/ui` được import từ `src/core` phần tính toán nhẹ và kiểu dữ liệu (lọc, xếp, dịch chữ), **không** import `src/main`, và không import file nào của core có dùng `node:` (như `db.ts`, `sample.ts`), vì phần đó không chạy được trong cửa sổ.
3. Mọi thứ chạm tới máy (file, key, mạng, mở link) đi qua một lệnh trong `main.ts`.

Ba file sau khi gộp nằm ở `dist`: `main.cjs`, `preload.cjs`, `ui.js`, kèm `ui.css`, `index.html`, `icon.png`, `flags/`.

## Đường đi của một cú bấm

Ví dụ bấm **Quét** ở Tìm ngách:

1. `Search.tsx` gom lựa chọn thành một `Query` rồi gọi `call('scan', q)`.
2. `call` (trong `lib.tsx`) gọi `window.api.call`, `preload.ts` chuyển qua kênh IPC tên `api`.
3. `main.ts` kiểm tra lệnh đến từ đúng cửa sổ của app và tên có trong bảng `handlers`, rồi chạy `ctx.service.scan(q)`.
4. `Service.scan` xem trong máy đã có kết quả 24 giờ chưa; chưa thì gọi `YouTubeApi`, ghi vào `Store`. Mỗi nước phải hỏi YouTube thì báo một lần qua kênh `ai`, để giao diện ghi đang quét nước nào.
5. Kết quả về dạng `{ ok: true, data }`. Hỏng thì `{ ok: false, code, message }`.
6. `call` ném lỗi có `message`; `app.run(...)` bắt lấy và hiện lời báo ở góc dưới.
7. `Results.tsx` lọc và xếp ngay trong cửa sổ, không hỏi lại `main`.

`ctx` trong `main.ts` là bộ bốn thứ đang dùng: `store`, `yt`, `service`, `queue`. Có key YouTube thì `yt` là `YouTubeApi` với `data.db`; không có thì là `SampleYouTube` với `mau.db`. Thêm hay xóa key thì `open()` dựng lại cả bộ. Việc nào chờ lâu phải kiểm tra lại `store !== ctx.store` trước khi ghi, vì kho có thể đã đổi trong lúc chờ.

## Các lệnh giao diện gọi được

Tất cả nằm trong đối tượng `handlers` ở [`src/main/main.ts`](../../src/main/main.ts).

| Nhóm | Lệnh | Việc |
|---|---|---|
| Chung | `boot` | Trạng thái ban đầu: có key nào, bản mẫu hay thật, lựa chọn cá nhân, số bản |
| | `openLink` | Mở link ở trình duyệt. Chỉ `https` và chỉ các trang trong danh sách `LINKS` |
| | `reopen` | Tắt hẳn app rồi mở lại, để nhận phông vừa cài |
| Quét | `scan`, `more` | Quét, lấy trang tiếp. Tham số `'cu'` mở kết quả cũ, `'moi'` lấy số mới |
| | `recents`, `dropRecent` | Các lần tìm gần đây, bỏ một lần |
| | `known`, `titles` | Gợi ý khi gõ: các cụm có sẵn trong máy, tên bài Wikipedia (nhớ 300 câu hỏi gần nhất tới khi đóng app) |
| | `marks`, `see` | Video và kênh đã lưu, video đã xem; đặt hoặc bỏ dấu đã xem |
| | `similar` | Video tương tự |
| | `categories`, `popular` | Bảng video phổ biến của YouTube |
| | `terms`, `gaps`, `translate` | Từ khóa của thể loại theo nước, nước nào thiếu bản dịch, nhờ AI dịch |
| Dành cho bạn | `forYouPrefs`, `setForYouPrefs`, `trends`, `trending`, `trendingMore` | |
| | `today` | Phần của riêng người dùng: video mới, việc dở, ba việc hôm nay, mục tiêu, tuần, chuỗi ngày, chủ đề hôm nay |
| | `newHere` | Gửi danh sách mã đang hiện, nhận về mã nào chưa có ở lần xem trước |
| | `todayAsk` | Nhờ AI một việc: `chude`, `hoi`, `diemtin`, `nghia`. Chữ về dần, nhớ tới hết ngày |
| Từ khóa | `hunt`, `huntAsk` | Chủ đề đang nóng của một nước; nhờ AI một việc: `ngach`, `tu`, `moc`. Chữ về dần |
| | `gauge`, `spread`, `trails` | Đo một từ bằng Wikipedia; bài đó ở các thứ tiếng khác; từng từ đã đi tới đâu trong app |
| So nước | `landFind`, `landList`, `land` | Tìm chủ đề; các thứ tiếng có bài; số nhiều năm của một thứ tiếng |
| | `landMore`, `landRows` | Sức mua và Google Trends của một nước; video đã quét có sẵn trong máy của từng nước |
| | `landIdeas`, `landLast` | Chủ đề đáng so app tự chọn trong ngày; lần quét gần nhất có từ hai nước |
| | `landTopics` | Nhờ AI chọn 6 chủ đề đáng so, trả lời dần, nhớ tới hết ngày |
| | `landMarkets`, `landOwn`, `landHot` | Trang đầu: sức mua mọi nước; nước nào dính tới bạn; chuyện đang lên ở một nước |
| | `landSeen`, `landSaw`, `landForget` | Các chủ đề đã so: đọc, ghi lại, bỏ một dòng |
| | `landAsk` | Nhờ AI chọn nước hoặc xét kỹ một nước, trả lời dần |
| | `landPicked`, `landPick`, `landDrop` | Nước đã chốt: đọc, chốt (kèm ngách, ý tưởng, theo dõi, danh sách chờ), bỏ chốt |
| | `basket`, `setBasket`, `basketDo` | Rổ từ khóa, và việc làm với cả rổ: `quet`, `cat` |
| | `judge`, `nicheFrom`, `hideWords` | Giữ hoặc bỏ một ngách AI gợi ý; biến một nhóm từ thành ngách; ẩn từ |
| | `keywords`, `addKeyword`, `addKeywords`, `deleteKeywords`, `putSets`, `nudge` | Từ đã lưu, xếp bộ, và từ bị bỏ quên cần nhắc |
| Danh sách chờ | `queue`, `queueAdd`, `queueFill` | Trạng thái; thêm một loạt giống nhau; thêm nhiều loạt khác nhóm, khác lịch và trả về mã hoàn tác |
| | `queuePause`, `queueFirst`, `queueMove` | Tạm dừng hoặc chạy tiếp, quét ngay một mục, đổi thứ tự |
| | `queueAgain`, `queueEdit`, `queueRemove`, `queueClear` | Quét lại, sửa, xóa, dọn mục đã xong. Đều trả về mã hoàn tác |
| | `queueLook`, `queueMerge`, `exportQueue` | 5 video nhiều view nhất; gộp nhiều mục (mã việc `hang:gop`); xuất Excel (mã việc `hang:xuat`) |
| | `queueAsk` | Nhờ AI một việc: `loi`, `thieu`, `ngan`, `nhom`, `dich`. Chữ về dần |
| | `wordsFromFile`, `kits`, `setKits` | Đọc từ khóa trong file CSV; mẫu quét |
| Kênh | `profile` | Soi kênh, và ghi kênh đó vào danh sách vừa soi |
| | `peeks`, `dropPeek` | Kênh vừa soi và kênh theo dõi bằng số có sẵn trong máy, không gọi YouTube; bỏ một kênh |
| | `chanStart`, `chanCards`, `chanLine` | Trang lúc chưa mở kênh nào; thẻ của nhiều kênh từ số trong máy; đọc một kênh trong danh sách nhiều link |
| | `chanNotes`, `chanNote` | Mốc view và lý do theo dõi của từng kênh |
| | `chanGuess` | Kênh có đúng @tên đang gõ; không có thì trả về rỗng, không báo lỗi |
| | `chanHeard`, `chanTell`, `chanSay`, `chanHush` | Cột AI: lời đã lưu; nhờ AI kể (mã việc `kenhke:`), hỏi một câu (mã việc `kenhhoi:`), chữ về dần; xóa câu đã hỏi, có hoàn tác |
| | `chanNamed`, `chanSearch`, `chanKin` | Tìm kênh theo tên trong máy, trên YouTube; tìm kênh cùng chủ đề |
| | `chanWork`, `chanAsk`, `moldWrite` | Video nào đã có kịch bản và các câu AI đã trả lời; nhờ AI `khuon`, `ytuong`, `kho`; viết video mới từ một khuôn |
| | `follows`, `follow`, `followLink`, `feed`, `unseen` | Kênh theo dõi, số video vừa chạm mốc và số video mới ở ngách chưa xem |
| | `watch`, `watchCare`, `watchDone` | Ghim, tạm ngưng, đã xử lý; hai lệnh sau trả về cả bảng và mã hoàn tác |
| | `followCards`, `followHints`, `followWork`, `followAsk` | Thẻ các kênh đang theo dõi; kênh nên theo dõi; video nào đã có kịch bản và câu AI đã trả lời; nhờ AI `tom`, `tin`, `so` |
| Kho | `stock` | Mọi video trong 30 ngày |
| Ảnh bìa | `cover`, `coverSave`, `coverShow`, `coverCopy` | |
| Kịch bản | `script`, `saveScript`, `dropScript`, `pullScript`, `translateScript` | |
| | `points`, `readPoints` | Ý chính: đọc bản đã có, hoặc nhờ AI tóm tắt. Mã việc `ychinh:<video>` |
| | `chats`, `askScript` | Các câu đã hỏi về video, và hỏi thêm một câu. Mã việc `hoi:<video>` |
| | `exportScript` | Lưu file `.txt` hoặc `.srt`, trả về tên file, `null` là người dùng bấm hủy |
| | `retell` | Tạo ý tưởng mới lấy video này làm mẫu, trả về mã ý tưởng |
| Giọng đọc | `cast`, `findCast`, `saveCast` | Ai nói câu nào: đọc bản đã có, nhờ AI chia (mã việc `vai:<video>`), lưu giọng người dùng chọn |
| | `sayAll` | Đọc nhiều đoạn thành tiếng, trả về mỗi đoạn một tệp WAV và tên nguồn vừa đọc. Đoạn có sẵn trên máy thì không hỏi Google |
| | `spoken` | Đoạn nào đã có tiếng trên máy |
| | `voiceRoom`, `clearVoice` | Tiếng đã đọc chiếm bao nhiêu chỗ, và xóa hết |
| Bình luận | `comments` | |
| Chat với AI | `talks`, `talk`, `renameTalk`, `pinTalk`, `deleteTalk` | Danh sách các cuộc trò chuyện, đọc một cuộc, đổi tên, ghim, xóa (hoàn tác được) |
| | `findTalks` | Tìm trong tên và nội dung, trả về mã cuộc, lượt hỏi và đoạn chữ khớp |
| | `chatPut` | Ghi câu hỏi, tệp và mục được nhắc, chưa gọi AI. Mã cuộc là `null` thì mở cuộc mới. Tham số thứ tư là số thứ tự câu hỏi cần sửa, `null` là câu mới. Tham số cuối là khổ ảnh khi nhờ vẽ, `null` là hỏi bằng chữ. Trả về `{ talk, undo }`, mã hoàn tác là 0 khi không có gì để hoàn tác |
| | `chatRun`, `chatStop` | Trả lời câu gần nhất, dừng giữa chừng. Mã việc `chat:<mã cuộc>`. `chatRun` nhận thêm `{ ai, model }` để dùng model khác cho riêng lượt này |
| | `chatPick` | Chuyển sang bản trả lời khác của một câu |
| | `chatHold`, `talkFile` | Giữ lại tệp nào cho câu sau, mở lại ảnh đã gửi hoặc đã vẽ |
| | `artSave`, `artCopy` | Tải về và sao chép ảnh AI đã vẽ, theo mã tệp. Mở thư mục thì dùng chung `coverShow` |
| | `wake` | Mở khóa mọi model đang nghỉ để thử lại |
| AI gợi ý | `split`, `spark`, `sparkLast`, `pitch`, `pitched` | Chia nhỏ, gợi ý chủ đề, câu trả lời lần trước, 10 video, các video đã gợi ý |
| Ngách | `niches`, `niche`, `createNiche`, `patchNiche`, `deleteNiche`, `addItems`, `removeItem`, `addAlert`, `deleteAlert`, `refreshNow`, `addNote` | `addItems` lưu một hay nhiều mục cùng loại. `addNote` nối chữ vào cuối ghi chú, trả về mã hoàn tác |
| | `aiPreview`, `aiAsk` | Xem trước và gửi góp ý. `aiAsk` từ chối nếu nội dung khác bản đã xem trước |
| Ý tưởng | `ideas`, `addIdea`, `addIdeas`, `patchIdea`, `splitIdeas`, `addIdeaRefs`, `deleteIdea` | `addIdeas` thêm nhiều ý tưởng kèm góc kể và ghi chú, bỏ qua tên đã có |
| Viết kịch bản | `draft`, `editDraft` | Đọc bài đang viết; áp danh sách thay đổi rồi lưu |
| | `writeOpenings`, `writeOutline`, `writePart`, `translateDraft` | Nhờ AI viết. Mã việc `viet:<ý tưởng>:<phần>`. Hỏi hai lần cùng một phần thì đợi chung một câu trả lời |
| | `telling`, `readTelling` | Cách kể của một video: đọc bản đã có, hoặc nhờ AI phân tích |
| Hoàn tác | `undo` | Nhận mã mà `deleteNiche`, `removeItem`, `deleteIdea` trả về, hoặc trường `undo` của `addItems`, `addIdeas`, `addIdeaRefs`, `editDraft`. Chỉ việc gần nhất còn hoàn tác được |
| Từ khóa | `keywords`, `addKeyword`, `deleteKeyword`, `imports`, `importCsv`, `setImportSource`, `deleteImport` | |
| Bộ lọc | `filters`, `saveFilter`, `deleteFilter` | |
| Wikipedia | `wikiSearch`, `wikiTopic`, `wikiOthers`, `wikiRelated`, `wikiDays`, `wikiRising` | Tìm bài, số từng tháng, bài ở tiếng khác, nhánh nhỏ, số từng ngày, chủ đề đang lên. Giao diện tự tính nhận xét và điểm từ số từng tháng |
| Chủ đề theo dõi | `topics`, `followTopic`, `unfollowTopic` | Hai lệnh sau trả về `{ list, undo }` |
| | `attachTopic`, `exportTopic` | Ghi kết quả vào ghi chú của ngách, trả về mã hoàn tác; xuất `png`, `pdf`, `xlsx`, `null` là người dùng bấm hủy |
| | `topicAsk`, `topicAsked` | Nhờ AI một việc (`ketluan`, `nhanh`, `sosanh`, `tieng`, `danglen`, `dinh`, `video`), và đọc câu đã trả lời trong tháng. Mã việc là `adviceKey` trong `advice.ts` |
| Xuất | `exportRows`, `exportNiches`, `exportPdf`, `exportChannels` | |
| Gửi, mở ngách | `giftSend`, `giftShow`, `giftPick`, `giftPut` | |
| Lần đầu, báo lỗi | `agree`, `leave`, `report`, `fault` | |
| Mèo hỗ trợ | `manual`, `news`, `byLink` | `manual` trả các mục hướng dẫn, `news` trả ba bản gần nhất trong `dist/release-notes.md`, `byLink` đọc link video hoặc kênh |
| Nơi lưu file tải về | `pickSaveDir`, `clearSaveDir` | Trả về cùng thứ với `boot`. Đường dẫn chỉ đến từ hộp chọn của Windows, giao diện không gửi đường dẫn lên |
| Sao lưu | `backups`, `backupDir`, `backupOff`, `backupNow`, `backupPick`, `backupUndo`, `backupRestore` | |
| Cài đặt | `setKey`, `clearKey`, `setBackground`, `setTheme`, `setPrefs`, `tryNotice` | |
| Cập nhật | `update`, `updateCheck`, `updateInstall` | |

Lệnh nào cũng phải tự kiểm tra tham số, vì giao diện có thể gửi sai. Trả về `null` nghĩa là người dùng bấm Hủy ở hộp chọn file.

## Các sự kiện gửi ngược về giao diện

| Tên kênh | Hàm nghe trong `window.api` | Khi nào |
|---|---|---|
| `changed` | `onChanged` | Dữ liệu vừa đổi ở phía sau. Kèm một câu để hiện, hoặc `null` |
| `queue` | `onQueue` | Danh sách chờ đổi trạng thái |
| `ai` | `onAi` | AI viết thêm chữ, hoặc lần quét sang nước khác (mã việc `quet:…`). Kèm mã việc và phần đã có |
| `script` | `onScript` | Gemini chép thêm kịch bản |
| `update` | `onUpdate` | Trạng thái cập nhật app |
| `key` | `onKey` | Vừa chuyển sang key dự phòng nào và vì sao, hoặc rỗng khi chỉ có tình trạng key thay đổi |
| `go` | `onGo` | Bấm vào thông báo Windows, mở trang tương ứng |
| `leavePlayer` | `onLeavePlayer` | Bấm Esc khi con trỏ đang ở trong trình phát YouTube |

## Lỗi

Mọi lỗi dự kiến là `AppError(code, message)` trong `src/core/types.ts`. `message` là câu tiếng Việt (hoặc bản dịch) hiện thẳng cho người dùng, nên phải nói chuyện gì xảy ra **và** làm gì tiếp.

| Mã | Nghĩa | Hành vi kèm theo |
|---|---|---|
| `key` | Key sai, chưa bật API, thiếu quyền | Dừng mọi lượt gọi trong lần đó |
| `quota` | Hết lượt, hết tiền | Dừng; danh sách chờ đợi tới giờ mở lại |
| `slow` | Gọi quá nhanh, máy chủ bận | Dừng; đợi rồi thử lại |
| `network` | Mất mạng | Dừng |
| `notfound` | Không còn, hoặc không có | Chỉ hỏng riêng mục đó |
| `input` | Người dùng nhập sai | |
| `other` | Còn lại | |

Lỗi không phải `AppError` thì người dùng chỉ thấy "Có lỗi trong app…", còn chi tiết ghi ra console của tiến trình chính (chạy từ mã nguồn mới thấy).

Không đưa nguyên lời lỗi của OpenAI ra màn hình, vì trong đó có thể có một phần key.

## Khi app khởi động

Thứ tự trong `main.ts`:

1. Chọn thư mục dữ liệu, đặt `userData`, đọc ngôn ngữ thẳng từ `prefs.db` để đặt tiếng cho ô chọn ngày của Chromium.
2. Đặt mã ứng dụng Windows: `vn.timngach.app` cho app đã cài, `vn.timngach.thu` cho bản chạy thử. Hai mã phải khác nhau, nếu không Windows lấy nhầm biểu tượng.
3. Xin khóa một phiên duy nhất. Mở app lần hai thì cửa sổ cũ hiện lên.
4. Đặt luật cho trình phát YouTube, mở `prefs.db`, áp màu nền và ngôn ngữ, ghi nhận bản mới, `open()`, tạo biểu tượng khay, sửa mục khởi động cùng Windows nếu bị mất, tạo cửa sổ.
5. Có tham số `--hidden` (khởi động cùng Windows) thì cửa sổ được tạo nhưng không hiện. Chưa đồng ý điều khoản thì vẫn hiện, để hỏi.

Cửa sổ nhỏ nhất 900 × 600, ban đầu 1320 × 860, nhớ chỗ và cỡ lần trước. Màn hình cũ đã tháo thì quay về màn hình chính. Cỡ chữ lớn hơn 14 thì mức nhỏ nhất rộng ra theo cùng tỉ lệ (`least` trong `prefs.ts`), miễn là còn vừa màn hình.

## Việc chạy nền

| Việc | Lần đầu | Lặp lại | Điều kiện |
|---|---|---|---|
| Danh sách chờ | 15 giây | 60 giây | Đã đồng ý điều khoản, không tạm dừng, không đang đợi |
| Cập nhật hằng ngày | 15 giây | 30 phút | Đã đồng ý điều khoản, chưa chạy hôm nay, có key thật |
| Phát thông báo đang giữ | 10 giây | 60 giây | Ngoài giờ yên tĩnh |
| Kiểm tra bản mới | 5 giây | 30 phút | Đã qua 6 giờ từ lần trước, hoặc lần trước lỗi; công tắc đang bật |
| Tự sao lưu | 20 giây | 30 phút | Đã chọn thư mục, đã qua 7 ngày |

"Lần đầu" tính từ lúc app mở xong. Bật chạy nền thì đóng cửa sổ chỉ ẩn đi, các việc này vẫn chạy.

## Chữ của AI hiện dần

1. Lệnh nhận mã việc, ví dụ `chia:[["finance"],"US",false]`.
2. `live(id)` trong `main.ts` trả về một hàm; mỗi lần AI viết thêm thì hàm này gửi phần đã có qua kênh `ai`, thưa ra 80 mili giây một lần (`paced`).
3. AI trả JSON theo khuôn, đang viết dở thì chưa đọc được bằng `JSON.parse`, nên dùng `loose` để lấy phần đã đủ.
4. Giao diện nghe bằng `callLive` hoặc `useAi`, khớp theo mã việc.
5. Phần dở chỉ để hiện. **Chỉ kết quả cuối** mới được lưu.

Đang hỏi dở mà đóng hộp rồi mở lại thì dùng chung lần hỏi đó: `main.ts` giữ các lời hứa đang chạy trong `pulling`, `turning`, `splitting`, `sparking`.

**Trang chat** đi cùng đường này nhưng câu trả lời là chữ thường nằm trong khuôn JSON: `answer`, rồi `next` (ba câu hỏi tiếp) và `title` (chỉ khi cần đặt tên). `answer` đứng trước để chữ hiện ra ngay. Phần đang chạy do `Room` trong `room.ts` giữ. Gói gửi về mỗi lần gồm chữ đã viết và danh sách thứ đã đọc, nên các dòng "đang làm gì" là việc có thật. Ghi câu hỏi (`chatPut`) tách khỏi lúc gọi AI (`chatRun`), vì vậy AI hỏng hay app bị đóng thì câu hỏi vẫn còn.

## Bảo mật

- Cửa sổ chạy với `contextIsolation`, `sandbox`, không có Node. Giao diện chỉ có đúng những gì `preload.ts` đưa ra.
- `index.html` đặt CSP chặt: mã, kiểu và phông chữ chỉ từ app; ảnh từ app, `i.ytimg.com`, `ggpht.com`, `googleusercontent.com`; khung nhúng chỉ `youtube.com`; không được gọi mạng. CSP cấm `style="..."` viết trong HTML; `style={{...}}` của React thì được vì gán bằng mã.
- Cấm chuyển trang (`will-navigate`), cửa sổ mới thì đẩy ra trình duyệt.
- Key mã hóa bằng `safeStorage` (DPAPI của Windows), chỉ giải mã trong tiến trình chính, không bao giờ gửi sang giao diện. Giao diện chỉ biết "có key hay chưa".
- Key YouTube đi trong header `X-goog-api-key`, không nằm trong URL.
- Lệnh hỏi số liệu không gửi cookie. Kiểm tra bản mới không gửi mã nhận diện máy.
- `openLink` chỉ mở các trang trong danh sách `LINKS`. Thêm link sang trang mới thì phải thêm tên miền vào đó.
- PDF được dựng trong cửa sổ ẩn đã tắt JavaScript, chữ của người dùng được thoát ký tự.

## Biến môi trường

| Biến | Dùng để |
|---|---|
| `TIMNGACH_DATA` | Đổi thư mục dữ liệu. Có biến này thì app coi là bản chạy thử: không đụng mục khởi động của Windows, không tự cập nhật, ảnh bìa lưu vào thư mục dữ liệu |
| `TIMNGACH_UPDATE` | Cho bản chạy thử được cập nhật. Chỉ `tests/update.mjs` dùng |
| `SHOTS` | Thư mục lưu ảnh chụp của bài chạy thử |
| `SO_VOI` | Tên một bản cũ, ví dụ `v1.34.0`. Bài chạy thử vẽ lại từng màn hình bằng `style.css` của bản đó rồi ghi ra chỗ bị lệch |
