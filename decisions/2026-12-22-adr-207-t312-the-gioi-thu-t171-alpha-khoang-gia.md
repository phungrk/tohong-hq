# ADR-207: T-312 — đổi dữ liệu thế giới thử T-171 (Alpha) để inv-006/inv-010 matching không vô tình đo "vượt dự toán"

- Ngày: 2026-12-22
- Người quyết: Chief of Staff (phân xử lỗi chặn 1 của Spec Gate T-312, handoffs/T-312-D1.md)
- Việc: T-312

## Bối cảnh
- `eval/T-171/_lib.cjs` có Alpha 3,9tr/bàn, 200 khách (20 bàn) = 78tr, dự toán 40tr.
- inv-006 và inv-010 (planner/vendor/matching) cùng các eval T-179/T-182/T-185 đòi Alpha hiện "70%"/"70% phù hợp".
- Theo T-312 điều 2, Alpha là vendor vượt dự toán → không còn %; hai bất biến sẽ đỏ hoặc xanh nhờ lỗ thế giới thử.
- Mục đích của inv-006/inv-010 là cách hiện điểm phù hợp và nguồn số đã lưu, không phải giá vượt; Alpha vượt chỉ là tình cờ của dữ liệu.

## Quyết định
- Chọn hướng (a): sửa DỮ LIỆU thế giới thử, không sửa khẳng định. Alpha thành khoảng 1,9–3,9tr/bàn (đầu thấp × 20 bàn = 38tr ≤ 40tr, không vượt; điểm vẫn tính như cũ). Product sửa `eval/T-171/_lib.cjs` trong lần rework T-312, ghi lại trước/sau trong handoff; spec-critic xác nhận inv-006, inv-010 và các eval T-179/T-182/T-185 vẫn xanh trên main sau khi sửa.
- Spec T-312 ghi rõ: dự toán và số bàn lấy từ cùng phản hồi mà điểm của bề mặt đó dùng (chi tiết và bảng so sánh: theo số đã lưu, T-179 H4, inv-010).
- Thêm vào T-312 một ca thế giới thử có vendor vượt thật để đo điều 2 (không dựa vào Alpha).
