#!/usr/bin/env bash
# Nguồn: T-336 (spec products/T-336-tai-lai-khi-con-lan-luu-cho.md v1, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-24, spec-critic; review reviews/T-336-spec-critic.md).
# INV (planner/front/budget) · Rời trang (tải lại) khi còn lần bấm vendor (chốt, đổi, huỷ chốt, bỏ vendor đang chốt) chưa có trả lời của máy chủ: ở lần mở lại,
#   thẻ/chi tiết vendor, khoản vendor ở Mục con và "Đã chốt vendor" của tab khớp bản máy chủ đang lưu (lần máy chủ đã lưu là thành công; lần chưa lưu coi như lỗi đứt mạng, áp luật T-334).
#   Lần chưa lưu được báo ("Chưa lưu được dự toán" + "Thử lại"; là chốt thì có "Chưa chốt được <tên>"), mở lại từ hạng mục hay từ tab đều vậy, nhiều lần bấm liền và hai hạng mục cùng dở cũng vậy.
#   Mở lại không tự ghi ngân sách. Máy chủ đã lưu hết thì không có câu báo.
# Cố ý không khoá: dữ liệu đã lệch từ trước (H5, câu hỏi mở cho Capu), máy chủ lưu muộn (H3), số mục con gõ dở (H4), hộp hỏi khi rời trang (INV-B).
# Vùng đích: planner/front/budget. Cùng họ inv-026 (chốt lỗi màn khớp máy chủ), inv-003 (mở màn không tự ghi).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main e0d0c63 + back 9c7a566 (spec-critic chạy 2026-12-24: --only 2 đỏ, --only 5 đỏ, --only 3 xanh). Sau khi PR T-336 merge và file này xanh
#   trên main, Chief of Staff đưa file này cùng lib/t336/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t336/check.cjs --only 2, 3, 5 (bản chụp cố định của eval/T-336/check.cjs v1; vite dev front + Chromium + code thật của back với R2 giả; không mạng; không đọc mã nguồn).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo. Mã 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
node "$HERE/lib/t336/check.cjs" --repo "$FRONT" --back "$BACK" --only 2 || exit $?
node "$HERE/lib/t336/check.cjs" --repo "$FRONT" --back "$BACK" --only 3 || exit $?
exec node "$HERE/lib/t336/check.cjs" --repo "$FRONT" --back "$BACK" --only 5
