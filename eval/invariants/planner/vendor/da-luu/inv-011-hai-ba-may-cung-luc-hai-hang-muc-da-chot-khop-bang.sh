#!/usr/bin/env bash
# Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
# Nguồn: eval/T-357/adv-11.sh (adversary T-357, tầng 3), bản gốc giữ nguyên. Lib ở lib/t357/ cạnh file này.
# T-357 · eval tầng 3 (adversary) số 11: hai và ba máy bấm cùng lúc trên hai hạng mục (bỏ, chốt, huỷ chốt, lưu lại, ghi chú), chen ở mọi lần đọc/ghi kho (7 bộ x 120 thứ tự).
# Đòi hỏi: "Đã chốt" của mỗi vendor đúng bằng "bảng ngân sách có khoản của nó"; mỗi hạng mục tối đa một khoản vendor và một "Đã chốt"; khoản tự thêm còn. Xem eval/T-357/lib/adv-back4.mjs.
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t357/adv-back4.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --seeds 120
