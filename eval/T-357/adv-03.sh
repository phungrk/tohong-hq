#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary) số 3 (m1 spec-critic): huỷ chốt lỗi, máy kia bỏ, không có chốt bù. Xem mô tả ở eval/T-357/lib/adv.cjs (ca 2).
# Chạy: bash <file> (đặt TOHONG_FRONT_REPO, TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-front, /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 2
