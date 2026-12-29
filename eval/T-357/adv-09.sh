#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary) số 9: gửi lại thay đổi đã đi kèm lời ghi bảng không áp hai lần; thay đổi cũ cho vendor đã bỏ đi kèm không làm nó sống lại. Xem mô tả ở eval/T-357/lib/adv-back2.mjs (ca 9).
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv-back2.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 9
