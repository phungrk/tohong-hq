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
