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

---

# T-352 · Spec Gate vòng 2 (spec-critic) · 2026-12-28

**Kết luận: QUA.** Rút inv-015, inv-016 vào `eval/invariants/planner/front/auth/` ngay, vì cả hai xanh trên main.
Đã đọc: spec v2 `products/T-352-man-xong.md`, `eval/T-352/check.cjs` (eval 1..10), `eval/T-352/checklist.md`, ADR-239, `eval/T-348/lib/adv.cjs` (trường `dlg`), lib thế giới đo `eval/T-345/lib.cjs`.
Ghi thật: tôi đọc `handoffs/T-352-v2.md` ngay sau spec, trước khi viết nhận xét. Vì vậy tôi không tin các con số trong đó mà tự dựng lại một bản sai (mục D1).

## D1: đã đóng, tôi tự dựng lại để kiểm
- Spec v2 định nghĩa tiêu đề theo lượt. Spec nói rõ "không theo tuổi tài khoản", "không theo tab", và có ví dụ cho từng ca. Gợi ý "ngày lập tài khoản" đã bỏ, thay bằng câu cấm.
- Eval 10a: tài khoản đã có, lập cách đây 3 giây hoặc 90 giây, đăng nhập bằng mật khẩu. Thế giới đo chỉ đổi `created_at` của `user_old`, còn `last_sign_in_at` giữ là "bây giờ". Vì vậy cả hai heuristic đều đỏ: "theo ngày lập" và "theo khoảng cách giữa lần đăng nhập cuối và ngày lập".
- Eval 10b: Google và Facebook đổi loại lượt (`transfer`) trên clerk-js thật. Eval tự kiểm lượt có thật sự bị đổi loại không (`h.transferred`), nên không thể xanh rỗng.
- Bản sai **tôi tự dựng** (khác bản của product): dựa trên bản dựng thử đúng `proto2`, đổi tiêu đề thành `lastSignInAt − createdAt < 120 giây ⇒ "Đã lưu…"`. Thư mục scratchpad `v-crit`, bỏ đi sau khi đo.
  - Eval 1, 2, 3: PASS. Đây đúng là lỗ hổng của v1.
  - Eval 10: FAIL. Đỏ cả hai ca 10a, và đỏ ca 10b "tab Đăng ký, tài khoản đã có".
- Bản sai theo tab của product (`v-tab`): eval 10 FAIL (ca "tab Đăng nhập, chưa có tài khoản"). Bản đúng `proto2`: eval 10 PASS.

## Minor m1..m5
- m1: đã đóng. Eval 7 có thêm ca mất mạng `abort` cho cả đăng ký lẫn đăng nhập, kèm tải lại sau đó. Spec tách rõ "mất mạng, người dùng không tải lại" khỏi "tải lại lúc chờ" (eval 8a2).
- m2: đã đóng. Eval 4 có thêm cách đóng thứ năm là Back.
- m3: đã đóng. Eval 8b2 đo tab khác đang mở trong ba thời điểm: chưa tải lại, tải lại lúc đang chờ gộp, tải lại lúc tab kia đang hiện màn xong. Eval tự kiểm tab đó đã đăng nhập thật.
- m4: đã đóng. Spec quy định Forward không đổi gì và một lần Back sau đó vẫn về màn trước. Eval 6 đo cả năm cách đóng.
  - Ba cách cài: không còn bước Forward; còn bước nhưng app bỏ qua; Forward mở lại màn xong.
  - Cách thứ ba bị cấm và đỏ. Hai cách đầu chỉ xanh khi Back sau đó về `#/trang-chu`, nên không cách nào để lại bước chết.
- m5: đã đóng. Có ADR-239: `snap` có thêm trường `dlg`, và mọi phép so "bước chết" đều có `dlg` (`adv.cjs` dòng 57, 148, 175, 289, 316, 346, 435). Spec đã bỏ ràng buộc vị trí trong trang.
  - Tôi chỉ đọc mã, chưa tự đo cách đặt portal. Product đo inv-011 và adv 13 xanh trên `v-portal` (scratchpad `extra352.txt`).

