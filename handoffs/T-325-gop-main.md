---
type: handoff
task: T-325
from: engineering
to: reviewer
version: 2
fixes: []
confidence: high
sources: [handoffs/T-325-v1.md, eval/T-325/gate-latest.json, eval/T-330/gate-latest.json, "https://github.com/phungrk/tohong-front/pull/106"]
cost: "$0.00"
reversible: yes
---
Đã làm: gộp front main 271a376 vào feat/t321-sap-toi (merge commit, không rebase). PR https://github.com/phungrk/tohong-front/pull/106, head 93c80d47c2d5148882273389a2a7482d73243978.

Xung đột và cách giải:
  - package.json: giữ test:upcoming (T-321), lấy test:budget bản dài của main, giữ test:t319.
  - src/App.jsx, state: giữ prepSignal (T-321), bottomDock (T-318), savedGuests (T-319).
  - src/App.jsx, màn hình: Trang chủ nhận cả savedGuests và onOpenPlan, planKey. Kế hoạch giữ prepSignal. Ngân sách và Khách mời theo main.
  - src/coupleView.js: giữ todayVN, isPastDay (T-319). daysUntilVN dựng trên daysDiffVN (T-321), kết quả như main.
  - src/screens/Dashboard.jsx: gộp import và tham số của cả hai bên.
  - Không thêm hành vi nào ngoài hai bên.

Diff hành vi:
  - Như T-325-v1: Trang chủ có mục "Sắp tới".
  - Ngày cưới đã qua: thẻ đếm ngược cảnh báo như main; hạn của việc trong "Sắp tới" ghi "quá hạn" (đúng spec T-321 điều 3).

Code Gate:
  - T-325 GREEN 31/31 (tầng 1 5/5, tầng 2 19/19, tầng 3 7/7).
  - T-330 GREEN 36/36 (tầng 1 10/10, tầng 2 21/21, tầng 3 5/5).
  - inv-T321-a, inv-T321-c: PASS.
  - npm run build qua; mọi test:* qua; lint 35 vấn đề, bằng main.
  - Thành phần bảo vệ của chat: giữ nguyên.

Rủi ro:
  - Chưa có eval riêng cho ca ngày cưới đã qua cộng với "Sắp tới" (suy ra từ mã, chưa đo trên trình duyệt).
