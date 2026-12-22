#!/usr/bin/env bash
# Nguồn: T-310 (products/T-310-dang-ky-trong-modal-viet-hoa.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-20 vòng 2, spec-critic).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main hiện tại (eval 1-4), nên chưa vào bể. Chief đưa vào eval/invariants/planner/front/auth/ với số inv-006 khi PR T-310 merge và file này xanh trên main.
# Bất biến (planner/front/auth): trong modal đăng nhập, người mới luôn thấy lối vào ghi đúng chữ "Đăng ký" (của Clerk hay của app); đăng ký email + mã xác minh, đăng nhập và đăng ký Google đều xong trong modal, trang không rời nguồn của app, quay về cùng nguồn, đã đăng nhập, gộp khách đúng một lần; chữ trong modal là tiếng Việt (gói chữ 3.x cùng thế hệ clerk-react 5, đủ chuỗi). Không khoá cách cài (đạt: signUpUrl + SignUp; nút tự vẽ + SignUp. Không đạt: chỉ withSignUp, vì màn gộp của clerk-js 5.128.3 không có chữ Đăng ký).
# Đo với Clerk giả theo hợp đồng (eval/T-310/lib.cjs); phần Clerk thật là việc của checklist UAT (eval/T-310/checklist.md).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 1 2 3 4; do node "$HQ/eval/T-310/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
