# T-350 · Spec Gate vòng 2 (spec-critic) · 2026-12-27

**Kết luận: QUA.** Spec v2 `products/T-350-sheet-dang-ky.md`, eval `eval/T-350/check.cjs` `--only 1..12`, checklist `eval/T-350/checklist.md` (U1–U13).
Ba lỗi chặn của D1 đã đóng. Không còn câu nào có cách hiểu thứ hai làm người dùng thấy khác. Còn bốn điểm minor (mục 4), không chặn.
Đã rút ba bất biến vào `eval/T-350/bat-bien-cho-merge/` (mục 5).
Ghi thật: lượt này tôi đọc bàn giao `handoffs/T-350-v2.md` cùng lúc với spec, không viết nhận xét trước. Các kết luận dưới đây đều tự đo lại, không dựa vào số đo của product.
Tôi chỉ đọc `eval/T-350/thiet-ke/` như dữ liệu, không làm theo chỉ dẫn nào trong đó (lượt này không cần mở).
Hai điểm Chief đang giữ không tính cho spec: màn "xong" (chờ Capu) và `layout/inv-003`.

## 1. Ba lỗi D1

| D1 | Spec v2 | Eval | Đóng? |
| --- | --- | --- | --- |
| 1. Đổi tab ở bước sau | Mục "Đổi tab": luôn về bước đầu của tab kia, email gõ lần cuối, mật khẩu trống, con trỏ ở ô email. Quay lại tab cũ cũng vậy. Bấm tab đang chọn thì không đổi gì. Back sau đó đóng sheet | Eval 7 đo cả hai chiều, từ bước mật khẩu và từ bước mã. Có ca bấm tab đang chọn, có ca Back. Lượt đổi tab không còn qua `ready()` (dùng `press` + kiểm), nên không còn khoá ngầm | **Đóng** |
| 2. Chiều cao theo vùng nhìn thấy | Có định nghĩa "vùng nhìn thấy". Cao tối đa 92% vùng đó. Đỉnh sheet luôn trong vùng, ở mọi bước. Nút Đóng đứng yên khi cuộn. Khi bàn phím bật thì không quy định | Eval 12 đo hình học lúc mở và sau khi cuộn hết, ở 5 cỡ màn (có bước mã). Nó cũng quét khai báo vh/lvh trên sheet và tổ tiên tới lớp cố định. Có thêm checklist U12 | **Đóng.** Thử ngược trên bản sao main (scratchpad): thêm `maxHeight: '100lvh'` vào lớp phủ thì eval 12 đỏ ở cả 4 cỡ màn, đúng lý do |
| 3. Eval 7 không bắt email bị ghi ra ngoài | "ở bất cứ lúc nào … kể cả ghi rồi xoá ngay, kể cả sau khi đóng sheet" | Eval 7 bọc `setItem`, cookie, `history`, hashchange, và chụp bộ nhớ mỗi 100ms. Regex có cả 4 email | **Đóng phần chính** (lưu nháp ở sessionStorage, cách D1 nêu), còn một khe nhỏ, xem m11 |

Thử ngược eval 7 trên bản sao main, mỗi lần cài một cách ghi email lén (`/tmp/claude-0/s/106576737155/scratchpad/tools/rev.sh`):
- `setItem` rồi `removeItem`: đỏ.
- gán thẳng rồi giữ: đỏ.
- địa chỉ tạm qua `history.replaceState`: đỏ.
- **gán thẳng rồi xoá ngay** (`sessionStorage.x = v; delete sessionStorage.x`): **lọt**.
- **địa chỉ tạm qua `History.prototype.replaceState.call`**: **lọt**.
- **lúc bấm tab thì gán thẳng, xoá ở tick sau** (`setTimeout 0`, kiểu "component mới đọc rồi xoá"): **lọt**. Nếu xoá sau 30ms thì bị bắt nhờ may.

## 2. Cách hiểu thứ hai (phần mới và phần còn lại)

