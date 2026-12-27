# Spec T-352: Màn "xong" sau đăng ký / đăng nhập trong sheet

## Ý định
Capu (27/12): "Mở việc màn xong". Đăng ký hoặc đăng nhập trong sheet xong thì thấy một màn xác nhận (bước 3 của thiết kế), bấm "Tiếp tục lên kế hoạch" để đi tiếp.
Nguồn: `products/T-350-handoff-capu.md` mục 4, `eval/T-350/thiet-ke/Tohong App v1.dc.html` ("Bước 3: xong"), Câu hỏi mở của `products/T-350-sheet-dang-ky.md`.

## Bằng chứng
- Main e91f36b (đo bằng máy chủ Clerk giả, 27/12): đăng nhập hay đăng ký email xong thì sheet biến mất, trang tự tải lại ở đúng màn cũ, không có lời xác nhận nào.
- Vì trang tự tải lại, màn "xong" phải còn sau lần tải lại đó.
- Đăng nhập xong app gọi gộp dữ liệu khách (`/api/claim`); gộp lỗi thì app im lặng và giữ token khách (`src/AuthGate.jsx`).
- Trình duyệt chặn lưu trữ: đăng nhập xong trang tải lại, token khách chỉ nằm trong bộ nhớ nên mất, `/api/claim` không được gọi (đo 27/12). Lỗi có sẵn, ngoài phạm vi.

## Giả thuyết
Có lời xác nhận thì cặp đôi biết kế hoạch đã được lưu và dùng tiếp (GIẢ ĐỊNH, không có số nền, tự tin ~40%). Chỉ số bảo vệ: tỷ lệ đăng ký, đăng nhập xong không giảm.

## Hành vi (người dùng thấy gì)

Gọi **lượt đăng nhập trong sheet** là lượt bắt đầu từ sheet "Đăng ký hoặc đăng nhập Tơ Hồng" của tab trình duyệt này và kết thúc bằng trạng thái đã đăng nhập.
Gồm: email + mật khẩu, mã email, quên mật khẩu rồi đặt lại, đăng ký email + mã, Google, Facebook. Mọi lối mở sheet, kể cả modal bắt buộc.

Gọi **màn xong** là màn mô tả ở dưới.

### Khi nào hiện
- Sau mỗi lượt đăng nhập trong sheet, khi việc gộp dữ liệu khách đã **thành công**, hoặc máy không có token khách nào để gộp.
  - "Thành công" là máy chủ trả lời 2xx, kể cả khi không có gì để gộp.
- Máy chủ chưa trả lời: chưa hiện màn xong, không hiện tiêu đề của nó. Màn hình lúc chờ giữ như hiện nay.
- Gộp **lỗi** (máy chủ trả lỗi hoặc mất mạng): không có màn xong, app vào như hiện nay. Các lần tải lại sau cũng không hiện, kể cả khi lần gộp sau thành công.
  - Lý do: không được nói "Đã lưu" khi chưa lưu.
- Trình duyệt chặn lưu trữ: không có màn xong, ở mọi lối.
- Người dùng tự tải lại trang khi còn đang chờ gộp (màn xong chưa hiện lần nào): gộp xong thì vẫn hiện.

### Khi nào không hiện
- Mở app khi đã đăng nhập sẵn: tải lại, tab mới, lần ghé sau.
- Đăng nhập đến từ nơi khác (tab khác, hoặc phiên xuất hiện sau khi bỏ dở Google rồi quay về app).
- Đăng nhập không thành: sai mật khẩu, sai mã, huỷ ở Google/Facebook.
- Màn xong đã hiện từ 2 giây trở lên mà người dùng tải lại: không hiện lại. (Tải lại trong 2 giây đầu: hiện lại hay không đều đạt.)
- Đã đóng: không hiện lại cho tới lượt đăng nhập mới.

### Tiêu đề nào
Theo việc **đã xảy ra**, không theo tab đang chọn:

