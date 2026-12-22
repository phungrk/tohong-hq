#!/usr/bin/env bash
# T-330 tầng 3 (adversary). Hồ sơ chưa có ngày: member/viewer bấm 'Chọn ngày' không mở lịch, owner mở được; viewer không có nút sửa số khách (H3, H5).
# Spec: products/T-319-ngay-cuoi-va-so-khach.md. Đo bằng eval/T-330/_adv.cjs --only 2 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 2 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
