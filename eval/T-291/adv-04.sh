#!/usr/bin/env bash
# T-291 eval đối kháng (tầng 3, adversary, 2026-12-16).
# Ca: Máy dùng chung, tài khoản thứ hai: B (không couple) sau A (có couple, để lại th_user của A, th_vendors_c_A) -> màn chào sạch, không thấy tên A; B tới màn gu rồi tải lại -> màn gu; A quay lại vẫn 'Đang xem 1 vendor' (spec T-286 điều 1, 2b, 2c).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO). In PASS/FAIL; thoát 0/1; 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/adv.cjs" --repo "$REPO" --case 4
