# Bất biến mới từ Insight — 2026-12-04

- `eval/invariants/planner/vendor/inv-016-workflow-gan-place-id-dung-lai-bao-cao-nhan-theo-ten.py` — bắt lỗi workflow gán place_id (`find_place_ids`) không gọi `rebuild_reports` nên `name-match-accepted.csv` thiếu dòng, làm inv-026 đỏ trên tohong main (lặp 30/11 T-260 và 03/12 T-267). Áp cho vùng `planner/vendor`. Lưu ý: chưa kiểm được trên workflow thật (403); có thể đỏ cho tới khi workflow được sửa. Nếu chặn việc khác thì dời vào `eval/T-xxx/bat-bien-cho-merge/` của việc sửa workflow (như ADR-172), không sửa eval cho khớp code.

Nguồn: insights/2026-12-04-feedback.md