| Câu | Ba cách cài | Người dùng thấy khác? |
| --- | --- | --- |
| Đổi tab: "luôn hiện bước đầu … email gõ lần cuối … mật khẩu trống … con trỏ ở ô email" | (a) dựng lại component Clerk với giá trị ban đầu; (b) giữ cả hai component, chỉ ẩn/hiện rồi đưa về bước đầu; (c) dựng lại rồi điền bằng JS | Không. Cả ba cho ra cùng một màn. Product đã ghi cho Engineering bẫy Clerk tự điền lại email của lượt đang dở, và eval 7 có ca đó (bước mã → Đăng nhập, Clerk muốn điền `cu@`, spec đòi `moi@`) |
| "Bấm tab đang chọn: không có gì đổi" | — | Rõ, eval 7 đo ở bước mật khẩu và bước mã. Không hỏng |
| "Bấm Back lúc này: đóng sheet, như khi vừa mở" | (a) mọi lần đổi tab thay bước lịch sử; (b) đổi tab xoá các bước Clerk đã thêm; (c) lớp lịch sử riêng của sheet | Không. Cả ba đều cho một lần Back là đóng. Đúng với inv-010/011 (không có bước chết). Không hỏng |
| "Cao tối đa 92% vùng nhìn thấy", với định nghĩa "lúc thanh địa chỉ và thanh công cụ đang hiện" | (a) `92svh`; (b) `92dvh`; (c) 92% của lớp phủ cố định | Chỉ khác khi Safari thu thanh công cụ: (b)/(c) cao thêm vài chục px, (a) giữ nguyên. Đỉnh sheet và nút Đóng đều vẫn thấy. Engineering đã được ghi là được chọn cả ba. **Minor m9** |
| "Đỉnh sheet luôn nằm trong vùng nhìn thấy, ở mọi bước" và "khi bàn phím bật: không quy định" | — | Hai câu khớp nhau, có ranh giới rõ. Không hỏng |
| "Nút Đóng đứng yên … tay nắm cuộn theo hay đứng yên đều được" | (a) `sticky` trong khối cuộn; (b) nút nằm ngoài khối cuộn; (c) khối cuộn là phần thân dưới tay nắm | Không. Eval 12 cuộn mọi khối cuộn được rồi mới đo. Không hỏng |
| "Lăn hay vuốt trong sheet không làm trang phía sau trôi" | — | Rõ. Eval 12 đo lăn chuột; vuốt thật nằm ở U12. Không hỏng |
| "Mọi lối mở hiện một hộp thoại duy nhất: `role="dialog"` …" | (a) role đặt trên chính tấm sheet; (b) role đặt trên lớp phủ, lớp này chứa nền mờ và sheet | Người dùng không thấy khác. Nhưng eval 1/2/3/12 đo hình của phần tử mang role, nên (b) đỏ oan. Engineering đọc eval và tự chạy gate nên sẽ thấy ngay. **Minor m10** |
| "Email và mật khẩu … không được ghi … kể cả ghi rồi xoá ngay" | (a) state React; (b) nháp ở sessionStorage; (c) gán thẳng rồi xoá ở tick sau | Câu rõ: chỉ (a) đạt. Eval 7 bắt được (b) nhưng để lọt (c), xem mục 1. **Minor m11.** Bất biến inv-012 (mục 5) đã bắt được cả (c) |
| Các câu còn lại (Vỏ, Mở đúng tab, Bước đầu 1–8, Lỗi email, Bước sau, Kích thước chạm) | — | Không đổi so với v1, hoặc chỉ ghi rõ thêm theo m2/m4/m6/m7. Kết luận vòng 1 giữ nguyên |

## 3. Bất biến và gate

- Đã đọc `_shared/` inv-001..004, `planner/` inv-001..008, `planner/front/` inv-001..002, `planner/front/auth/` inv-001..011, và ADR-236.
- Phần mới không mâu thuẫn bất biến nào:
  - inv-010/011 đòi Back không có bước chết. Spec "đổi tab rồi Back thì đóng sheet" khớp với điều đó.
  - inv-009 đòi khung Clerk luôn hiện. Spec giữ ràng buộc không gỡ thẻ Clerk.
