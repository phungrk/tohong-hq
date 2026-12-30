#!/usr/bin/env bash
# Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
# Nguồn: eval/T-357/adv-01.sh (adversary T-357, tầng 3), bản gốc giữ nguyên. Lib ở lib/t357/ cạnh file này.
# T-357 · eval tầng 3 (adversary) số 1: chốt tách hai lần ghi, máy kia bỏ chen giữa. Xem mô tả ở eval/T-357/lib/adv.cjs (ca 1).
# Chạy: bash <file> (đặt TOHONG_FRONT_REPO, TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-front, /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t357/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 1
