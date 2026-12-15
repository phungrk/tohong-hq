#!/usr/bin/env bash
# Nguồn: T-285 (spec products/T-285-trang-chu-ke-hoach-menu-dung-du-lieu.md v2, "Bất biến đề xuất" INV-B; qua Spec Gate 2026-12-16, spec-critic).
# Bất biến: khối cặp đôi ở menu trái chỉ hiện tên, ngày cưới, chữ viết tắt lấy từ hồ sơ; hồ sơ thiếu hoặc đang tải thì hiện chữ thay thế ("Cô dâu & Chú rể", "Chưa chọn ngày cưới", "&"), không bao giờ hiện cặp đôi hay ngày ghi cứng.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 62d0bad / tohong-back main 24d91fe. Sau khi PR T-285 (front và back) merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t285/ vào eval/invariants/planner/front/home/ (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t285/check.cjs --only 1 (bản chụp cố định của eval/T-285/check.cjs + lib.cjs). Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t285/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
