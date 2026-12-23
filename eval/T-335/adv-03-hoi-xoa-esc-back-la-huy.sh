#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate 23/12/2026). Hộp hỏi xoá: Esc và Back đóng hộp, hạng mục còn, ở lại màn; Back lần hai về danh sách; Xác nhận xoá rồi Back không mở lại màn đã xoá.
# Spec: products/T-316-sua-ngan-sach-uat3.md v2. Đo bằng eval/T-335/_adv.cjs --only 3 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả, không mạng).
# Kết quả 23/12 trên front 0c409a9 (#112) + back 4db308a: PASS
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 3 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
