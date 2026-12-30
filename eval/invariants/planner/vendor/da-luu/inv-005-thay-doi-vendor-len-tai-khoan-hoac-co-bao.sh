#!/usr/bin/env bash
# Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
# Nguồn: T-355 (products/T-355-vendor-da-luu-theo-tai-khoan.md v3, bất biến đề xuất 1, H5; qua Spec Gate 2026-12-28 vòng 3, spec-critic; review reviews/T-355-spec-critic.md).
# INV (planner/vendor/da-luu) · Người đã đăng nhập: mỗi thay đổi vendor đã lưu (lưu, bỏ, ghi chú, chốt, huỷ chốt) hoặc đã lên tài khoản, hoặc người dùng thấy câu báo role=alert "Chưa đưa được thay đổi vendor lên tài khoản…" có nút "Thử lại", không ẩn được, còn qua tải lại; thay đổi giữ trên máy và gửi lại đúng thứ tự. Lỗi 500, mất mạng, treo đều vậy.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 5f6d548 + back m333 99ffd7b (gate T-355 do spec-critic chạy 2026-12-28), xanh trên bản dựng thử v3 của product.
#   Sau khi PR T-355 (back rồi front) merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t355/ vào eval/invariants/planner/vendor/da-luu/
#   và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t355/check.cjs --only 4 (bản chụp cố định của eval/T-355/check.cjs v3; vite dev front + clerk-js thật với Clerk giả + code thật của back, hai bản sao, R2 giả; không mạng; không đọc mã nguồn).
#   Thời gian đo trên bản thử v3: ~275 giây (gate cắt ở 600 giây mỗi file).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo. Mã 2 = không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t355/check.cjs" --repo "$FRONT" --back "$BACK" --only 4
