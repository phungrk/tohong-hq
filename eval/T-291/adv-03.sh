#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Người dùng mới thật trên máy lạ không bị coi là cũ: làm dở tới màn gu, tải lại 2 lần, lưu lỗi (POST 500) -> không ghi th_had_couple, tải lại vẫn màn gu, couple tạo đúng tên (T-255 INV-A, spec T-286 điều 3).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 3
