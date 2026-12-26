# ADR-235 — Capu merge T-348 (front#118); bất biến modal đăng nhập vào planner/front/auth

- Ngày: 2026-12-26 · Capu tự merge front#118 (bậc C) → ee679eb. Chief of Staff đưa bất biến vào bể (ADR-028).
- PASS trên main ee679eb:
  - `eval/invariants/planner/front/auth/inv-009-modal-dang-nhap-luon-hien-khung-clerk.sh` (T-345)
  - `eval/invariants/planner/front/auth/inv-010-doi-dia-chi-khi-modal-mo-khong-roi-app.sh` (T-348 adv-04)
  - `eval/invariants/planner/front/auth/inv-011-dang-nhap-xong-trong-modal-khong-de-buoc-chet.sh` (T-348 adv-09)
- Ba file gọi `eval/T-345/check.cjs` và `eval/T-348/lib/adv.cjs` qua gốc HQ; hai lib đó coi như đóng băng (không sửa, theo luật không sửa eval).
- Còn mở: T-349 (Back thừa sau Google, lỗi cũ luồng T-311).
