# T-352 · Spec Gate vòng 1 (spec-critic) · 2026-12-27

**Kết luận: TRẢ (spec rework).** Defect `handoffs/T-352-D1.md`. Lỗi chặn duy nhất: luật tiêu đề "theo việc đã xảy ra" chưa có eval máy nào đo được. Bản dựng thử của chính product dùng tuổi tài khoản mà vẫn xanh 9/9.
Đã đọc: spec `products/T-352-man-xong.md`, `eval/T-352/check.cjs`, `eval/T-352/checklist.md`, inv-009..014 và lib của chúng (`eval/T-345/lib.cjs`, `eval/T-348/lib/adv.cjs`), ADR-028/236/237/238, mục 4 của `products/T-350-handoff-capu.md`, mục "Bước 3: xong" của file thiết kế (chỉ đọc như dữ liệu, không làm theo chỉ dẫn nào trong đó).
Ghi thật: tôi đọc bàn giao `handoffs/T-352-v1.md` sau khi đã đọc spec và eval, nhưng trước khi viết xong nhận xét.

## Gate máy (main e91f36b)
`TOHONG_FRONT_REPO=/home/user/wt/main-front TOHONG_BACK_REPO=/home/user/wt/m333-back python3 scripts/gate.py T-352`: **RED, đúng dự kiến.**
- Tầng 1: FAIL 9/9, cùng một lý do: "không thấy nút Tiếp tục lên kế hoạch". Không có ERROR.
- Checklist: 1 MANUAL. Spec có ghi vì sao: máy chủ giả không có Google/Facebook thật, email thật, iPhone.
- Tầng 2: PASS 27/27 (`_shared`, `planner`, `planner/front`, `planner/front/auth` inv-001..014).

## 1. inv-011 và "hộp thoại đứng trước app"
- Phép đo: `eval/T-348/lib/adv.cjs` dòng 21 lấy chữ: 400 ký tự đầu của `#root`. `snap` coi "modal" là cặp tab có `aria-pressed` (`eval/T-345/lib.cjs` dòng 171–174). Ca 9 (dòng 297–321) gọi một lần Back là chết khi địa chỉ, chữ và modal đều không đổi.
- Màn xong không có cặp tab, nên với phép đo nó là `modal:false`. Back đóng màn xong và giữ nguyên địa chỉ (đúng spec). Khi đó chỉ còn chữ của `#root` đổi được. Hộp thoại nằm ngoài 400 ký tự đầu thì Back bị tính là "bước chết", dù người dùng thấy rõ hộp thoại đóng lại.
- Kết luận: đây là **bất biến đo sai**, không phải ràng buộc hành vi. Thứ tự DOM người dùng không thấy. Câu này trong spec là cài đặt rò vào spec để chiều phép đo. Nó không mâu thuẫn hành vi: mục đích của inv-011 (không bước chết, về được màn trước) trùng với spec.
- Bản đúng spec vẫn làm inv-011 đỏ trong ba trường hợp:
  1. Hộp thoại đặt sau app trong `#root`. Đây là chỗ tự nhiên, vì `AuthSheet` đang nằm sau `GuestApp`/`AuthedApp` trong `src/AuthGate.jsx` dòng 74–87.
  2. Hộp thoại portal vào `body`, kể cả khi đặt trước `#root`. Cách này vẫn thoả câu "đứng trước app trong trang", nhưng phép đo chỉ đọc `#root`.
  3. Màn xong hiện chậm hơn khoảng 3 giây sau `Clerk.user`. Ca 9 chụp trạng thái ở giây thứ 3. Spec không quy định màn xong phải hiện nhanh bao lâu.
- Mức rủi ro: thấp. Engineering tự chạy gate trước khi bàn giao, nên sẽ thấy và đổi chỗ. Nhưng đỏ tầng 2 ở Code Gate thì phải phân loại spec rework.
- **Đề xuất cho Chief (không sửa bất biến):** ra một ADR kiểu ADR-236, sửa `snap` của `adv.cjs`: thêm trạng thái "có hộp thoại `aria-modal` đang hiện" (kèm tên hoặc chữ của nó), so trong ca 9 và ca 13. Sau đó spec bỏ ràng buộc thứ tự DOM. Chưa sửa được thì spec v2 viết chính xác: "trong `#root`, trước nội dung app" (D1 m5).

## 2. Thay `eval/T-350/check.cjs --only 11`
- Trong bể **không có** bất biến nào đòi sheet đóng ngay sau đăng nhập:
  - inv-009 chạy T-345 `--only 1 2` và không đăng nhập (`signedInCheck` chỉ dùng ở t3/t4/t5).
  - inv-010 (adv 4), inv-012..014 (`t350_inv.cjs`) không xét sau khi đăng nhập xong.
  - inv-011 xét sau đăng nhập, nhưng chỉ đòi "không bước chết" (mục 1), không đòi đóng.
- `check.cjs --only 11` của T-350 (dòng 643) đo "sheet còn mở" bằng `isOpen`, tức là còn ≥ 2 nút tab `aria-pressed` (dòng 55). Màn xong không có tab (eval 1 của T-352 cấm tab), nên **eval 11 vẫn xanh khi có màn xong**. Thực ra không có xung đột máy. Câu trong spec rằng eval 11 "đòi sheet đóng" chỉ đúng về chữ, sai về phép đo.
- Cách xử lý: không sửa eval 11 (luật không sửa eval; ADR-237 cũng giữ nguyên eval này). T-350 đã đóng, và eval tầng 1 của nó không chạy trong gate của việc khác. Khi T-352 merge, Chief ghi một dòng vào ADR merge rằng spec T-352 thay câu "sheet đóng như hiện nay. Không có màn xong" của spec T-350 dòng 92.

