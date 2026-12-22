#!/usr/bin/env bash
# T-331 tầng 3 (adversary). ĐỀ XUẤT, chưa là eval của việc (không tên adv- để gate không chạy). Huỷ chốt A lỗi trong lúc "Chốt" B đang chờ, rồi B cũng lỗi: mong đợi theo INV-C là màn (thẻ, Mục con) khớp máy chủ và có câu báo.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Đo bằng eval/T-331/_adv.cjs --only 1 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 22/12: FAIL trên cả front 5790282 và main 1f55f37 (thẻ chốt B, máy chủ và Mục con còn khoản A, không câu báo). Spec T-317 cho phép theo "Không đổi cách báo lỗi khi Chốt".
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 1 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