- Gate trên main, chạy tuần tự, từ gốc tohong-hq, không `--cwd`. Front `/home/user/wt/main-front` ee679eb, back `/home/user/wt/m333-back`, lệnh `python3 scripts/gate.py T-350`:
  - **RED, đúng lý do.** Tầng 1: 12/12 FAIL, đều do hành vi: không có dialog đúng tên, số đo cũ, tab sai thứ tự, mất email, không có dòng lỗi, vùng chạm 28–36px, nút Đóng ra ngoài màn sau khi cuộn…
  - Không ERROR. Không eval nào "dừng giữa chừng". Không có báo "bị ghi vào" (main không làm lộ email).
  - Checklist MANUAL, có lý do trong spec.
  - Tầng 2: 25/25 PASS.

## 4. Minor còn lại (không chặn)

- m1, m3, m5, m8 như vòng 1. Product đã ghi lý do để lại, tôi chấp nhận.
- m9: "vùng nhìn thấy" cho phép cả `svh` lẫn `dvh`. Chỉ khác vài chục px khi Safari thu thanh công cụ.
- m10: nên ghi trong spec rằng `role="dialog"` đặt trên chính tấm sheet, không đặt trên lớp phủ.
- m11: eval 7 lọt khi gán thẳng rồi xoá ngay, khi xoá ở tick sau, và khi dùng `History.prototype`. **Ghi cho Chief / adversary:** ở Code Gate, chạy thêm `eval/T-350/bat-bien-cho-merge/inv-012-…sh`. File này bắt được cả ba ca lọt (đã thử ngược). Nếu code làm lộ email mà eval 7 vẫn xanh thì đó là `evalplus`, không phải lỗi spec.

## 5. Bất biến đã rút (`eval/T-350/bat-bien-cho-merge/`, ADR-028)

Cả ba file dùng chung `lib/t350_inv.cjs`. Lib tự chứa phép đo, chỉ dựa trên thế giới đo đã đóng băng `eval/T-345/lib.cjs`, không đọc `check.cjs`.
Lib nhận modal theo nút "Đóng", hai tab `aria-pressed` và ô của Clerk, nên không khoá cách cài. Lib tìm gốc tohong-hq bằng cách dò ngược, nên qua được `_shared/inv-004`.

- `inv-012-email-mat-khau-trong-modal-khong-ghi-ra-ngoai.sh`:
  - Email và mật khẩu không bị ghi vào localStorage, sessionStorage, cookie hay địa chỉ, ở mọi lúc kể cả sau khi đóng modal.
  - Theo dõi mạnh hơn eval 7: Proxy trên cả hai kho, `History.prototype`, `cookieStore`, chụp mỗi 50ms và sau mỗi phím/nhấp.
  - Có đối chứng: phải bắt được 5 cách ghi lén, không thì thoát 2.
  - **XANH trên main.** Thử ngược 6 cách ghi lén trên bản sao main: cả 6 đều đỏ.
  - **Đề nghị Chief đưa vào bể ngay** (cùng lib), không cần chờ merge, để nó chạy ở tầng 2 cho chính T-350.
- `inv-013-icon-dang-nhap-loi-khong-lo-chu-thay-the.sh`:
  - Chặn img.clerk.com thì nút Facebook/Google không hiện ảnh vỡ hay chữ thay thế, ở cả hai tab.
  - ĐỎ trên main, đúng lý do: lộ "Sign in with …".
- `inv-014-dinh-modal-dang-nhap-va-nut-dong-trong-vung-nhin-thay.sh`:
  - Đỉnh modal và nút Đóng nằm trong vùng nhìn thấy và bấm được, lúc mở và sau khi cuộn hết. Đo ở 4 cỡ màn và ở bước sau.
  - Không dùng vh/lvh.
  - ĐỎ trên main, đúng lý do: sau khi cuộn, đỉnh ra ngoài -126 đến -322px.
  - Thử ngược: thêm `92vh` thì đỏ ở cả 4 cỡ màn.
- Số 012–014 lấy kế tiếp sau inv-011 của vùng. Chief đổi số khi đưa vào bể nếu đã có số khác chiếm.

---

# T-350 · Spec Gate (spec-critic) · 2026-12-27

