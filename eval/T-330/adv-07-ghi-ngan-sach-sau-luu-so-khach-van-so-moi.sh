#!/usr/bin/env bash
# T-330 tầng 3 (adversary, v2). Sau khi lưu số khách 420, hai lần ghi ngân sách (Dự toán) rồi tải lại: bảng ngân sách, sức chứa, Trang chủ, tab Ngân sách vẫn 420 (H6, INV-C; lần ghi ngân sách không còn mang số khách).
# Spec: products/T-319-ngay-cuoi-va-so-khach.md. Đo bằng eval/T-330/_adv.cjs --only 7 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 7 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
