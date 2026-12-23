#!/usr/bin/env bash
# T-338 tầng 3 (adversary). H4 'Thao tác ở hạng mục khác vẫn lưu bình thường … khung còn': 3 hạng mục chốt lỗi (tên dài, 320x568), mạng tốt lại; ở hạng mục thứ tư nút Chốt phải bấm được khi khung còn, lưu được, khung giữ 3 dòng cũ.
# Spec: products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2 (ADR-217). Đo bằng eval/T-338/_adv.cjs --only 7 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả).
# Kết quả 23/12 trên front ae6b2ce (#113): FAIL (nút Chốt bị khung báo lỗi che; khung cao 228px trên phần đầu dính, hạng mục ngắn không cuộn ra khỏi khung được).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 7 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
