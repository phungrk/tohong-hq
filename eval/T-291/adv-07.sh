#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Khách không "tiêu" dấu vết couple của máy: phiên khách (màn gu, nháp giữ) không xoá th_had_couple/th_vendors_*; đăng nhập sau đó với tài khoản không còn couple -> màn chào sạch, không nháp cũ (spec T-286 điều 1, sau sửa adv-01).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 7
