#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary): bản cập nhật của eval/T-356/adv-02.sh theo bảng "Nối tiếp T-354" của spec T-355 v3 (file T-356 giữ nguyên).
# Xem eval/T-357/lib/t356-adv-next.cjs (hàm t2). Chạy: bash <file>. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t356-adv-next.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 2
