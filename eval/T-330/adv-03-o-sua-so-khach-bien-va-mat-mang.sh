#!/usr/bin/env bash
# T-330 tầng 3 (adversary). Ô sửa số khách: chữ số toàn khổ, 1e3, 0x10, +5, '1 000', 00, tab bị từ chối; '  350  ', 0420, 2000, 1 lưu đúng; mất mạng báo lỗi rồi lưu lại được (Định nghĩa, H5).
# Spec: products/T-319-ngay-cuoi-va-so-khach.md. Đo bằng eval/T-330/_adv.cjs --only 3 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 3 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
