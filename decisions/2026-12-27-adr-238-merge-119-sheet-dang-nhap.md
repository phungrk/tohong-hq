# ADR-238 — Capu merge T-351 (front#119); bất biến sheet đăng nhập vào planner/front/auth

- Ngày: 2026-12-27 · Capu tự merge front#119 (bậc C) → e91f36b. Spec T-350 (v2), Code Gate GREEN, adversary accept (adv-01..05).
- Đưa vào bể (ADR-028), PASS trên main e91f36b:
  - `eval/invariants/planner/front/auth/inv-012-email-mat-khau-trong-modal-khong-ghi-ra-ngoai.sh`
  - `eval/invariants/planner/front/auth/inv-013-icon-dang-nhap-loi-khong-lo-chu-thay-the.sh`
  - `eval/invariants/planner/front/auth/inv-014-dinh-modal-dang-nhap-va-nut-dong-trong-vung-nhin-thay.sh`
  - lib `eval/invariants/planner/front/auth/lib/t350_inv.cjs` (dựa `eval/T-345/lib.cjs`).
- inv-009..011 vẫn PASS (ADR-236).
- Còn mở: màn "xong" sau đăng ký (chờ Capu); 2 aria-label tiếng Anh của Clerk; checklist U1–U13 Capu thử tay; T-349.
