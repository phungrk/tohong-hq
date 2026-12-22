#!/usr/bin/env bash
# Nguồn: T-315 (spec products/T-315-man-goi-khong-che-lich-su.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-22, spec-critic). Vùng đề xuất: planner/front/paywall.
# Bất biến: Số yêu cầu chat gửi đi không vượt số lần người dùng tự bấm gửi hoặc 'Gửi lại' (chạm đúp tính một, nút khoá khi đang chờ hoặc khi câu trả lời khác đang chạy); đóng màn gói, đọc, mở lại, tải lại, được thêm lượt không tự gửi chat; số lần gia hạn thử không vượt số lần bấm 'Thử thêm'.
# Đo bằng lib/t315_inv.cjs (bản chụp cố định của eval/T-315/check.cjs v2) --only 5 6.
# Trong bể (ADR-028, ADR-213): rút từ T-315, xanh trên main 81a0042 sau merge tohong-front#109.
# Chạy: bash <file này>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 5 6; do node "$HERE/lib/t315_inv.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
