#!/usr/bin/env bash
# Nguồn: T-336 (spec products/T-336-tai-lai-khi-con-lan-luu-cho.md v1, H1, "Bất biến đề xuất" INV-B; qua Spec Gate 2026-12-24, spec-critic; review reviews/T-336-spec-critic.md).
# INV (planner/front/budget) · Trên trình duyệt có hộp hỏi rời trang (đo bằng Chromium): còn lần bấm vendor chưa có trả lời, số sửa ở màn Ngân sách chưa lưu xong
#   (kể cả đang chờ gộp hay đang gửi), hoặc số lưu lỗi còn trên màn thì tải lại trang bị trình duyệt hỏi; chọn ở lại thì trang không tải lại và việc lưu chạy tiếp tới khi máy chủ có.
#   Không còn gì chưa lưu (mới mở, đã lưu xong, hoặc "Chốt" đã lỗi và màn đã về bản đã lưu) thì không hỏi.
# Cố ý không khoá: Safari iPhone / hệ điều hành tắt trang (không có hộp hỏi), chữ trong hộp, lần lưu ngoài màn Ngân sách.
# Vùng đích: planner/front/budget. Cùng chạy được với planner/front/navigation inv-003 (Back ở gốc không có hộp "rời trang?" khi không có gì chưa lưu).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main e0d0c63 + back 9c7a566 (spec-critic chạy 2026-12-24: 4 ca phải hỏi đều không hỏi; 2 ca không được hỏi đều đúng). Sau khi PR T-336 merge và
#   file này xanh trên main, Chief of Staff đưa file này cùng lib/t336/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t336/check.cjs --only 1 (bản chụp cố định của eval/T-336/check.cjs v1; không mạng; không đọc mã nguồn).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo. Mã 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t336/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
