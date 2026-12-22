#!/usr/bin/env bash
# Nguồn: T-315 (spec products/T-315-man-goi-khong-che-lich-su.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-22, spec-critic). Vùng đề xuất: planner/front/auth.
# Bất biến: Chữ chat của người dùng giữ trên máy chỉ nằm ở localStorage/sessionStorage dưới khoá th_ (không phải khoá thiết bị, không IndexedDB/cookie), không gửi đi đâu khi chưa bấm gửi; đăng xuất kiểu nào (cùng tab spa/clerk5, tab khác, phiên hết hạn, kể cả lời từ chối về muộn) hoặc khách đăng nhập (gộp được hay lỗi, tại chỗ hay qua tải lại) thì chữ đó biến khỏi trình duyệt, màn hình và mạng, không cần tải lại.
# Đo bằng lib/t315_inv.cjs (bản chụp cố định của eval/T-315/check.cjs v2) --only 3 7 8.
# GÁC THEO ADR-028: đỏ trên tohong-front main 1f55f37 (chưa có nút "Đóng màn gói"/"Gửi lại"). Chief of Staff đưa vào eval/invariants/planner/front/auth/ (kèm lib/) và đặt số khi PR của T-315 merge và file này xanh trên main.
# Chạy: bash <file này>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 3 7 8; do node "$HERE/lib/t315_inv.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
