#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, spec T-321): kế hoạch đã lưu rỗng (không giai đoạn / giai đoạn Đang làm rỗng) thì ẩn cả mục; giai đoạn tên lạ Đang làm thì hiện việc không chữ hạn.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 2
