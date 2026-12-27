#!/usr/bin/env bash
# T-351 · eval tầng 3 (adversary) số 1. Xem mô tả ở eval/T-351/lib/adv.cjs (hàm t1).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1
