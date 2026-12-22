#!/usr/bin/env bash
# T-331 tầng 3 (adversary). Một yêu cầu ghi treo 6 giây rồi đứt mạng: huỷ chốt A được trả lại kèm câu báo; huỷ chốt M (hạng mục khác, bấm lúc đang treo) cập nhật ngay và vẫn được lưu (H3, H4).
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Đo bằng eval/T-331/_adv.cjs --only 3 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 22/12 trên front 5790282: PASS.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 3 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
