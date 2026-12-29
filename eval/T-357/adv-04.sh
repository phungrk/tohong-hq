#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary) số 4: máy chủ — opId chống áp hai lần, lô 2000, trần ghi chú 10.000, bỏ lưu không đụng khoản khác. Xem mô tả ở eval/T-357/lib/adv-back.mjs (ca 2, 3, 4).
# Chạy: bash <file> (đặt TOHONG_FRONT_REPO, TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-front, /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
B="${TOHONG_BACK_REPO:-/home/user/tohong-back}"; rc=0; for n in 2 3 4; do node "$HERE/lib/adv-back.mjs" --back "$B" --only $n || rc=1; done; exit $rc
