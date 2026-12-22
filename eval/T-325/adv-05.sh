#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, spec T-321): Back/Forward giữa Trang chủ và Kế hoạch, tick giữa chừng: Trang chủ theo kịp, Kế hoạch giữ số việc xong.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 5
