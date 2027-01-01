---
type: handoff
task: T-358
from: product
to: reviewer
version: 2
fixes: [T-358-D1]
confidence: high
sources: [handoffs/T-358-D1.md, reviews/T-358-spec-critic.md, products/T-358-the-vendor-ten-danh-gia-ghi-cong.md, eval/T-358/]
cost: "$0.00"
reversible: yes
---
Đã làm:
  - Hành vi 5: "màn trừ 32px" đổi thành "khung app trừ 32px" (phân xử của Chief of Staff).
  - Eval 5: thêm ca 1024px; đo theo khung app; tin không bắt buộc cài bằng `position: fixed`.
  - Eval 3 (m1): nhận cả dấu ✓ dạng chữ.
  - Khung dựng eval nay bọc thẻ trong khung app thật.

Diff hành vi:
  - Trước: tin "Đã lưu" tên dài tràn nhiều dòng.
  - Sau: 1 dòng, nằm trong khung app, tên dài bị "…".
  - Không đổi: các điểm 1, 2, 3, 5 như bản v1.

Code Gate: chưa chạy (chưa có code).
Đối chiếu tiêu chí:
  - Front main dc79e02: eval 1-6 đỏ, eval 7 xanh.
  - Bản sửa thử ngoài worktree: 7/7 xanh.
  - Bản sửa thử tính theo màn: eval 5 đỏ ở 1024px.
  - Bản sửa thử dùng ký tự ✓: eval 3 xanh.
Còn lại: Spec Gate vòng 2.
Rủi ro: đầu cột bảng so sánh cao khoảng 10 dòng với tên 118 ký tự (giữ nguyên, Chief of Staff báo Capu).
Kết quả nằm ở: products/T-358-the-vendor-ten-danh-gia-ghi-cong.md
