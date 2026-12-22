---
type: decision-request
task: T-326
from: chief-of-staff
to: capu
decide-by: 2026-12-29
reversible: yes
---
<!-- ADR-201 -->
Cần quyết: anh đọc diff hành vi và tự merge tohong-front#109 (bậc C)?
- Link: https://github.com/phungrk/tohong-front/pull/109
- Kiểm: 30/30 xanh; adversary thêm 5 bài phá, đều qua

Diff hành vi
- Trước: nút X trên màn gói bấm không được
- Sau: X đóng màn gói, đọc lại được cuộc cũ, giống Back một lần
- Trước: câu hỏi lúc hết lượt mất khi mở lại cuộc
- Sau: câu còn, ghi "Chưa được trả lời", có nút "Gửi lại"
- Sau: chạm đúp "Gửi lại" chỉ gửi một lần
- Sau: đăng xuất kiểu nào cũng xoá câu đang giữ
- Sau: khách đăng nhập thì câu của khách bị bỏ
- Không đổi: giá, gói, số lượt, cách tính lượt, thanh toán

Còn hở (không chặn)
- Tải lại app đúng lúc câu đang chờ máy chủ thì câu mất
- Đăng xuất bị lỗi thì câu đang giữ cũng mất (an toàn dữ liệu)

- Khuyến nghị: merge
- Nếu không quyết: PR nằm chờ, lỗi UAT TC-AI-08 còn