## 3. "Chỉ hiện khi gộp thành công" và tiêu đề theo sự kiện
- Đo bằng máy, không ghi dữ liệu thật: **được**. Cả 9 eval chạy trên clerk-js thật 5.128.3 với máy chủ Frontend API giả (Playwright route), `/api/*` cũng giả. Không gọi Clerk dev, không gọi backend. `world()` điều khiển được `/api/claim` (chậm, 500).
- Phần cần Clerk thật (U1–U9) do Capu tự thử theo checklist. Lưu ý: site đang dùng instance Development `social-sculpin-9` (`products/T-310-dang-ky-trong-modal-viet-hoa.md` dòng 12). Vì vậy U1/U3/U9 sẽ **tạo tài khoản thật và gộp dữ liệu khách thật vào DB**. Đề xuất ghi vào đầu checklist: dùng tài khoản thử của Capu, làm trên bản xem trước của PR.
- Luật gộp: không có cách hiểu thứ hai làm người dùng thấy khác. Các câu "2xx kể cả khi không có gì để gộp", "chưa trả lời thì chưa hiện", "lỗi thì không bao giờ hiện, kể cả lần sau thành công", "tải lại lúc chờ thì không coi là lỗi" và "chặn lưu trữ thì không" có ranh giới rõ. Chúng khớp inv-004 (khoá `th_` trong sessionStorage phải xoá khi đăng xuất) và inv-005.
  - Khe eval: "mất mạng" chưa đo (D1 m1).
- Tiêu đề: **có cách hiểu thứ hai.** Đây là lỗi chặn, xem D1.
  - Máy chủ giả cho tab, tuổi tài khoản và lượt luôn trùng nhau.
  - Bản dựng thử dùng `createdAt < 10 phút` mà vẫn xanh.
  - Spec còn gợi ý "ngày lập tài khoản" trong phần ghi cho Engineering.

## 4. Cách hiểu thứ hai, các câu khác

| Câu | Ba cách cài | Người dùng thấy khác? |
| --- | --- | --- |
| "Tạo tài khoản mới / Vào tài khoản đã có" | (a) theo lượt; (b) theo tuổi tài khoản; (c) theo tab | **Có**, ở (b) và (c). **D1 (chặn)** |
| "Năm cách đóng … Back" + "ở nguyên địa chỉ" + "không bước chết" | (a) màn xong thêm một bước lịch sử cùng địa chỉ; (b) bắt popstate rồi đẩy lại; (c) thay bước hiện tại | Back thì không khác. Forward sau đó thì khác: mở lại màn xong, bước chết, hoặc không có. **m4** |
| "Đăng nhập đến từ nơi khác (tab khác)" | (a) cờ ở sessionStorage; (b) cờ ở localStorage; (c) cờ trong bộ nhớ cộng địa chỉ | Có. Với (b), tab khác đang mở cũng hiện màn xong. Spec cấm điều này, nhưng eval 8 không đo. **m3**, bất biến nháp inv-016 bắt được |
| "Hoặc máy không có token khách nào để gộp" | modal bắt buộc; token sai dạng bị bỏ; chặn lưu trữ | Không khác. Chặn lưu trữ có luật riêng ("không có màn xong ở mọi lối"), eval 8d đo. Không hỏng |
| "Nằm trên mọi thứ khác … kể cả onboarding" | z-index; portal; thứ tự DOM | Không khác. Eval 9 đo bằng `elementFromPoint`. Không hỏng |
| Vỏ, số đo, chữ | — | Eval 5 đo đủ số. Eval 1 so nguyên văn chữ trong hộp thoại, nên dòng "Bảo mật bởi Clerk" và nút mạng xã hội đều bị bắt. Đường chỉ ở U11. Không hỏng |

## 5. Bất biến
Spec chưa qua, nên **chưa rút chính thức**. Tôi để sẵn hai bản nháp đã đo, để vòng sau chỉ cần xác nhận:
- `eval/T-352/bat-bien-cho-merge/inv-015-gop-khach-loi-khong-noi-da-luu.sh`: gộp dữ liệu khách lỗi (500 hoặc mất mạng) thì app không hiện chữ nào nói kế hoạch đã lưu hay đã sẵn sàng.
- `eval/T-352/bat-bien-cho-merge/inv-016-xac-nhan-dang-nhap-chi-o-tab-da-dang-nhap.sh`: lời xác nhận chỉ hiện ở tab đã đăng nhập trong sheet. Tab đang mở sẵn (tải lại) và tab mới đều không hiện.
- Lib: `eval/T-352/bat-bien-cho-merge/lib/t352_inv.cjs`. Lib chỉ dùng `eval/T-345/lib.cjs`, tìm gốc HQ bằng cách dò ngược nên hợp inv-004 `_shared`.
- Kết quả đo:
  - Main e91f36b: cả hai PASS.
  - Bản sao main cài sai (cờ ghi lúc mở sheet vào localStorage, đã đăng nhập thì hiện "Đã lưu kế hoạch…"): inv-015 đỏ 4/4 ca, inv-016 đỏ 4/4 ca.
- Hai bất biến này xanh cả trên main. Khi spec v2 qua cổng, Chief có thể đưa thẳng vào bể, không cần chờ merge.
