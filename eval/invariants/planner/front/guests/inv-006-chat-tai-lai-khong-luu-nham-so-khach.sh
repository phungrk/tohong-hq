#!/usr/bin/env bash
# Bất biến planner/front/guests (ADR-028, ADR-225): rút từ eval/T-323/adv-08.sh sau merge tohong-front#105 (271a376), xanh trên main.
# T-323 eval đối kháng (tầng 3), adversary 2026-12-24, merge 972d41d (T-318 x T-319 H5). Ô "Số khách dự kiến" đang mở (35), chat AI thêm khách làm danh sách tải lại lúc chat còn mở, gõ "0" + Enter: tiêu điểm phải ở lại chat, ô số khách sau lớp chat không nhận phím, không có lệnh lưu số khách nào (không lưu nhầm 350); khách mới hiện; rời tab thì ô đóng, dòng vẫn 200.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t323_merge.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 1
