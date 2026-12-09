---
type: decision-request
task: T-262
from: chief-of-staff
to: capu
decide-by: 2026-12-13
reversible: yes
---
Cần quyết: agent và Capu đang dùng chung tài khoản GitHub `phungrk`; lấy gì tách "Capu duyệt" khỏi "agent tự làm" cho hệ thống đăng bài SNS?

Bối cảnh: Spec Gate trả spec T-262 lần hai (`handoffs/T-262-D2.md`, defect 1, blocker). Trong một repo mà phiên agent ghi được, agent đẩy một nhánh có workflow riêng; workflow đó tự xin quyền ghi rồi merge một PR sửa code trên `main`; lượt chạy theo lịch kế tiếp dùng code đó với token Threads thật. Luật "bắt buộc PR" không chặn được, review bắt buộc cũng không, vì người mở và người duyệt cùng là `phungrk`. Đã kiểm từ tài liệu GitHub: workflow tự nâng được quyền của GITHUB_TOKEN bằng khoá `permissions` dù mặc định của repo là chỉ đọc (https://docs.github.com/en/actions/automating-your-workflow-with-github-actions/authenticating-with-the-github_token). Chưa kiểm: GITHUB_TOKEN merge được PR khi luật nhánh chỉ đòi PR (spec-critic tự tin khoảng 85%). Lần trả spec thứ ba sẽ tự leo thang (luật 5), nên Chief of Staff hỏi trước khi cho sửa lần ba.

Phương án A: Tách một repo chạy nằm ngoài tầm với của agent. Tạo repo công khai thứ hai (ví dụ `phungrk/tohong-sns-runner`) và KHÔNG cấp cho GitHub App của Claude quyền vào repo đó (cài đặt App ở chế độ "Only select repositories"). Repo chạy giữ workflow, environment secret, hàng chờ đã nhận, issue duyệt; nó chạy code của `tohong-sns` tại đúng một mã commit do Capu ghi tay. Agent chỉ làm việc trong `tohong-sns`. → Agent không sửa được code đang chạy, không đọc được secret, không bình luận duyệt được. Cái giá: mỗi lần phát hành Capu sửa một dòng mã commit trên web GitHub; mỗi repo mới muốn agent dùng phải cấp tay cho App. Cơ sở đã kiểm: token của App thay mặt người dùng chỉ chạm được repo mà cả người dùng lẫn App đều có quyền (https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app). Chưa kiểm: App Claude trên tài khoản của Capu đang cài ở chế độ nào.
Phương án B: Giữ một repo, chấp nhận rủi ro còn lại bằng ADR. Agent về kỹ thuật vẫn có đường vượt; dựa vào hiến pháp (ranh giới cứng), log công khai của Actions và Slack để phát hiện sau. → Dựng nhanh nhất; không còn bảo đảm kỹ thuật cho "không bài nào ra ngoài khi Capu chưa duyệt".
Phương án C: Dừng tự dựng phần đăng tự động. Agent chỉ soạn bài vào hàng chờ, Capu tự đăng tay hoặc dùng công cụ ngoài. → Không rủi ro token; mất tự động hoá.

Khuyến nghị: A, vì là cách duy nhất trong ba cách giữ được ranh giới cứng bằng kỹ thuật mà không tốn phí.
Nếu không quyết: T-262 đứng ở spec rework; không có code nào được viết.

Ghi chú: cùng gốc vấn đề này áp cho `/ok` trên issue của tohong-hq (`scripts/ok_issue.py`), đã báo riêng.
