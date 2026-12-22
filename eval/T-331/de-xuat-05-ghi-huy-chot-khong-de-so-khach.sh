#!/usr/bin/env bash
# T-331 tầng 3 (adversary). ĐỀ XUẤT cho T-330/T-319, không thuộc T-317. Số khách đổi ở nơi khác (420) khi lần ghi huỷ chốt đã đọc máy chủ nhưng chưa ghi: lần ghi không đưa số khách về 200.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Đo bằng eval/T-331/_adv.cjs --only 5 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 22/12: FAIL trên cả front 5790282 và main 1f55f37. front#110 (T-330) bỏ guests khỏi mọi lần PUT ở api.js, sẽ phủ cả hàng ghi mới.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 5 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
