---
type: decision-request
task: T-262
from: chief-of-staff
to: capu
decide-by: 2026-12-12
reversible: yes
---
Cần quyết: lấy gì bảo đảm agent không tự ký duyệt và không tự đọc token Threads trong repo `tohong-sns`?

Bối cảnh: Spec Gate trả T-262 về spec rework (`handoffs/T-262-D1.md`, defect 1, blocker). Spec dựa vào environment secret "chỉ cho nhánh chính", nhưng tài liệu GitHub ghi tài khoản Free chỉ cấu hình được environment cho repo công khai; repo riêng tư cần GitHub Pro hoặc Team (https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments). `tohong-sns` đang riêng tư. Không có environment thì workflow trên nhánh agent đọc được khoá ký duyệt và tự ký bài.

Phương án A: Nâng tài khoản `phungrk` lên GitHub Pro (hoặc xác nhận đã là Pro), giữ repo riêng tư → dùng được environment secret và protected branch; spec sửa theo hướng tách code (nhánh `main`, bắt buộc PR do Capu duyệt) khỏi nhánh dữ liệu hàng chờ. Tốn phí tháng của GitHub Pro (chưa kiểm giá hiện tại).
Phương án B: Chuyển `tohong-sns` thành công khai, giữ gói Free → environment và protection dùng được miễn phí; code và hàng chờ (kể cả bài nháp chưa duyệt, nếu để chung repo) ai cũng đọc được.
Phương án C: Giữ Free và riêng tư → không có lớp nào chặn được agent; theo đề xuất của spec-critic thì hệ thống không được dựng (đóng mặc định).

Khuyến nghị: A, vì giữ được ranh giới cứng "không bài nào ra ngoài khi Capu chưa duyệt" mà không phải công khai bài nháp.
Nếu không quyết: T-262 đứng ở spec rework; Spec Writer chỉ sửa được các defect 2–6, defect 1 vẫn chặn.

Ghi chú đo được trong phiên: danh tính của phiên agent đang có quyền admin trên `tohong-sns` (spec-critic đo bằng `gh api`). Dù chọn phương án nào, lớp bảo vệ chỉ vững khi phiên agent không có quyền admin trên repo này — việc đó chỉ Capu chỉnh được trong cài đặt GitHub.
