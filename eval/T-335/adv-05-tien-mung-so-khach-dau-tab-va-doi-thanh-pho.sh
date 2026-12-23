#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate 23/12/2026). Tiền mừng: bảng ngân sách 300 khách, hồ sơ 200 → dùng đúng số ở đầu tab (ADR-211); đổi thành phố TP.HCM → Đà Nẵng rồi tải lại thì +150 → +75.
# Spec: products/T-316-sua-ngan-sach-uat3.md v2. Đo bằng eval/T-335/_adv.cjs --only 5 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả, không mạng).
# Kết quả 23/12 trên front 0c409a9 (#112) + back 4db308a: PASS
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 5 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
