#!/usr/bin/env bash
# Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
# Nguồn: eval/T-357/adv-08.sh (adversary T-357, tầng 3), bản gốc giữ nguyên. Lib ở lib/t357/ cạnh file này.
# T-357 · eval tầng 3 (adversary) số 8: ghi chú đi theo lời ghi bảng ngân sách không nằm trong bảng, tệp khác, câu trả lời hay log, kể cả khi lô đi kèm bị từ chối. Xem mô tả ở eval/T-357/lib/adv-back2.mjs (ca 8).
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t357/adv-back2.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 8
