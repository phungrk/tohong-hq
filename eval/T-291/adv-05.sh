#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Bắt đầu sạch chỉ bỏ th_user, th_style (và dấu mới): th_guest_token, th_anon_id, th_install_hint_off, th_connect_contact, th_evt_*, th_vendors_* giữ nguyên từng byte (spec T-286 điều 2).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 5
