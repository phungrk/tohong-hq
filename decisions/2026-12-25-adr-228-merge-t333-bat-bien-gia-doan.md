# ADR-228 — Merge T-333 (back#120, front#114); bất biến giá đoán vào bể planner/vendor

- Ngày: 2026-12-25
- Người quyết: Capu ("merge", 2026-12-25), Chief of Staff thực hiện. Bậc B.

## Bối cảnh
- T-333 (spec T-312 phần E, VEN-04) được adversary chấp nhận 2026-12-24 09:24Z, gate GREEN 52.
- Main đã đổi sau đó (T-327/T-320). Đã gộp main vào cả hai nhánh (merge commit, không rebase): back 99ffd7b (npm test 281/281), front 832ce9f. Gộp không xung đột.
- Gate T-333 chạy lại một mình trên bản gộp: GREEN 52 (eval/T-333/gate-latest.json, 2026-12-25T13:30).

## Quyết định
- Merge back#120 → d4c22e6, sau đó front#114 → d9099b8.
- Bất biến (ADR-028), cả hai PASS trên main mới:
  - `eval/invariants/planner/vendor/inv-022-gia-doan-khong-dung-tron.sh` (chuyển từ eval/T-333/bat-bien-cho-merge/).
  - `eval/invariants/planner/vendor/inv-023-loai-gia-luc-luu-quyet-dinh-chu-uoc-tinh.sh` (gọi T-333 adv-03).

## Hệ quả
- Mọi việc chạm planner/vendor từ nay chạy hai bất biến này.
- T-340 (front#115) phải gộp main mới trước khi merge.
