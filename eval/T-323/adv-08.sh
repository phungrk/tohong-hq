#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-24, merge 972d41d (T-318 x T-319 H5). Ô "Số khách dự kiến" đang mở (35), chat AI thêm khách làm danh sách tải lại lúc chat còn mở, gõ "0" + Enter: tiêu điểm phải ở lại chat, ô số khách sau lớp chat không nhận phím, không có lệnh lưu số khách nào (không lưu nhầm 350); khách mới hiện; rời tab thì ô đóng, dòng vẫn 200.
# Chạy: bash eval/T-323/adv-08.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv_merge.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 1
