#!/usr/bin/env bash
# Lối vào của adv-07-mo-lai-co-cau-bao-khong-hoi.cjs (T-342, adversary, tầng 3). Chạy từ gốc tohong-hq; front/back theo TOHONG_FRONT_REPO / TOHONG_BACK_REPO.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv-07-mo-lai-co-cau-bao-khong-hoi.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}"
