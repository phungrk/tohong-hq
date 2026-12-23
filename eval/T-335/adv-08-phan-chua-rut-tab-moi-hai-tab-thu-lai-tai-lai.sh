#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate lần 2, 23/12/2026). Spec products/T-316-sua-ngan-sach-uat3.md v3 H4 ("phần chưa rút được" N đi cùng số đang hiện; tab mới không mất N), INV-B.
# Gốc: Tuần trăng mật 0, Dự phòng 18, tổng 300. Mỗi ca lên rồi về 0 phải ra Dự phòng 18, tổng 300:
#   a) lên 150 ở tab A, đóng, tab mới về 0; b) hai tab cùng mở, A lên 10, B (thấy bản cũ) lên 150 rồi về 0;
#   c) 100 lưu được, 150 lưu lỗi, "Thử lại" lưu được, tải lại, về 0; d) tải lại khi máy chủ đã nhận 150 mà trang chưa có trả lời; e) tải lại khi lần gửi 150 chưa tới máy chủ.
# Đo bằng eval/T-335/_adv2.cjs --only 8. Kết quả 23/12 trên front f795125 (#112) + back 4db308a: PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv2.cjs" --only 8 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
