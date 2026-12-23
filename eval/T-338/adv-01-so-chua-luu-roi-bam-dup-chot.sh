#!/usr/bin/env bash
# T-338 tầng 3 (adversary). ADR-217 điểm 2: số sửa tay chưa lưu (mọi ghi lỗi) rồi bấm đúp Chốt B: khung không Đóng, không 'Chưa chốt được'; Thử lại chỉ lưu số, A 18tr giữ.
# Spec: products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2 (ADR-217). Đo bằng eval/T-338/_adv.cjs --only 1 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả).
# Kết quả 23/12 trên front ae6b2ce (#113): PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 1 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
