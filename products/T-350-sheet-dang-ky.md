# Spec T-350: Sheet Đăng ký / Đăng nhập thay modal Clerk mặc định

## Ý định
Capu (26/12): thay giao diện modal đăng ký/đăng nhập bằng một bottom sheet Tơ Hồng theo thiết kế; Clerk vẫn xác thực; "Đăng ký miễn phí" mở đúng tab Đăng ký.
Nguồn: `products/T-350-handoff-capu.md`, `eval/T-350/thiet-ke/Tohong App v1.dc.html` (lớp phủ Đăng ký / Đăng nhập), `handoffs/T-350-muc-0.md` (Capu chọn GIỮ MẬT KHẨU).

## Bằng chứng
- Main ee679eb (đo bằng eval, máy chủ Clerk giả): modal là thanh tab nổi cộng thẻ Clerk lồng bên trong; "Đăng ký miễn phí" mở tab Đăng nhập; đổi tab mất email; email sai không có dòng lỗi trong trang; nút cao 30px.
- Icon mạng xã hội: khi máy không tải được `img.clerk.com` thì nút lộ chữ "Sign in with Facebook/Google" (đo trên main). Vì sao Capu thấy vỡ trên máy của mình: GIẢ ĐỊNH là ảnh không tải được, tự tin ~60%.
- Cấu hình Clerk: mật khẩu bắt buộc, xác minh email bằng mã, captcha khi đăng ký, `branded: true` (`handoffs/T-350-muc-0.md`).

## Giả thuyết
Nếu làm sheet một bề mặt, mở đúng tab thì tỷ lệ khách bấm "Đăng ký miễn phí" rồi đăng ký xong tăng (GIẢ ĐỊNH, chưa có số nền, tự tin ~50%). Chỉ số bảo vệ: đăng nhập bằng email và Google vẫn xong trong app.

## Sửa ở v2 (spec rework lần 1, `handoffs/T-350-D1.md`)
- "Email đang gõ … dù đang ở bước đầu hay bước sau": không nói tab mới hiện bước nào. Thay bằng mục "Đổi tab" mới.
- "cao tối đa 92% cửa sổ": cho phép `92vh`, che nút Đóng trên Safari. Thay bằng "vùng nhìn thấy".
- Câu không ghi email ra ngoài giữ ý, thêm "ở bất cứ lúc nào"; eval 7 giờ đo suốt phiên.
- Minor: focus sau khi đổi tab (m2), màu dòng Secured by (m4), lỗi email lúc đang gõ (m6), nền không trôi (m7).

## Hành vi (người dùng thấy gì)

Gọi **vùng nhìn thấy** là phần màn hình trình duyệt đang chừa cho trang, lúc thanh địa chỉ và thanh công cụ đang hiện (không tính bàn phím ảo).
Gọi **bước đầu** là màn chọn cách tiếp tục; **bước sau** là mọi màn Clerk hiện sau đó (mật khẩu, mã email, quên mật khẩu, phương thức khác).

### Vỏ
- Mọi lối mở hiện một hộp thoại duy nhất: `role="dialog"`, `aria-modal="true"`, tên "Đăng ký hoặc đăng nhập Tơ Hồng".
- Nền mờ `rgba(43,36,32,.46)` phủ cả vùng nhìn thấy.
- Rộng dưới 640px: sheet bám đáy vùng nhìn thấy, rộng bằng cửa sổ, bo `26 26 0 0`.
- Rộng từ 640px: cùng nội dung, rộng 420px, canh giữa vùng nhìn thấy cả ngang và dọc, bo 26px bốn góc.
- Nền `--paper`, padding `10px 22px 20px`.
- Cao tối đa 92% vùng nhìn thấy; nội dung dài hơn thì cuộn trong sheet.
- Đỉnh sheet luôn nằm trong vùng nhìn thấy, ở mọi bước, kể cả khi thanh công cụ của Safari đang hiện.
- Nút "Đóng" đứng yên ở góc phải trên sheet khi cuộn trong sheet: lúc nào cũng thấy và bấm được. Tay nắm cuộn theo hay đứng yên đều được.
- Khi bàn phím ảo đang bật: không quy định vị trí đỉnh sheet; chỉ đòi cuộn tới và bấm được "Tiếp tục".
- Lăn hay vuốt trong sheet (cả khi đã tới đầu hoặc cuối) không làm trang phía sau trôi.
- Trên cùng có tay nắm 36x4 `--line-300` ở giữa, cách mép trên 10px; nút "Đóng" 40x40 cách góc phải trên 12px.
- Dưới 640px, khi mở: sheet trượt từ đáy lên trong 0,3 giây (`cubic-bezier(.2,.7,.3,1)`). Khi máy bật giảm chuyển động: hiện ngay.
- Khi đóng: sheet biến mất trong tối đa 0,4 giây; hoạt ảnh đóng không bắt buộc.
- **Một bề mặt**: trong sheet không có thẻ, khung, dải nào có nền, viền hay bóng riêng. Ngoại lệ: nền cặp tab, ô nhập, nút, vòng tròn biểu tượng, ô captcha.
- Chân sheet là dòng "Secured by Clerk" sẵn có của Clerk, chữ tối đa 12px màu `--ink-400`, không nền riêng. Đó là dòng duy nhất nhắc Clerk; không thêm "Bảo mật bởi Clerk" (tránh hai dòng; gói hiện tại không cho ẩn).

