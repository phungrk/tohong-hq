---
type: decision-request
task: T-262
from: chief-of-staff
to: capu
decide-by: 2026-12-15
reversible: yes
---
Cần quyết: spec T-262 bản bốn bị Spec Gate trả (lần thứ tư, tự leo thang); cho Spec Writer sửa hai lỗi cụ thể rồi qua cổng lần nữa, hay giao Engineering dựng ngay kèm hai lỗi đó như yêu cầu bắt buộc?

Bối cảnh: ý định của Capu không có hai cách hiểu và ADR-190 không cần quyết lại. Lần này cổng chấm đúng theo mô hình đe doạ mới; phần người lạ trên repo công khai đạt. Còn hai lỗi vô ý, spec-critic đều dựng lại được (`handoffs/T-262-D4.md`):
1. (Blocker) Chạy tay một workflow trên nhánh `claude/*` (agent thử nhánh, hoặc Capu chọn nhầm nhánh ở ô "Use workflow from") thì bước lưu dữ liệu đẩy luôn code chưa review của nhánh đó lên `main`; bộ lịch sau đó chạy code ấy mỗi 15 phút.
2. (Major) Capu huỷ một bài đã duyệt đúng lúc bộ đăng đang chạy thì lệnh huỷ bị ghi đè, bài vẫn lên.
Kèm 4 lỗi nhỏ về bài kiểm chưa bắt được token bị ghi ra file hay log. Cả hai lỗi chính đã có hướng sửa: chỉ chạy trên `main` và từ chối lưu khi có file ngoài thư mục dữ liệu; đọc lại hàng chờ từ đĩa sau mỗi lần lưu.
Chi phí tới giờ: 4 lượt Spec Writer + 4 lượt Spec Gate, khoảng 1,8 triệu token subagent (cộng từ số liệu các lượt đã có; lượt gate cuối chưa có số), chưa có dòng code nào.

Phương án A: Spec Writer sửa đúng D4, Spec Gate lần năm chỉ kiểm D4 đã đóng và không làm hỏng phần đã qua; lỗi mới không phải blocker thì ghi cho adversary chứ không trả. → Thêm một lượt viết và một lượt soát; giữ đúng luật "spec phải qua cổng".
Phương án B: Capu chấp nhận spec bản bốn kèm D4 là phụ lục bắt buộc; Engineering dựng ngay, adversary viết bài kiểm cho hai lỗi của D4 ở Code Gate. → Có code sớm hơn một vòng; lần đầu một spec vào Engineering mà chưa qua Spec Gate, cần ghi ADR.

Khuyến nghị: A, vì hai lỗi hẹp, đã có cách sửa và bằng chứng dựng lại; B phá luật cổng để tiết kiệm một vòng.
Nếu không quyết: T-262 đứng ở `escalated`; không có code nào được viết.

Capu trả lời (2026-12-26): A — Spec Writer sửa đúng D4, Spec Gate lần năm chỉ kiểm D4 đã đóng và không làm hỏng phần đã qua; lỗi mới không phải blocker ghi cho adversary.
