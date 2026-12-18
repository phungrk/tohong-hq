#!/usr/bin/env bash
# T-308 eval đối kháng (adversary) · case 1: đổi tổng sau khi đã lưu: Ban đầu/Reset theo tổng hiện hành
# Chạy từ gốc tohong-hq; repo: TOHONG_FRONT_REPO / TOHONG_BACK_REPO (mặc định checkout main).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --case 1
