# ADR-232 — Merge T-343 (front#117); bất biến danh sách lẫn lộn vào planner/vendor/matching

- Ngày: 2026-12-26
- Người quyết: Capu ("Merge T-343 ngay", trước khi hết 48 giờ), Chief of Staff thực hiện. Bậc B.

## Bối cảnh
- T-343 (spec T-341, VEN-15 phần 3), adversary chấp nhận, gate GREEN 54/54 trên head dc9ddc4. Gốc của PR là main 4069b7c, main chưa đổi từ lúc chạy gate, nên không cần gộp lại.

## Quyết định
- Merge front#117 → 4163090.
- Bất biến (ADR-028): `eval/invariants/planner/vendor/matching/inv-015-danh-sach-lan-lon-khong-goi-chung-la-phu-hop.sh` + `lib/danh_sach_lan_lon.cjs`, PASS trên main 4163090.
- Theo ADR-231, từ nay `eval/T-329/check.cjs --only 5` đỏ là đúng mong đợi.

## Còn mở (ngoài việc)
- Back: danh sách dưới 5 hàng mà câu tóm tắt cũ vẫn ghi "5 lựa chọn" (adversary T-343). Pool hiện tại chưa gặp ca này.
