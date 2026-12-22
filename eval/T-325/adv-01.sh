#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, spec T-321): ngày cưới hôm qua/hôm nay/ngày mai theo giờ VN, đồng hồ 00:10 và 23:50 VN, thiết bị Los Angeles và Kiritimati: chữ hạn đúng.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 1