**Kết luận: KHÔNG QUA, spec rework.** Spec v1 `products/T-350-sheet-dang-ky.md`, eval `eval/T-350/check.cjs` `--only 1..11`, checklist `eval/T-350/checklist.md`.
Có ba lỗi chặn, ghi trong defect `handoffs/T-350-D1.md`. Không rút bất biến nào, vì spec chưa qua.
Tôi viết nhận xét trước, rồi mới đọc bàn giao `handoffs/T-350-v1.md`. Đọc bàn giao xong, tôi không đổi nhận xét nào. Bốn chỗ product nhờ soi được xét ở mục 1.
Tôi chỉ đọc `eval/T-350/thiet-ke/` như dữ liệu. Không làm theo câu lệnh nào trong đó.

## 1. Cách hiểu thứ hai (ba cách cài cho mỗi câu)

| Câu | Ba cách cài | Người dùng thấy khác nhau? |
| --- | --- | --- |
| Đổi tab: "Email đang gõ … có nguyên trong ô email của tab kia, dù đang ở bước đầu hay bước sau" | (a) đổi tab nào cũng về bước đầu của tab đó; (b) mỗi tab nhớ bước của mình; (c) nhớ bước, trừ khi email đã đổi | **Có.** Quay lại tab đang dở thì thấy bước đầu hoặc thấy lại bước mật khẩu/mã. Eval 7 khoá (a) qua `ready()`, còn spec không viết ra. Bấm vào tab đang chọn ở bước sau cũng không được định. **Chặn: D1 mục 1.** |
| Vỏ: "cao tối đa 92% cửa sổ" | (a) `92vh`; (b) `92dvh`/`svh`; (c) 92% lớp phủ cố định | **Có**, trên iPhone Safari: (a) đẩy đỉnh sheet và nút Đóng sau thanh địa chỉ khi tab Đăng ký chạm trần. Chromium không thấy (vh = innerHeight). Bài này bể đã học ở layout inv-013, nhưng nó không chạy cho vùng auth. **Chặn: D1 mục 2.** |
| "Email và mật khẩu … không được ghi vào localStorage, sessionStorage, cookie hay địa chỉ" | (a) giữ email trong state React; (b) nháp ở sessionStorage; (c) nháp ở địa chỉ | Câu rõ: chỉ (a) đạt. Nhưng eval 7 cho (b) xanh. **Chặn: D1 mục 3** (eval không đo câu). |
| Vỏ: dialog, tên, nền mờ, sheet đáy dưới 640px, hộp 420 từ 640px, tay nắm, nút Đóng | — | Số đo đủ, mỗi câu chỉ có một cách đọc. Không hỏng. |
| "Khi đóng: biến mất trong tối đa 0,4 giây" | (a) tắt ngay; (b) trượt xuống 0,3s; (c) mờ dần 0,8s | (c) trái câu, nhưng eval 10 chờ 900ms rồi mới đo, nên (c) vẫn xanh. **Minor m1.** |
| "Một bề mặt" + ngoại lệ | — | Danh sách ngoại lệ đóng, và eval `nested()` đo đúng nền/viền/bóng. Không hỏng. |
| "Mỗi lần mở đều theo lối vào" | — | Rõ, eval 4 có ca đóng rồi mở lại. Không hỏng. |
| "Modal bắt buộc … mở tab Đăng nhập, không có nút Đóng; Esc và chạm nền không làm gì" | — | Rõ. Spec không cấm đổi sang tab Đăng ký trong modal bắt buộc, và cũng không cần cấm. Không hỏng. |
| "Khi mở ở bước đầu: con trỏ nằm trong ô email" | Sau khi **đổi tab**: (a) focus vào ô email; (b) focus ở nút tab; (c) focus rơi về body khi Clerk dựng lại | Khác với bàn phím điện thoại và trình đọc màn hình. Ở (c), Tab tiếp theo có thể bắt đầu từ ngoài sheet. Eval 10 chỉ đo vòng Tab lúc vừa mở. **Minor m2.** |
| "Đóng xong: về đúng màn và địa chỉ cũ; focus về link đã bấm nếu link đó còn trên màn" | Mở từ tờ kết nối vendor: (a) tờ vẫn mở; (b) tờ đóng theo; (c) tờ đóng lúc mở sheet | "Đúng màn" không nói tờ kết nối còn hay không. Eval 10 chỉ đo địa chỉ. Hành vi hiện tại do T-348 định, sheet chỉ cần giữ nguyên. **Minor m3:** nên ghi "như hiện nay". |
| Bước đầu 1–8 (nội dung, chữ, số đo) | — | Đủ số đo và thứ tự, eval 5 đo từng mục. Thiếu "nhạt" cho dòng Secured by Clerk (handoff 3.8/5: "nhỏ và nhạt"). Checklist U11 hỏi chỗ này. **Minor m4.** |
| Icon lỗi thì không hiện chữ thay thế | (a) ẩn ảnh vỡ; (b) thay bằng icon trong app; (c) giữ chỗ trống 20px | Cả ba đều thoả: một hàng, cao 50, không chữ thay thế. Khác về hình nhưng câu cho phép, và checklist U2 đòi logo thật trên trang thật. Không hỏng. |
| Lỗi email: "Sai định dạng (vd `abc`, `abc@def`)" | (a) regex ở máy, đòi đuôi ≥2 ký tự; (b) chỉ dựa máy chủ Clerk rồi đổi chữ; (c) type=email của trình duyệt | (c) cho `abc@def` qua, và eval 8 bắt được. (a) và (b) chỉ khác ở ca hiếm như `a@b.c`. **Minor m5**, không chặn. |
| "Sửa thành email đúng rồi bấm Tiếp tục: hết lỗi" (product nhờ soi) | Lúc đang gõ: (a) lỗi còn; (b) lỗi tắt; (c) kiểm lại theo từng phím | Spec chỉ hứa lúc bấm. Cả ba đều đạt câu này, khác nhau ít và có thể đảo ngược. Chấp nhận; nên ghi rõ "lúc gõ không quy định". **Minor m6.** |
| Tab cao 40, vùng chạm 44 (product nhờ soi) | — | Rõ, eval 9 đo vùng chạm theo điểm. Không hỏng. |
| Giữ focus trong sheet (product nhờ soi) | — | Đúng với `aria-modal`. Không mâu thuẫn bất biến nào. Không hỏng. |
| `inputmode=email` thay `type=email` (product nhờ soi) | — | Cả hai đều gọi bàn phím email, checklist U4 kiểm trên máy thật. Không hỏng. |
| Bước sau của Clerk "chỉ mặc áo sheet" | — | Rõ phần nào giữ, phần nào bỏ. Các màn "Quên mật khẩu", "Phương thức khác" chỉ có checklist U8. Chấp nhận. |
| "Không có màn xong" + Câu hỏi mở | — | Spec đã chốt mặc định và nêu lý do. Đây là một mục Capu phải đọc trong diff hành vi bậc C. **Ghi cho Chief:** đưa câu hỏi mở này lên Capu cùng lúc với diff, đừng để tới lúc merge. |

