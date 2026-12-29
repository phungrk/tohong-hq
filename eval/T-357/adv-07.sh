#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary) số 7: cùng lúc: máy B chốt X (một lời ghi bảng kèm thay đổi danh sách), máy A bản cũ bỏ X chen giữa; 'Đã chốt' phải khớp khoản trong bảng ngân sách. Xem mô tả ở eval/T-357/lib/adv-back2.mjs (ca 7).
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv-back2.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 7
