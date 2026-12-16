# ADR-193: Merge T-291 (bậc A); bất biến onboarding T-286 vào bể; sửa mô tả inv-001

- Ngày: 2026-12-16
- Người quyết: Chief of Staff (policy bậc A, ADR-028)
- Việc: T-286, T-291, T-255

## Bằng chứng
- T-291 `done` qua `accepted` của adversary (v2, head e21c710; evalplus v1 adv-01 khách mất `th_user` đã sửa; adv-01..07 xanh).
- `eval/T-291/gate-latest.json` GREEN 25 eval (2026-12-16T01:47, chạy với `--cwd /home/user/tohong-front` ở e21c710 và `TOHONG_FRONT_REPO`).
- PR tohong-front#97: 3 file của việc này (`src/App.jsx`, `src/onboardingFresh.js`, `src/screens/Onboarding.jsx`), `mergeable_state: clean`, Vercel Preview success. Merge → main 9360b52.
- `eval/T-286/bat-bien-cho-merge/inv-006`, `inv-007` PASS trên origin/main 9360b52 (worktree sạch), trước và sau khi chuyển chỗ.

## Quyết định
1. Merge tohong-front#97 (bậc A, đủ 4 điều kiện của CLAUDE.md).
2. `inv-006-may-tung-co-couple-mo-sach-khong-mat-du-lieu-khac.sh`, `inv-007-man-ket-qua-gu-dung-ten-gu.sh` + `lib/t286/` chuyển vào `eval/invariants/planner/front/onboarding/` (git mv; phần chạy không đổi, chỉ thay dòng "CHỜ MERGE" ở đầu file).
3. Sửa **dòng mô tả** "Bất biến:" của `inv-001-chua-co-couple-luon-co-loi-ra.sh` (T-255): thêm "(và máy chưa từng có couple — máy từng có thì theo inv-006: mở sạch)". Lý do: spec T-286 điều 1 thu hẹp INV-A cho máy từng có couple (mở màn chào sạch thay vì màn gu với nháp cũ), đã qua Spec Gate. Phần chạy được của inv-001 không đổi và vẫn xanh; đây không phải sửa bất biến cho khớp code mà là ghi đúng phạm vi đã được Spec Gate chấp nhận.
4. Thực hành gate: việc thuộc `planner/front/**` chạy `gate.py <T> --cwd /home/user/tohong-front` (hoặc đặt `TOHONG_FRONT_REPO`), vì bất biến onboarding lấy repo từ `$PWD`; chạy không có `--cwd` thì 5 bất biến báo "cần --repo" — đỏ môi trường, không phải lỗi code (xảy ra lần đầu với T-291).
