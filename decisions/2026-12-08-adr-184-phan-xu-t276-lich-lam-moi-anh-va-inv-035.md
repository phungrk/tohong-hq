# ADR-184: Phân xử T-276 — lịch làm mới ảnh Google là ngoại lệ lâu dài của INV-035

- Ngày: 2026-12-08
- Người quyết: Chief of Staff (phân xử theo CLAUDE.md, spec-critic báo bất biến mâu thuẫn — defect handoffs/T-276-D1.md B4)
- Việc: T-276, liên quan T-137, T-277

## Bối cảnh
INV-035 (planner/vendor/images) cấm `schedule` ở workflow dùng khoá Google; ngoại lệ refresh-vendor-photos.yml đang ghi là nợ tạm "hàng tháng, xoá khi T-137 xong". T-276 cần lịch hằng tuần. Capu đã đồng ý làm mới ảnh định kỳ (ADR-183: "đồng ý cả hai" cho đề xuất "đặt lịch chạy lại định kỳ").

## Quyết định
1. Ngoại lệ của INV-035 cho refresh-vendor-photos.yml đổi từ "nợ tạm" thành ngoại lệ lâu dài có lý do: photoUri Google hết hạn (~30 ngày, ADR-183), làm mới theo lịch là bắt buộc để không hiện ảnh hỏng. Ngoại lệ chỉ cho đúng workflow này, chỉ gọi photo_details/photo_media, có cổng hạn mức tháng trong mã (không cho text search). T-137 không được xoá lịch này.
2. Phép đo của INV-035 đổi theo quyết định này trong spec rework T-276 (sửa câu ngoại lệ + điều kiện đi kèm: cổng hạn mức, chỉ SKU ảnh); INV-B đề xuất của T-276 được phép tồn tại song song. Không đổi phần cấm schedule với mọi workflow Google khác.
3. Việc chặn workflow Google khác khi PR refresh-photos/* mở (check_runs.py) phải được T-276 xử lý hoặc nêu rõ trong spec (vd PR làm mới tự merge sau cổng, hoặc check_runs không coi PR làm mới đã qua bất biến là chặn) — không để chặn 2/7 thời gian mà không ai thấy.
4. Xung đột với T-277: nếu T-276 ẩn ảnh trong pool theo tuổi thì xếp hạng T-277 dao động theo tuần. T-276 rework phải chọn thiết kế và ghi rõ ảnh hưởng xếp hạng trong Diff hành vi; T-277 chỉnh câu "ảnh hết hạn vẫn tính tới khi T-276 làm mới" theo thiết kế được chọn.
