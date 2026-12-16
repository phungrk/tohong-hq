#!/usr/bin/env bash
# Eval đối kháng T-290 (adversary, tầng 3): tên lạ (dấu cách thừa, chữ thường, Đ, tên một từ, tên chỉ dấu cách): menu trái theo điều 2.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 4
