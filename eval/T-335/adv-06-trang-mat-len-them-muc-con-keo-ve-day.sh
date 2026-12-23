#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate 23/12/2026). Tuần trăng mật 0 → 150, thêm mục con 10, kéo về đáy (dừng ở 10): Dự phòng 8, tổng 300 (H2 sàn + H4 N).
# Spec: products/T-316-sua-ngan-sach-uat3.md v2. Đo bằng eval/T-335/_adv.cjs --only 6 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả, không mạng).
# Kết quả 23/12 trên front 0c409a9 (#112) + back 4db308a: PASS
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 6 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
