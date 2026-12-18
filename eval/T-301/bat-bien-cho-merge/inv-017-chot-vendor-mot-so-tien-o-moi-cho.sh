#!/usr/bin/env bash
# Nguồn: T-301 (spec products/T-301-gia-vendor-nhat-quan.md v1, điều 2-3, "Bất biến đề xuất" INV-G; đề xuất của product, chờ spec-critic rút khi spec qua Spec Gate).
# Bất biến: vendor (không phải nhà hàng) đã chốt có MỘT số tiền: số lưu `amt` của khoản vendor trong GET /budget = số trong ô Mục con = số ở dòng hạng mục của tab Ngân sách
#   = số trong "Còn dư/Vượt" của hàng vendor và dòng "Dự toán" của sheet; "Đã chốt" = tổng các số đó; còn nguyên sau tải lại; huỷ chốt thì khoản và số mất.
#   Số = trung điểm khoảng giá làm tròn 1 chữ số lẻ (nửa đúng lên); thiếu một đầu thì lấy đầu còn lại; thiếu cả hai thì 0 và không chữ số nào được in ở dòng hạng mục.
# Vùng đích: planner/front/budget (mở rộng INV-001 T-045, vốn đo khoản vendor nhà hàng và vendor một giá; không sửa INV-001).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 (dòng hạng mục 5tr so với 10,6tr; Còn dư 25tr so với 19,4tr; làm tròn: 3.25).
#   Sau khi PR T-301 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t301/ vào eval/invariants/planner/front/budget/ (đổi số nếu trùng).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t301/check.cjs" --repo "$FRONT" --back "$BACK" --only 2
