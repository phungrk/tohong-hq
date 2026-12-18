#!/usr/bin/env bash
# Eval đối kháng T-297 (adversary, tầng 3), spec T-295 v3 điều 3, 4. Ca: budget.json lạ nhưng là object (categories rỗng/thiếu/null, phần tử null khi co, allocated chuỗi/âm/lẻ, id trùng, tổng đã lưu chuỗi/âm/0): spent_tr = tổng tab, cùng trạng thái; summary không tệ hơn nền
# Chạy: bash <file>  (back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back; nền để so: TOHONG_BACK_BASE_REPO). Cần npm ci ở repo back. Chỉ back, không trình duyệt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" ${TOHONG_BACK_BASE_REPO:+--base "$TOHONG_BACK_BASE_REPO"} --only 2
