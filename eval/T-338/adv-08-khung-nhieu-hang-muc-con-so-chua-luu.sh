#!/usr/bin/env bash
# T-338 tầng 3 (adversary). Như adv-07 khi còn số sửa tay chưa lưu (khung không có Đóng, không có lối thoát).
# Spec: products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2 (ADR-217). Đo bằng eval/T-338/_adv.cjs --only 8 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả).
# Kết quả 23/12 trên front ae6b2ce (#113): PASS (khung không có Đóng nên ít dòng hơn; sát ngưỡng, xem adv-07).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 8 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
