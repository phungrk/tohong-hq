# ADR-230 — Merge T-342 (front#116); bất biến tải lại khi lưu ngân sách còn chờ vào planner/front/budget

- Ngày: 2026-12-25
- Người quyết: Capu ("merge", 2026-12-25, trước khi hết 48 giờ), Chief of Staff thực hiện. Bậc B.

## Bối cảnh
- T-342 (spec T-336) được adversary chấp nhận 2026-12-24, gate GREEN 53/53.
- Sau T-340 (ADR-229), gộp main 85f6dc5 vào nhánh (merge commit 1a4ba06), git tự gộp không xung đột (`package.json` giữ đủ script). 10 bộ test:* xanh, build OK.
- Gate T-342 chạy một mình trên bản gộp: GREEN 53.

## Quyết định
- Merge front#116 → 4069b7c.
- Bất biến (ADR-028), PASS trên main 4069b7c:
  - `eval/invariants/planner/front/budget/inv-028-tai-lai-khi-con-lan-bam-vendor-man-theo-may-chu.sh` (INV-A của T-336)
  - `eval/invariants/planner/front/budget/inv-029-con-thay-doi-chua-luu-thi-hoi-truoc-khi-roi-trang.sh` (INV-B của T-336)
  - lib `eval/invariants/planner/front/budget/lib/t336/`.

## Rủi ro còn mở (không chặn)
- Đăng xuất đúng lúc đang lưu có thể hiện hộp "rời trang?" (r1, review T-342) — đề nghị thêm vào auth inv-004 lần tới.
- Chỉ đo trên Chromium.
