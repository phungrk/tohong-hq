#!/usr/bin/env bash
# Eval đối kháng T-297 (adversary, tầng 3), spec T-295 v3 điều 3, 4. Ca: GET /budget không đổi so với nhánh nền ở 72 ca của 1..3 (cần TOHONG_BACK_BASE_REPO)
# Chạy: bash <file>  (back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back; nền để so: TOHONG_BACK_BASE_REPO). Cần npm ci ở repo back. Chỉ back, không trình duyệt.
set -u
[ -n "${TOHONG_BACK_BASE_REPO:-}" ] || { echo "SKIP cần TOHONG_BACK_BASE_REPO (nhánh nền) để so GET /budget"; exit 0; }
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" ${TOHONG_BACK_BASE_REPO:+--base "$TOHONG_BACK_BASE_REPO"} --only 4