### Mở đúng tab và đóng
- "Đăng ký miễn phí" mở tab Đăng ký. "Đăng nhập" (tờ nhờ kết nối vendor, dòng báo chặn lưu trữ) mở tab Đăng nhập. Mỗi lần mở đều theo lối vào, không nhớ tab lần trước.
- Modal bắt buộc (máy không tạo được mã khách) mở tab Đăng nhập, không có nút Đóng; Esc và chạm nền không làm gì.
- Ngoài trường hợp đó: nút Đóng, chạm nền mờ, phím Esc đều đóng cả sheet, ở bất kỳ bước nào.
- Khi mở ở bước đầu: con trỏ nằm trong ô email.
- Sheet đang mở: Tab và Shift+Tab không đưa focus ra ngoài sheet.
- Đóng xong: về đúng màn và địa chỉ cũ; focus về link đã bấm nếu link đó còn trên màn.

### Bước đầu, từ trên xuống
1. Vòng tròn 52px (nền `--son-50`, viền `--son-100`) chứa dấu ThreadMark 28px, canh giữa.
2. Tiêu đề Playfair Display 24/600 `--ink-900` và mô tả Lora 14.5/1.55 `--ink-500`, canh giữa.
   - Đăng ký: "Giữ trọn kế hoạch cưới" / "Đăng ký miễn phí để không mất ngân sách, khách mời và các vendor đã lưu."
   - Đăng nhập: "Mừng bạn trở lại" / "Đăng nhập để tiếp tục kế hoạch cưới của hai bạn."
3. Cặp tab theo thứ tự "Đăng ký", "Đăng nhập": nền `--line-100`, bo 13, padding 3; mỗi nút cao 40, Be Vietnam Pro 14/600; nút đang chọn nền `--card`, bóng `0 1px 3px rgba(0,0,0,.08)`, `aria-pressed="true"`.
4. "Tiếp tục với Facebook" rồi "Tiếp tục với Google", cách nhau 10px: cao 50, bo 14, nền `--card`, viền 1px `--line-200`, Be Vietnam Pro 14.5/600 `--ink-900`, rộng hết sheet trừ lề; icon chính thức 20px đứng trước chữ, một hàng, canh giữa.
   - Máy không tải được ảnh icon thì nút vẫn một hàng, cao 50, không hiện chữ thay thế của ảnh.
5. Vạch chia "hoặc dùng email" (Be Vietnam Pro 12.5 `--ink-400`, hai vạch 1px `--line-200`).
6. Nhãn "Email" (13/600 `--ink-700`, không viết hoa); ô cao 50, bo 14, nền `--card`, viền 1px `--line-200`, chữ 16px, placeholder "ban@email.com", bàn phím email, `autocomplete=email`. Đang gõ: viền `--son-500` và quầng 3px `rgba(168,50,70,.18)`.
7. **Chỉ tab Đăng ký**: ô "Mật khẩu" ngay dưới email, cùng kiểu (Clerk bắt buộc đặt mật khẩu ở màn này). Chỉ báo độ mạnh, lỗi mật khẩu của Clerk giữ nguyên chữ.
8. Nút "Tiếp tục" (mũi tên đi kèm): cao 50, pill, nền `--son-500` (rê chuột `--son-600`), chữ `--fg-on-primary` 15/700, bóng `--shadow-rose`.

Khi Clerk hiện captcha, khung captcha hiện đủ trong sheet, không bị giấu hay cắt.

### Đổi tab
Bấm **tab kia** (ở bất kỳ bước nào):
- Luôn hiện **bước đầu** của tab đó. Bước đang làm dở (mật khẩu, mã, quên mật khẩu…) bị bỏ, không tab nào nhớ bước.
- Ô email có sẵn đúng chữ người dùng gõ lần cuối vào ô email trong lần mở này (kể cả dở dang, kể cả xoá trắng).
- Ô mật khẩu (tab Đăng ký) trống.
- Con trỏ nằm trong ô email.
- Quay lại tab vừa bỏ cũng vậy: thấy bước đầu, phải bấm "Tiếp tục" lại. Ở Đăng ký, đi tiếp thì đặt lại mật khẩu và nhận mã mới.
- Bấm nút Back của trình duyệt lúc này: đóng sheet, như khi vừa mở (không đưa lại bước đã bỏ). Modal bắt buộc: Back như hiện nay.

