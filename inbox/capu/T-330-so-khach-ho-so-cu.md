---
type: decision-request
task: T-330
from: chief-of-staff
to: capu
decide-by: 2026-12-29
reversible: no
---
<!-- ADR-201 -->
Cần quyết: merge PR sửa số khách (tohong-front#110) khi có thể làm mất số khách cũ của vài cặp đôi?
- Link: https://github.com/phungrk/tohong-front/pull/110
- Đã kiểm: 34/34 xanh; sửa lỗi số khách bị quay về số cũ
- Rủi ro: cặp đôi cũ có số khách ở Ngân sách khác hồ sơ
- Lần chỉnh ngân sách đầu: app hiện số của hồ sơ, số cũ ở Ngân sách mất
- Khả năng có ca này: ~60%, chưa kiểm trên dữ liệu thật
- Phương án A: merge như hiện tại → nhanh, chấp nhận rủi ro trên
- Phương án B: thêm một việc sửa máy chủ giữ số cũ, rồi mới merge → chậm vài ngày, không mất dữ liệu
- Khuyến nghị: B — mất dữ liệu người dùng là không đảo ngược
- Nếu không quyết: PR nằm chờ; lỗi ngày cưới đã qua và số khách còn nguyên
