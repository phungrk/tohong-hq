#!/usr/bin/env bash
# Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
# Nguồn: eval/T-357/adv-12.sh (adversary T-357, tầng 3), bản gốc giữ nguyên. Lib ở lib/t357/ cạnh file này.
# T-357 · eval tầng 3 (adversary) số 12: bốn máy bấm cùng lúc trên hai hạng mục (huỷ chốt, bỏ, chốt, lưu lại, ghi chú, gộp danh sách cũ, chốt gửi riêng), chen ở mọi lần đọc/ghi kho (7 bộ x 60 thứ tự).
# Đòi hỏi như adv-11: "Đã chốt" của mỗi vendor đúng bằng "bảng có khoản"; mỗi hạng mục tối đa một khoản vendor và một "Đã chốt"; khoản tự thêm còn. Xem eval/T-357/lib/adv-back5.mjs (--md5: etag theo nội dung như R2).
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t357/adv-back5.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --seeds 60
