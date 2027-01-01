---
type: handoff
task: T-358
from: product
to: reviewer
version: 3
fixes: [T-358-D2]
confidence: high
sources: [handoffs/T-358-D2.md, decisions/2027-01-01-adr-247-inv-005-tim-cot-so-sanh-theo-du-ten.md, products/T-358-the-vendor-ten-danh-gia-ghi-cong.md]
cost: "$0.00"
reversible: yes
---
Đã làm: sửa câu về bất biến ở mục Ràng buộc, trỏ tới ADR-247.

Diff hành vi:
  - Không đổi so với bản v2.

Code Gate: chưa chạy (chưa có code).
Đối chiếu tiêu chí:
  - Eval không đổi: trên main 1-6 đỏ, 7 xanh (bản v2).
  - INV-005 đã cập nhật: PASS trên main và trên bản dựng thử (theo ADR-247).
Còn lại: Spec Gate.
Rủi ro: như bản v2.
Kết quả nằm ở: products/T-358-the-vendor-ten-danh-gia-ghi-cong.md