## Cách hiểu thứ hai trong các câu mới của v2
| Câu | Ba cách cài | Người dùng thấy khác? |
| --- | --- | --- |
| "Tiêu đề theo việc đã xảy ra trong lượt" | (a) dựa trên tài nguyên đăng ký/đăng nhập vừa hoàn tất; (b) theo tuổi tài khoản / lần đăng nhập cuối; (c) theo tab | Có, ở (b) và (c). Spec cấm cả hai và eval 10 đỏ cả hai. **Không hỏng** |
| "Gộp lỗi (… mất mạng)" và "tải lại khi còn chờ" | catch thì xoá dấu ngay; xoá dấu sau một nhịp; ghi "đã lỗi" bền | Spec tách hai ca theo việc người dùng làm, eval 7 và 8a2 đo cả hai. **Không hỏng** |
| "Đã hiện từ 2 giây … tải lại" | tiêu dấu lúc hiện; tiêu sau 1,5 giây; tiêu lúc đóng | Spec chủ động cho phép trong 2 giây đầu (hiện hay không đều đạt). Sau 2 giây thì eval 8a đo. **Không hỏng**, là dung sai có ghi rõ |
| "Tab khác đang mở sẵn" | sessionStorage; bộ nhớ; localStorage | localStorage cho người dùng thấy khác, nhưng bị cấm và đo được (eval 8b2, inv-016). **Không hỏng** |
| "Forward sau khi đóng" | xem m4 | **Không hỏng** |

Ghi cho Code Gate (adversary), **không phải lỗi spec**: câu spec không có hai nghĩa, nhưng còn một cách cài sai mà eval chưa bắt (đoán, tự tin ~50%):
- Cách cài: chọn "Đã lưu…" khi tài nguyên đăng ký trên client ở trạng thái `complete`, nhưng không đối chiếu với phiên vừa tạo.
- Rủi ro: nếu Clerk thật giữ đăng ký cũ sau khi đăng xuất, người dùng lập tài khoản trên máy này, đăng xuất, rồi đăng nhập lại trong sheet sẽ thấy sai tiêu đề.
- Chưa đo được, vì máy chủ giả không mô phỏng điều này. Bản `proto2` có đối chiếu `createdSessionId`.
- Nếu adversary dựng được ca này thì thành eval tầng 3.

## Bất biến bể
- inv-001..014 của `planner/front/auth`, `planner/front`, `planner`, `_shared`: không câu nào của spec v2 vi phạm.
- inv-009..011 nhận tab bằng tiêu đề. Màn xong không có tab, nên "Mừng bạn trở lại" không làm chúng nhận nhầm.
- inv-011 không còn ép vị trí DOM (ADR-239).
- inv-012: dấu nhớ không chứa email hay mật khẩu, spec có ghi.
- inv-004 (đăng xuất sạch): spec không đổi đăng xuất.

## Gate máy (main e91f36b, sau khi rút inv-015/016)
`TOHONG_FRONT_REPO=/home/user/wt/main-front TOHONG_BACK_REPO=/home/user/wt/m333-back python3 scripts/gate.py T-352`: **RED, đúng dự kiến** (40 eval máy, 1 checklist).
- Tầng 1: FAIL 10/10. Không có ERROR.
- Checklist: 1 MANUAL. Spec có ghi vì sao: máy chủ giả không có Google/Facebook thật, email thật hay iPhone.
- Tầng 2: PASS 30/30, gồm cả inv-015 và inv-016 mới (`planner/front/auth` inv-001..016).
- Không để lại file tạm `__*`.

## Bất biến rút ra
- `eval/invariants/planner/front/auth/inv-015-gop-khach-loi-khong-noi-da-luu.sh`: gộp dữ liệu khách không thành (500 hoặc mất mạng) thì app không hiện chữ nào nói kế hoạch đã lưu hay đã sẵn sàng.
- `eval/invariants/planner/front/auth/inv-016-xac-nhan-dang-nhap-chi-o-tab-da-dang-nhap.sh`: lời xác nhận chỉ hiện ở tab đã đăng nhập trong sheet.
- Lib: `eval/invariants/planner/front/auth/lib/t352_inv.cjs`. Lib tự dò gốc HQ, nên chuyển chỗ không làm hỏng.
- Cả hai được **vào bể ngay**, không chờ merge:
  - xanh trên main e91f36b (gate ở trên);
  - xanh trên bản dựng thử đúng `proto2`, đo lại ngày 2026-12-28 từ chỗ mới;
  - đỏ 4/4 ca trên bản cài sai (vòng 1).
- Đã xoá thư mục nháp `eval/T-352/bat-bien-cho-merge/`.
- Spec v2 mục "Bất biến đề xuất" vẫn trỏ tới đường dẫn nháp cũ. Product nên sửa một dòng khi có dịp. Không chặn.
