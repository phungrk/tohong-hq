#!/usr/bin/env bash
# Eval đối kháng T-294 (adversary, tầng 3), spec T-293: hai dòng cùng id hạng mục có vendor: total không vượt 10, khớp tab Ngân sách, category_ids không trùng.
# Chạy: bash <file>  (back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back). Cần npm ci ở repo back. Chỉ back, không trình duyệt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 2
