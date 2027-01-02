# 9. Chuẩn bị máy và kiểm thử

- [Chuẩn bị máy để sửa mã](#chuẩn-bị-máy-để-sửa-mã)
- [Các lệnh hay dùng](#các-lệnh-hay-dùng)
- [Bài thử nhanh](#bài-thử-nhanh)
- [Bài chạy app thật](#bài-chạy-app-thật)
- [Bài báo video mới](#bài-báo-video-mới)
- [Bài cập nhật thật](#bài-cập-nhật-thật)
- [Sửa phần nào thì chạy phần nào](#sửa-phần-nào-thì-chạy-phần-nào)
- [Phần không tự thử được](#phần-không-tự-thử-được)
- [Viết bài thử mới](#viết-bài-thử-mới)

## Chuẩn bị máy để sửa mã

Cần Windows 10 hoặc 11, [Node.js](https://nodejs.org/) 26 trở lên và [Git](https://git-scm.com/).

```powershell
git clone https://github.com/staciousvu/tim-ngach.git E:\Tim-ngach
```

```powershell
npm ci
```

```powershell
npx install-electron
```

```powershell
npm start
```

- Đặt dự án ở thư mục có đường dẫn **ngắn**, như `E:\Tim-ngach`. Đường dẫn dài làm công cụ đóng gói báo "could not open file".
- `npx install-electron` tải phần chạy của Electron. Bỏ qua cũng chạy được `npm start` (tự tải ở lần đầu), nhưng `npm run dist` thì cần có sẵn.
- `npm start` dùng **cùng thư mục dữ liệu** với app đã cài, và cùng khóa một phiên: app thật đang mở thì cửa sổ của nó hiện lên thay vì bản đang sửa. Muốn chạy riêng, không đụng dữ liệu thật:

```powershell
$env:TIMNGACH_DATA="$env:TEMP\timngach-thu"; npm start
```

Biến này còn hiệu lực tới khi đóng cửa sổ PowerShell đó.

## Các lệnh hay dùng

| Lệnh | Việc |
|---|---|
| `npm run check` | Kiểm tra kiểu |
| `npm test` | Mọi bài thử nhanh. Không cần mạng, không cần key |
| `npm run build` | Gộp mã vào `dist` |
| `npm start` | Build rồi mở app |
| `node tests/e2e.mjs` | Chạy app thật bằng dữ liệu mẫu. **Phải build trước** |
| `npm run dist` | Build rồi đóng gói bộ cài vào `release` |

Chạy riêng một nhóm bài thử nhanh:

```powershell
node --test --test-name-pattern="danh sách chờ" "tests/*.test.ts"
```

## Bài thử nhanh

| File | Canh giữ |
|---|---|
| `core.test.ts` | Quét, bộ nhớ, lọc, danh sách chờ, video mới, sao lưu, kịch bản, Gemini, cập nhật, và các quy tắc giao diện trong `style.css` |
| `lang.test.ts` | Đủ bản dịch, không sót chữ Việt, đúng chỗ điền |
| `live.test.ts` | Đọc JSON viết dở, chữ hiện dần |
| `spare.test.ts` | Key dự phòng: khi nào đổi key, khi nào quay về, lỗi nào không đổi |
| `lots.test.ts` | Gộp đoạn vào một lượt, cắt tiếng đúng chỗ, giữ tiếng trên máy, thứ tự đổi nguồn |
| `recite.test.ts` | Đọc nhiều đoạn: số lượt tốn, đổi nguồn khi hết lượt, tắt tự đổi, dừng khi gần hết phần miễn phí |
| `cloud.test.ts` | Google Cloud: cách gọi, chia đoạn dài, lời báo lỗi, đếm chữ theo tháng |
| `clock.test.ts` | Ước tính còn bao lâu nữa thì xong |
| `transcript.test.ts` | Dịch sang nhiều tiếng, tìm chữ, file chữ, file phụ đề, đếm chữ, ý chính, hỏi đáp, sao lưu các phần đó |
| `openai.test.ts` | ChatGPT: lỗi, thử lại, tính tiền, không lộ key |
| `models.test.ts` | Chọn model: mã lạ về mặc định, tính tiền, lời báo khi key không dùng được |
| `assistant.test.ts` | Chat với AI: chọn mục hướng dẫn, phần được gửi, không lộ số YouTube, định dạng chữ, dừng, sửa, hỏi lại, sao lưu |
| `chat.test.ts` | Trang chat: màu đoạn mã, tách ý tưởng, gõ `/` và `@`, nhiều bản trả lời, sửa câu cũ, ghim, AI đặt tên, tìm trong nội dung, câu dặn mẫu |
| `draw.test.ts` | Tạo ảnh: nhận ra câu nhờ vẽ, cách gọi và lỗi của hai hãng, model nào khóa, sửa tiếp ảnh, dừng, sao lưu, nút trong ô nhắn tin không gửi nhầm |
| `attach.test.ts` | Loại tệp, cỡ tệp, khuôn gửi của từng AI, model nào khóa, đề xuất model nào |
| `spark.test.ts`, `split.test.ts`, `pitch.test.ts` | Gợi ý chủ đề, chia nhỏ ngách, 10 video |
| `health.test.ts` | Tình trạng app: mạng, key, key đang nghỉ, danh sách chờ, bản mới; dòng bản quyền |
| `queue.test.ts` | Danh sách chờ: thứ tự, nhóm, hẹn giờ, lặp lại, sửa, hoàn tác, gộp, Excel, đọc chữ dán vào, ước tính, câu mèo nói, năm việc nhờ AI, sao lưu |
| `lasting.test.ts` | Độ bền chủ đề: kết luận, điểm, mùa, đỉnh, ước đoán, đường xu hướng |
| `topics.test.ts` | Nhánh nhỏ, số từng ngày, chủ đề đang lên, theo dõi và đổi chiều, nhờ AI, báo cáo, sao lưu |
| `hints.test.ts` | Gợi ý khi gõ: khớp chữ, thứ tự, giới hạn, gõ sai chính tả, Wikipedia hỏng thì im lặng |
| `draft.test.ts`, `write.test.ts` | Bài đang viết, chỗ cần kiểm tra, lời dặn AI, dịch, phân tích cách kể |
| `gift.test.ts` | Gửi và mở ngách: có gì, không có gì trong file, file hỏng, hoàn tác, không lẫn với bản sao lưu |
| `report.test.ts` | Đồng ý điều khoản, nhớ lỗi, che thông tin riêng, link GitHub không quá dài |
| `help.test.ts` | Mèo hỗ trợ: trang nào ra bài hướng dẫn nào, tìm khi gõ dở, ba bản gần nhất, đọc link, mắt nhìn theo chuột |
| `today.test.ts` | Nhật ký, chuỗi ngày, tuần, ba việc hôm nay, nhãn Mới, bốn việc nhờ AI ở Dành cho bạn và chúng gửi gì |
| `hunt.test.ts` | Gom cụm, lọc từ rác, tín hiệu lên xuống, từ đã đi tới đâu, từ bị bỏ quên, rổ, ba việc nhờ AI ở Từ khóa và chúng gửi gì |
| `hooks.test.ts` | Hàm `use…` của React không nằm trong nhánh, trong thuộc tính của thẻ hay sau `return`. Sai là giao diện sập |
| `lands.test.ts` | Nhóm nước, mức quan tâm, sáu điều cần biết, chọn nước đáng xem, nước đã chốt, bản đồ, số của Ngân hàng Thế giới, hai việc nhờ AI và chúng gửi gì |
| `landstart.test.ts` | Trang đầu của So nước: bộ lọc chuyện kể được lâu, màu bản đồ, nước của bạn, nước mở sẵn, các lần so gần đây, chủ đề AI chọn và nó gửi gì |
| `vui.test.ts` | Đồng hồ và giờ mùa hè, lịch đổi cảnh theo mùa, mức trần số hạt, mèo nói thưa và không lặp câu |
| `fakes.ts` | Không phải bài thử: câu trả lời giả của ba AI |

Đây là hàng rào chính. Luôn chạy **trọn bộ** trước khi lưu vào Git. GitHub cũng chạy lại trước khi đăng bản mới.

## Bài chạy app thật

`tests/e2e.mjs` mở app thật trong một thư mục dữ liệu tạm, bấm qua các trang bằng dữ liệu mẫu, chụp ảnh và kiểm tra.

```powershell
npm run build
```

```powershell
node tests/e2e.mjs
```

Chỉ chạy một phần:

| Thêm vào lệnh | Phần | File |
|---|---|---|
| (không thêm) | Cả app, tiếng Việt | `e2e.mjs` |
| `--kich-ban` | Xem video, kịch bản, dịch | `e2e-video.mjs` |
| `--lay-kich-ban` | Hộp Lấy kịch bản ở menu ba chấm: chữ hiện dần, cuộn theo, đóng giữa chừng, hết lượt, tìm chữ, song ngữ, dịch sang tiếng khác, tải về, ý chính, hỏi AI, viết bài từ mẫu, tiếng Anh | `e2e-lay-kich-ban.mjs` |
| `--nghe` | Lồng tiếng và giọng AI đọc: video chạy cùng giọng và tắt tiếng gốc, chữ sáng đúng câu, tua và dừng từ app hay từ trình phát, video chờ khi chưa có giọng, cách đọc lúc video dừng, chọn giọng, tự đổi nguồn khi hết lượt, thêm key Google Cloud, nghe lại không tốn lượt, tiếng Anh. Tiếng giả là tiếng ồn có quãng nghỉ để app cắt, cửa sổ tắt tiếng | `e2e-nghe.mjs` |
| `--key` | Key dự phòng: thêm, trùng, tự chuyển khi hết lượt, xóa | `e2e-key.mjs` |
| `--giao-dien` | Ô chọn, ô đánh dấu, công tắc | `e2e-nut.mjs` |
| `--chia-nho` | Chia nhỏ ngách, chữ hiện dần | `e2e-chia.mjs`, `e2e-ai.mjs` |
| `--goi-y` | Chưa biết làm gì, Ghép ngách | `e2e-goi-y.mjs` |
| `--viet` | 10 video để làm, Viết kịch bản từ đầu tới cuối, chọn model, nút gợi ý ở Bạn tự chấm. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-viet.mjs` |
| `--cai-dat` | Trang Cài đặt | `e2e-caidat.mjs` |
| `--hieu-ung` | Hiệu ứng chuyển động | `e2e-hieuung.mjs` |
| `--ngon-ngu` | Đi hết app bằng tiếng Anh | `e2e-ngonngu.mjs` |
| `--tai-ve` | Chọn nơi lưu, tải ảnh bìa, xuất Excel và PDF | `e2e-taive.mjs` |
| `--go-tu` | Gợi ý khi gõ ở ô Từ khóa: chuột, bàn phím, gõ sai, mất mạng, cửa sổ nhỏ, nền tối | `e2e-go-tu.mjs` |
| `--ket-qua` | Ô tìm thu gọn, bộ lọc và tên cột đứng yên, Đã lưu, Đã xem, Tìm gần đây, khung chờ | `e2e-ketqua.mjs` |
| `--chon` | Chọn nhiều video, kênh; Hoàn tác khi bỏ mẫu, xóa ngách, xóa ý tưởng. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-chon.mjs` |
| `--do-ben` | Độ bền chủ đề với Wikipedia và AI giả: trang đầu, kết luận, sáu thẻ, đỉnh, nhờ AI, theo dõi, gắn ngách, xuất ảnh PDF Excel, cửa sổ nhỏ, nền tối | `e2e-do-ben.mjs` |
| `--hang-cho` | Danh sách chờ với AI giả: gợi ý hiện dần, dịch, chia nhóm, mẫu quét, đổi thứ tự, tiến độ, xem nhanh, gộp, gỡ mục ra ít video, chọn nhiều, xuất Excel, cửa sổ nhỏ, nền tối, tiếng Anh. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-hang-cho.mjs` |
| `--online` | Nút Online, bảng tình trạng, lúc mất mạng, dòng bản quyền ở ba cỡ cửa sổ | `e2e-online.mjs` |
| `--tu-khoa` | Trang Từ khóa: cụm, ba ngách, thẻ xem kỹ, rổ, mèo, xếp bộ, nhắc từ bỏ quên, cửa sổ nhỏ, nền tối, tiếng Anh | `e2e-tukhoa.mjs` |
| `--so-nuoc` | Trang So nước: trang đầu có số sẵn, chủ đề AI chọn, so gần đây, bản đồ, AI chọn nước và viết dần, thẻ nước, hai nước cạnh nhau, chốt và hoàn tác, mất mạng giữa chừng, cửa sổ nhỏ, nền tối, tiếng Anh | `e2e-sonuoc.mjs` |
| `--soi-kenh` | Trang Soi kênh: gợi ý khi gõ, các câu rút ra, bản đồ video, kéo mốc, AI giả kể và trả lời, mèo hỏi lại, bốn thẻ, nhiều link, tìm theo tên, so kênh, cửa sổ nhỏ, nền tối, tiếng Anh | `e2e-kenh.mjs` |
| `--theo-doi` | Trang Kênh theo dõi: điểm tin, đã xử lý, ghim và tạm ngưng, đổi mốc, kiểm tra đề tài, đặt cạnh ảnh bìa, AI giả, điểm tin ở Dành cho bạn, cửa sổ nhỏ, nền tối, tiếng Anh | `e2e-theo-doi.mjs` |
| `--dau-trang` | Trang Dành cho bạn: ba thẻ hôm nay, bốn việc nhờ AI, hàng kéo ngang, góc kiểu kênh, Xem tất cả, nền động, cửa sổ nhỏ, tiếng Anh | `e2e-dautrang.mjs` |
| `--vui` | Đồng hồ nhảy giây và đổi múi giờ, từng cảnh nền ở nền sáng và tối, mức tốn máy, mèo hỏi lúc vắng và chào lúc quay lại | `e2e-vui.mjs` |
| `--menu` | Menu trái ở ba cỡ cửa sổ, từ khóa đang lên hai cột, thẻ video cao bằng nhau, trang Soi kênh lúc chưa soi, Ctrl+K, Ctrl+F | `e2e-menu.mjs` |
| `--chat` | Chat với AI: tạo ảnh và sửa ảnh, hỏi, dừng, sửa, hai cuộc cùng lúc, đổi model, đính kèm, hết lượt, câu hỏi tiếp, trả lời bằng model khác, sửa câu cũ, gõ `/` và `@`, lưu vào app, ghim, tìm, đổi tên, xóa, nút Hỏi AI, Về bạn, cửa sổ nhỏ và lớn, nền tối. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-chat.mjs` |
| `--chao` | Màn hình chào, key sai và đúng, đồng ý hay không đồng ý, người đang dùng app được hỏi lại, gửi và mở ngách, Báo lỗi. Tự đóng mở app vài lần. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-chao.mjs` |
| `--meo` | Mèo hỗ trợ: cử động, khung hỗ trợ, tra hướng dẫn, dán link, ghi ý tưởng, không che nút ở trang nào, mức tốn máy. Phần nào hỏng vẫn chạy tiếp phần sau rồi báo gộp | `e2e-meo.mjs` |

Thử đúng bản đã đóng gói thì thêm đường dẫn:

```powershell
node tests/e2e.mjs release/win-unpacked/TimNgach.exe --cai-dat
```

- Ảnh chụp nằm ở `%TEMP%\timngach-shots`, hoặc thư mục trong biến `SHOTS`. **Nên mở ra xem**: bài thử không biết thế nào là xấu.
- Mỗi lần chụp, bài thử báo lỗi nếu menu hay trang bị tràn ngang. Có lỗi nào trong console của cửa sổ thì cả bài hỏng.
- Sửa `style.css` thì chạy thêm với biến `SO_VOI`, ví dụ `$env:SO_VOI = 'v1.34.0'`. Mỗi lần chụp, bài thử so từng phần tử với kiểu dáng của bản ấy, cuối bài ghi ra màn hình nào lệch. Chỗ cố ý sửa cũng bị ghi ra, nên đọc rồi tự xét. Trang Chat với AI không được so.
- Bài thử tìm nút theo **chữ hiện trên màn hình**, nên đổi chữ của nút thì phải sửa bài thử.
- Sau một lần quét, ô tìm ở Tìm ngách đang thu gọn. Bước nào cần gõ từ khóa hay chọn nước thì bấm **Sửa** trước (hàm `form` trong `e2e.mjs`).
- Mọi bài khác đi qua màn hình chào bằng `enter` trong `e2e-vao.mjs`. Đổi chữ của nút ở màn hình chào thì sửa ở đó và ở `e2e-chao.mjs`.
- Đừng bấm vào cửa sổ thử khi bài đang chạy. Riêng `--chao` và `--meo` cho cửa sổ bỏ qua chuột thật.
- Đừng chạy `npm run build` trong lúc bài này đang chạy: nó xóa `dist`.
- Bài thử không đụng mục khởi động cùng Windows, và tự xóa lối tắt mà Windows tạo ra trong menu Start khi app thử bật thông báo.

## Bài báo video mới

```powershell
node tests/notice.mjs
```

Dùng key giả và YouTube giả lập, không có gì ra mạng. Kiểm tra thông báo khi kênh theo dõi có video chạm mốc, ngách tự quét có video mới, và giờ yên tĩnh.

## Bài cập nhật thật

```powershell
node tests/update.mjs
```

Đóng gói hai bản của một app thử tên khác, cài bản cũ, cho nó tự cập nhật từ một máy chủ trên máy này, rồi kiểm tra app mở lại ở bản mới. App thật không bị đụng tới. Lâu hơn các bài khác nhiều vì phải đóng gói hai lần; thêm `--giu` để dùng lại hai bản đã đóng gói. Chỉ cần chạy khi sửa phần cập nhật, `package.json` phần `build`, hoặc lên bản mới của electron-builder, electron-updater.

## Sửa phần nào thì chạy phần nào

`npm run check` và `npm test` thì lần nào cũng chạy trọn. Bài chạy app thật chỉ cần phần liên quan:

| Vừa sửa | Chạy thêm |
|---|---|
| Quét, bộ lọc, danh sách chờ, kênh, ngách, ý tưởng, thử ảnh bìa, sao lưu | `node tests/e2e.mjs` |
| Trang Danh sách chờ | `--hang-cho` |
| Xem video, kịch bản, giọng đọc | `--kich-ban`, `--lay-kich-ban` và `--nghe`, vì chung `Script.tsx` |
| Chia nhỏ, AI hiện dần | `--chia-nho` |
| Gợi ý chủ đề | `--goi-y` |
| 10 video, Viết kịch bản, chọn model | `--viet` |
| Cài đặt, key, chọn AI | `--cai-dat` và `--key` |
| Trang Chat với AI, chọn model, đính kèm | `--chat`, và `--cai-dat` nếu sửa Về bạn |
| File 1, 2, 11 của tài liệu này | `npm test`, vì trợ lý chat đọc chúng |
| Nơi lưu, tải ảnh, xuất file | `--tai-ve` |
| Gợi ý khi gõ từ khóa | `--go-tu`, và `--ket-qua` vì chung trang |
| Trang kết quả, Đã lưu, Đã xem | `--ket-qua` |
| Chọn nhiều, Hoàn tác | `--chon` |
| Menu trái, ô Đi nhanh, phím tắt, thẻ video | `--menu` |
| Trang Soi kênh | `--soi-kenh`, `--menu` |
| `style.css`, ô chọn, nút | `--giao-dien`, rồi cả bài vì ảnh hưởng mọi trang |
| `motion.ts`, hiệu ứng | `--hieu-ung` |
| Mèo hỗ trợ, `--end`, thứ gì dính ở đáy trang | `--meo` |
| Câu chữ, bản dịch | `--ngon-ngu` |
| Thông báo, việc hằng ngày, video mới | `node tests/notice.mjs` |
| Cập nhật app, đóng gói | `node tests/update.mjs` |

Trước khi phát hành, chạy ít nhất một phần bằng **bản đã đóng gói**. Báo lại phần nào không chạy.

## Phần không tự thử được

Cần người dùng thật với key thật:

- Trả lời thật của Gemini, ChatGPT, Claude. Bài thử dùng câu trả lời giả đúng kiểu của họ.
- Video YouTube phát được trong app.
- Hạn mức thật của YouTube.
- Thông báo bấm từ Trung tâm thông báo của Windows.

Không dùng key thật của người dùng trong bài thử, và không ghi key vào mã hay vào Git.

## Viết bài thử mới

- Phần xử lý ở `src/core`: viết trong `*.test.ts`, dùng `new Store(':memory:')`, truyền `http` giả và giờ giả. Không gọi mạng thật.
- Sửa lỗi thì viết bài thử tái hiện lỗi **trước**, thấy nó hỏng, rồi mới sửa.
- Tên bài thử là một câu tiếng Việt nói điều phải đúng, không nói cách làm.
- Dịch xong nhớ trả về tiếng Việt (`setLang('vi')`) để không ảnh hưởng bài sau.
