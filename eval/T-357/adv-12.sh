#!/usr/bin/env bash
# T-357 · eval tầng 3 (adversary) số 12: bốn máy bấm cùng lúc trên hai hạng mục (huỷ chốt, bỏ, chốt, lưu lại, ghi chú, gộp danh sách cũ, chốt gửi riêng), chen ở mọi lần đọc/ghi kho (7 bộ x 60 thứ tự).
# Đòi hỏi như adv-11: "Đã chốt" của mỗi vendor đúng bằng "bảng có khoản"; mỗi hạng mục tối đa một khoản vendor và một "Đã chốt"; khoản tự thêm còn. Xem eval/T-357/lib/adv-back5.mjs (--md5: etag theo nội dung như R2).
# Chạy: bash <file> (đặt TOHONG_BACK_REPO nếu repo không ở /home/user/tohong-back). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv-back5.mjs" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --seeds 60
