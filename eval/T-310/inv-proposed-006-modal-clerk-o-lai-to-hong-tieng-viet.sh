#!/usr/bin/env bash
# Nguồn: T-310 (products/T-310-dang-ky-trong-modal-viet-hoa.md, "Bất biến đề xuất"). Spec-critic rút vào eval/invariants/planner/front/auth/ khi spec qua Spec Gate.
# Bất biến (planner/front/auth): Modal đăng nhập/đăng ký của Clerk giữ người dùng ở Tơ Hồng cho cả đăng ký email (kèm mã xác minh), đăng nhập và đăng ký Google (địa chỉ quay về cùng nguồn với app; không khoá cách cài; chỉ withSignUp không đạt), và chữ trong modal là tiếng Việt (gói localization 3.x cùng thế hệ clerk-react 5, đủ chuỗi).
# Đo với Clerk giả theo hợp đồng (eval/T-310/lib.cjs); phần Clerk thật là việc của checklist UAT.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 1 2 3 4; do node "$HQ/eval/T-310/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
