#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22. Lưu treo, Back, chat AI thêm khách làm màn Khách mời tải lại; bản đọc danh sách lấy trước khi máy chủ ghi nhưng về sau khi lưu thành công không được đè lên số đã lưu (H3, INV-A). Hai thứ tự về.
# Chạy: bash eval/T-323/adv-02.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 2
