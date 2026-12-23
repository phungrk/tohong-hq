# Decision Request · T-316 (sửa ngân sách)

Hai câu, không gấp; các phần khác của T-316 vẫn chạy.

## Câu 1 — Thêm mục con vào hạng mục đã có tiền
Ví dụ: Chụp ảnh dự toán 30tr, anh chia thành 3 mục con 10tr.
- **A (cộng thêm):** Chụp ảnh thành 60tr. Trang chủ báo vượt 30tr.
- **B (lấy số lớn hơn), em đề xuất:** Chụp ảnh giữ 30tr. Mục con vượt 30tr thì dự toán tăng theo (nhập 99999tr thì thành 99999tr).
  - Lưu ý với B: nhập nhầm 99999 rồi sửa về 5 thì dự toán không tự giảm; anh kéo thanh hoặc bấm Reset.
- Cả hai đều sửa được lỗi UAT "tiền mục con không cộng vào đâu".

## Câu 2 — Mức tiền mừng tạm tính
- Đang giả định: 75% khách tới; mỗi người 1 triệu ở TP.HCM/Hà Nội, 500 nghìn nơi khác.
- Anh giữ hay đổi?

Trả lời: "1 B, 2 giữ" (hoặc số khác).

---
Đã trả lời 2026-12-23: "1.B 2.giữ" → decisions/2026-12-23-adr-214-t316-luat-muc-con-b-giu-tien-mung.md
