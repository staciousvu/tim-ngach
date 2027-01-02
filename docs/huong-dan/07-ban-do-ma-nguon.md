# 7. Bản đồ mã nguồn

Muốn sửa một thứ mà chưa biết mở file nào thì xem ở đây. Cách các phần nối với nhau nằm ở [Công nghệ và kiến trúc](04-cong-nghe-va-kien-truc.md).

- [Cây thư mục](#cây-thư-mục)
- [Tra nhanh theo tính năng](#tra-nhanh-theo-tính-năng)
- [src/core](#srccore)
- [src/main](#srcmain)
- [src/ui](#srcui)
- [Các file ở ngoài src](#các-file-ở-ngoài-src)
- [Cách viết mã trong dự án](#cách-viết-mã-trong-dự-án)

## Cây thư mục

```
E:\Tim-ngach
├─ src
│  ├─ core      xử lý thuần, chạy thử được bằng Node
│  ├─ main      tiến trình chính của Electron
│  └─ ui        giao diện React
├─ tests        bài thử nhanh (*.test.ts) và bài chạy app thật (*.mjs)
├─ assets       biểu tượng app
├─ build        release-notes.md: phần "Có gì mới"
├─ docs         tài liệu
├─ .github      quy trình phát hành tự động
├─ build.mjs    gộp mã vào dist
├─ dist         kết quả gộp mã, tạo lại mỗi lần build, không đưa vào Git
└─ release      bộ cài đã đóng gói, không đưa vào Git
```

## Tra nhanh theo tính năng

| Tính năng | Giao diện | Xử lý | Bài thử nhanh có chữ |
|---|---|---|---|
| Quét, lấy thêm | `Search.tsx`, `Results.tsx`, `More.tsx`, `Options.tsx` | `service.ts`, `youtube.ts` | lấy thêm, bộ nhớ |
| Bộ lọc, xếp, theo kênh | `Results.tsx`, `Channels.tsx` | `filters.ts` | bộ lọc, gom kênh |
| Gợi ý khi gõ từ khóa | `Hints.tsx`, `Search.tsx` | `hints.ts`, `wiki.ts` (`titles`), `db.ts` (`tags`) | tests/hints.test.ts |
| Tìm gần đây | `Recent.tsx`, `Search.tsx` | `db.ts` (`putRecent`) | tìm gần đây |
| Dấu Đã lưu, Đã xem | `Marks.tsx`, `index.tsx` (`see`, `web`) | `db.ts` (`saved`, `seen`, `see`) | đã lưu, đã xem |
| Chọn nhiều video, kênh | `Pick.tsx`, `Results.tsx`, `Channels.tsx`, `index.tsx` (`SaveDialog`) | `filters.ts` (`span`), `db.ts` (`addItems`) | chọn cả dãy, lưu nhiều mục |
| Hoàn tác | `index.tsx` (`undo`), `Saved.tsx`, `Ideas.tsx` | `db.ts` (`erase`), `main.ts` (`undoable`) | hoàn tác |
| Bộ lọc và tên cột đứng yên | `Hold.tsx` | | |
| Khung chờ, báo đang quét nước nào | `Waiting.tsx` | `service.ts` (`tell` của `scan`) | quét nhiều nước |
| So ảnh, tiêu đề | `Titles.tsx` | `words.ts` | cụm chữ lặp lại |
| Cây thể loại | `CategoryPicker.tsx` | `categories.ts` | cây thể loại |
| Dịch từ khóa | `Translate.tsx` | `ai.ts` (`translate`) | dịch từ khóa |
| Dành cho bạn | `ForYou.tsx` (trang), `Today.tsx` (ba thẻ hôm nay, làm tiếp), `TodayAi.tsx` (các hộp nhờ AI), `Reel.tsx` (hàng kéo ngang) | `service.ts`, `trends.ts`, `today.ts`, `todayai.ts` | Dành cho bạn |
| Danh sách chờ | `Queue.tsx` (trang, tiến độ, nhóm), `QueueAdd.tsx` (thêm từ khóa), `QueueRow.tsx` (một mục), `QueueEdit.tsx`, `QueueMerged.tsx`, `QueueAi.tsx` | `queue.ts`, `lineup.ts`, `queueai.ts`, `export.ts`, `service.ts` (`merge`) | tests/queue.test.ts |
| Từ khóa, file CSV | `Keywords.tsx` (trang, tab Của bạn), `Hunt.tsx` (Khám phá), `Probe.tsx` (thẻ xem kỹ), `Picks.tsx` (ba ngách), `NicheDialog.tsx` | `hunt.ts`, `huntai.ts`, `words.ts`, `csv.ts` | tests/hunt.test.ts, gợi ý từ khóa, CSV |
| Rổ từ khóa | `Basket.tsx` | `hunt.ts` (`cleanHeld`, `pickable`), `main.ts` (`basketDo`) | tests/hunt.test.ts |
| Độ bền chủ đề | `Durable.tsx` (trang đầu), `Topic.tsx` (một chủ đề), `TopicTabs.tsx` (sáu thẻ), `Advice.tsx` (nhờ AI), `Chart.tsx` | `wiki.ts`, `lasting.ts`, `rising.ts`, `topics.ts`, `advice.ts`, `topicsheet.ts` | tests/lasting.test.ts, tests/topics.test.ts |
| So nước | `Lands.tsx` (trang), `LandStart.tsx` (lúc chưa gõ gì), `LandMap.tsx` (bản đồ, bảng xếp), `LandCard.tsx` (thẻ nước), `Duel.tsx` (hai nước cạnh nhau), `LandPick.tsx` (hộp chốt), `landstore.ts` | `lands.ts`, `landai.ts`, `market.ts`, `worldmap.ts` | tests/lands.test.ts |
| Soi kênh | `Channel.tsx` (trang), `ChanSeek.tsx` (ô tìm có gợi ý), `ChanOne.tsx` (một kênh), `ChanMap.tsx` (câu rút ra và bản đồ video), `ChanTalk.tsx` (cột AI), `ChanCards.tsx` (trang đầu, nhiều link, so kênh), `ChanNumbers.tsx` (kéo mốc), `ChanHow.tsx` (Tổng quan, Cách họ làm), `ChanAi.tsx` (thẻ Nhờ AI làm) | `channel.ts`, `chanhow.ts`, `chantalk.ts`, `chanai.ts`, `service.ts` | tests/channel.test.ts, tests/chanhow.test.ts, tests/chantalk.test.ts, tests/chanai.test.ts |
| Ô Đi nhanh, Ctrl+K, Ctrl+F | `Jump.tsx` | `filters.ts` (`byName`) | ô Đi nhanh |
| Chấm điểm tự động (đang khóa) | `Settings.tsx` (`Locked`) | | trang Chấm điểm tự động |
| Kênh theo dõi | `Follow.tsx` (trang), `FollowBrief.tsx` (điểm tin, kiểm tra đề tài), `FollowList.tsx` (thẻ kênh, gợi ý), `FollowAi.tsx` (ba việc nhờ AI) | `follow.ts`, `followai.ts`, `service.ts`, `db.ts` | kênh theo dõi |
| Tìm trong kho | `Stock.tsx` | `db.ts` | tìm trong kho |
| Ngách đã lưu | `Saved.tsx` | `db.ts`, `review.ts`, `monitor.ts` | ngách tự quét, mốc |
| Ý tưởng video | `Ideas.tsx` | `ideas.ts`, `db.ts` | ý tưởng |
| 10 video để làm | `Pitch.tsx` | `pitch.ts` | tests/pitch.test.ts |
| Viết kịch bản | `Write.tsx` | `draft.ts`, `write.ts`, `main.ts` (`saveDraft`, `compose`) | tests/draft.test.ts, tests/write.test.ts |
| Phân tích cách kể | `How.tsx`, `Script.tsx` | `telling.ts` | tests/write.test.ts |
| Thử ảnh bìa | `ThumbTest.tsx` | | |
| Xem ảnh bìa, phân tích ảnh | `Cover.tsx` | `cover.ts` | ảnh bìa, phân tích ảnh |
| Xem video trong app | `Player.tsx`, `Cover.tsx` | `player.ts` | trình phát |
| Kịch bản cạnh video và hộp Lấy kịch bản | `Script.tsx` (`film` hoặc `onClose`), `Lines.tsx`, `Digest.tsx`, `Results.tsx` (`rowActions`) | `script.ts`, `gemini.ts`, `ai.ts`, `digest.ts`, `find.ts`, `subtitle.ts` | kịch bản, Gemini, tests/transcript.test.ts |
| Lồng tiếng, giọng AI đọc bản dịch | `Dub.tsx`, `Listen.tsx`, `Voices.tsx`, `Script.tsx` | `voice.ts`, `sync.ts`, `recite.ts`, `lots.ts`, `wav.ts`, `tapes.ts`, `cloud.ts`, `gemini.ts` (`speakGemini`), `player.ts` | tests/voice.test.ts, tests/sync.test.ts, tests/lots.test.ts, tests/recite.test.ts, tests/cloud.test.ts |
| Video tương tự | `Similar.tsx` | `similar.ts` | video tương tự |
| Bình luận | `Comments.tsx` | `youtube.ts` | bình luận |
| Chia nhỏ ngách | `Split.tsx` | `split.ts` | tests/split.test.ts |
| Chưa biết làm gì | `Spark.tsx` | `spark.ts` | tests/spark.test.ts |
| Chat với AI | `Talk.tsx`, `Turn.tsx`, `AskBox.tsx`, `Rich.tsx`, `Papers.tsx`, `Brain.tsx` | `assistant.ts`, `room.ts`, `guide.ts`, `rich.ts`, `code.ts`, `typing.ts` | tests/assistant.test.ts, tests/chat.test.ts |
| Tạo ảnh | `Art.tsx`, `Talk.tsx`, `Turn.tsx` | `draw.ts`, `room.ts` (`paint`), `openai.ts`, `gemini.ts` | tests/draw.test.ts |
| Lưu câu trả lời vào app | `Keep.tsx` | `pieces.ts` | tests/chat.test.ts |
| Đính kèm tệp, khóa model chưa dùng được | `Papers.tsx`, `Brain.tsx`, `Swap.tsx` | `attach.ts`, `choice.ts`, `spare.ts` (`down`) | tests/attach.test.ts |
| Về bạn | `Settings.tsx` (`Self`) | `prefs.ts` (`Me`), `assistant.ts` | tests/assistant.test.ts |
| Cài đặt, key | `Settings.tsx`, `Row.tsx` | `prefs.ts`, `main.ts` | cá nhân hóa |
| Phông chữ, cỡ chữ | `Fonts.tsx`, `index.tsx` | `prefs.ts` (`FONT_SIZES`, `least`), `main.ts` (`fitText`) | phông và cỡ chữ |
| Key và key dự phòng | `Settings.tsx` (`KeyCard`, `Ring`) | `spare.ts` | tests/spare.test.ts |
| Chọn model | `Settings.tsx` (`Models`) | `models.ts` | tests/models.test.ts |
| Nơi lưu file tải về | `Settings.tsx` (`Downloads`), `Cover.tsx` | `cover.ts` (`saveFolder`), `main.ts` (`saveDir`, `pickSaveDir`, `save`, `saveCover`) | nơi lưu file tải về |
| Sao lưu | `Settings.tsx` | `backup.ts`, `main.ts` | sao lưu |
| Màn hình chào, đồng ý điều khoản | `Welcome.tsx`, `KeySteps.tsx`, `Privacy.tsx` | `terms.ts`, `main.ts` (`consent`) | tests/report.test.ts |
| Báo lỗi | `Report.tsx`, `index.tsx` | `report.ts`, `main.ts` (`faults`) | tests/report.test.ts |
| Gửi, mở ngách | `Gift.tsx`, `Saved.tsx` | `gift.ts` | tests/gift.test.ts |
| Mèo hỗ trợ | `Cat.tsx`, `Helper.tsx` | `cat.ts`, `guide.ts` (`helpTitle`, `lookup`), `service.ts` (`lookup`), `update.ts` (`recent`) | tests/help.test.ts |
| Nút Online, bảng tình trạng app, dòng bản quyền | `Online.tsx`, `index.tsx` | `health.ts` | tests/health.test.ts |
| Đồng hồ, giờ thế giới | `Clock.tsx` | `zone.ts` | tests/vui.test.ts |
| Nền động | `Scene.tsx` | `scene.ts` | tests/vui.test.ts |
| Câu vui của mèo | `banter.ts`, `Helper.tsx` (`Mew`) | `banter.ts` | tests/vui.test.ts |
| Cập nhật app | `Update.tsx` | `update.ts`, `main.ts` | cập nhật app |
| Xuất Excel, PDF | | `export.ts`, `main.ts` | Excel, PDF |
| Hai ngôn ngữ | `trx.ts` | `lang.ts`, `en.ts` | tests/lang.test.ts |
| Hiệu ứng | `motion.ts`, `style.css` | | hiệu ứng chuyển động |
| Thông báo Windows | | `monitor.ts`, `prefs.ts`, `main.ts` | tests/notice.mjs |

## src/core

| File | Việc | Hàm, lớp chính |
|---|---|---|
| `types.ts` | Mọi kiểu dữ liệu dùng chung và `AppError` | `Video`, `Channel`, `Row`, `Query`, `ScanResult`, `Niche`, `Idea` |
| `db.ts` | Cơ sở dữ liệu. Nơi duy nhất viết SQL | `Store`, `KEEP_DAYS`, `FOLLOWS` |
| `youtube.ts` | Gọi YouTube Data API, đổi lỗi của họ thành lời dễ hiểu | `YouTube` (khuôn chung), `YouTubeApi`, `toVideo`, `toChannel` |
| `chanhow.ts` | Các câu "Kênh này làm thế nào" và khung của bản đồ video | `facts`, `mapFrame`, `snap` |
| `chantalk.ts` | AI kể cách kênh làm và trả lời câu hỏi, tách chỗ dẫn phút thành nút | `tellChannel`, `sayChannel`, `refs`, `forReading` |
| `channel.ts` | Các phép đếm của trang Soi kênh, mốc và lý do người dùng ghi | `tally`, `early`, `recent`, `bands`, `calendar`, `series`, `titles`, `cardOf`, `cleanNotes` |
| `follow.ts` | Điểm tin của Kênh theo dõi, nhóm kênh, ghim và đã xử lý | `brief`, `sharedTopics`, `tale`, `groupsOf`, `hints`, `notices`, `cleanWatch` |
| `followai.ts` | Ba việc nhờ AI ở Kênh theo dõi | `askFollow`, `followKey` |
| `chanai.ts` | Ba việc nhờ AI ở Soi kênh và khuôn kịch bản đã rút | `askChannel`, `workKey`, `moldId` |
| `sample.ts` | YouTube giả để chạy không cần key | `SampleYouTube` |
| `service.ts` | Nghiệp vụ quét, bộ nhớ 24 giờ, Dành cho bạn, soi kênh, kênh theo dõi, video mới | `Service`, `Gate`, `parseChannelLink`, `LONG` |
| `queue.ts` | Danh sách chờ: chạy, lưu, hoàn tác | `Queue`, `nextReset`, `cleanQuery` |
| `lineup.ts` | Phần tính của Danh sách chờ: lọc, xếp, nhóm, hẹn giờ, ước tính, đọc chữ dán vào, mẫu quét, câu con mèo nói | `arrange`, `blocks`, `left`, `turns`, `wider`, `readWords`, `cleanKits`, `catLine` |
| `today.ts` | Nhật ký, ba việc hôm nay, mục tiêu tuần, chuỗi ngày, nhãn Mới, 12 kiểu kênh | `note`, `plan`, `doneJob`, `chain`, `weekOf`, `visit`, `KINDS` |
| `todayai.ts` | Bốn việc nhờ AI ở Dành cho bạn | `askToday`, `todayKey` |
| `hunt.ts` | Phần tính của trang Từ khóa: gom cụm, lọc từ rác, tín hiệu lên hay xuống, từ đã đi tới đâu, từ bị bỏ quên, rổ | `hotTerms`, `hotClusters`, `bunch`, `signal`, `rank`, `trailsOf`, `forgotten` |
| `huntai.ts` | Ba việc nhờ AI ở trang Từ khóa: chọn ngách và gom cụm, giải nghĩa, mở rộng | `askHunt`, `huntKey`, `WAYS` |
| `lands.ts` | Phần tính của trang So nước: nhóm nước theo tiếng, mức quan tâm, sáu điều cần biết, nước đáng xem nhất, nước đã chốt, câu chào | `landOf`, `levels`, `clues`, `bestLand`, `room`, `pickedFor` |
| `landstart.ts` | Trang đầu của So nước: màu bản đồ, chuyện đang lên ở một nước, chủ đề đáng so, các lần so gần đây, nước mở sẵn | `hotHere`, `marketRanks`, `ownLands`, `ideaOf`, `leanSaid` |
| `landai.ts` | Ba việc nhờ AI ở So nước: chọn chủ đề đáng so, chọn nước và xét kỹ một nước | `askTopics`, `askLand`, `landKey` |
| `market.ts` | Dân số, người dùng internet, thu nhập bình quân của Ngân hàng Thế giới | `fetchMarkets` |
| `worldmap.ts` | Bản đồ chấm tròn và chỗ đặt lá cờ. File này do máy tạo, đừng sửa tay phần số | `dots`, `spread`, `SPOT` |
| `queueai.ts` | Năm việc nhờ AI ở Danh sách chờ | `askQueue`, `queueKey` |
| `monitor.ts` | Việc hằng ngày, mốc báo | `runDaily`, `refresh`, `worthKeeping` |
| `filters.ts` | Lọc và xếp video, kênh. Chạy trong cửa sổ | `applyFilter`, `sortRows`, `channelsOf`, `matcher`, `span` |
| `words.ts` | Tách chữ từ tiêu đề, thẻ. Kiểu tiêu đề, cụm lặp lại | `suggestions`, `phrases`, `STYLES`, `isQuestion` |
| `similar.ts` | Chọn cụm chữ để tìm video tương tự, tìm chỗ tô chữ | `similarWords`, `hits` |
| `categories.ts` | 304 thể loại, 17 nhóm, từ khóa theo ngôn ngữ | `TREE`, `CATS`, `catTerm`, `findCats`, `OLD` (tên cũ) |
| `places.ts` | 30 nước và mã `ANY` | `COUNTRIES`, `countryName` |
| `trends.ts` | Đọc RSS của Google Trends | `fetchTrends`, `parseTrends` |
| `wiki.ts` | Lượt đọc Wikipedia và nhận xét, tên bài để gợi ý | `Wiki`, `read`, `yearly` |
| `lasting.ts` | Phép tính của trang Độ bền chủ đề: kết luận, điểm, mùa, đỉnh, ước đoán, xu hướng | `verdict`, `scores`, `seasons`, `spikes`, `forecast`, `smooth`, `brief` |
| `rising.ts` | Chọn chủ đề đang lên từ bảng 1000 bài đọc nhiều nhất | `rising` |
| `topics.ts` | Chủ đề theo dõi, biết khi nào đổi chiều | `watch`, `look`, `turned`, `cleanWatched` |
| `advice.ts` | Bảy việc nhờ AI ở Độ bền chủ đề | `ask`, `asked`, `adviceKey` |
| `topicsheet.ts` | Báo cáo của một chủ đề: HTML để ra ảnh và PDF, file Excel, chữ ghi vào ngách | `topicToHtml`, `topicToExcel`, `noteOf` |
| `hints.ts` | Gợi ý khi gõ từ khóa: gom cụm, khớp chữ, xếp thứ tự | `pool`, `hints`, `hintLang`, `lead` |
| `csv.ts` | Đọc file CSV đủ kiểu | `decode`, `parseCsv`, `guessSource` |
| `review.ts` | Sáu mục tự chấm, trọng số, thu nhập thử | `CHECKLIST`, `PRESETS`, `ownScore`, `ownIncome` |
| `ideas.ts` | Bốn bước của ý tưởng, ngày đăng | `STAGES`, `cleanIdea`, `stamp` |
| `cover.ts` | Tải ảnh bìa, tên file an toàn, thư mục lưu, tả điểm ảnh | `fetchCover`, `saveFolder`, `look`, `lookLines` |
| `player.ts` | Địa chỉ trình phát, đọc lời báo của trình phát | `playerUrl`, `hear`, `hushedUntil`, `playerFault` |
| `script.ts` | Đọc kịch bản dán vào, chia đoạn, ước tính tiền dịch, nhận ra tiếng của video và chọn sẵn tiếng để dịch | `readScript`, `paragraphs`, `parts`, `guessUsd`, `isIn`, `aim` |
| `tongue.ts` | Các tiếng dịch sang được và tên của chúng | `TONGUES`, `tongue`, `tongueName` |
| `ai.ts` | Claude, dịch từ khóa, dịch kịch bản, góp ý ngách, kiểu `Asker` | `askClaude`, `translate`, `translateNext`, `aiPrompt`, `askAi` |
| `gemini.ts` | Gemini và lấy kịch bản | `askGemini`, `pullNext`, `checkGemini` |
| `openai.ts` | ChatGPT | `askChatgpt`, `checkChatgpt` |
| `split.ts` | Chia nhỏ ngách | `splitNext`, `splitId`, `DEPTH` |
| `spark.ts` | Gợi ý chủ đề, Ghép ngách | `sparkNext`, `LIKES`, `MAKES`, `AVOID` |
| `pitch.ts` | 10 video để làm | `pitchNext`, `pitchId`, `LEVELS` |
| `draft.ts` | Bài đang viết: các bước, mọi thay đổi, chỗ cần kiểm tra, phần cần dịch lại | `change`, `cleanDraft`, `checks`, `stale`, `whole`, `resume` |
| `write.ts` | Lời dặn AI khi viết và dịch bài | `writeOpenings`, `writeOutline`, `writePart`, `translateDraft` |
| `telling.ts` | Phân tích cách kể của một video | `tellingOf`, `cleanTelling` |
| `digest.ts` | Ý chính và hỏi đáp về kịch bản, tách mốc phút để làm nút bấm | `pointsOf`, `answerOf`, `times` |
| `sync.ts` | Giữ giọng AI đi cùng video đang chạy: chỗ của từng đoạn, tốc độ đọc, lúc nào video phải chờ | `Pacer`, `slots`, `fit`, `partAt` |
| `voice.ts` | Giọng đọc: 30 giọng, ba nguồn và thứ tự đổi nguồn, chia bản dịch thành đoạn để đọc, nhờ AI xem ai nói câu nào | `VOICES`, `VOICE_MODELS`, `mouths`, `stretches`, `castOf`, `voicesOf` |
| `recite.ts` | Đọc nhiều đoạn thành tiếng: lấy tiếng có sẵn, phần thiếu thì hỏi lần lượt các nguồn | `recite` |
| `lots.ts` | Chọn các đoạn đi chung một lượt để tốn ít lượt nhất | `lot`, `needed`, `AHEAD` |
| `wav.ts` | Ghép, nối và cắt tệp tiếng | `toWav`, `joinWav`, `cutWav` |
| `tapes.ts` | Giữ tiếng đã đọc trên máy | `Tapes` |
| `cloud.ts` | Giọng đọc của Google Cloud, đếm số chữ đã gửi | `speakCloud`, `checkCloud`, `Meter` |
| `find.ts` | Tìm chữ trong kịch bản, không cần dấu, qua được chỗ nối hai câu | `spots`, `hunt` |
| `subtitle.ts` | Kịch bản thành file chữ, file phụ đề, đếm chữ và thời gian đọc | `asText`, `srt`, `sizeOf` |
| `clock.ts` | Ước tính còn bao lâu nữa AI viết xong | `timeLeft`, `spanText` |
| `spare.ts` | Đổi sang key dự phòng khi key đang dùng hết lượt | `Spares` |
| `models.ts` | Model và giá của ba AI, lời báo khi key không dùng được model | `MODELS`, `DEFAULT_MODEL`, `modelOf`, `costOf` |
| `assistant.ts` | Lời dặn trợ lý, chọn phần nào của người dùng được gửi, làm sạch cuộc trò chuyện | `prepare`, `reply`, `mine`, `seek`, `versions`, `cleanTalks` |
| `room.ts` | Giữ các cuộc đang trả lời: hỏi, dừng, sửa, ghim, đổi bản trả lời, hai cuộc cùng lúc | `Room` |
| `typing.ts` | Đang gõ dở `/` hay `@`, điền chữ đã chọn, mục nào còn được nhắc | `typing`, `fill`, `named`, `mentions` |
| `pieces.ts` | Tách câu trả lời thành từng ý tưởng, chọn cụm từ để quét | `pieces`, `phrases` |
| `code.ts` | Tên ngôn ngữ và màu chữ của đoạn mã | `codeName`, `paint`, `looksCode` |
| `guide.ts` | Tách tài liệu thành từng mục, chọn mục hợp với câu hỏi, tìm khi đang gõ dở | `GUIDES`, `readGuide`, `choose`, `helpTitle`, `lookup` |
| `rich.ts` | Chữ AI viết thành đoạn, danh sách, bảng, nút mở trang | `blocks`, `plainOf`, `pageText` |
| `attach.ts` | Kiểm tra tệp, AI nào đọc được loại nào, khuôn gửi của từng AI | `checkFile`, `takes`, `inText`, `MAX_BYTES` |
| `choice.ts` | Model nào đang khóa và vì sao, đề xuất model nào | `locked`, `offers`, `advice` |
| `draw.ts` | AI nào vẽ bằng model nào, giá, khổ ảnh, câu nào là nhờ vẽ | `BRUSH`, `SHAPES`, `RATIO`, `wantsArt` |
| `live.ts` | Đọc JSON viết dở, gửi thưa ra | `loose`, `paced` |
| `prefs.ts` | Lựa chọn cá nhân, chọn AI, giờ yên tĩnh, chỗ đặt cửa sổ | `cleanPrefs`, `DEFAULTS`, `writer`, `isQuiet`, `place` |
| `backup.ts` | Gói và mở file sao lưu | `pack`, `unpack`, `tooOld` |
| `gift.ts` | Gói một ngách ra file để gửi, đọc và thêm ngách được gửi | `wrap`, `open`, `inside`, `put` |
| `terms.ts` | Đã đồng ý điều khoản chưa, số bản của điều khoản | `TERMS`, `agreed` |
| `cat.ts` | Mèo nhìn về phía chuột khi chuột ở gần | `gaze`, `NEAR` |
| `report.ts` | Nhớ lỗi gần đây, soạn bản báo lỗi, che thông tin riêng | `Faults`, `report`, `mask`, `issueUrl` |
| `export.ts` | Excel và HTML để in PDF | `rowsToExcel`, `nichesToExcel`, `nicheToHtml` |
| `health.ts` | Các dòng trong bảng Tình trạng app, dòng bản quyền | `signs`, `queueFacts`, `rights` |
| `zone.ts` | Các múi giờ hay dùng, giờ ở một nơi, chênh bao nhiêu so với máy | `ZONES`, `clockAt`, `apart` |
| `scene.ts` | Tên các cảnh nền, lịch đổi cảnh theo mùa, số hạt theo cỡ cửa sổ | `SCENES`, `sceneOf`, `amount` |
| `banter.ts` | Bộ câu vui của mèo chia theo lúc, việc nào ứng với lời nào, chọn câu sao cho thưa và không lặp | `LINES`, `moodOf`, `timeMood`, `Banter` |
| `update.ts` | Trạng thái cập nhật, đọc phần Có gì mới | `Updates`, `newer`, `changes`, `recent` |
| `lang.ts` | Tra bản dịch, kiểu số và ngày | `tr`, `trs`, `fill`, `pick`, `locale` |
| `en.ts` | Bảng dịch tiếng Anh, chia nhóm theo file | `EN` |

## src/main

`preload.ts` chỉ 14 dòng: đưa `window.api` sang giao diện.

`main.ts` theo thứ tự từ trên xuống:

1. Thư mục dữ liệu, ngôn ngữ lúc mở, mã ứng dụng Windows, khóa một phiên.
2. `http`, đọc và ghi key (`getKey`, `storeKeys`).
3. `ctx` và `open()`: mở đúng kho dữ liệu, tạo `Service` và `Queue`.
4. Các hàm phụ: thể loại đã dịch, việc AI đang chạy, chạy nền, màu nền, chọn AI (`chosen`, `asker`, `helper`).
5. `EDITABLE` (trường của ngách được phép sửa), `LINKS` (trang được phép mở).
6. Cập nhật (`shelf`, `updates`), lưu file, ảnh bìa, nhập CSV, bộ lọc.
7. Wikipedia và bộ nhớ theo tháng (`kept`).
8. Sao lưu, khôi phục.
9. PDF, Dành cho bạn, Google Trends.
10. **`handlers`**: mọi lệnh giao diện gọi được, rồi `ipcMain.handle('api')`.
11. Thông báo (`pop`, `deliver`, `tell`, `goals`), `daily`.
12. Cửa sổ, khay hệ thống, luật trình phát, `app.whenReady` với các lịch chạy nền.

## src/ui

**Khung:**

| File | Việc |
|---|---|
| `index.html` | Khung trang và CSP |
| `index.tsx` | Khởi động, menu, đổi trang, trạng thái dùng chung (`Ctx`), lời báo |
| `lib.tsx` | `call`, `callLive`, `useApp`, `useAi`, danh sách menu `NAV`, các nhóm của Cài đặt `PARTS`, biểu tượng `Icon`, `Flag`, `Country`, `Dialog`, cách viết số và ngày |
| `style.css` | Toàn bộ kiểu dáng |
| `motion.ts` | Phần hiệu ứng cần mã: vạch menu trượt, hộp thoại mờ dần |
| `trx.ts` | Dịch câu có phần tử giao diện ở giữa |
| `Swap.tsx` | Nút **Đổi sang …** cạnh lời báo lỗi của AI (`Swap`, `Trade`) |
| `Brain.tsx` | Danh sách chọn AI và model, cái chưa dùng được thì khóa kèm lý do |
| `css.d.ts` | Cho TypeScript biết file `.css` là hợp lệ |

**Trang và phần dùng lại:**

| File | Việc |
|---|---|
| `ForYou.tsx`, `Search.tsx`, `Queue.tsx`, `Keywords.tsx`, `Durable.tsx`, `Follow.tsx`, `Stock.tsx`, `Saved.tsx`, `Ideas.tsx`, `ThumbTest.tsx`, `Settings.tsx` | Mỗi file một trang |
| `Today.tsx`, `TodayAi.tsx` | Các phần của trang Dành cho bạn: ô hỏi, chủ đề hôm nay, việc hôm nay, tuần này, làm tiếp, và ba hộp nhờ AI |
| `Hunt.tsx`, `Probe.tsx`, `Picks.tsx`, `NicheDialog.tsx` | Các phần của trang Từ khóa: ô mở rộng và bản đồ cụm, thẻ xem kỹ, ba ngách trong ngày (cũng hiện ở Dành cho bạn), hộp biến từ thành ngách |
| `Basket.tsx` | Rổ từ khóa: khay ở trang Từ khóa, nút nhỏ trên đầu mèo ở trang khác, nút hiện ra khi bôi đen chữ, nút từ khóa `Word` |
| `gauges.ts` | Nhớ số đã đo của từng từ và đo lần lượt (`useMeasuring`) |
| `Reel.tsx` | Hàng thẻ kéo ngang (`Reel`) và thẻ xem nhanh khi rê chuột (`QuickCard`) |
| `Asking.tsx` | Một câu hỏi AI chữ về dần, dùng chung cho Danh sách chờ và Dành cho bạn (`useAsking`, `AskState`, `AskButton`) |
| `QueueAdd.tsx`, `QueueRow.tsx`, `QueueEdit.tsx`, `QueueMerged.tsx`, `QueueAi.tsx` | Các phần của trang Danh sách chờ: khung thêm từ khóa, một mục, hộp sửa, bảng gộp, phần nhờ AI dùng chung |
| `Channel.tsx`, `ChanSeek.tsx`, `ChanOne.tsx`, `ChanMap.tsx`, `ChanTalk.tsx`, `ChanCards.tsx`, `ChanNumbers.tsx`, `ChanHow.tsx`, `ChanAi.tsx` | Các phần của trang Soi kênh |
| `FollowBrief.tsx`, `FollowList.tsx`, `FollowAi.tsx` | Các phần của trang Kênh theo dõi |
| `Pull.tsx` | Lấy đủ kịch bản của vài video trước khi hỏi AI, dùng chung cho Soi kênh và Kênh theo dõi |
| `ChanNote.tsx` | Ghi mốc view và lý do theo dõi của một kênh, dùng chung cho Soi kênh và Kênh theo dõi |
| `Lands.tsx`, `LandStart.tsx`, `LandMap.tsx`, `LandCard.tsx`, `LandPick.tsx`, `Duel.tsx` | Các phần của trang So nước |
| `landstore.ts` | Chủ đề đang so, nằm ngoài trang nên sang trang khác vẫn đọc tiếp. Có cả mũ của mèo (`wearHat`) |
| `Perch.tsx` | Mèo chạy từ góc tới một chỗ trên trang, dùng ở Từ khóa và So nước |
| `Guard.tsx` | Chắn lỗi hiển thị: bọc từng trang, mèo và cả app. Trang mới thêm vào `index.tsx` cũng phải bọc |
| `Talk.tsx`, `Turn.tsx`, `AskBox.tsx` | Trang Chat với AI, một lượt hỏi đáp `Exchange` và nút chỉ có hình `Tool`, ô nhắn tin có `/` và `@` cùng hộp Câu dặn mẫu |
| `Keep.tsx`, `Rich.tsx`, `Papers.tsx` | Lưu câu trả lời vào app, chữ trả lời đã định dạng, ảnh và tệp đính kèm |
| `Art.tsx` | Ảnh AI đã vẽ cùng các nút của nó, chỗ trống trong lúc chờ. Khung xem lớn là `Enlarge` trong `Cover.tsx` |
| `Hints.tsx` | Ô gõ có danh sách gợi ý `HintInput` |
| `Jump.tsx` | Hộp Đi nhanh `Jump` và phím tắt chung của app `useKeyboard` |
| `Results.tsx`, `Channels.tsx`, `Titles.tsx` | Bảng kết quả dùng ở nhiều trang; menu ba chấm nằm ở `rowActions` |
| `Hold.tsx`, `Marks.tsx`, `Waiting.tsx`, `Recent.tsx` | Thanh lọc và khung bảng đứng yên khi cuộn, nút Đã lưu và nhãn Đã xem, khung chờ, Tìm gần đây |
| `Pick.tsx` | Chọn nhiều mục: `usePicks`, ô chọn `Tick`, `TickAll`, thanh nút `Batch` |
| `Options.tsx`, `CategoryPicker.tsx`, `Translate.tsx`, `More.tsx` | Ô chọn khi quét, cây thể loại, nút dịch, nút lấy thêm |
| `Cover.tsx`, `Player.tsx`, `Script.tsx`, `Comments.tsx` | Khung xem ảnh, video, kịch bản, bình luận |
| `Similar.tsx`, `Split.tsx`, `Spark.tsx`, `Pitch.tsx` | Trang Video tương tự, hộp Chia nhỏ, hộp Chưa biết làm gì, hộp 10 video để làm |
| `Lines.tsx`, `Digest.tsx` | Trong hộp Kịch bản: câu, đoạn và ô tìm chữ; thẻ Ý chính và Hỏi AI |
| `Listen.tsx`, `Voices.tsx`, `Dub.tsx` | Nghe bản dịch: điều khiển việc đọc và thanh nghe; hộp chọn giọng; khung Lồng tiếng |
| `Doing.tsx` | Từng bước app đang làm trong lúc chờ AI, kèm đồng hồ |
| `Write.tsx`, `How.tsx` | Trang Viết kịch bản, phần Phân tích cách kể |
| `Welcome.tsx` | Màn hình chào bốn bước, và trang hỏi đồng ý cho người đang dùng app |
| `KeySteps.tsx`, `Privacy.tsx` | Cách lấy từng key; câu về điều khoản và danh sách app gửi gì ra ngoài. Dùng chung cho màn hình chào và Cài đặt |
| `Report.tsx`, `Gift.tsx` | Hộp Báo lỗi; hộp gửi ngách; `useGift` mở ngách được gửi, dùng ở Ngách đã lưu và ở khung hỗ trợ |
| `Online.tsx` | Nút Online trên thanh tiêu đề và bảng tình trạng app |
| `Clock.tsx` | Đồng hồ trên thanh tiêu đề và bảng Giờ thế giới |
| `Scene.tsx` | Vẽ nền động lên canvas (`Backdrop`), ô chọn cảnh có xem thử (`ScenePicker`) |
| `banter.ts` | `useBanter`: nghe app vừa làm gì (`listen` trong `lib.tsx`), đếm giờ vắng mặt, nhờ mèo nói |
| `Cat.tsx`, `Helper.tsx` | Con mèo biết cử động; khung hỗ trợ và các màn trong khung, câu mèo nói `Mew` (gọi bằng `app.mew`) |
| `Menu.tsx`, `Row.tsx`, `Chart.tsx`, `Update.tsx` | Menu ba chấm, dòng cài đặt, biểu đồ, nút và hộp cập nhật |
| `Fonts.tsx` | Hai dòng Phông chữ, Cỡ chữ trong Cài đặt và hộp tìm phông |

Các trang Dành cho bạn, Tìm ngách, Soi kênh, Kênh theo dõi, Tìm trong kho, Độ bền chủ đề, Thử ảnh bìa được giữ nguyên khi chuyển trang (chỉ ẩn đi). Các trang khác dựng lại mỗi lần mở.

## Các file ở ngoài src

| File | Việc |
|---|---|
| `package.json` | Số bản, các lệnh `npm`, cấu hình đóng gói (phần `build`) |
| `build.mjs` | Gộp mã, chép ảnh cờ của đúng các nước đang có, chép biểu tượng, chép ba file hướng dẫn vào `dist/huong-dan` cho trợ lý chat và mèo hỗ trợ đọc, chép `build/release-notes.md` cho phần Có gì mới |
| `tsconfig.json` | Luật kiểm tra kiểu |
| `build/release-notes.md` | Phần "Có gì mới", đọc cả trong app lẫn khi đăng GitHub |
| `.github/workflows/phat-hanh.yml` | Đẩy thẻ `v1.2.3` thì tự kiểm tra, đóng gói, đăng |
| `docs/thiet-ke-app-tim-ngach.md` | Nhật ký thiết kế: vì sao từng tính năng được làm như vậy, theo từng bản |
| `docs/ke-hoach-dung.md` | Kế hoạch dựng bản đầu, chỉ để tham khảo |

## Cách viết mã trong dự án

- Chú thích và tên hiển thị bằng tiếng Việt; tên hàm, biến bằng tiếng Anh ngắn.
- Dòng dài, ít xuống dòng, không chấm phẩy cuối dòng. Giữ đúng kiểu này khi sửa để dễ xem khác biệt.
- Chú thích nói **vì sao**, nhất là chỗ né lỗi của Windows, Chromium hay YouTube. Đừng xóa những chú thích đó khi dọn mã.
- **File giao diện chỉ `import type` từ các file core có dùng `db.ts`** (`gift.ts`, `backup.ts`). Lấy giá trị từ đó thì `npm run check` vẫn qua nhưng `npm run build` báo không tìm thấy `node:sqlite`, vì cửa sổ không có phần đó.
- Không thêm thư viện nếu vài dòng mã làm được.
- Lỗi cho người dùng thì ném `AppError` với câu đã bọc trong `tr`.
