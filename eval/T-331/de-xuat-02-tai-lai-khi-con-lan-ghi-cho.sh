#!/usr/bin/env bash
# T-331 tầng 3 (adversary). ĐỀ XUẤT, chưa là eval của việc. Tải lại trang khi huỷ chốt A còn chờ và chốt B xếp sau: mong đợi thẻ và khoản vendor khớp máy chủ sau tải lại.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Đo bằng eval/T-331/_adv.cjs --only 2 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 22/12: FAIL trên cả front 5790282 và main 1f55f37 (thẻ chốt B từ bản trên máy, máy chủ còn khoản A). Spec T-317 không phủ (H3 chỉ nói sau khi máy chủ xong).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 2 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
