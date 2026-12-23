#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate 23/12/2026). Hồ sơ có thành phố "HCMC" / "HN" (giá trị chat update_profile ghi, tohong-back lib/actionExecutor.js; back coi là TP.HCM / Hà Nội ở lib/vendorMatcher.js normaliseCity). 200 khách, 300tr: mong "+150tr → thực ~150tr" (ADR-214: 1tr/khách ở TP.HCM, Hà Nội).
# Spec: products/T-316-sua-ngan-sach-uat3.md v2. Đo bằng eval/T-335/_adv.cjs --only 1 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả, không mạng).
# Kết quả 23/12 trên front 0c409a9 (#112) + back 4db308a: FAIL (thấy +75tr → ~225tr). Lỗi của spec: danh sách H5 thiếu cách viết mà chính sản phẩm ghi.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 1 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
