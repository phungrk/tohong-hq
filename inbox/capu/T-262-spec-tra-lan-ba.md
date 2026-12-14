---
type: decision-request
task: T-262
from: chief-of-staff
to: capu
decide-by: 2026-12-13
reversible: yes
---
Cần quyết: spec T-262 bị Spec Gate trả lần thứ ba (luật 5 tự leo thang); sửa hẹp thêm một lượt, hay dựng luôn với giới hạn đã biết?

Bối cảnh: đây không phải ý định của Capu có hai cách hiểu. Kiến trúc hai repo của ADR-189 được Spec Gate chấp nhận; 6 điểm của lần trả thứ hai đều đã đóng. Còn hai chỗ (`handoffs/T-262-D3.md`):
1. (Blocker) Sáu lệnh thử "agent không chạm được repo chạy" vô dụng khi chạy trong phiên agent: proxy của phiên trả 403 cho mọi repo chưa gắn vào phiên, nên phép thử luôn "đạt" dù GitHub App của Claude để "All repositories" hay không (spec-critic đo được). Spec cũng chưa cấm việc cấp repo chạy cho một phiên agent qua lời xin gắn repo.
2. (Major) Spec chưa nói mã commit nào được ghim. Phải là đúng mã đã qua Code Gate; hiện `gate-latest.json` không ghi mã commit đã chạy.
Chi phí tới giờ: 3 lượt Spec Writer + 3 lượt Spec Gate, khoảng 1,3 triệu token của subagent (cộng từ số liệu từng lượt), chưa có dòng code nào.

Phương án A: Spec Writer sửa hẹp đúng hai chỗ trên và 4 minor của D3, rồi Spec Gate lần bốn. Cụ thể: việc kiểm điều kiện "App không chạm được repo chạy" chuyển sang Capu tự xem trên giao diện GitHub ở hai phía (cài đặt App; cài đặt repo chạy); thêm luật "không bao giờ cấp `tohong-sns-runner` cho Claude"; ghim đúng mã commit ghi trong bàn giao đã qua Code Gate. → Thêm một lượt spec + một lượt gate; không đổi kiến trúc.
Phương án B: Chấp nhận spec v3 bằng ADR, coi D3 là giới hạn đã biết và ghi chú cho Engineering/adversary; giao Engineering dựng ngay. → Có code sớm hơn; phép thử trong spec vẫn là an toàn giả cho tới khi sửa, và Capu phải nhớ tự kiểm bằng giao diện.
Phương án C: Hạ mức bảo đảm về một repo, tin hiến pháp và kiểm sau (phương án B của Decision Request trước). → Đơn giản nhất; bỏ bảo đảm kỹ thuật cho ranh giới cứng.

Khuyến nghị: A, vì hai chỗ còn lại hẹp, có sẵn gợi ý sửa, và B để lại một phép thử an toàn giả đúng ở chỗ bảo vệ token.
Nếu không quyết: T-262 đứng ở `escalated`; không có code nào được viết.
