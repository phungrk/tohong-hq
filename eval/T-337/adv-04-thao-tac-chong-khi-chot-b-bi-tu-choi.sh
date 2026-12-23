#!/usr/bin/env bash
# T-337 tầng 3 (adversary). Chốt B, huỷ B, sửa mục con 3→31, huỷ M (hạng mục khác), tất cả khi lần đầu còn chờ; máy chủ từ chối ghi có B. Máy chủ: A 18tr, mục con 31tr, không B, M đã huỷ.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (H3, inv-005, inv-017). Đo bằng eval/T-337/_adv.cjs --only 4 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 23/12 trên front 9c27bf3 (#111): PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 4 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
