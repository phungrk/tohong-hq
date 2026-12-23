# ADR-214: T-316 — Luật mục con B, giữ mức tiền mừng tạm tính

- Ngày: 2026-12-23
- Người quyết: Capu ("1.B 2.giữ"), trả lời inbox/capu/T-316-muc-con-va-tien-mung.md
- Việc: T-316 (spec products/T-316-sua-ngan-sach-uat3.md)

## Quyết định
- Câu 1 → B (lấy số lớn hơn): Dự toán mới = max(Dự toán cũ, tổng mục con mới). Nhập nhầm rồi sửa nhỏ lại thì dự toán không tự giảm; người dùng kéo thanh hoặc Reset.
- Câu 2 → giữ: 75% khách tới; 1 triệu/khách ở TP.HCM, Hà Nội; 500 nghìn nơi khác.
- Cả hai trùng mặc định tạm trong spec và `eval/T-316/check.cjs` (LUAT_MUC_CON = 'B'): không đổi kỳ vọng eval, chỉ gỡ nhãn "CHỜ CAPU".

## Ghi cho engineering
- Tiền mừng lấy số khách đã tính (lần đọc ngân sách / guestCount), không đọc số trong bảng ngân sách (luôn 0 sau T-330, ADR-211).
