#!/usr/bin/env bash
# T-330 tầng 3 (adversary). Máy chủ chậm 3,5 giây: lưu số khách rồi về Trang chủ ngay, lưu xong thì ô Khách mời ở Trang chủ phải ghi số mới không cần tải lại (H6).
# Spec: products/T-319-ngay-cuoi-va-so-khach.md. Đo bằng eval/T-330/_adv.cjs --only 4 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 4 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
