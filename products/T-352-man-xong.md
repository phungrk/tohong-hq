# Spec T-352: Màn "xong" sau đăng ký / đăng nhập trong sheet

Bản v2 (spec rework 1, `handoffs/T-352-D1.md`, `reviews/T-352-spec-critic.md`). Đã sửa, và vì sao:
- D1: tiêu đề định nghĩa theo lượt. v1 để lọt cách cài theo tuổi tài khoản và theo tab. Thêm eval `--only 10`, bỏ gợi ý "ngày lập tài khoản".
- m1 đến m4: rõ ca mất mạng khi gộp, đóng bằng Back sau modal bắt buộc, tab khác đang mở, Forward sau khi đóng.
- m5: bỏ ràng buộc thứ tự hộp thoại trong trang (ADR-239).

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
- Gộp **lỗi** (máy chủ trả mã không phải 2xx, hoặc mất mạng nên yêu cầu không tới được máy chủ; người dùng không tải lại): không có màn xong, app vào như hiện nay. Các lần tải lại sau cũng không hiện, kể cả khi lần gộp sau thành công.
  - Lý do: không được nói "Đã lưu" khi chưa lưu.
- Trình duyệt chặn lưu trữ: không có màn xong, ở mọi lối.
- Người dùng tự tải lại trang khi còn đang chờ gộp (màn xong chưa hiện lần nào): gộp xong thì vẫn hiện.

### Khi nào không hiện
- Mở app khi đã đăng nhập sẵn: tải lại, tab mới, lần ghé sau.
- Đăng nhập đến từ nơi khác (tab khác, hoặc phiên xuất hiện sau khi bỏ dở Google rồi quay về app).
  - Tab khác đang mở sẵn lúc đăng nhập: tab đó không hiện màn xong, dù chưa tải lại, tải lại lúc tab kia đang chờ gộp, hay đang hiện màn xong. Tab đăng nhập vẫn hiện.
- Đăng nhập không thành: sai mật khẩu, sai mã, huỷ ở Google/Facebook.
- Màn xong đã hiện từ 2 giây trở lên mà người dùng tải lại: không hiện lại. (Tải lại trong 2 giây đầu: hiện lại hay không đều đạt.)
- Đã đóng: không hiện lại cho tới lượt đăng nhập mới.

### Tiêu đề nào
Theo việc **đã xảy ra trong lượt đăng nhập này**:

| Lượt này | Tiêu đề | Mô tả |
| --- | --- | --- |
| Tạo ra tài khoản (trước lượt này tài khoản chưa tồn tại) | "Đã lưu kế hoạch của hai bạn" | "Từ giờ ngân sách, khách mời và vendor đã lưu sẽ theo bạn trên mọi thiết bị." |
| Vào tài khoản đã tồn tại trước lượt này | "Mừng bạn trở lại" | "Kế hoạch cưới của hai bạn đã sẵn sàng." |

- **Không theo tuổi tài khoản.** Tài khoản lập vài giây trước ở nơi khác, giờ đăng nhập trong sheet: "Mừng bạn trở lại".
- **Không theo tab hay lối mở sheet.**
  - Bấm Google/Facebook ở tab Đăng nhập bằng email chưa có tài khoản: "Đã lưu kế hoạch của hai bạn".
  - Bấm Google/Facebook ở tab Đăng ký bằng tài khoản đã có: "Mừng bạn trở lại".
- Quên mật khẩu rồi đặt lại là vào tài khoản đã có.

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
- Bấm Forward sau khi đóng (đóng bằng cách nào cũng vậy): không đổi gì người dùng thấy.
  - Không mở lại màn xong hay hộp thoại nào; màn và địa chỉ giữ nguyên; không tải lại, không rời app.
  - Sau đó một lần Back vẫn về màn trước.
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
  - inv-011: hộp thoại màn xong đặt ở đâu trong trang cũng được. Spec không quy định; phép đo đã nhận chữ hộp thoại (ADR-239).
  - inv-012: thứ gì app ghi ra để nhớ "phải hiện màn xong" không được chứa email hay mật khẩu.
- T-352 thay câu ở dòng 92 của spec `products/T-350-sheet-dang-ky.md`: "Nhập đúng thì đăng nhập, sheet đóng như hiện nay. Không có màn xong".
  - Eval `--only 11` của T-350 không sửa (ADR-237) và vẫn xanh: nó đo sheet "còn mở" bằng cặp tab, màn xong không có tab.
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
| 10 | Tiêu đề theo việc xảy ra trong lượt: tài khoản đã có mới lập vẫn "Mừng bạn trở lại"; Google/Facebook chuyển loại lượt thì theo việc xảy ra, không theo tab | `--only 10` |
| 11 | Google/Facebook thật (cả ca chuyển đăng nhập sang đăng ký), quên mật khẩu, mã email, iPhone, đường chỉ, huỷ/sai thông tin | `eval/T-352/checklist.md` (người thử: máy chủ giả không có các ca này) |

Ghi cho Engineering (bẫy đã gặp trên bản dựng thử):
- Tiêu đề không được suy ra từ tuổi tài khoản (ngày lập, lần đăng nhập cuối) hay từ tab. Eval 10 làm đỏ cả hai.
- Sau đăng nhập, Clerk tải lại trang; cây đã đăng nhập có thể dựng một thoáng **trước** lần tải lại. Đừng "tiêu" dấu nhớ ngay lúc dựng.
- Người dùng tải lại giữa lúc gộp làm yêu cầu cũ bị huỷ và chạy nhánh lỗi. Đừng coi đó là gộp lỗi.
- Google quay về đi đường điều hướng khác với email.

## Bất biến đề xuất (tầng 2)
Spec-critic đã viết nháp và đo (`eval/invariants/planner/front/auth/`), spec này khớp cả hai:
- inv-015: gộp dữ liệu khách không thành thì app không hiện chữ nào nói kế hoạch đã lưu hay đã sẵn sàng.
- inv-016: lời xác nhận sau đăng nhập chỉ hiện ở tab đã đăng nhập trong sheet.

## Không làm
- Sửa lỗi mất dữ liệu khách khi trình duyệt chặn lưu trữ.
- Đổi cách gộp dữ liệu khách vào tài khoản đã có hồ sơ.
- Dựng bước "Nhập mã" riêng, trang pháp lý, đổi bước 1 và 2.

## Câu hỏi mở
không
