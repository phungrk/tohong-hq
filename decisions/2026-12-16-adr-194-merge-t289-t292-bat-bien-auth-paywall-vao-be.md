# ADR-194: Capu merge T-289, T-292; bất biến auth và paywall vào bể

- Ngày: 2026-12-16
- Người quyết: Capu ("merge #95 và #98 đi", 2026-12-16) cho merge bậc C; Chief of Staff chuyển bất biến theo ADR-028
- Việc: T-287, T-288, T-289, T-292

## Bằng chứng
- T-289 (PR tohong-front#95, head 9201ed2) và T-292 (PR #98, head 9bf3ae7) đều `done` qua `accepted` của adversary; gate GREEN (T-289: 7 eval tầng 1+2; T-292 v2: 27 eval gồm adv-01..06). Cả hai `mergeable_state: clean` ngay trước merge.
- Merge: #95 → 2a0d419, #98 → 5d3ea05 (front main).
- Trên main 5d3ea05 (Chief chạy 2026-12-16): `eval/T-288/bat-bien-cho-merge/inv-001..003`, `eval/T-287/bat-bien-cho-merge/inv-004, inv-005`, `eval/T-289/adv-01.sh` PASS; toàn bộ `eval/invariants/planner/front/**` PASS (không dòng FAIL).

## Quyết định
1. `inv-004-dang-xuat-sach-moi-ly-do.sh`, `inv-005-token-khach-gop-hoac-bo-khong-quay-lai.sh` → `eval/invariants/planner/front/auth/`.
2. `inv-001..003` của T-288 → `eval/invariants/planner/front/paywall/` (vùng mới).
3. Thêm `planner/front/paywall/inv-004-so-ngay-dung-moi-bien-lich-vn.sh` bọc `eval/T-289/adv-01` (adversary đề xuất khi accept T-289; eval tổng quát về biên lịch VN, xanh trên main).
4. Phần chạy của các file chuyển không đổi; chỉ thay dòng "CHỜ MERGE" ở đầu. Các file dò gốc HQ nên vẫn gọi `eval/T-28x/check.cjs` đúng chỗ.
5. Còn chờ: T-290 (bậc B, cửa sổ 48 giờ tới 2026-12-18T01:10Z) — sau merge chuyển `eval/T-285/bat-bien-cho-merge` + adv-02 vào `planner/front/home/`.
