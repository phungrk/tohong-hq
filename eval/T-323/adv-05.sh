#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22. Mạng chậm rồi đổi tab: lưu xong lúc ở Trang chủ thì quay lại thấy đúng; xoá lỗi mạng lúc ở Ngân sách thì quay lại có câu báo, dòng còn, một lệnh xoá.
# Chạy: bash eval/T-323/adv-05.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 5