| Lượt này | Tiêu đề | Mô tả |
| --- | --- | --- |
| Tạo tài khoản mới | "Đã lưu kế hoạch của hai bạn" | "Từ giờ ngân sách, khách mời và vendor đã lưu sẽ theo bạn trên mọi thiết bị." |
| Vào tài khoản đã có | "Mừng bạn trở lại" | "Kế hoạch cưới của hai bạn đã sẵn sàng." |

Ví dụ: bấm Google ở tab Đăng nhập bằng email chưa từng có tài khoản thì thấy "Đã lưu kế hoạch của hai bạn".

### Ở đâu, trông thế nào
- Email (mọi kiểu): trên đúng màn và địa chỉ đã mở sheet. Google/Facebook: trên Trang chủ, như nơi app đang đưa về hiện nay.
- Phía sau màn xong là app đã đăng nhập (không còn dòng "Đăng ký miễn phí").
- Cùng loại hộp thoại và cùng vỏ sheet như `products/T-350-sheet-dang-ky.md` mục "Vỏ": `role="dialog"`, `aria-modal="true"`, tên "Đăng ký hoặc đăng nhập Tơ Hồng", nền mờ, sheet đáy dưới 640px, hộp 420px canh giữa từ 640px, tay nắm, nút "Đóng". Hoạt ảnh lúc hiện và lúc đóng: không quy định.
- Nằm trên mọi thứ khác của app, kể cả màn onboarding (tài khoản chưa có hồ sơ cưới).
- Từ trên xuống, canh giữa:
  1. Vòng tròn 56px, nền `--sage-50`, viền 1px `--sage-200`, dấu check 27px `--sage-600`.
  2. Tiêu đề Playfair Display 24/600 `--ink-900`.
  3. Mô tả Lora 14.5/1.55 `--ink-500`.
  4. Đường chỉ trang trí như thiết kế (`th-thread`).
  5. Nút "Tiếp tục lên kế hoạch": rộng hết sheet trừ lề, cao tối thiểu 50, pill, nền `--son-500`, chữ `--fg-on-primary` 15/700, bóng `--shadow-rose`, không icon.
- Không có: cặp tab, ô nhập, nút mạng xã hội, dòng "Secured by Clerk" hay "Bảo mật bởi Clerk".

### Đóng
- Hiện ra thì focus ở nút "Tiếp tục lên kế hoạch". Tab và Shift+Tab không ra khỏi hộp thoại.
- Không tự đóng.
- Năm cách đóng, kết quả như nhau: nút "Tiếp tục lên kế hoạch", nút "Đóng", Esc, chạm nền mờ, Back của trình duyệt.
  - Kể cả sau modal bắt buộc: lúc này đã đăng nhập nên đóng được.
- Đóng xong: ở nguyên màn và địa chỉ đang ở, không tải lại trang, focus ở thân trang.
- Không còn bước lịch sử chết: Back tiếp theo về màn trước đó.
- Tài khoản chưa có hồ sơ cưới: đóng xong thấy onboarding.

### Dữ liệu
- App tự nạp dữ liệu tài khoản như hiện nay; người dùng không phải tải lại, đóng màn xong không nạp lại cả trang.
- Gộp dữ liệu khách vẫn đúng một lần, với token khách đang dùng.
- Dữ liệu đã lưu trên máy lúc làm khách (vd vendor đã lưu) không bị màn xong xoá hay đổi.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-352-man-xong` · Vùng: `planner/front/auth`
- Không đổi cấu hình Clerk, không đổi backend, không thêm thư viện. Không đổi `/api/claim` và đăng xuất.
- Phải giữ `eval/invariants/planner/front/auth/inv-006..014`.
  - inv-009..011 nhận tab bằng tiêu đề (ADR-236), trong đó có "Mừng bạn trở lại". Phép đo đó chỉ tính khi còn cặp tab; màn xong không có cặp tab nên không xung đột (đã chạy trên bản dựng thử).
  - **inv-011 (Chief xem, spec không đổi phép đo)**: bất biến này so 400 ký tự đầu chữ của `#root` để biết Back có đổi gì. Đặt màn xong sau app trong trang thì Back đóng màn xong bị tính nhầm là "bước chết" (đo trên bản dựng thử). Đặt trước thì inv-011 xanh. Không xung đột về hành vi.
  - inv-012: thứ gì app ghi ra để nhớ "phải hiện màn xong" không được chứa email hay mật khẩu.
