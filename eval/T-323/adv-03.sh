#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22. Ô Số người dán ' 5', '5 ', '５', 'abc', '1e3', '0', '1000', '+3', '0x5' bị chặn kèm câu báo, không gửi; dán 43 ký tự có dấu vào Vai trò còn đúng 40, lưu đúng.
# Chạy: bash eval/T-323/adv-03.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 3
