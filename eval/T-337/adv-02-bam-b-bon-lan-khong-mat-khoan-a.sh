#!/usr/bin/env bash
# T-337 tầng 3 (adversary). Bấm thẻ B bốn lần (chốt/huỷ/chốt/huỷ) khi lần ghi đầu còn chờ; máy chủ từ chối mọi lần ghi có B. Máy chủ còn A 18tr, không có B; Mục con sau tải lại còn A. Không đo thẻ (xem de-xuat-06).
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (H3, inv-005). Đo bằng eval/T-337/_adv.cjs --only 2 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 23/12 trên front 9c27bf3 (#111): PASS; trên #111 cũ 5790282: FAIL (mất A).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 2 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
