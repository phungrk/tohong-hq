#!/usr/bin/env bash
# Eval đối kháng T-290 (adversary, tầng 3): lần ghi lỗi (mạng đứt / 500) ở Kế hoạch và Khách mời không làm kẹt bộ đếm đang chờ: quay về Trang chủ gọi summary trong 1,5 giây.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 2
