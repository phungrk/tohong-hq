#!/usr/bin/env bash
# T-337 tầng 3 (adversary). ĐỀ XUẤT cho T-334/T-338, chưa là eval của việc (không tên adv- để gate không chạy). Như adv-02, đòi thêm thẻ "đã chốt" khớp máy chủ (A).
# Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (T-317 không hứa: "Không làm" về Chốt lỗi; thuộc T-334 v2 H2). Đo bằng eval/T-337/_adv.cjs --only 6 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Kết quả 23/12 trên front 9c27bf3 (#111): FAIL (thẻ không ai chốt; máy chủ và Mục con còn A 18tr).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 6 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
