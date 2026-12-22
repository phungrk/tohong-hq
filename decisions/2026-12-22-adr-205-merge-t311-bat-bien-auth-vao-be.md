# ADR-205: Merge T-311 (bậc C, Capu ra lệnh); bất biến auth 006, 007 vào bể

- Ngày: 2026-12-22
- Người quyết: Capu ("Merge PR #104", 22/12, chuyển qua phiên kênh tơ-hồng); Chief of Staff thực hiện
- Việc: T-310, T-311

## Bằng chứng
- T-311 `done` qua `accepted` của adversary; gate GREEN 26/26 ở head 3be63da.
- Trước merge: PR tohong-front #104 head 3be63da (khớp bản qua Code Gate), `clean`, kiểm Vercel xanh.
- Merge commit 1f55f37; Vercel Production deploy "completed".
- Trên front main 1f55f37: `inv-006` (T-310) và `inv-007` (T-311) PASS.

## Quyết định
- `inv-006-modal-clerk-o-lai-to-hong-tieng-viet.sh` → `eval/invariants/planner/front/auth/`
- `inv-007-tro-ve-tu-google-co-component-hoan-tat.sh` → `eval/invariants/planner/front/auth/`
- `adv-01`, `adv-02` (cần mạng npm để tải clerk-js thật) giữ ở `eval/T-311/`, không vào bể.

## Còn nợ
- Lỗi nhỏ: màn khách thoáng qua sau Google; nhánh hiếm (xác minh thêm, hai lớp) có thể ra Account Portal — mở việc nếu UAT gặp.
- Chuyển Clerk sang Production (mất nhãn Development mode): việc của Capu theo spec T-310; phía back cần việc bậc C riêng.
