#!/usr/bin/env bash
# Nguồn: T-303 (spec products/T-303-ngan-sach-ban-dau-theo-ty-le-template.md, điều 1-2, INV-A). Chờ Spec Gate (spec-critic).
# Bất biến: cặp đôi mới (vừa qua onboarding, chưa lưu dự toán) ở mọi tổng T: mỗi hạng mục "Ban đầu" = Dự toán, không chữ ±, Reset tắt; sửa rồi Reset về số mẫu.
# Vùng đích: planner/front/budget. CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0. Sau khi T-303 merge và xanh, Chief of Staff chép file này
#   cùng bản chụp check.cjs (và lib T-285) vào eval/invariants/planner/front/budget/ (đổi số nếu trùng).
# Chạy: bash <file>  (cwd = tohong-front hoặc TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/../check.cjs" --repo "$FRONT" --back "$BACK" --only 2
