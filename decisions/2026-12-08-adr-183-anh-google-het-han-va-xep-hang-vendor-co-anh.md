# ADR-183: Làm mới ảnh Google hết hạn ngay + sửa nhịp làm mới (T-276) + xếp hạng vendor có ảnh (T-277)

- Ngày: 2026-12-08
- Người quyết: Capu ("link cũ lỗi, link mới ok. đồng ý cả hai", 08/12)
- Việc: T-277, T-276

## Bằng chứng
- Capu chạy thật hạng mục trang điểm: 3 thẻ đầu (Ngôi Sao Bridal, Make up Thư Ngô, Agnes Makeup Store) đều hiện hình minh hoạ thay ảnh.
- Ngôi Sao Bridal (marry_8ae5897ca010) có google_photos lấy 2026-11-07; Capu mở link: lỗi. Ảnh NaH Makeup Academy lấy 2026-12-06: hiện được. => photoUri Google hết hạn khoảng 30 ngày.
- Pool main: 409 vendor có google_photos; 210 lấy 07–11/11 (đã quá ~27–31 ngày).
- Workflow refresh-vendor-photos.yml chạy ngày 1 hằng tháng với --min-age-days 25: lần 2026-12-02 (run 46917006050) bỏ qua 212 ảnh vì "còn mới" (24–25 ngày), làm mới 5. Lần kế 01/01 → ảnh hỏng từ ~07/12 tới 01/01. Nhịp tháng + ngưỡng 25 ngày không khớp hạn ~30 ngày.
- Xếp hạng trang điểm: 195 vendor Google đều có ảnh nhưng chỉ 1 có nhãn style; 38 vendor marry có 27 nhãn style, 9 có ảnh. Bất biến planner/vendor/matching inv-002 quy định vendor khớp gu luôn cao hơn vendor không tag => vendor Google tụt dưới vendor marry không ảnh.

## Quyết định
1. Chạy ngay refresh-vendor-photos (REAL, max_photos=1, min_age_days=20): dry run 48055776743 đếm 205 place, tối đa 410 request (photo_details + photo_media), trong hạn mức miễn phí 1.000/SKU/tháng. Capu đã duyệt lần gọi này. PR dữ liệu refresh-photos/* + Sync pool: Chief merge sau khi 75 bất biến planner/vendor/** xanh và cmp pool chỉ đổi URL ảnh.
2. T-276 (product → engineering, bậc C vì chạm dịch vụ trả phí): sửa nhịp làm mới để không ảnh nào hiện ra quá hạn (vd chạy mỗi 7–10 ngày, ngưỡng tuổi nhỏ hơn hạn ~30 ngày), vẫn trong hạn mức miễn phí; kèm bất biến tuổi ảnh.
3. T-277 (product, bậc B): vendor có ảnh thật không bị vendor không ảnh vượt mặt chỉ vì thiếu nhãn style. Chief đã đề xuất "không trừ điểm gu khi thiếu tag" nhưng điều đó mâu thuẫn inv-002 (khớp gu > không tag); Product cân các hướng giữ inv-002 (gắn nhãn style cho vendor Google, hoặc ảnh là tiêu chí xếp hạng). Hướng nào tốn tiền (Gemini) thì về Capu duyệt trước.

## Phụ lục 1 (2026-12-08): kết quả lần làm mới
- Run 48055878159 (REAL, max_photos=1, min_age_days=20): 405 request (details=205, media=200); ok=200, no_photos=4, invalid_place=1 → gỡ Phượt Studio (marry_c66a4e9fc02d, place_id Google 404) theo luật sẵn có.
- PR dữ liệu https://github.com/phungrk/tohong/pull/168; Sync 48057361630 dựng pool từ head f4555a3 → https://github.com/phungrk/tohong-back/pull/102. Pool: 180 vendor đổi URL ảnh, 1 vendor gỡ, không đổi trường nào khác. 75/75 bất biến planner/vendor/** PASS trên cặp PR này.
- Hệ quả: max_photos=1 (ADR-159) nên 216 vendor từ 2–3 ảnh còn 1 ảnh (venue 64, chụp ảnh 54…). Ảnh cũ đã hết hạn nên 1 ảnh chạy được thay cho 2–3 ảnh hỏng.
- Merge bị bộ lọc an toàn của phiên chặn (PR dữ liệu do Chief tự mở/kiểm) → chờ Capu nói rõ "merge #168 và #102" (tiền lệ #166).

## Phụ lục 2 (2026-12-08): merge
Capu: "merge #168 và #102". Chief merge https://github.com/phungrk/tohong/pull/168 (2c0c478) và https://github.com/phungrk/tohong-back/pull/102 (76f82b1, head 32465b0 = bản đã kiểm 75/75).

## Phụ lục 3 (2026-12-08): Capu quyết hai câu hỏi mở
Capu: "đồng ý trừ 20 điểm, giữ 0 USD".
- T-277/T-278: chấp nhận % phù hợp hiển thị của vendor không ảnh giảm 20 điểm (một điểm chung cho danh sách và chat), kể cả khi ba thanh chi tiết đều 100 mà tổng 75%.
- T-276: không chi thêm cho làm mới ảnh; CAP giữ trong hạn mức miễn phí (950 request/tháng). Chấp nhận độ phủ ảnh tươi ~71% ở N=410 (thấp hơn khi số vendor tăng); làm mới ăn phần lớn hạn mức nên vendor mới có ảnh mỗi tháng bị giới hạn.

## Phụ lục 4 (2026-12-08): merge T-278 không chờ 48 giờ
Chief báo: "Nếu adversary chấp nhận, em merge luôn" (bậc B); Capu: "ok, báo anh khi merge xong". Chief merge https://github.com/phungrk/tohong-back/pull/103 ngay khi adversary accept, gate GREEN, inv-011 chờ merge PASS, không xung đột.

## Phụ lục 5 (2026-12-08): T-278 merged
https://github.com/phungrk/tohong-back/pull/103 merge 60ad41d sau adversary accept (gate GREEN 47/47). inv-011 (vendor có ảnh không thua chỉ vì style) PASS trên main mới → chuyển vào eval/invariants/planner/vendor/matching/ theo ADR-028.

## Phụ lục 6 (2026-12-14): chạy bù làm mới ảnh đầu tháng 1/2027
- Lý do: ảnh trong pool gần như cùng tuổi (195 lấy 06/12, 180 lấy 08/12, 2 lấy 29–30/11) nên ẩn dồn 31/12–02/01; lịch tháng 12 bị cổng hạn mức chặn (sổ đếm đôi log cũ); mỗi lượt lịch tuần làm mới ~120 vendor → hụt ảnh rõ 31/12–15/01.
- Capu: "đồng ý, đặt lịch chạy bù ngày 01/01". Chief chạy tay 2 lượt refresh-vendor-photos (REAL) ngày 01/01/2027, tổng ≤ ~480 request trong hạn mức miễn phí tháng 1 (0 USD, giữ ADR-183 phụ lục 3); mỗi PR dữ liệu/pool kiểm như thường lệ trước khi merge.
- Nhắc việc: scheduled task trig_01Josjvg98hoYZp7q3w9hccC, chạy 2027-01-01 09:13 giờ VN, gửi vào phiên Chief of Staff này.
- Đánh đổi: dùng sớm ~480/950 request tháng 1 nên các lượt tuần cuối tháng 1 làm mới ít hơn; hụt ảnh rải đều hơn thay vì dồn đầu tháng.