Bấm **tab đang chọn**: không có gì đổi; vẫn ở bước đó, chữ đã gõ còn nguyên.

Email và mật khẩu gõ trong sheet không được ghi vào localStorage, sessionStorage, cookie hay địa chỉ, ở bất cứ lúc nào khi chưa đăng nhập xong, kể cả ghi rồi xoá ngay, kể cả sau khi đóng sheet. Không quy định việc nhớ email trong bộ nhớ trang sau khi đóng sheet.

### Lỗi email (cả hai tab, khi bấm "Tiếp tục")
- Ô trống: "Nhập email để tiếp tục."
- Sai định dạng (vd `abc`, `abc@def`): "Email chưa đúng định dạng, ví dụ ban@email.com."
- Dòng lỗi nằm ngay dưới ô, 12.5px `--danger-500`, có icon, `role="alert"`; ô viền `--danger-500`.
- Trang không tải lại, không sang bước khác.
- Sửa thành email đúng rồi bấm "Tiếp tục": hết lỗi, sang bước sau.
- Lúc đang sửa (chưa bấm lại), dòng lỗi còn hay tắt đều được.

### Bước sau (của Clerk, chỉ mặc áo sheet)
- Giữ nội dung, thứ tự, chữ và nút quay lại/sửa email của Clerk. Không dựng bước "Nhập mã" riêng theo thiết kế (vẫn là 6 ô của Clerk).
- Còn tay nắm, nút Đóng, **cặp tab**, chân sheet. Không còn vòng tròn, tiêu đề, mô tả, nút mạng xã hội, vạch chia của bước đầu.
- Tiêu đề của Clerk ("Nhập mật khẩu", "Xác minh email"): Playfair Display 24/600 `--ink-900`.
- Ô mật khẩu cao 50, bo 14, chữ 16px; nút chính như mục 8. Vẫn một bề mặt.
- Nhập đúng thì đăng nhập, sheet đóng như hiện nay. **Không có màn "xong" (bước 3 của thiết kế)**, xem Câu hỏi mở.

### Kích thước chạm và màn hẹp
- Mọi nút, link, ô nhập trong sheet (mọi bước) có vùng chạm tối thiểu 44x44px. Nút Đóng 40px và tab 40px giữ hình, mở rộng vùng chạm. Link thương hiệu của Clerk được miễn.
- Rộng 390px và 320px: không tràn ngang.
- Cửa sổ 390x420 (mô phỏng bàn phím): cuộn tới và bấm được "Tiếp tục".

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-350-sheet-dang-ky` · Vùng: `planner/front/auth`
- Cách làm (Capu chọn, handoff mục 5 phương án 1): `<SignIn>`/`<SignUp>` dựng sẵn trong sheet, tuỳ biến bằng `appearance` và `localization`. Không chuyển sang custom flow. Không thêm thư viện UI.
- Không ẩn thẻ Clerk bằng cách gỡ nó (`display:none` cả thẻ): chỉ bỏ nền, viền, bóng.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/`, `planner/front/auth/` inv-001..011. Giữ: không rời app, khung Clerk luôn hiện, đổi địa chỉ, Back, ở lại màn sau đăng nhập, `#/sso-callback`, chữ tiếng Việt.
- **Đề nghị đổi phép đo của inv-009, inv-010, inv-011 (Chief phân xử, spec không tự đổi)**: cả ba nhận ra "đúng tab" bằng chữ tiêu đề của Clerk ("Đăng nhập vào ToHong", "Tạo tài khoản của bạn") ở `eval/T-345/lib.cjs` (`TITLE`). Thiết kế thay hai tiêu đề đó, nên ba bất biến sẽ đỏ.
  - Đề xuất: `TITLE['Đăng nhập']` nhận thêm "Mừng bạn trở lại", `TITLE['Đăng ký']` nhận thêm "Giữ trọn kế hoạch cưới". Chữ cũ vẫn đạt nên main không đổi kết quả.
  - Đã thử trên bản dựng thử bỏ đi: chỉ cần đổi đúng dòng đó thì inv-009 (cả hai ca), inv-010, inv-011 xanh. inv-006, 007, 008 xanh không cần đổi.
  - Vì tiêu đề giờ do app vẽ, chữ tiêu đề không còn chứng minh khung Clerk đúng tab; tiêu chí 5 của spec này giữ điều đó (ô mật khẩu có ở Đăng ký, không có ở Đăng nhập).
