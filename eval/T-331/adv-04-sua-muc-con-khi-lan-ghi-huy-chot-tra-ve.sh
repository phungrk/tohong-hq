#!/usr/bin/env bash
# T-331 tầng 3 (adversary). Vừa sửa số mục con (3 → 31, còn trong 800ms gộp) thì lần ghi huỷ chốt trả về: ô không bị đè, máy chủ lưu 31 và khoản đã huỷ không sống lại (H3, inv-017).
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Đo bằng eval/T-331/_adv.cjs --only 4 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 22/12 trên front 5790282: PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 4 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