- Thay câu "Nhập đúng thì đăng nhập, sheet đóng như hiện nay. Không có màn xong" của spec T-350.
- Bậc lưới lọc: C, vì chạm auth.

## Tiêu chí chấp nhận và eval
Đặt `TOHONG_FRONT_REPO`; chạy từng cái, không song song. Lệnh: `node eval/T-352/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only N`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đăng nhập email xong: màn "Mừng bạn trở lại" đúng chữ, không tab, ở đúng màn cũ, phía sau đã đăng nhập | `--only 1` |
| 2 | Đăng ký email xong: màn "Đã lưu kế hoạch của hai bạn", ở đúng màn cũ | `--only 2` |
| 3 | Google và Facebook: quay về Trang chủ thấy màn xong đúng tiêu đề, gộp đúng một lần | `--only 3` |
| 4 | Sau modal bắt buộc cũng có màn xong, đóng được | `--only 4` |
| 5 | Vỏ và nội dung đúng số đo ở 390, 320x480, 1280 | `--only 5` |
| 6 | Năm cách đóng; không tự đóng; focus; không tải lại; không bước chết | `--only 6` |
| 7 | Chỉ hiện sau khi gộp thành công; gộp lỗi thì không bao giờ hiện; dữ liệu khách còn | `--only 7` |
| 8 | Chỉ hiện một lần và chỉ do lượt đăng nhập trong sheet; tải lại lúc đang chờ vẫn hiện; chặn lưu trữ thì không | `--only 8` |
| 9 | Tài khoản chưa có hồ sơ: màn xong nằm trên onboarding, đóng thì tới onboarding | `--only 9` |
| 10 | Google/Facebook thật (cả ca chuyển đăng nhập sang đăng ký), quên mật khẩu, mã email, iPhone, đường chỉ, huỷ/sai thông tin | `eval/T-352/checklist.md` (người thử: máy chủ giả không có các ca này) |

Ghi cho Engineering (bẫy đã gặp trên bản dựng thử):
- inv-011 đọc chữ đầu `#root`: hộp thoại màn xong phải đứng trước app trong trang (xem Ràng buộc).
- Sau đăng nhập, Clerk tải lại trang; cây đã đăng nhập có thể dựng một thoáng **trước** lần tải lại. Đừng "tiêu" dấu nhớ ngay lúc dựng.
- Người dùng tải lại giữa lúc gộp làm yêu cầu cũ bị huỷ và chạy nhánh lỗi. Đừng coi đó là gộp lỗi.
- Google quay về đi đường điều hướng khác với email.
- `user_old` và `user_new` trong eval khác nhau ở ngày lập tài khoản (cũ 400 ngày, mới vừa lập).
- Eval `--only 11` của T-350 đòi "sheet đóng" sau đăng nhập; spec này thay điều đó.

## Bất biến đề xuất (tầng 2)
- Đăng nhập xong mà gộp dữ liệu khách lỗi thì app không hiện chữ nào khẳng định kế hoạch đã được lưu (phần "gộp lỗi" của `--only 7`).
- Màn xác nhận sau đăng nhập chỉ xuất hiện do lượt đăng nhập của chính tab đó, không xuất hiện khi mở app đã đăng nhập sẵn (`--only 8`).

## Không làm
- Sửa lỗi mất dữ liệu khách khi trình duyệt chặn lưu trữ.
- Đổi cách gộp dữ liệu khách vào tài khoản đã có hồ sơ.
- Dựng bước "Nhập mã" riêng, trang pháp lý, đổi bước 1 và 2.

## Câu hỏi mở
không
