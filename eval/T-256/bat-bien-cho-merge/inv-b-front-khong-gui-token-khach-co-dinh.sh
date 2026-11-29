#!/usr/bin/env bash
# Nguồn: T-256 (spec products/T-256-guest-fallback.md, mục "Bất biến đề xuất" 2). Chờ merge PR T-256 (ADR-028): Chief đưa vào eval/invariants/planner/front/auth/ và đặt số sau Spec Gate.
# Front không bao giờ gửi token khách cố định: localStorage hỏng thì mỗi phiên trang một token v4 riêng.
# Chạy: bash <file>   (đặt TOHONG_BACK_REPO / TOHONG_FRONT_REPO nếu repo không nằm ở /home/user/...)
set -u
HQ="$(cd "$(dirname "$0")/../../.." && pwd)"
exec node "$HQ/eval/T-256/front_check.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1
