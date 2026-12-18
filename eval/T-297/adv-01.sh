#!/usr/bin/env bash
# Eval đối kháng T-297 (adversary, tầng 3), spec T-295 v3 điều 3, 4. Ca: tổng hồ sơ biên (0, âm, chuỗi số, chữ, 0.5, 333.3, 1e12, thiếu) × (chưa lưu / đã lưu 300): spent_tr = tổng tab, cùng trạng thái
# Chạy: bash <file>  (back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back; nền để so: TOHONG_BACK_BASE_REPO). Cần npm ci ở repo back. Chỉ back, không trình duyệt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" ${TOHONG_BACK_BASE_REPO:+--base "$TOHONG_BACK_BASE_REPO"} --only 1