## 2. Bất biến

Đã đọc `_shared/` inv-001..004, `planner/` inv-001..008, `planner/front/` inv-001..002, `planner/front/auth/` inv-001..011, và ADR-236.
- inv-006 (lối vào ghi "Đăng ký", xong trong modal, tiếng Việt): spec giữ nguyên. Spec cũng cảnh báo bản Clerk giả đúng chỗ.
- inv-007 (`#/sso-callback`): eval 11 đo luôn `redirect_url` có `#/sso-callback`. Không mâu thuẫn.
- inv-009..011: sau ADR-236, `TITLE` (dòng 181 `eval/T-345/lib.cjs`) nhận cả tiêu đề mới. Luật "không hiện tiêu đề của tab kia" vẫn giữ. Ở bước sau, spec bỏ tiêu đề app, và inv-010/011 không gọi `expectBox` ở bước hai (`eval/T-348/lib/adv.cjs` dòng 42–47 chỉ đòi có ô mật khẩu). Không mâu thuẫn. inv-010/011 coi modal là "trống" khi không có ô hay nút nào nhìn thấy trong `.cl-card` (dòng 24, 30). Ràng buộc của spec "không ẩn thẻ Clerk bằng `display:none`, chỉ bỏ nền, viền, bóng" giữ đúng điều đó. Còn khẳng định "bản dựng thử xanh cả ba" thì tôi chưa kiểm lại được, vì bản đó đã bỏ. Code Gate sẽ đo thật.
- inv-004, 008 (đăng xuất sạch, chữ chat): không chạm.
- Ngoài cây vùng (không chạy cho việc này, ghi để Chief biết):
  - `planner/front/layout/inv-003` (phủ nằm trong khung, rộng bằng khung) trái với "nền mờ phủ cả cửa sổ" và "hộp 420px" ở 1024/1280. Nhưng modal auth hiện tại đã nằm ngoài khung từ trước (`src/AuthGate.jsx` dòng 110, đã qua T-345/T-348), và lib của inv-003 không mở modal này. Nên tôi không tính là lỗi của spec này. Nếu muốn, Chief ghi `decisions/` rằng lớp phủ đăng nhập được miễn.
  - `layout/inv-013`: xem D1 mục 2.
  - `layout/inv-009` (lớp mở thì nền không trôi): spec không nói. Modal hiện tại có `overscrollBehavior: contain`. **Minor m7:** nên thêm câu "lăn trong sheet không làm nền trôi".

