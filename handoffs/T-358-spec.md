---
type: handoff
task: T-358
from: product
to: reviewer
version: 1
fixes: []
confidence: high
sources: [board/T-358.md, products/T-358-the-vendor-ten-danh-gia-ghi-cong.md, eval/T-358/]
cost: "$0.00"
reversible: yes
---
Đã làm: spec 6 quy tắc mới và 1 quy tắc giữ nguyên, 7 eval chạy trình duyệt ở 320 và 390px bằng tên thật trong pool.

Diff hành vi:
  - Trước: bảng so sánh hiện chữ đầu của tên. Sau: hiện đủ tên, xuống nhiều dòng.
  - Trước: không có đánh giá vẫn tô xanh. Sau: ghi "Chưa có", không tô.
  - Trước: tên trên thẻ gợi ý 1 dòng. Sau: tối đa 2 dòng rồi "…".
  - Trước: tin "Đã lưu" tràn nhiều dòng. Sau: 1 dòng, tên dài bị "…".
  - Trước: ghi công ảnh chạy dọc dưới ô ảnh. Sau: nằm ngang hết thẻ.
  - Không đổi: dữ liệu, điểm phù hợp, chữ ghi công.

Code Gate: chưa chạy (chưa có code).
Đối chiếu tiêu chí: trên front main dc79e02 eval 1-6 đỏ, eval 7 xanh. Trên bản sửa thử ngoài worktree 7/7 xanh; INV-006, INV-007 PASS trên bản đó.
Còn lại: Spec Gate.
Rủi ro: tên 118 ký tự làm đầu cột bảng so sánh cao khoảng 10 dòng (cột giữ 86px). Danh sách chọn so sánh vẫn cắt tên (câu hỏi mở).
Kết quả nằm ở: products/T-358-the-vendor-ten-danh-gia-ghi-cong.md
