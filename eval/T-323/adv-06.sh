#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22 (v2). 320x568, 5 dòng báo tên dài: thanh tab, "Thêm khách mời", nút sửa khách cuối không bị che vĩnh viễn; dòng mới nhất ở trên; mọi dòng báo đóng được bằng bàn phím (Tab + Enter, nút có focus nằm trong phần thấy được) và bằng chuột (cuộn trong khung báo).
# Chạy: bash eval/T-323/adv-06.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 6
