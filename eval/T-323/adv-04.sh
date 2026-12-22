#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22. Bấm/chạm 'Xoá' hai lần nhanh + Enter lúc máy chủ chậm: đúng một lệnh xoá, dòng mất, tổng giảm đúng.
# Chạy: bash eval/T-323/adv-04.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 4
