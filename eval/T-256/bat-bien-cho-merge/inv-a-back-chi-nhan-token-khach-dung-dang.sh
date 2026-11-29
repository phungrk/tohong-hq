#!/usr/bin/env bash
# Nguồn: T-256 (spec products/T-256-guest-fallback.md, mục "Bất biến đề xuất" 1). Chờ merge PR T-256 (ADR-028): Chief đưa vào eval/invariants/planner/front/auth/ và đặt số sau Spec Gate.
# Back chỉ nhận danh tính khách dạng guest_<uuid v4>: token guest_* sai dạng -> 401 (admin giữ 403), không ghi kho.
# Chạy: bash <file>   (đặt TOHONG_BACK_REPO / TOHONG_FRONT_REPO nếu repo không nằm ở /home/user/...)
set -u
HQ="$(cd "$(dirname "$0")/../../.." && pwd)"
exec node "$HQ/eval/T-256/back_check.mjs" --repo "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 1
