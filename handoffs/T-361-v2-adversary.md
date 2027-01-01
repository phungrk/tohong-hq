---
type: handoff
task: T-361
from: adversary
to: chief-of-staff
version: 2
fixes: [T-361-D1]
confidence: high
sources: ["https://github.com/phungrk/tohong/pull/180", "https://github.com/phungrk/tohong/pull/181", "https://github.com/phungrk/tohong-back/pull/125", "eval/T-361/gate-latest.json", "eval/T-361/adv-01.py", "handoffs/T-361-D1.md"]
cost: "$0.00"
reversible: yes
---
Đã làm: Code Gate v2 cho ba PR: tohong#180 (ae5fed4), tohong#181 (b474944), tohong-back#125 (f9366dd). Kết luận: chấp nhận, bậc B. D1 đã đóng.
Diff hành vi (Capu đọc mục này):
  - Trước: "Hân Tuệ makeup" vẫn hiện trong app dù Google báo địa điểm không còn.
  - Sau: vendor này không còn trong app và bảng enrich của admin.
  - Sau: 117 vendor có ảnh Google mới, chỉ đổi ảnh.
  - Sau: gỡ vendor thì danh sách "nhận chỉ nhờ tên" tự bỏ dòng.
  - Không đổi: tên, giá, địa chỉ, thứ tự của các vendor còn lại.
Thứ tự merge (liền nhau):
  1. tohong#180 (squash)
  2. tohong#181 (squash); đóng #179
  3. tohong-back#125 ngay sau
  - Giữa bước 2 và 3, app còn hiện vendor đã gỡ (INV-022 đỏ đúng trạng thái).
  - #181 có commit mới thì phải sinh lại #125.
Code Gate (eval/T-361/gate-latest.json, 2027-01-01T10:03): GREEN 90/90 — tầng 1 1/1 · tầng 2 88/88 · tầng 3 1/1
  Cây tự chạy: #180 gộp #181 cục bộ (tree 1137800b, trùng cây Engineering), back = f9366dd (#125), front = origin/main dc79e02.
Đối chiếu tiêu chí:
  1. inv-026 trên dữ liệu đã sửa: đạt — PASS 52 vendor, 9 file.
  2. Công cụ dựng lại CSV khi gỡ vendor, test không gọi Google: đạt — như v1; adv-01 xanh.
  3. Không đổi dữ liệu khác: đạt — #181 khác #179 một dòng CSV; #125 xem dưới.
  4. D1 (INV-022): đóng — "pool 690 vendor, không vendor nào trong 100 vendor đã gỡ".
Kiểm #125 (so với back main 0f7cce2, là gốc của #125):
  - Pool 691 → 690, gỡ đúng google_places_33d0836e65fe, không thêm, thứ tự giữ nguyên.
  - 117 vendor đổi, chỉ trường `photos`.
  - Tự dựng lại độc lập từ b474944 (regen-pool-styles.sh + generate-vendor-enrich-report.js, như sync-vendor-pool): cả hai file trùng từng byte với #125.
  - enrich-report.json của #181 tươi (cmp với build_enrich_report.py cùng commit).
  - npm test back#125: 302/302.
Eval đối kháng đã thử: adv-01 (6 ca biên gỡ vendor, xanh); dựng lại pool độc lập trùng byte; trạng thái sau #181 trước #125 (đỏ INV-022, đã nêu ở thứ tự merge); cả ba PR mergeable, clean.
Còn lại: low-review-demoted.csv lệch sẵn, nên thành việc riêng.
Rủi ro: thấp; rollback là revert ba PR theo thứ tự ngược.
Kết quả nằm ở: ba PR ở trên.