- Không chạm: cấu hình Clerk dashboard, khoá, `/api/claim`, đăng xuất, trang admin.
- Bậc lưới lọc: C, vì chạm auth.

## Tiêu chí chấp nhận và eval
Đặt `TOHONG_FRONT_REPO`; chạy từng cái, không song song. Lệnh đầy đủ: `node eval/T-350/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only N`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Ở 390px là một sheet đáy đúng số đo, một bề mặt, nền mờ đúng, cao tối đa 92%, dòng Secured by nhỏ và nhạt | `--only 1` |
| 2 | Từ 640px là hộp 420px canh giữa; 639px vẫn là sheet đáy | `--only 2` |
| 3 | Mở thì trượt từ đáy; giảm chuyển động thì không | `--only 3` |
| 4 | Mỗi lối vào mở đúng tab, thứ tự tab đúng; modal bắt buộc không đóng được | `--only 4` |
| 5 | Bước đầu đúng nội dung, thứ tự, số đo; mật khẩu chỉ ở Đăng ký; captcha không bị giấu | `--only 5` |
| 6 | Icon 20px một hàng với chữ; ảnh bị chặn cũng không lộ chữ thay thế | `--only 6` |
| 7 | Đổi tab về bước đầu của tab đó, email điền sẵn, con trỏ ở ô email; bấm tab đang chọn không đổi gì; không lúc nào ghi email/mật khẩu ra ngoài | `--only 7` |
| 8 | Lỗi email ngay dưới ô, không tải lại | `--only 8` |
| 9 | Vùng chạm ≥ 44px mọi bước, không tràn ngang, "Tiếp tục" tới được ở màn thấp | `--only 9` |
| 10 | Hộp thoại: focus, Esc, chạm nền, nút Đóng, trả focus, giữ focus trong sheet | `--only 10` |
| 11 | Bước sau là của Clerk trong cùng sheet và vẫn đăng nhập xong; Google/Facebook vẫn gửi đi đúng | `--only 11` |
| 12 | Đỉnh sheet và nút Đóng luôn trong vùng nhìn thấy (cả khi đã cuộn); trang phía sau không trôi | `--only 12` |
| 13 | Trên trang thật: iPhone Safari, bàn phím thật, logo chính thức, captcha, email, Google/Facebook | `eval/T-350/checklist.md` (người thử, máy không có các thứ này) |

Ghi cho Engineering:
- Eval không đo màu rê chuột và hình mũi tên; hai thứ này adversary/Capu nhìn.
- Clerk tự điền lại email của lượt đăng nhập/đăng ký đang dở, đè lên email gõ lần cuối (gặp trên bản dựng thử): chỉ truyền `initialValues` là chưa đủ.
- Máy không giả được thanh công cụ Safari, nên eval 12 còn đòi chiều cao/vị trí sheet không tính theo `vh`/`lvh` (dùng `%` của lớp phủ cố định hoặc `dvh`/`svh`).
- `inv-006` chạy với `@clerk/clerk-react` giả; dùng thêm hook hay component mới của thư viện này thì bản giả có thể không có.

## Bất biến đề xuất (tầng 2)
- Email và mật khẩu gõ trong modal đăng nhập/đăng ký không bao giờ được ghi vào localStorage, sessionStorage, cookie hay địa chỉ (phần theo dõi suốt phiên của `--only 7`).
- Icon bên thứ ba trong modal đăng nhập không tải được thì không lộ chữ thay thế (ca "bị chặn" của `--only 6`).
- Modal đăng nhập/đăng ký: đỉnh và nút Đóng luôn trong vùng nhìn thấy, không tính chiều cao theo `vh`/`lvh` (`--only 12`, phần sheet).

## Không làm
- Dòng điều khoản, hai link pháp lý, hai trang pháp lý.
- Đổi sang custom flow, bỏ mật khẩu, đổi cấu hình Clerk.
- Màn "xong" (bước 3) trong đợt này.
- Ẩn "Secured by Clerk" hay nhãn "Development mode".
- Dịch thêm thông báo lỗi do máy chủ Clerk trả về, ngoài hai lỗi email ở trên.

## Câu hỏi mở
**Đang chờ Capu trả lời (Chief đã hỏi):** có cần màn "xong" của thiết kế (dấu check, "Đã lưu kế hoạch của hai bạn", nút "Tiếp tục lên kế hoạch") trong đợt này không? Spec đang để **ngoài phạm vi**: Clerk đăng nhập xong thì app đóng sheet và có lúc tải lại trang, thêm màn này là thêm luồng mới ngoài "thay giao diện", nên nếu cần thì làm việc riêng.
