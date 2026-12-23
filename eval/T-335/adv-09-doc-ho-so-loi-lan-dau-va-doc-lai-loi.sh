#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate lần 2, 23/12/2026). Spec products/T-316-sua-ngan-sach-uat3.md v3 H5 (chưa đọc được hồ sơ / đọc lại lỗi), INV-C.
# a) đọc hồ sơ lỗi lần đầu: không có dòng Tiền mừng; b) lần đọc sau (do Huỷ chốt/Chốt vendor) thành công: dòng hiện +150tr;
# c) đọc lại lỗi khi vẫn ở tab Ngân sách: giữ dòng; d) rời tab rồi quay lại cùng lần mở trang: giữ dòng; e) tải lại mà đọc lỗi: không có dòng.
# Đo bằng eval/T-335/_adv2.cjs --only 9 (đã thử đột biến "đọc lỗi thì xoá thành phố": eval đỏ ở c, d). Kết quả 23/12 trên front f795125 (#112) + back 4db308a: PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv2.cjs" --only 9 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
