#!/usr/bin/env bash
# Bất biến planner/front/guests (ADR-028, ADR-225): rút từ eval/T-323/adv-09.sh sau merge tohong-front#105 (271a376), xanh trên main.
# T-323 eval đối kháng (tầng 3), adversary 2026-12-24, merge 972d41d (T-318 x T-319 H5). Dòng báo lỗi muộn của T-318 còn sau khi chat AI làm danh sách tải lại (T-318 H5: chỉ mất khi Đóng báo / mở hộp sửa / tải lại trang) và sau khi lưu số khách dự kiến thành công; dòng sức chứa ghi số mới. Chống lùi: không dựng lại màn Khách mời bằng key khi refreshKeys.guests đổi.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t323_merge.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 2
