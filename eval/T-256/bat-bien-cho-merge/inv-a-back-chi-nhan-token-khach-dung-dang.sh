#!/usr/bin/env bash
# Nguồn: T-256 (spec products/T-256-guest-fallback.md, mục "Bất biến đề xuất" 1). Chờ merge PR T-256 (ADR-028): Spec Gate đã qua (spec-critic, v3); Chief đưa vào eval/invariants/planner/front/auth/ và đặt số khi PR T-256 merge.
# Back chỉ nhận danh tính khách dạng guest_<uuid v4>: token guest_* sai dạng -> 401 (admin giữ 403), không ghi kho.
# Chạy: bash <file>   (đặt TOHONG_BACK_REPO / TOHONG_FRONT_REPO nếu repo không nằm ở /home/user/...)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done  # tìm gốc tohong-hq, chạy đúng cả ở đây lẫn sau khi chép vào eval/invariants/planner/front/auth/
exec node "$HQ/eval/T-256/back_check.mjs" --repo "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 1
