#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Chế độ khách (<App isGuest>) giữ quy tắc khách T-255: máy có dấu vết couple (th_vendors_<id>, th_had_couple), khách có th_user dùng được, /api/me không couple -> màn gu, th_user còn nguyên (spec T-286: điều 1 chỉ cho 'đã đăng nhập'; Không làm: dọn th_user của khách).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 1
