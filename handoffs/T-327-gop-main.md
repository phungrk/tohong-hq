---
type: handoff
task: T-327
from: engineering
to: reviewer
version: 2
fixes: []
confidence: high
sources: [handoffs/T-327-v1.md, eval/T-327/gate-latest.json, "https://github.com/phungrk/tohong-front/pull/108", "https://github.com/phungrk/tohong-back/pull/119"]
cost: "$0.00"
reversible: yes
---
Đã làm: gộp nhánh chính mới nhất vào hai PR (merge commit, không rebase, không merge PR).
  - PR front #108: head 3a038fd13d3c7ab5ad5fdd6780525e3911e97b0d (gộp main dc6a043).
  - PR back #119: head c8b91ac0fd50f90d36630b540f9b1fc84d66c97f (gộp main 765c2bf).
  - GitHub báo cả hai PR gộp được, không xung đột.

Xung đột và cách giải (giữ đủ hai bên):
  - front package.json: giữ cả test:plan và test:unanswered.
  - front App.jsx: giữ lối tắt "Sắp tới", số khách vừa lưu, chỗ neo dòng báo (dùng chung cho Kế hoạch và Khách mời). Kế hoạch tải lại tại chỗ; Ngân sách và Khách mời theo main.
  - front coupleView.js: giữ phần ngày đã qua của main.
  - front Timeline.jsx: giữ sửa/xoá và báo lỗi của T-327, thêm lối tắt từ "Sắp tới".
  - back actionExecutor.js: giữ cả cách tính ngân sách của main và giai đoạn theo ngày cưới của T-327.
  - back package.json: danh sách test gồm cả hai bên.

Thêm ngoài hai bên:
  - front Dashboard.jsx: "Sắp tới" dùng cùng giai đoạn "Đang làm" với tab Kế hoạch (H10).
  - front scripts/test-plan-t320.mjs: một test cho H10.

Diff hành vi:
  - Trang chủ, mục "Sắp tới": nay chọn việc theo giai đoạn tính từ ngày cưới, giống tab Kế hoạch.
  - Đổi ngày cưới thì "Sắp tới" đổi theo.
  - Việc chưa xong của giai đoạn đã qua không còn hiện ở "Sắp tới".
  - Ngày cưới đã qua, kế hoạch mẫu: "Sắp tới" hiện việc "Sau cưới", không còn chữ "quá hạn".
  - Chat tạo giai đoạn "Cần làm" nay hiện "Đang làm".
  - Phần còn lại: như bản bàn giao đầu.

Code Gate (trên hai nhánh đã gộp):
  - T-327 GREEN 38/38 (tầng 1 19/19, tầng 2 14/14, tầng 3 5/5).
  - T-325 GREEN 36/36 (tầng 1 5/5, tầng 2 21/21, tầng 3 10/10).
  - 3 bất biến chờ merge của T-320 (a, b, c): PASS.
  - Back test 280/280. Front build qua, mọi test:* qua.
  - Lint front còn 34 vấn đề ở mã có sẵn hoặc chưa sửa; lint không thuộc gate.
  - Thành phần bảo vệ của chat: giống main.

Rủi ro:
  - Ca "Sắp tới" khác trạng thái đã lưu chỉ có test hàm và một lần thử tay trên trình duyệt, chưa có eval.
  - Bảng hạn giai đoạn nằm ở ba nơi (hai ở front, một ở back); sửa mẫu thì sửa cả ba.
  - Ghi kế hoạch vẫn thay cả bản, như bản bàn giao đầu.
  - Sau khi merge: đưa bất biến a, b vào planner/front/plan, c vào planner/back.