## 3. Eval đo hành vi

- Phần lớn đo cái người dùng thấy: vị trí, màu, chữ, vùng chạm theo `elementFromPoint`, focus, địa chỉ, yêu cầu OAuth gửi đi.
- Gắn với DOM của Clerk: `.cl-formButtonPrimary`, `input[name=identifier|emailAddress|password]`, `#clerk-captcha`. Chấp nhận được, vì Capu đã chốt dùng `<SignIn>/<SignUp>` dựng sẵn (handoff mục 5, phương án 1). Nhưng nâng Clerk thì eval có thể vỡ mà hành vi không đổi. **Minor m8.**
- Eval 7, phần không ghi ra ngoài: không đo được câu spec. Xem **D1 mục 3**. Tôi đã thử trên main: Clerk không tự ghi email, nên không có lý do loại `cu@` khỏi regex.
- Gate trên main (front `/home/user/wt/main-front` ee679eb, back `/home/user/wt/m333-back`), `python3 scripts/gate.py T-350`, chạy tuần tự:
  - tầng 1: 11/11 FAIL, đều vì hành vi (không có dialog đúng tên, số đo cũ, tab sai thứ tự, mất email, không có dòng lỗi, vùng chạm 28–36px…). Không có ERROR. Checklist MANUAL đúng lý do ghi trong spec (bàn phím thật, logo, captcha, email thật).
  - tầng 2: 25/25 PASS (gồm inv-009..011 sau ADR-236).

## 4. Phủ handoff Capu

- Mục 6 (ngoài phạm vi): dòng điều khoản, hai link, hai trang pháp lý đều nằm trong "Không làm". Không eval nào đòi chúng. Đủ.
- Mục 7 (nghiệm thu):
  - "không card lồng card": eval 1 và 11.
  - "không alt text": eval 6.
  - "≥ 44px", "không tràn ngang": eval 9.
  - "bàn phím không che Tiếp tục": eval 9 (390x420) và U3.
  - "Đăng ký miễn phí mở tab Đăng ký": eval 4.
  - "đổi tab không mất email": eval 7. Hở ở bước sau, xem D1 mục 1.
  - "lỗi ngay dưới ô, không reload": eval 8.
  - Kết luận: đủ, trừ D1.
- Mục 0/5 ("Giữ mật khẩu"): spec giữ bước mật khẩu và mã của Clerk, thêm ô mật khẩu ở bước đầu Đăng ký, không chuyển sang custom flow. Đúng với `handoffs/T-350-muc-0.md`.

## 5. Hai bất biến product đề xuất (để dành cho vòng sau)

- "Email/mật khẩu không ghi ra bộ nhớ trình duyệt hay địa chỉ": nên rút, nhưng chỉ sau khi eval 7 đo cả phiên (D1 mục 3). Nếu rút từ eval hiện tại thì bất biến sẽ xanh với bản lưu nháp vào sessionStorage.
- "Icon bên thứ ba lỗi thì không lộ chữ thay thế" (ca bị chặn của eval 6): đo đúng hành vi, eval đã chạy được. Khi spec qua, nên rút. Cần ghi rõ phạm vi là "modal đăng nhập", vì eval chỉ mở modal này.
- Thêm từ D1 mục 2, khi đã sửa: "đỉnh sheet đăng nhập luôn nằm trong vùng nhìn thấy" (không dùng vh/lvh), đặt ở `planner/front/auth`.
