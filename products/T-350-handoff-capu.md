# Handoff cho Chief of Staff (Tơ Hồng HQ): Sheet Đăng ký / Đăng nhập (thay modal Clerk mặc định)

Người giao: Capu, ngày 26/12/2026. Repo đích: `phungrk/tohong-front`. Việc này là thay giao diện, không đổi nhà cung cấp xác thực.
Chief ghi việc vào sổ theo quy trình của tohong-hq rồi giao cho agent phụ trách frontend; khối prompt bên dưới dùng nguyên văn được.

Bảng màu, phòng khi phiên không mở được bản thiết kế (tên token trùng với `src/index.css` của tohong-front, kiểm lại trước khi dùng):
`--paper #FCF8F3` · `--card #FFFDFB` · `--sand #F6EEE4` · `--line-100 #EFE6D8` · `--line-200 #E4D6C3` · `--line-300 #D6C4AC` ·
`--ink-900 #2B2420` · `--ink-700 #4A4039` · `--ink-500 #6B5D52` · `--ink-400 #706258` · `--son-50 #FBEDEF` · `--son-100 #F6D9DE` ·
`--son-500 #A83246` · `--son-600 #8E2639` · `--kim-50 #FAF4E6` · `--kim-600 #8A6B2F` · `--sage-50 #E9F1EA` · `--sage-600 #4C7A58` ·
`--danger-500 #B23B3B` · `--fg-on-primary #FFF7F0` · `--shadow-rose 0 8px 24px rgba(168,50,70,.18)`.
Font: Playfair Display (tiêu đề), Lora (thân bài), Be Vietnam Pro (UI).

Repo: `phungrk/tohong-front` (branch `main`). Tham chiếu: lớp phủ "Đăng ký / Đăng nhập" trong `Tohong App v1.dc.html`
(Screen flow → Lớp phủ → "Đăng ký" / "Đăng nhập").

Chưa xác nhận (Claude Code tự kiểm trong repo trước khi sửa):
- Modal hiện tại dựng bằng component nào của Clerk (`<SignIn>` / `<SignUp>` dựng sẵn hay custom flow) và nằm ở file nào (dự đoán: `src/AuthGate.jsx`).
- Bước sau khi nhập email là mã qua email hay mật khẩu. Thiết kế vẽ theo mã 6 số qua email.
- Nguyên nhân icon Facebook / Google bị vỡ (hiện alt text "Sign in with ..."): ảnh từ `img.clerk.com` có thể bị CSP hoặc CSS global (`img { ... }`) chặn. Kiểm tab Network / Console.

Copy nguyên khối dưới đây vào Claude Code:

---

