#!/usr/bin/env bash
# Eval đối kháng T-289 (adversary): --check 3. Mô tả ca ở đầu eval/T-289/adv_t289.cjs.
# Chạy: bash eval/T-289/adv-03.sh   (repo front = $TOHONG_FRONT_REPO, hoặc /home/user/tohong-front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv_t289.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --check 3
