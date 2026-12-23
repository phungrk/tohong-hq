#!/usr/bin/env bash
# T-337 tầng 3 (adversary). Mạng tốt: A chốt (18tr sửa tay) → chốt B → huỷ B. Mục con tự nhập 3tr, khoản dự kiến 4tr, khoản Tiệm Mai (hạng mục khác) còn nguyên; tải lại màn khớp máy chủ.
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (H2 "Chỉ khoản vendor đó mất"). Đo bằng eval/T-337/_adv.cjs --only 1 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 23/12 trên front 9c27bf3 (#111): PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 1 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
