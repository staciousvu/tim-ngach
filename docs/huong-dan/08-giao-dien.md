# 8. Giao diện, hiệu ứng và hai ngôn ngữ

- [Nguyên tắc](#nguyên-tắc)
- [Màu và chữ](#màu-và-chữ)
- [Những con số bị bài thử canh](#những-con-số-bị-bài-thử-canh)
- [Nút và ô nhập](#nút-và-ô-nhập)
- [Khung chờ, dấu trên thẻ, phần đứng yên](#khung-chờ-dấu-trên-thẻ-phần-đứng-yên)
- [Màn hình chào](#màn-hình-chào)
- [Mèo hỗ trợ](#mèo-hỗ-trợ)
- [Biểu tượng và cờ](#biểu-tượng-và-cờ)
- [Hiệu ứng chuyển động](#hiệu-ứng-chuyển-động)
- [Hai ngôn ngữ](#hai-ngôn-ngữ)
- [Cách viết câu chữ](#cách-viết-câu-chữ)
- [Dễ tiếp cận](#dễ-tiếp-cận)

## Nguyên tắc

- Theo phong cách Windows 11: nền khung chuyển màu nhẹ, vùng nội dung nổi lên, xanh dương cho hành động, chữ SF Pro Display (`BASE_FONT` trong `prefs.ts`), máy Mac thì `-apple-system`, máy Windows không có thì Segoe UI Variable và `FontOffer` trong `Fonts.tsx` nhắc cài một lần. Không kèm phông vào bộ cài vì Apple không cho phát lại.
- Không dùng thư viện giao diện. Toàn bộ kiểu dáng ở [`src/ui/style.css`](../../src/ui/style.css).
- Ưu tiên thứ trình duyệt có sẵn: `select`, `dialog`, `details`, `popover`. App chạy trên Chromium đi kèm nên dùng được tính năng CSS mới.
- Luôn thử cả nền sáng lẫn nền tối, cả tiếng Việt lẫn tiếng Anh, và cửa sổ nhỏ nhất 900 × 600.

Khung app: thanh tiêu đề 40px, menu trái 210px (thu gọn còn 48px), dòng trạng thái 28px. Menu gồm phần cuộn được (`.pages`) và phần ghim ở đáy (nút cập nhật, Chat với AI, Cài đặt). Ở cửa sổ nhỏ nhất cả menu phải vừa, không phải cuộn; thêm trang mà chật thì xem lại luật `max-height:660px` trong `style.css`.

## Màu và chữ

Màu là biến CSS trong hai khối `:root`: khối đầu cho nền sáng, khối trong `@media(prefers-color-scheme:dark)` cho nền tối. Công tắc màu trong Cài đặt đổi `nativeTheme.themeSource`, nên CSS chỉ cần theo `prefers-color-scheme`.

| Biến | Dùng cho |
|---|---|
| `--frame`, `--content`, `--panel`, `--raised` | Nền khung, vùng nội dung, khối phụ, thẻ và ô nhập |
| `--ink`, `--soft` | Chữ chính, chữ phụ |
| `--line`, `--edge`, `--field`, `--under` | Vạch ngăn, viền, viền đậm dần |
| `--act`, `--acthover`, `--actink`, `--tint` | Hành động chính, chữ trên nút xanh, nền xanh nhạt |
| `--sel`, `--hover` | Đang chọn, đang rê chuột |
| `--mark`, `--markink` | Vàng, **chỉ** cho điểm và đánh giá của người dùng |
| `--bad`, `--badbg` | Lỗi, việc xóa |
| `--live`, `--care` | Chấm tình trạng: đang tốt, cần để ý. Chỉ tô chấm, không tô chữ |
| `--tip`, `--tipink` | Lời báo ở góc dưới |

Không viết mã màu thẳng trong phần khác của file. Thêm màu thì thêm vào cả hai khối.

**Phông chữ** người dùng chọn nằm ở biến `--font`, `index.tsx` đặt trên thẻ `html`; để mặc định thì không có biến này và chữ là SF Pro Display, rồi tới Segoe UI Variable. Viết `font:` cho chữ của app thì luôn bắt đầu bằng `var(--font,"Segoe UI Variable Text")`, có bài thử canh. Phông biểu tượng và phông mã nguồn không đổi theo.

**Cỡ chữ** không đổi số px trong `style.css`. App phóng cả cửa sổ theo tỉ lệ `cỡ chọn / 14` (`fitText` trong `main.ts`), nên nút, khoảng cách và thanh tiêu đề đi theo, bố cục giữ nguyên. Mức cửa sổ nhỏ nhất cũng nhân theo, vì vậy trang luôn còn ít nhất 900 × 600 để bày, trừ khi màn hình nhỏ hơn.

Danh sách phông ở `Fonts.tsx` đọc bằng `queryLocalFonts`, rồi đo bề rộng bảy chữ có dấu chồng để bỏ phông thiếu dấu tiếng Việt. Máy có gần nghìn phông thì mất khoảng bảy giây, nên chỉ đọc khi bấm **Phông khác**, hiện dần kết quả và nhớ tới khi đóng app.

## Những con số bị bài thử canh

`tests/core.test.ts` đọc thẳng `style.css` và báo lỗi khi:

- Khoảng cách (`margin`, `padding`, `gap`) không phải bội số của 4. Ngoại lệ: phần tử có `border:1px` được trừ 1px cho viền, vì vậy nút có `padding:3px 11px`.
- Cỡ chữ khác 12, 14, 16, 20, 28.
- Có nhiều hơn hoặc ít hơn hai khối `:root{`.
- Chữ trên nền có độ tương phản dưới 4,5, hoặc viền ô nhập dưới 3, ở nền sáng hay tối.
- Thiếu luật tắt hiệu ứng cho các phần trình duyệt vẽ riêng.

Bài chạy app thật còn báo lỗi khi menu hay trang nào **tràn ngang**.

## Nút và ô nhập

| Kiểu | Khi nào |
|---|---|
| `className="primary"` | Việc chính của màn hình. Mỗi vùng một nút |
| nút thường | Việc phụ. Lớp `soft` còn thấy trong mã là tên cũ, hiện trông y như nút thường |
| `ghost` | Việc ít dùng, chỉ có chữ xanh |
| `text` | Nằm trong câu, trông như link |
| `danger` | Xóa hẳn, luôn sau một bước hỏi lại |
| `quiet` | Nút vuông chỉ có biểu tượng, như bỏ một mục. Phải có `aria-label` |

- Ô đánh dấu (`checkbox`) để **chọn nhiều thứ**; công tắc (`Switch`, `Toggle`) để **bật tắt một việc**.
- Hộp thoại dùng `Dialog` trong `lib.tsx`, hoặc `useModal` khi cần khung riêng.
- Dòng trong Cài đặt dùng `Row` và `Toggle` trong `Row.tsx`.
- Menu ba chấm dùng `Menu`, truyền danh sách `{icon, text, run}`, thêm `note` thì có dòng giải thích mờ cạnh tên. Menu có thể nằm trong một `form` nên mọi nút của nó phải có `type="button"`, thiếu là bấm vào sẽ gửi luôn form đó. Thêm `icon` thì thành nút có hình và chữ, như **Tải về** ở hộp Kịch bản.
- **Không đặt tên lớp `slim`** cho phần tử nào ngoài menu trái: `#root:has(.slim)` sẽ thu menu lại. Có bài thử canh giữ.
- **Mỗi trang một tên lớp riêng.** `style.css` dùng chung cho cả app, nên đặt trùng tên là sửa trang này làm lệch trang kia. Bản 1.35.0 từng bị: lớp `tools` của trang Chat với AI kéo lệch hàng nút lọc ở Tìm ngách. Bài thử "tên lớp mới không trùng" báo đỏ khi một tên có ở hai file. Nếu cố ý dùng chung thì xem lại mọi chỗ đang dùng rồi thêm tên vào `SHARED` trong `tests/core.test.ts`.

## Khung chờ, dấu trên thẻ, phần đứng yên

- **Đang tải** thì dùng `Waiting` với kiểu gần giống nội dung sắp hiện (`luoi`, `bang`, `kenh`, `doi`, `dong`), luôn kèm một câu chữ. Khung chờ là `div`, không phải `li` hay `tr`, để bài thử và trình đọc màn hình không nhầm với dữ liệu thật.
- **Chờ AI trong hộp Kịch bản và trang Chat với AI** thì dùng `Doing`: `done` là các bước đã xong, `now` là bước đang làm, `at` và `total` để tính còn bao lâu. Chỉ ghi bước có thật, lấy từ dữ liệu AI đang trả về, không bịa bước cho đông.
- **Hộp thoại mở từ khung xem video** thì đưa ra ngoài bằng `createPortal` để không dính kiểu chữ trắng của khung đó, và giấu trình phát trong lúc hộp mở, như `Voices.tsx`.
- **Màu trong kịch bản:** cùng một khối kịch bản nằm ở khung xem video (luôn nền tối) và ở hộp Kịch bản (theo nền sáng hay tối). Câu đang đọc và lúc rê chuột dùng `var(--now,var(--tint))` và `var(--near,var(--sel))`; chỉ `.viewer` đặt hai biến đó. Không viết màu cứng vào `.essay`, `.script`, có bài thử canh.
- **Hộp dài hơn cửa sổ** thì hàng nút đứng yên ở đáy, như hộp chọn giọng. Phần thân phải là `flex` cột, vì trong `grid` thì `position:sticky` không bám được.
- **Nút lưu** ở danh sách video, kênh luôn dùng `SaveButton`, đừng tự viết nút Lưu mới: nó tự đổi thành Đã lưu. Mở video ở trình duyệt thì gọi `app.web` để được ghi là đã xem.
- **Đã xem** làm mờ ảnh và tiêu đề, nhưng chữ vẫn phải đạt độ tương phản 4,5 và luôn có nhãn chữ đi kèm.
- **Đứng yên khi cuộn:** bọc bộ lọc trong `Hold`, bảng trong `Sheet`. `Hold` đo chiều cao của mình và đặt vào biến `--hold`; tên cột nằm ngay dưới đó. `Hold` chỉ bám khi cao dưới một phần ba vùng nội dung; `Sheet` chỉ cho tên cột bám khi bảng vừa bề ngang (`data-fit`), vì bảng phải cuộn ngang thì trình duyệt không cho tên cột bám theo trang.
- **Chọn nhiều mục:** dùng `usePicks` với `Tick`, `TickAll` và `Batch` trong `Pick.tsx`. Thanh nút nổi ở **đáy**, vì chen vào phía trên thì danh sách bị đẩy xuống ngay dưới con trỏ. Lời báo tự dời lên trên thanh này (`:has(.batch)` trong `style.css`).
- **Việc xóa hay làm hàng loạt** thì báo bằng `app.undo(câu báo, mã, câu báo khi đã hoàn tác)` thay cho `app.toast`. Lời báo có nút Hoàn tác ở lại 10 giây và chờ khi chuột đang ở trên. Trong hộp thoại thì đặt nút Hoàn tác ngay trong hộp, vì hộp che lời báo.
- **Thẻ video** có số dòng cố định để các thẻ cùng hàng cao bằng nhau: tiêu đề hai dòng, tên kênh một dòng (dài thì cắt, rê chuột thấy đủ), số view một dòng riêng, độ dài và ngày đăng chung một dòng. Thêm thông tin vào thẻ thì giữ quy tắc này.
- **Danh sách trong thẻ hẹp** (`.hot`, `.chcards`): cửa sổ dưới 1040px thì nút chỉ còn hình, chữ vẫn có cho trình đọc màn hình, nên nút phải có `title`.
- Vùng nội dung có lề trên 16px mà `position:sticky` tính cả lề đó, nên các số `-16px`, `-17px` trong `style.css` là cố ý.

## Hàng kéo ngang và bảng tin

- `Reel` là hàng thẻ kéo ngang. Nút mũi tên chỉ hiện khi còn thẻ ở phía đó, mỗi lần bấm đi gần hết một màn.
- `QuickCard` có hai lớp nằm chồng ở phần dưới thẻ: tên kênh và view, rồi số liệu kèm nút khi rê chuột hay chuyển phím tới. Hai lớp cùng một ô lưới nên thẻ không đổi cỡ. Màn hình cảm ứng thì hiện cả hai.
- Ba thẻ hôm nay dùng lớp `tile`. Nội dung cao hơn thì thẻ tự cao thêm, ba thẻ luôn bằng nhau.
- Có nền động thì thanh lọc chỉ có nền khi đã dính lên trên (`@container scroll-state(stuck:top)`), để không thành mảng sáng cắt ngang cảnh.
- Bảng kết quả đổi cỡ ảnh theo bề rộng của chính nó (`@container`), không theo bề rộng cửa sổ.

## Nút Online và dòng bản quyền

- Nút Online nằm sát ba nút của Windows, tính theo `titlebar-area-*`, nên không bị che khi đổi cỡ chữ.
- Chấm chỉ xanh và chỉ lan khi Windows báo có mạng (`navigator.onLine`). Máy nối Wi-Fi mà Wi-Fi không ra được Internet thì Windows vẫn báo có.
- Bảng tình trạng chỉ nói điều app đã biết, không gọi thử ra ngoài, nên mở bao nhiêu lần cũng không tốn lượt. Ghi "mới nhất" chỉ khi vừa hỏi được GitHub.
- Dòng nào cũng có chữ đi kèm chấm màu, không chỉ dựa vào màu.
- Dòng dưới cùng chia ba phần: lời nhắc, bản quyền, Báo lỗi. Cửa sổ hẹp thì bỏ bớt chữ Copyright và số bản để nhường chỗ cho lời nhắc.

## Trang Chat với AI

Học cách xếp đặt quen thuộc của ChatGPT, Claude, Gemini nhưng dùng màu, chữ, nút của app:

- Cột các cuộc trò chuyện bên trái thu gọn được (nhớ trong `localStorage.rooms`); cửa sổ hẹp thì thành nút mở danh sách. Nội dung rộng tối đa `--wide`: 760px, trang rộng từ 1180px thì 880px. Ô nhắn tin luôn ở đáy.
- Câu hỏi nằm trong khung bên phải, câu trả lời là chữ thường trên nền trang, không đóng khung, để đọc bài dài không mỏi.
- Chữ AI viết **không bao giờ** đưa thẳng thành HTML. `blocks` trong `rich.ts` tách thành phần đã biết rồi React vẽ. Dấu chưa viết xong (chữ đậm, dòng bảng) thì ẩn cho tới khi đủ.
- AI viết `[[mã trang]]` thì thành chữ xanh mở trang (`.jumpto`), không đóng khung để câu văn liền mạch. Mã lạ thì bỏ.
- Ô nhắn tin có dấu cộng (`Menu` với `start`, mở thẳng mép trái) gom các việc thêm vào câu nhắn, và nút **Tạo ảnh** luôn hiện. Bật tạo ảnh thì có dòng báo giá `.drawbar` ở đầu ô.
- Ảnh AI vẽ (`Picture` trong `Art.tsx`) và chỗ trống lúc chờ (`Canvas`) dùng chung một khổ, để ảnh hiện ra không làm nhảy trang. Vẽ xong mà ảnh cao quá màn hình thì trang dừng ở mép trên của ảnh.
- Nút phụ dưới câu trả lời là `Tool`: chỉ có hình, bắt buộc có `title` và `aria-label`. Dấu ba chấm ở cột trái chỉ hiện khi rê chuột hoặc khi đi bằng phím Tab.
- Đoạn mã dùng chữ đều nét và ba màu `--inkkey`, `--inktext`, `--inknum`. Đoạn chữ để chép thì giữ chữ thường, vì người dùng hay chép tiêu đề, mô tả chứ không chỉ chép mã.
- Danh sách `/` và `@` mở phía trên ô nhắn tin, chừa bên phải cho con mèo. Con trỏ vẫn ở ô gõ, dòng đang chọn báo bằng `aria-activedescendant`.
- Màn hình lúc chưa hỏi gì có ba câu gợi ý theo thứ người dùng đang có trong app và ba câu chuyện đời thường (`ANY` trong `Talk.tsx`), để thấy là hỏi gì cũng được.
- Bấm câu gợi ý thì gửi ngay nhưng giữ nguyên chữ đang soạn dở.
- Chỉ tự cuộn theo chữ khi người dùng đang ở cuối; đã cuộn lên thì để yên và hiện nút xuống cuối.
- Lời báo ở góc phải được đẩy lên trên ô nhắn tin khi đang ở trang này, để không che nút Gửi.
- Model bị khóa: mờ, có hình ổ khóa, có dòng lý do. Không chỉ dựa vào màu.

## Màn hình chào

- Hiện **thay cho** cả app, không phải hộp thoại đè lên: chưa đồng ý thì chưa có gì để bấm phía sau.
- Mỗi bước phải vừa một màn hình ở 900 × 600, để nút đi tiếp luôn nằm trong tầm mắt. Bài thử `--chao` canh điều này. Chỉ phần **Xem đủ những gì app gửi ra ngoài** khi mở ra mới được cuộn.
- Nút đi tiếp ở bên phải, **Quay lại** ở bên trái. Bước nào không bắt buộc thì phải có nút "Để sau".
- Chọn AI khác thì chỉ ô dán key làm mới. Đừng đặt `key` theo AI cho cả bước: trang sẽ chớp và phím mũi tên mất chỗ.
- Nhập sai key thì báo ngay dưới ô nhập, và không bảo người dùng mở Cài đặt, vì họ chưa vào được đó.
- Cách lấy key và danh sách app gửi gì chỉ viết **một chỗ**, `KeySteps.tsx` và `Privacy.tsx`.

## Đồng hồ và nền động

- Số của đồng hồ dùng `tabular-nums` nên nhảy giây không làm chữ xê dịch. Cửa sổ hẹp dưới 1120px thì bỏ phần giây và thu ô tìm nhanh.
- Nền động là một canvas `position:fixed; z-index:-1`, không nhận chuột. Khi có cảnh, `html` mang dấu `data-scene` và nền của `main` trong bớt; thẻ, bảng, ô nhập vẫn đặc để chữ dễ đọc.
- Mỗi cảnh có hai bộ màu trong `INK`: nền sáng cần màu đậm hơn mới thấy. Vẽ khoảng 30 hình một giây, số hạt có mức trần 260, cửa sổ mất con trỏ hoặc bị ẩn thì dừng.
- Thêm cảnh mới: thêm tên vào `SCENES`, mật độ vào `ROOM`, màu vào `INK`, cách vẽ vào `DRAW`, câu của mèo vào `LINES`, rồi bản tiếng Anh. Thiếu chỗ nào TypeScript báo chỗ đó.
- Câu vui của mèo phải ngắn (tối đa 56 chữ cái), không nhắc số liệu, không khen chê kênh hay video cụ thể.

## Mèo hỗ trợ

- Mèo ngồi sát trên dòng dưới cùng và **không được che nút nào khi trang đã cuộn hết**. `main` chừa chỗ ở đáy bằng biến `--end`: 32px, có mèo thì 80px. Thứ gì dính ở đáy trang (thanh chọn nhiều, nút đi tiếp của Viết kịch bản) phải tính theo `--end` và chừa bên phải cho mèo. Bài thử `--meo` cuộn hết từng trang để canh.
- Trang Chat với AI có ô nhắn tin ở đáy nên mèo nhỏ lại và ngồi trên mép ô đó, nhờ `anchor-name` `--o-nhan` và `--o-khoa`. Đổi tên hai neo này là mèo mất chỗ ngồi.
- Khung hỗ trợ không phải hộp thoại chặn cả app: đang đọc hướng dẫn vẫn bấm được trang phía sau.
- **Mỗi khung hình vẽ lại đều tốn máy.** Lúc bình thường mèo chỉ nhích vài lần mỗi giây bằng `steps()`, chuột lại gần mới cử động mượt, sang app khác hai giây thì dừng hẳn. Thêm cử động mới thì chạy `--meo` và xem dòng CPU nó in ra.
- `Cat.tsx` chỉ đổi tên lớp; cử động viết trong `style.css`, nên tắt hiệu ứng là tự dừng.

## Biểu tượng và cờ

- Biểu tượng là chữ của phông Segoe Fluent Icons có sẵn trong Windows 11 (Windows 10 dùng Segoe MDL2 Assets). Thêm biểu tượng: tra mã ở [trang của Microsoft](https://learn.microsoft.com/windows/apps/design/style/segoe-fluent-icons-font), thêm một dòng vào `ICONS` trong `lib.tsx`. Chọn mã có trong **cả hai** phông. Mỗi trang trong menu một hình riêng, không trùng hình số view (`mat`), độ dài (`gio`), ngày (`lich`); bài thử "biểu tượng" canh việc này.
- Cờ là file SVG của flag-icons, chép vào `dist/flags` khi build. Tên nước luôn đi kèm cờ.
- Biểu tượng app: `assets/icon.png`. Đổi xong thì build và đóng gói lại; Windows có thể nhớ hình cũ một lúc.

## Hiệu ứng chuyển động

- Ngắn (khoảng 0,12 đến 0,28 giây), chỉ để thấy cái gì vừa đổi, **không bao giờ bắt người dùng chờ**.
- Dùng chung nhịp `--ease`. Kiểu có sẵn: `rise` (nổi lên), `sink`, `fade`, `pop` (hộp thoại).
- CSS làm được thì viết trong CSS. Chỉ dùng `motion.ts` khi phải đo vị trí hoặc khi phần tử đã bị React gỡ.
- Tắt được bằng hai cách: công tắc **Hiệu ứng chuyển động** trong Cài đặt, hoặc Windows tắt hiệu ứng. Cả hai đặt dấu `data-still` trên thẻ `html`; CSS tắt hết theo dấu này. Mã thì hỏi `moving()` trước.
- Đóng hộp thoại là đóng **thật ngay**; phần mờ dần chỉ là hình còn lại, không nhận chuột hay bàn phím.

## Phím tắt chung

Nằm ở `useKeyboard` trong `Jump.tsx`. Xét theo **vị trí phím** (`e.code`), nên bộ gõ tiếng Việt không làm sai.

- Trang hay hộp có ô lọc theo chữ thì thêm `data-find` vào `input` đó là Ctrl+F tự tìm ra. Ưu tiên hộp đang mở, rồi tới trang đang xem.
- Ctrl+K không mở chồng lên hộp khác. Thêm loại mục mới vào ô Đi nhanh: thêm vào danh sách `mine` trong `Jump`.
- Đặt phím mới thì tránh Ctrl+A, C, V, X, Z và ghi vào bảng ở [file 2](02-su-dung.md#phím-tắt).

## Hai ngôn ngữ

Câu tiếng Việt viết thẳng trong mã chính là khóa. Bản tiếng Anh nằm ở [`src/core/en.ts`](../../src/core/en.ts), chia nhóm theo tên file.

| Cần | Viết |
|---|---|
| Câu thường | `tr('Lưu bộ lọc')` |
| Câu có số, có chữ điền vào | `` tr`Đã lưu ${n} video.` `` khớp với khóa `'Đã lưu {0} video.'` |
| Câu có phần tử giao diện | `` trx`Đang xem ${<b>{ten}</b>}` `` |
| Số ít, số nhiều trong tiếng Anh | `'Saved {0} {0|video|videos}.'` ở bên phải |
| Một từ Việt có hai cách nói tiếng Anh | `trs('Từ khóa')`, khóa `'Từ khóa (nhiều)'` |
| Hai bản viết riêng hẳn (lời dặn AI) | `pick({ vi: ..., en: ... })` |
| Ngày, số | `dayText`, `locale()`, `fmt`, `date` |

Quy tắc:

1. **Không gọi `tr` lúc nạp file.** Hằng số ở đầu file giữ tiếng Việt, tới lúc hiện mới `tr(...)`. Gọi sớm thì chữ bị kẹt ở ngôn ngữ ban đầu.
2. Sửa một câu tiếng Việt là đổi khóa: phải sửa cả bên trái trong `en.ts`.
3. Chưa dịch thì app hiện tiếng Việt chứ không để trống, nhưng bài thử sẽ báo thiếu.
4. Tên nước, thể loại, bảng từ có sẵn hai thứ tiếng ngay trong file của chúng.
5. Nội dung người dùng tự viết và dữ liệu đã lưu không được dịch.

`tests/lang.test.ts` báo lỗi khi có câu chưa dịch, có chữ Việt nằm ngoài `tr`, bản tiếng Anh còn sót chữ Việt, thừa câu không ai dùng, hoặc số chỗ điền không khớp. Vài câu được để nguyên có chủ đích thì khai trong `KEPT` của bài thử.

## Cách viết câu chữ

- Nói như người thường: "Hết lượt tìm hôm nay", không phải "quota exceeded".
- Lỗi gồm hai phần: chuyện gì xảy ra, làm gì tiếp.
- **Nút hành động nào cũng có biểu tượng đứng trước chữ**, kể cả Đóng, Dừng, Lưu. Việc giống nhau dùng hình giống nhau: đóng hoặc bỏ là `clear`, lưu là `save`, thêm là `add`, xóa là `del`, dừng là `dung`, đổi model là `doi`. Chỉ link chữ (`text`), tên kênh và thẻ chọn thì không cần. Bài thử "nút hành động nào cũng có biểu tượng" canh giữ điều này.
- Nút là động từ và nói đúng việc sẽ làm. Lời báo sau đó dùng lại chữ của nút: bấm **Lưu bộ lọc** thì báo "Đã lưu bộ lọc".
- Trang trống thì chỉ cách bắt đầu.
- Số liệu luôn kèm nguồn và giờ lấy.
- Không hứa điều app không biết: không nói "từ khóa này nhiều người tìm" khi không có số.

## Dễ tiếp cận

- Mọi thứ bấm được là `button`, `a`, `select`, `input` thật, đi tới được bằng phím Tab, có viền khi được chọn bằng bàn phím.
- Nút chỉ có biểu tượng phải có `aria-label` và `title`.
- Không dùng riêng màu để nói một điều; luôn có chữ hoặc biểu tượng.
- Lỗi dùng `role="alert"`, lời báo thường dùng `role="status"`.
- Chế độ tương phản cao của Windows vẫn thấy ô đánh dấu và nút chính.
