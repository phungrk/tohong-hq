#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, bước gộp main 271a376 vào #106): chat AI thêm việc (add_checklist_task) khi đang ở Trang chủ: Sắp tới có việc mới trong 3 giây không cần rời màn (planKey); 0 lệnh ghi.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv_merge.cjs" --repo "$FRONT" --back "$BACK" --only 10
