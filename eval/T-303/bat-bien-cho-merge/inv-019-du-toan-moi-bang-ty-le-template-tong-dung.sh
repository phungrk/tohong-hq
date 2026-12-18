#!/usr/bin/env bash
# Nguồn: T-303 (spec products/T-303-ngan-sach-ban-dau-theo-ty-le-template.md v1, điều 1 và 4, "Bất biến đề xuất" INV-B; qua Spec Gate 2026-12-18, spec-critic).
# INV-019 (planner/front/budget) · Cặp đôi mới (vừa qua onboarding, chưa từng lưu bảng dự toán): dự toán từng hạng mục (GET /budget và Dự toán ở màn chi tiết hạng mục)
#   = phân bổ mẫu của tổng T: phần nguyên của T x tỷ lệ template / 100, phần còn thiếu chia từng 1tr theo phần lẻ giảm dần (bằng nhau thì hạng mục đứng trước);
#   tổng các hạng mục đúng bằng T; số khách không là đầu vào (cùng T, khác số khách thì cùng kết quả). Mọi mức menu và tổng lẻ (333, 350).
#   Tỷ lệ template 48/11/10/8/7/5/2/2/1/0/6 (venue..reserve); đổi tỷ lệ thì bất biến này phải sửa qua Chief of Staff + decisions/. Không khoá cách cài.
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-back main 74e7a2e chỉ ở tổng lẻ (333: ceremony 37 so với 36, reserve 19 so với 20; 350: decor, stationery, reserve);
#   mức menu đã xanh. Sau khi PR T-303 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t303/ vào eval/invariants/planner/front/budget/.
# Đo bằng lib/t303/check.cjs --only 1 (khách). Cần npm ci trong repo front và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t303/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
