# ADR-229 — Merge T-340 (front#115); bất biến đầu danh sách vượt dự toán vào planner/vendor/matching

- Ngày: 2026-12-25
- Người quyết: Capu ("merge", 2026-12-25), Chief of Staff thực hiện. Bậc B.

## Bối cảnh
- T-340 (spec T-329, VEN-15) được adversary chấp nhận 2026-12-24, gate GREEN 56.
- Sau khi T-333 merge (ADR-228), #115 xung đột ở `package.json`: hai bên cùng thêm một dòng script test. Gộp main vào nhánh (merge commit fbe9fec), lấy cả hai dòng (`test:list-head`, `test:upcoming`); không đổi code khác.
- Trên bản gộp: test:list-head 3/3, test:upcoming 4/4, build OK; gate T-340 chạy một mình GREEN 58 (thêm inv-022, inv-023 mới vào bể).

## Quyết định
- Merge front#115 → 85f6dc5.
- Bất biến (ADR-028): `eval/invariants/planner/vendor/matching/inv-014-dau-danh-sach-vuot-khong-tu-nhan-phu-hop.sh` + `lib/dau_danh_sach_vuot.cjs`, PASS trên main 85f6dc5.

## Hệ quả
- T-342 (front#116) phải gộp main mới trước khi merge (cùng xung đột `package.json`).