```
Trong repo tohong-front, làm lại modal Đăng ký / Đăng nhập (đang dùng Clerk) theo thiết kế mới. Giữ Clerk làm backend xác thực,
giữ design tokens hiện có (src/index.css), không thêm thư viện UI.

## 0. Kiểm trước, báo lại nếu khác giả định
- Tìm nơi render modal auth (AuthGate.jsx?) và cách mở từ link "Đăng ký miễn phí" (SaveBanner).
- Mở DevTools: vì sao <img> icon mạng xã hội không tải (CSP img-src, hay CSS global đè lên img/button của Clerk).
  Sửa nguyên nhân gốc, không ẩn icon.
- Clerk dashboard: email dùng "verification code" hay "password"? Nếu là password, giữ bước 2 của Clerk và chỉ áp style.

## 1. Vỏ ngoài: bottom sheet của Tơ Hồng, một bề mặt duy nhất
- Bỏ cấu trúc hiện tại (thanh tab nổi + card Clerk lồng bên trong). Chỉ còn MỘT sheet trượt từ đáy lên, giống TlAddSheet:
  nền --paper, bo 26px 26px 0 0, padding 10px 22px 20px, max-height 92%, overflow-y auto,
  scrim rgba(43,36,32,.46), transition transform .3s cubic-bezier(.2,.7,.3,1) (tắt khi prefers-reduced-motion).
- Tay nắm 36x4 (--line-300) ở giữa; nút đóng 40x40 góc phải trên (icon x, --ink-500, aria-label "Đóng").
- role="dialog" aria-modal="true"; chạm scrim hoặc Esc để đóng; focus vào ô email khi mở, trả focus về link khi đóng.
- Màn >= 640px: cùng nội dung nhưng canh giữa, rộng tối đa 420px, bo 26px cả bốn góc.

## 2. Mở đúng tab
- Link "Đăng ký miễn phí" mở sheet ở tab Đăng ký (hiện đang mở Đăng nhập). Các lối "Đăng nhập" mở tab Đăng nhập.

## 3. Nội dung bước 1 (từ trên xuống)
1. Dấu ThreadMark 28px trong vòng tròn 52px (nền --son-50, viền --son-100), canh giữa.
2. Tiêu đề Playfair 24/600 --ink-900, canh giữa:
   - Đăng ký: "Giữ trọn kế hoạch cưới" + mô tả Lora 14.5/1.55 --ink-500
     "Đăng ký miễn phí để không mất ngân sách, khách mời và các vendor đã lưu."
   - Đăng nhập: "Mừng bạn trở lại" + "Đăng nhập để tiếp tục kế hoạch cưới của hai bạn."
3. Segmented control [Đăng ký | Đăng nhập]: nền --line-100, bo 13, padding 3; mỗi nút cao 40, Be Vietnam Pro 14/600,
   nút đang chọn nền --card + shadow 0 1px 3px rgba(0,0,0,.08), aria-pressed.
4. Hai nút mạng xã hội xếp dọc, gap 10: cao 50, bo 14, nền --card, viền 1px --line-200, Be Vietnam Pro 14.5/600 --ink-900,
   icon chính thức 20px + chữ "Tiếp tục với Facebook" / "Tiếp tục với Google" trên MỘT hàng, canh giữa.
5. Vạch chia "hoặc dùng email" (Be Vietnam Pro 12.5 --ink-400, hai vạch 1px --line-200).
6. Label "Email" (13/600 --ink-700, không viết hoa) + input cao 50, bo 14, nền --card, viền --line-200, chữ 16px
   (16px để iOS không tự zoom), placeholder "ban@email.com", type=email, autocomplete=email.
   Focus: viền --son-500 + ring 3px rgba(168,50,70,.18). Lỗi: viền --danger-500 + dòng lỗi 12.5px có icon, role="alert".
7. Nút chính "Tiếp tục →": cao 50, pill, nền --son-500 (hover --son-600), chữ --fg-on-primary 15/700, shadow --shadow-rose.
8. Chân sheet: icon khoá + "Bảo mật bởi Clerk" 11.5px --ink-400, canh giữa, không nền riêng.

## 4. Bước 2 và 3
- Bước 2 "Nhập mã xác nhận": nút quay lại góc trái, icon mail-check trong vòng tròn --kim-50, câu
  "Tơ Hồng vừa gửi mã 6 số tới {email}", một ô nhập mã cao 56 (numeric, autocomplete=one-time-code, chữ 24/600, giãn chữ),
  nút "Xác nhận", dòng "Chưa nhận được mã? Gửi lại mã".
- Bước 3 (xong): vòng tròn --sage-50 có dấu check, "Đã lưu kế hoạch của hai bạn" (đăng ký) hoặc "Mừng bạn trở lại" (đăng nhập),
  nút "Tiếp tục lên kế hoạch" đóng sheet.

## 5. Cách áp vào Clerk (chọn theo kết quả mục 0)
- Nếu đang dùng <SignIn>/<SignUp> dựng sẵn: render chúng BÊN TRONG sheet ở mục 1 và dùng prop `appearance`:
  `variables` (colorPrimary = --son-500, font, bo góc), `options` (socialButtonsVariant: 'blockButton',
  socialButtonsPlacement: 'top') và `elements`.
  Lấy tên key của `elements` bằng cách inspect class `cl-...` trên DOM thật (bỏ tiền tố `cl-`), không đoán tên.
  Ẩn header, card và phần chân mặc định của Clerk để không còn "card trong card"; tiêu đề, segmented control là của mình.
  Chữ tiếng Việt: dùng prop `localization` của ClerkProvider.
- Nếu `appearance` không đạt được bố cục trên: chuyển sang custom flow bằng hook useSignIn / useSignUp và dựng đúng markup mục 3–4.
- Việc ẩn dòng "Secured by Clerk" phụ thuộc gói Clerk; nếu không ẩn được thì chỉ style lại cho nhỏ và nhạt như mục 3.8.

## 6. Ngoài phạm vi đợt này
- KHÔNG thêm dòng "Khi tiếp tục, bạn đồng ý với Điều khoản sử dụng và Chính sách bảo mật" và hai link pháp lý vào sheet. Capu sẽ thêm sau.
- Không làm hai trang pháp lý (xem phần tạm hoãn cuối file).

## 7. Nghiệm thu
- 390px: không có card lồng card, không alt text lộ ra, mọi nút >= 44px, không tràn ngang, không bị bàn phím che nút "Tiếp tục".
- Link "Đăng ký miễn phí" mở tab Đăng ký; đổi tab không mất email đã gõ.
- Email sai định dạng báo lỗi ngay dưới ô, không reload.
```

---

## TẠM HOÃN, chưa làm trong đợt này: 2 trang pháp lý (Điều khoản sử dụng, Chính sách bảo mật)

Capu quyết ngày 26/12/2026: tạm bỏ dòng điều khoản và hai link khỏi sheet Đăng ký, sẽ thêm sau. Phần dưới chỉ để tham khảo khi mở lại.

Tham chiếu: Screen flow → Lớp phủ → "Điều khoản sử dụng" / "Chính sách bảo mật" trong `Tohong App v1.dc.html`.
Nội dung là BẢN NHÁP, cần người có chuyên môn pháp lý duyệt và điền các ô vàng (tên pháp nhân, email, số ngày xoá dữ liệu) trước khi phát hành.

```
Trong repo tohong-front, thêm 2 trang pháp lý và nối vào sheet Đăng ký.

- Route: /dieu-khoan và /chinh-sach-bao-mat (URL công khai, mở được khi chưa đăng nhập, để dùng làm
  termsPageUrl / privacyPageUrl của Clerk và để khai báo với Google / Facebook login).
- Trong app: bấm link ở dòng "Khi tiếp tục, bạn đồng ý với ..." mở trang đè toàn màn hình lên sheet;
  nút quay lại (44x44, aria-label "Quay lại") trả về đúng sheet, giữ nguyên tab và email đã gõ.
- Bố cục mỗi trang: header (nút quay lại + tiêu đề Playfair 22/600) → dòng "Cập nhật dd.mm.yyyy" →
  thẻ "Tóm tắt nhanh" 3 ý (nền --son-50, viền --son-100) → các mục đánh số 01, 02... (số Be Vietnam Pro 11/700 --kim-600,
  tiêu đề mục Playfair 18/600, thân Lora 14.5/1.65 --ink-700, mỗi mục cách nhau bằng vạch 1px --line-100) →
  nút chuyển sang trang còn lại.
- Lấy nguyên văn nội dung từ bản thiết kế; đặt trong file nội dung riêng (vd. src/legal/terms.js, privacy.js)
  để sửa câu chữ không phải đụng vào component.
- Dùng thẻ ngữ nghĩa: h1 cho tiêu đề trang, h2 cho từng mục, ul/li cho danh sách.
```
