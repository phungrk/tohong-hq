#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, spec T-321): đọc kế hoạch chậm 2,5 giây, chuyển tab, tick ở Kế hoạch rồi về: hiện kế hoạch mới, lần đọc cũ về muộn không đè.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 4
