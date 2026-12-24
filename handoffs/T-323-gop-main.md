---
type: handoff
task: T-323
from: engineering
to: reviewer
version: 3
fixes: []
confidence: high
sources: [products/T-318-sua-va-xoa-khach-moi.md, products/T-319-ngay-cuoi-va-so-khach.md, decisions/2026-12-22-adr-211-t330-nang-bac-c.md, eval/T-323/gate-latest.json, eval/T-330/gate-latest.json, "https://github.com/phungrk/tohong-front/pull/105"]
cost: "$0.00"
reversible: yes
---
Đã làm: gộp origin/main (5fe8997) vào nhánh của https://github.com/phungrk/tohong-front/pull/105. Merge commit 972d41d, không rebase, không force-push, chưa merge PR.

Cách giải xung đột:
  - `src/App.jsx`, khai báo: giữ cả `bottomDock` (T-318) và `savedGuests` (T-319).
  - `src/App.jsx`, màn Khách mời: bỏ `key` theo T-318, tải lại bằng `refreshKey`, giữ `noticeDock`; thêm `role`, `active`, `onCapacitySaved` của T-319. Dòng Ngân sách lấy của main.
  - `src/screens/Guests.jsx`, import và chữ ký màn: hợp của hai bên.
  - `src/screens/Guests.jsx`, thân màn: giữ bộ đếm lần ghi (T-323) và phần sửa số khách dự kiến (T-319).
  - Thêm một dòng ngoài hai bên: lưu số khách dự kiến cũng tính là một lần ghi. Thiếu nó, bản đọc cũ đè sức chứa vừa lưu.

Diff hành vi (so với bản đã accept):
  - Không đổi: sửa và xoá khách, dòng báo lỗi.
  - Không đổi: sửa số khách dự kiến, chỉ chủ hồ sơ.
  - Mới: chat AI làm danh sách tải lại thì ô số khách đang gõ không bị bỏ.

Code Gate: T-323 GREEN (30 eval máy). T-330 GREEN (36 eval máy).
Kiểm thêm:
  - `eval/T-318/bat-bien-cho-merge/inv-001..003`: đạt.
  - Mọi bất biến `planner/front/layout` và `planner/front/navigation`: đạt.
  - `npm run build`: đạt. Bảy script `test:*`: đạt.
  - Thành phần bảo vệ (BotMarkdown, react-markdown, remark-gfm, `.md` CSS): PR không chạm.
  - Phép thử tạm cho chỗ giao hai việc: đạt; bỏ dòng thêm ở trên thì đỏ.
Còn lại:
  - Phép thử giao hai việc không nằm trong eval hay repo; đề nghị adversary thêm eval nếu muốn giữ chống lùi.
  - Lint `Guests.jsx` còn 1 lỗi `set-state-in-effect` có từ trước.
Rủi ro:
  - Adversary chưa xem merge commit này; lần accept trước là trên 38c7427.
  - Các rủi ro ở T-323-v2 còn nguyên.

Kết quả nằm ở: https://github.com/phungrk/tohong-front/pull/105
