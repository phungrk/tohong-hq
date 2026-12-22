#!/usr/bin/env bash
# Nguồn: T-319 (spec products/T-319-ngay-cuoi-va-so-khach.md v3, H6, "Bất biến đề xuất" INV-C; qua Spec Gate 2026-12-22, spec-critic, lần 3).
# Bất biến (planner/front): số khách dự kiến người dùng vừa lưu được mọi màn dùng ngay (ô Khách mời ở Trang chủ, tab Ngân sách kể cả đã mở từ trước, bảng ngân sách trên server)
#   và không bị màn nào ghi đè bằng số cũ (sửa ngân sách sau đó, tải lại app); sửa số khách không đổi tổng ngân sách hay Dự toán hạng mục.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (chưa có chỗ sửa số khách). Sau khi PR T-319 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t319/ vào eval/invariants/planner/front/, đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t319/check.cjs --only 7 (bản chụp cố định của eval/T-319/check.cjs + eval/T-285/lib.cjs). Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t319/check.cjs" --repo "$FRONT" --back "$BACK" --only 7
