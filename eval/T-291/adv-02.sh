#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Lần làm lại sạch (máy từng có couple, nháp cũ Hà Nội/9-9-2027/groom/300/900 + th_style) tạo POST/PATCH giống hệt máy mới làm cùng thao tác: không mang thành phố, ngày, vai trò của nháp cũ (spec T-286 điều 1).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 2
