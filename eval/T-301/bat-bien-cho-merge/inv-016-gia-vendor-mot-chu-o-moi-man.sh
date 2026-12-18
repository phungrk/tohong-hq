#!/usr/bin/env bash
# Nguồn: T-301 (spec products/T-301-gia-vendor-nhat-quan.md v1, điều 1, "Bất biến đề xuất" INV-F; đề xuất của product, chờ spec-critic rút khi spec qua Spec Gate).
# Bất biến: một vendor chỉ có MỘT chữ giá (khoảng "5tr–16,2tr", một giá "4tr", "Từ 3tr", "Đến 7tr", "Chưa có giá"; nhà hàng thêm "/bàn") ở mọi màn cặp đôi thấy:
#   danh sách chat, thẻ chọn so sánh, bảng so sánh, câu "Nếu ưu tiên tiết kiệm", chi tiết (chat), hàng "Vendor đã lưu" và sheet chi tiết ở Ngân sách. Số trong dòng phép so ngân sách của chi tiết là một đầu của khoảng đó.
# Vùng đích: planner/front/budget. Dữ liệu = pool THẬT của back; vendor thật hạng mục chụp ảnh và nhà hàng.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 (bảng so sánh và thẻ chọn chỉ ghi đầu thấp; hàng đã lưu và sheet chỉ ghi đầu thấp).
#   Sau khi PR T-301 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t301/ vào eval/invariants/planner/front/budget/ (đổi số nếu trùng).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t301/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
