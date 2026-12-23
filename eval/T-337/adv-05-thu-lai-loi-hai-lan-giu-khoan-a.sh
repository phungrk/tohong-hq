#!/usr/bin/env bash
# T-337 tầng 3 (adversary). Chốt B, huỷ B, mọi ghi lỗi; "Thử lại" lỗi lần nữa; mạng tốt, "Thử lại": máy chủ A 18tr, thẻ khớp máy chủ, câu báo tắt.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (H4, inv-005). Đo bằng eval/T-337/_adv.cjs --only 5 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 23/12 trên front 9c27bf3 (#111): PASS; trên #111 cũ 5790282: FAIL (mất A).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 5 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
