#!/usr/bin/env bash
# Đã vào bể 2027-01-01 (ADR-248) sau khi front#123 (0cedeaf) merge; xanh trên main.
# Nguồn: T-358 (products/T-358-the-vendor-ten-danh-gia-ghi-cong.md v2, "Bất biến đề xuất"; qua Spec Gate 2027-01-01 vòng 2, spec-critic; review reviews/T-358-spec-critic.md).
# INV (planner/front/vendor-images) · Bảng so sánh không bao giờ đánh dấu tốt nhất (nền/chữ xanh, dấu ✓) cho ô Đánh giá của vendor không có đánh giá (không có số hoặc bằng 0); ô đó ghi "Chưa có". Cột cao nhất trong các vendor CÓ đánh giá vẫn được đánh dấu (kể cả khi chỉ một vendor có); không ai có thì không cột nào được đánh dấu. Đo ở 320 và 390px.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main dc79e02 (gate T-358 do spec-critic chạy 2027-01-01), xanh trên bản sửa thử v2 của product.
#   Sau khi PR front T-358 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t358/ vào eval/invariants/planner/front/vendor-images/
#   và đặt số (lib tự dò gốc HQ tới scripts/gate.py, không đếm cấp).
# Đo bằng lib/t358/check.cjs 3 (bản chụp cố định của eval/T-358/check.cjs + lib.cjs v2; vite dev front, API giả, ảnh PNG giả, tên thật từ pool back; chữ nhìn thấy + hình học, không đọc mã nguồn).
#   Thời gian trên main: ~25 giây.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; pool: TOHONG_BACK_REPO). Cần npm ci ở repo front (vite + playwright).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t358/check.cjs" 3
