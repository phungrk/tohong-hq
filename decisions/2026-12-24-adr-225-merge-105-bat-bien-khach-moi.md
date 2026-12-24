# ADR-225: Merge tohong-front#105 (T-323 + T-339) theo lời Capu, bất biến khách mời vào bể

- Ngày: 2026-12-24 · Bậc C (ADR-223) · Capu: "Merge 105 đi" (inbox/capu/T-339-merge-105-sua-xoa-khach.md)
- Trước merge: Chief gộp front main b223f56 (#107) vào nhánh, không xung đột, build đạt; gate T-339 GREEN 49 trên head 6ba2294 (gồm mọi eval T-323, adv-01..09).
- Merge → front main 271a376.

## Bất biến vào bể eval/invariants/planner/front/guests/ — PASS trên 271a376 từ vị trí mới
- inv-001-tong-nguoi-khop-may-chu, inv-002-khong-xoa-khi-chua-bam-xoa, inv-003-may-chu-khong-nhan-thi-khong-hien-da-lam (từ eval/T-318/bat-bien-cho-merge, lib/guests_inv.cjs).
- inv-004, inv-005 (từ T-323 adv-02, adv-07: tải lại không đè lần ghi đã thành công — ADR-208).
- inv-006 (từ T-323 adv-08: chat tải lại không lưu nhầm số khách), inv-007 (từ adv-09: dòng báo lỗi muộn còn sau chat tải lại).
- lib/t323_adv.cjs, lib/t323_merge.cjs: bản chụp của eval/T-323/adv.cjs, adv_merge.cjs; chỉ đổi cách tìm helper vite: dò ngược tới scripts/gate.py (không đếm cấp).
