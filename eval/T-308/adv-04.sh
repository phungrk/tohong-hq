#!/usr/bin/env bash
# T-308 eval đối kháng (adversary) · case 4: tĩnh: không bảng tỷ lệ riêng ở front, thành phần bảo vệ còn, không file tạm __*
# Chạy từ gốc tohong-hq; repo: TOHONG_FRONT_REPO / TOHONG_BACK_REPO (mặc định checkout main).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --case 4
