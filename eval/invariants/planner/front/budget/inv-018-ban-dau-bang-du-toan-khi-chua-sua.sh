#!/usr/bin/env bash
# Nguồn: T-303 (spec products/T-303-ngan-sach-ban-dau-theo-ty-le-template.md v1, điều 2-3, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-18, spec-critic).
# INV-018 (planner/front/budget) · Cặp đôi mới (vừa qua onboarding, chưa từng lưu bảng dự toán), khách hay đã đăng nhập, ở mọi tổng T (menu 200/300/500/700/1000 và
#   tổng lẻ như 333): mỗi hạng mục trong 11 hạng mục mẫu có "Ban đầu" = Dự toán, không chữ ±Ytr trên thanh, nút Reset tắt. Sửa một hạng mục (Tiệc cưới +10):
#   "Ban đầu" giữ số phân bổ mẫu, hiện "+10tr", Reset bật; bấm Reset thì về số phân bổ mẫu, server lưu, Reset tắt.
#   Phân bổ mẫu = tỷ lệ template (48/11/10/8/7/5/2/2/1/0/6) x T, phần dư lớn nhất, tổng đúng T. Đổi tỷ lệ template thì bất biến này phải sửa qua Chief of Staff + decisions/.
#   Chỉ đo chữ trên màn chi tiết hạng mục và GET /budget; không khoá cách cài (bảng tỷ lệ ở đâu, ai tính).
# Vùng đích: planner/front/budget. Thay bản nháp inv-016 của product (trùng số với inv-016 của T-301; bể đang tới inv-013, chờ merge 014-015 T-295, 016-017 T-301).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 + tohong-back main 74e7a2e ("Ban đầu 16tr" so với Dự toán 20tr, Reset bật). Sau khi PR T-303 (front + back)
#   merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t303/ vào eval/invariants/planner/front/budget/ (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t303/check.cjs --only 2 (khách) và --only 3 (đã đăng nhập; gồm cả INV-019). Cần npm ci trong repo front và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
node "$HERE/lib/t303/check.cjs" --repo "$FRONT" --back "$BACK" --only 2; a=$?
node "$HERE/lib/t303/check.cjs" --repo "$FRONT" --back "$BACK" --only 3; b=$?
[ $a -eq 0 ] && [ $b -eq 0 ] && exit 0
[ $a -eq 2 ] || [ $b -eq 2 ] && exit 2
exit 1
