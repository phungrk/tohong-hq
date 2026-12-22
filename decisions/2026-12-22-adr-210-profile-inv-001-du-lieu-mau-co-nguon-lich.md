# ADR-210: planner/profile inv-001 — dữ liệu mẫu venue phải có nguồn lịch thật (theo T-300)

- Ngày: 2026-12-22
- Người quyết: Chief of Staff (phân xử bất biến lỗi thời)
- Việc: T-332

## Bối cảnh
- planner/profile/inv-001 đỏ trên main từ tohong-back PR #113 (T-300, commit 3e6f78e).
- T-300 (ADR-203, Capu cho merge) chốt: chip "Còn lịch" chỉ hiện khi vendor có lịch thật (`availabilitySource`). planner/vendor/inv-020 giữ luật này.
- Hai venue mẫu của inv-001 (eval/T-275/thay-the/T-169/_lib.mjs, `setup()`: r1, hn) có 12 tháng nhưng không có nguồn lịch → theo luật mới không được có chip.

## Quyết định
- Chỉ đổi dữ liệu mẫu: thêm `availabilitySource` không rỗng cho r1 và hn trong `eval/T-275/thay-the/T-169/_lib.mjs`. Mọi khẳng định của inv-001 giữ nguyên (vẫn đo chip in đúng ngày cưới, một giá trị trên mọi bề mặt).
- `eval/T-169/check_1` (bản gốc, kỳ vọng chip theo luật cũ) lỗi thời; không chạy lại cho việc mới.
- spec-critic sửa và ghi trước/sau; phải chạy profile inv-001..003 và vendor inv-020 trên back main, tất cả xanh.
- Bài học quy trình: việc đổi luật ghép vendor nên đăng ký thêm planner/profile inv-001 (bất biến ngoài vùng) qua `task.py evals`.
- Không sửa code sản phẩm. T-332 đóng sau khi bất biến xanh trên main.
