# 12. Công thức cho những việc sửa hay gặp

Mỗi công thức liệt kê **mọi chỗ** phải sửa. Bỏ sót chỗ nào thì thường bài thử hoặc `npm run check` sẽ báo; chỗ nào không có gì canh giữ thì có ghi rõ.

- [Trước khi bắt đầu](#trước-khi-bắt-đầu)
- [Thêm hoặc sửa một câu chữ](#thêm-hoặc-sửa-một-câu-chữ)
- [Thêm một lệnh giữa giao diện và phần xử lý](#thêm-một-lệnh-giữa-giao-diện-và-phần-xử-lý)
- [Thêm một trang](#thêm-một-trang)
- [Thêm một lựa chọn trong Cài đặt](#thêm-một-lựa-chọn-trong-cài-đặt)
- [Thêm một mục vào menu ba chấm](#thêm-một-mục-vào-menu-ba-chấm)
- [Thêm một loại dữ liệu của người dùng](#thêm-một-loại-dữ-liệu-của-người-dùng)
- [Thêm một thông tin cho ngách](#thêm-một-thông-tin-cho-ngách)
- [Gửi thêm một thứ ra ngoài](#gửi-thêm-một-thứ-ra-ngoài)
- [Thêm một nước](#thêm-một-nước)
- [Thêm hoặc đổi thể loại](#thêm-hoặc-đổi-thể-loại)
- [Đổi model hoặc giá của AI](#đổi-model-hoặc-giá-của-ai)
- [Thêm một AI mới](#thêm-một-ai-mới)
- [Thêm một việc dùng AI](#thêm-một-việc-dùng-ai)
- [Thêm ngôn ngữ thứ ba](#thêm-ngôn-ngữ-thứ-ba)
- [Đổi biểu tượng app](#đổi-biểu-tượng-app)
- [Đổi tên app](#đổi-tên-app)
- [Nhờ Claude Code sửa app](#nhờ-claude-code-sửa-app)

## Trước khi bắt đầu

1. Tính năng có đụng số của YouTube không? Đọc lại [luật YouTube](03-nghiep-vu.md#luật-youtube-phần-không-được-phá).
2. Tính năng mới, không phải sửa lỗi: chủ app duyệt ý tưởng trước.
3. Phần xử lý thì viết bài thử trước, thấy nó hỏng, rồi mới viết mã.
4. Xong thì sửa tài liệu theo [bảng ở README](README.md#sửa-phần-nào-thì-cập-nhật-file-nào), cùng một bản.

## Thêm hoặc sửa một câu chữ

1. Viết câu tiếng Việt trong mã, bọc `tr(...)`, `` tr`...` `` hoặc `` trx`...` ``.
2. Thêm cặp câu vào `src/core/en.ts`, đúng nhóm `// tên file`. Chỗ điền viết `{0}`, `{1}`.
3. Sửa câu cũ thì sửa cả khóa bên trái trong `en.ts`. Bỏ câu thì xóa dòng đó.
4. `npm test`: báo đúng câu nào thiếu, thừa.
5. Câu là chữ trên nút thì tìm trong `tests/*.mjs` xem bài chạy app thật có tìm theo chữ đó không.

## Thêm một lệnh giữa giao diện và phần xử lý

1. Viết phần xử lý trong `src/core`, kèm bài thử.
2. Thêm hàm vào `handlers` trong `src/main/main.ts`. Tự kiểm tra tham số, vì giao diện có thể gửi sai. Lỗi dự kiến thì `throw new AppError(mã, tr('...'))`.
3. Trong giao diện: `app.run(async () => { const r = await call<Kiểu>('tenLenh', thamSo) })`. `app.run` tự hiện lỗi.
4. Hộp chọn file mà người dùng bấm Hủy thì trả về `null`.
5. Lệnh chờ lâu: giữ `const { store } = ctx` ở đầu, và kiểm tra `store !== ctx.store` trước khi ghi.
6. Dữ liệu đổi mà trang khác cần biết thì gửi `win?.webContents.send('changed', câu hoặc null)`.

`preload.ts` không phải sửa, trừ khi thêm **sự kiện** mới.

## Thêm một trang

1. `src/core/prefs.ts`: thêm mã trang vào `PAGES`.
2. `src/ui/lib.tsx`: thêm vào `NAV` (đúng nhóm) và thêm biểu tượng **cùng tên mã trang** vào `ICONS`. Hình phải khác mọi trang khác, bài thử sẽ báo nếu trùng.
3. `src/ui/index.tsx`: thêm câu vào `HINT`, và chỗ hiện trang. Trang cần giữ nguyên khi chuyển đi chuyển lại thì dùng `<div hidden={page !== '...'}>`; không thì `{page === '...' && <Trang />}`.
4. Viết trang trong file riêng ở `src/ui`.
5. Bản dịch cho tên trang và câu gợi ý.
6. `tests/e2e.mjs`: mở trang, chụp ảnh. `tests/e2e-ngonngu.mjs`: thêm vào lượt đi bằng tiếng Anh. Chạy `--menu` để chắc menu vẫn vừa cửa sổ nhỏ nhất; bài này đếm số trang nên phải sửa con số.

Ẩn trang khỏi menu, chọn làm trang mở đầu, tìm bằng Ctrl+K: tự có, vì hai chỗ đó đọc từ `NAV` và `PAGES`.

Để trợ lý chat biết trang mới: thêm một dòng vào `ABOUT` trong `src/core/assistant.ts`, viết mục của trang vào [file 2](02-su-dung.md), và thêm từ khóa tiếng Anh vào `ALSO` trong `src/core/guide.ts`. Đổi tên một mục trong file 1, 2 hay 11 thì cũng sửa `ALSO`.

## Thêm một lựa chọn trong Cài đặt

1. `src/core/prefs.ts`: thêm trường vào `Prefs`, giá trị vào `DEFAULTS`, và cách đọc an toàn vào `cleanPrefs`. Thiếu bước này thì lựa chọn bị bỏ mỗi lần đọc.
2. `src/ui/Settings.tsx`: thêm `Toggle` hoặc `Row` vào đúng nhóm, lưu bằng `save({ truong: giaTri })`.
3. Dùng ở nơi cần: giao diện đọc `app.boot.prefs`, phần chính đọc `personal()`.
4. Bài thử: thiếu thì ra mặc định, sai thì ra mặc định, có thì nhớ đúng.

Tự có trong sao lưu, vì cả khối `canhan` được đem theo.

## Thêm một mục vào menu ba chấm

Thêm một dòng `{ icon, text, run }` vào `rowActions` trong `src/ui/Results.tsx`. Mọi bảng, lưới, danh sách đều có. Riêng kênh theo dõi, thẻ ý tưởng, thẻ kênh có danh sách riêng trong file của chúng.

## Thêm một loại dữ liệu của người dùng

1. `src/core/db.ts`: thêm `create table if not exists ...` vào `SCHEMA`, và các hàm đọc ghi vào `Store`. **Không** sửa bảng cũ ([lý do](05-du-lieu.md#quy-tắc-đổi-cấu-trúc)).
2. `src/core/backup.ts`: thêm trường **tùy chọn** vào `Own`, thêm vào `own`, `empty`, `unpack` (kiểm tra kỹ, vì file có thể bị sửa tay), `summary`.
3. `src/core/db.ts`: thêm vào `replaceOwn`, hàm thay toàn bộ nội dung khi khôi phục.
4. Hộp khôi phục trong `Settings.tsx`: thêm vào phần liệt kê trong file có gì.
5. Bài thử `sao lưu rồi khôi phục`: thêm dữ liệu mới vào.
6. Là số của YouTube thì **không** vào sao lưu, và phải xóa trong `purge` sau 30 ngày.

Bước 2 và 3 không có gì tự nhắc nếu quên: người dùng sẽ mất dữ liệu khi khôi phục.

## Thêm một thông tin cho ngách

1. `src/core/types.ts`: thêm trường tùy chọn vào `Niche`.
2. `src/main/main.ts`: thêm tên trường vào `EDITABLE`. Quên thì sửa trên màn hình được nhưng **không được lưu**.
3. `src/core/backup.ts`: phần đọc ngách trong `unpack` phải cho trường này đi qua.
4. `src/ui/Saved.tsx`: ô nhập, gọi `patch({ truong: giaTri })`.
5. `src/core/gift.ts`: quyết định có gửi kèm khi **Gửi ngách** không. Có thì thêm vào `wrap`, `open`, `put`. Chưa chắc có riêng tư không thì đừng gửi.
6. Cần thì thêm vào `export.ts` (Excel, PDF). Muốn đưa cho AI thì thêm vào `aiPrompt`, chỉ khi đó là chữ người dùng tự viết.

## Gửi thêm một thứ ra ngoài

Khi app bắt đầu gọi một trang mới, hoặc gửi cho AI thứ trước đây chưa gửi:

1. `src/ui/Privacy.tsx`: thêm vào danh sách `Sent`, cả bản tiếng Anh trong `en.ts`.
2. `src/core/terms.ts`: tăng `TERMS` thêm 1, để mọi người được hỏi lại. **Không có bài thử nào nhắc nếu quên.**
3. [File 6](06-ai-va-dich-vu-ngoai.md): ghi trang đó và thứ được gửi.

## Thêm một nước

1. `src/core/places.ts`: thêm `[mã hai chữ, tên Việt, tên Anh, mã ngôn ngữ YouTube]` vào `COUNTRIES`.
2. Build lại: ảnh cờ được chép tự động theo danh sách này.
3. Ngôn ngữ mới, chưa có trong app: thêm vào `LANGS` trong `src/core/wiki.ts` nếu muốn xem Wikipedia thứ tiếng đó.
4. `src/core/sample.ts` nếu muốn dữ liệu mẫu có nước này.

Kiểm tra nước có trên YouTube bằng [danh sách vùng của YouTube](https://developers.google.com/youtube/v3/docs/i18nRegions/list).

## Thêm hoặc đổi thể loại

File [`src/core/categories.ts`](../../src/core/categories.ts).

- Thêm: `c("Mã tiếng Anh", "Tên tiếng Việt", "chữ tìm tiếng Anh", "chữ tìm tiếng Việt")` vào đúng nhóm `g(...)`. Thêm `true` ở cuối nếu là mục chung của cả nhóm.
- **Mã không được đổi**, vì đã nằm trong lựa chọn của người dùng. Buộc phải đổi thì thêm mã cũ vào `OLD`.
- Từ khóa viết sẵn cho 8 ngôn ngữ thì thêm vào `DONE`, đúng thứ tự vi, en, de, fr, es, pt, ja, ko. Không có thì app dùng tiếng Anh, và mời người dùng nhờ AI dịch.
- Tên nhóm mới thì thêm bản dịch vào `en.ts`.
- Bài thử `cây thể loại` có đếm số mục: sửa con số trong bài thử, và con số 304 trong tài liệu.

## Đổi model hoặc giá của AI

Mọi model và giá nằm trong `MODELS` của [`src/core/models.ts`](../../src/core/models.ts), xếp từ rẻ tới đắt. Màn hình chọn model tự đổi theo.

- **Thêm hoặc bỏ một model:** thêm hoặc bỏ một dòng. Ai đang chọn model đã bỏ thì tự về model chọn sẵn.
- **Đổi model chọn sẵn:** `DEFAULT_MODEL` cùng file. Người đã tự chọn thì không bị đổi.
- **Model lấy kịch bản từ link** là model Gemini đã chọn (`linkModel` trong `prefs.ts`), không có hằng số riêng. `Api-Revision` nằm ở `gemini.ts`.
- **Chỗ mới có hiện lỗi của AI** thì đặt `<Swap error={…} again={…} />` ngay sau câu lỗi để người dùng đổi model được tại chỗ.

Rồi:

1. Câu mô tả mới thì thêm bản dịch vào `en.ts`. Dòng "tháng 12/2026" dưới danh sách trong `src/ui/Settings.tsx` thì sửa theo tháng vừa kiểm tra giá.
2. Đọc trang chuyển model của hãng: có tham số nào bị bỏ, có đổi cách trả lời dần không.
3. `npm test`, rồi **thử thật bằng key của chủ app**: dịch một kịch bản, chia nhỏ một chủ đề. Bài thử chỉ dùng câu trả lời giả.
4. Sửa bảng trong [file 6](06-ai-va-dich-vu-ngoai.md#ba-ai).

## Thêm một AI mới

1. File mới trong `src/core`, có hàm trả về `Asker`, và hàm thử key. Lấy `openai.ts` làm mẫu. Lỗi tại key thì ghi `rest` để app biết đường [đổi sang key dự phòng](06-ai-va-dich-vu-ngoai.md#key-dự-phòng).
2. `src/core/prefs.ts`: thêm vào `AIS`, `AI_NAME`, và `PAID` nếu tính tiền.
3. `src/main/main.ts`: `chosen`, `asker`, `helper`, `setKey`, `boot`, và tên miền vào `LINKS`.
4. `src/ui/lib.tsx`: `Boot`, `KeyKind`, `useAi`.
5. `src/ui/Settings.tsx`: phần thêm key và cách lấy key.
6. Mục **App gửi gì ra ngoài** trong Cài đặt. AI đó đọc được loại tệp nào: `takes` và hàm khuôn gửi trong `src/core/attach.ts`.
7. Câu trả lời giả trong `tests/fakes.ts`, bài thử giống `openai.test.ts`.

## Thêm một việc dùng AI

1. Viết lời dặn hai bản `{ vi, en }`, chọn bằng `pick`. Chữ của người dùng đặt trong thẻ riêng, và nói rõ đó không phải là yêu cầu.
2. Đưa khuôn JSON, kiểm tra từng phần trả về, phần nào sai thì bỏ.
3. Cấm AI nêu số view, số lượt tìm.
4. Lấy AI bằng `asker('tên việc')` hoặc `helper('tên việc')`. Tên việc hiện trong lời báo lỗi, nên phải có bản dịch.
5. Muốn chữ hiện dần thì truyền `live(id)`, và viết hàm đọc được phần dở.
6. Kết quả dùng lại được thì nhớ trong bảng `wiki` với tiền tố riêng, khóa có cả ngôn ngữ của app.
7. AI tính tiền thì nói trước ai tính tiền; việc tốn nhiều thì hiện số tiền ước tính và đợi bấm.
8. Bài thử kiểm tra nội dung gửi đi **không có** dữ liệu YouTube.

## Thêm ngôn ngữ thứ ba

App đang được viết cho đúng hai ngôn ngữ, nên đây là việc lớn:

1. `src/core/lang.ts`: `Lang`, `LANG_NAME`, `found`, `locale`, `dayText`, quy tắc số nhiều.
2. File bảng dịch mới như `en.ts`.
3. Mọi chỗ gọi `pick({ vi, en })` và mọi chỗ so `lang() === 'en'`: tìm trong cả `src`.
4. Tên nước, tên thể loại, bảng từ trong `words.ts`.
5. Phần Có gì mới (`changes` trong `update.ts`) đang phân biệt `- ` và `* `.
6. `tests/lang.test.ts` và `tests/e2e-ngonngu.mjs`.

## Đổi biểu tượng app

Thay `assets/icon.png` (vuông, từ 512 × 512, nền trong suốt), build, đóng gói. Hình này dùng cho cửa sổ, khay hệ thống và bộ cài. `assets/icon.svg` là bản vẽ gốc của con mèo; build không đọc file này, nên sửa SVG thì phải xuất lại ra PNG.

## Đổi tên app

App tên là **Tìm Ngách** tới bản 1.25.0, từ bản 1.26.0 là **Creator Manager**. Muốn đổi lần nữa:

1. `package.json`: `productName`, `author`, `artifactName` (tên file cài).
2. Trong `src`, tìm tên đang dùng rồi thay hết: tiêu đề cửa sổ (`index.html`, `index.tsx`), khay hệ thống và thông báo (`main.ts`), thư mục ảnh mặc định, các câu trong `en.ts`.
3. `.github/workflows/phat-hanh.yml`: tiêu đề bản phát hành và hai tên file cài.
4. Bài thử `tên app` trong `tests/core.test.ts`, bảng `CALLED` trong `tests/update.mjs`, rồi `README.md` và tài liệu.
5. Chạy `node tests/update.mjs`: cài bản mang tên cũ, cập nhật lên bản mang tên mới, kiểm tra chỗ cài và lối tắt.

Tên không được có chữ YouTube hay YT: [quy định thương hiệu](https://developers.google.com/youtube/terms/branding-guidelines).

**Giữ nguyên** những thứ sau, đổi là mất liên lạc với bản đã cài:

- `appId` (`vn.timngach.app`) và `name` trong `package.json`.
- `executableName` (`TimNgach`). Bộ cài lấy tên này làm tên thư mục cài; mục khởi động cùng Windows cũng trỏ tới `TimNgach.exe`.
- Địa chỉ `APP_REFERER` trong `player.ts`.
- Thư mục dữ liệu `TimNgach`.
- `app: 'timngach'` và kiểu tên `TimNgach-YYYY-MM-DD.json` của file sao lưu.
- Địa chỉ cập nhật trong `build.publish`.

## Nhờ Claude Code sửa app

Mở thư mục `E:\Tim-ngach` trong Claude Code rồi nói điều cần. Vài câu nên kèm theo ở lần đầu:

> Đọc `docs/huong-dan/README.md` trước. Làm theo các quy tắc trong đó. Tính năng mới thì nêu ý tưởng cho tôi duyệt trước. Sửa xong thì cập nhật tài liệu liên quan và hỏi tôi trước khi đăng lên GitHub.

Khi báo lỗi, kèm ảnh chụp màn hình và nói đang ở trang nào, vừa bấm gì. Đừng dán API key vào khung chat.
