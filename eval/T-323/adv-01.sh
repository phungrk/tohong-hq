#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22. Có 1..4 dòng báo lỗi sau Back (tên dài), 390x780 và 320x568, danh sách 30 khách: phải có vị trí cuộn mà nút "Sửa khách" của khách cuối và nút "Thêm khách mời" bấm được (không bị dòng báo che vĩnh viễn).
# Chạy: bash eval/T-323/adv-01.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 1
