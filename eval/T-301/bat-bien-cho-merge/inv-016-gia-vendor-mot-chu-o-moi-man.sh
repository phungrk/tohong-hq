#!/usr/bin/env bash
# Nguồn: T-301 (spec products/T-301-gia-vendor-nhat-quan.md v2, điều 1, INV-F; qua Spec Gate 2026-12-19, spec-critic; D1 handoffs/T-301-D1.md).
# INV-016 (planner/front/budget) · Một vendor chỉ có MỘT chữ giá ("5tr–16,2tr", "4tr", "Từ 3tr", "Đến 7tr", "Chưa có giá"; nhà hàng thêm "/bàn" ở cuối)
#   ở mọi màn cặp đôi thấy: danh sách chat, thẻ chọn so sánh, bảng so sánh, câu "Nếu ưu tiên tiết kiệm", chi tiết chat, hàng "Vendor đã lưu"
#   và sheet vendor đã lưu ở Ngân sách; kể cả vendor thiếu một hoặc hai đầu giá (không "0tr–7tr", không "Chưa có giá" khi còn một đầu).
#   Số trong dòng phép so ngân sách của chi tiết là một đầu của khoảng. Không khoá hàm hay trường; chỉ chữ nhìn thấy.
# Vùng đích: planner/front/budget. Dữ liệu = pool THẬT của back (chụp ảnh, nhà hàng) + ghi đè giá ở lời trả /api/vendors/* cho ca thiếu giá.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 (thẻ chọn/bảng so sánh/hàng đã lưu/sheet chỉ ghi đầu thấp; "Chưa có giá" cho vendor "Đến 7tr").
#   Sau khi PR T-301 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t301/ vào eval/invariants/planner/front/budget/.
# Đo bằng lib/t301/check.cjs --only 1 và --only 3 (bản chụp cố định của eval/T-301/check.cjs v2; không sửa cho khớp code).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
node "$HERE/lib/t301/check.cjs" --repo "$FRONT" --back "$BACK" --only 1 || exit $?
exec node "$HERE/lib/t301/check.cjs" --repo "$FRONT" --back "$BACK" --only 3
