#!/usr/bin/env bash
# T-330 tầng 3 (adversary). Biên nửa đêm giờ VN (23:59:30 ngày 15/12 và 00:00:30 ngày 16/12) trên máy ở LA và Kiritimati: lịch hai nơi, cảnh báo Trang chủ (H1, H3, Định nghĩa 'Hôm nay').
# Spec: products/T-319-ngay-cuoi-va-so-khach.md. Đo bằng eval/T-330/_adv.cjs --only 1 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 1 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
