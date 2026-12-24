#!/usr/bin/env bash
# Nguồn: T-321 (spec products/T-321-trang-chu-sap-toi.md v2, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-22, spec-critic).
# Trong bể (ADR-028, ADR-226): rút từ T-321, xanh trên front main dc6a043 sau merge tohong-front#106.
# Bất biến (planner/front/home): mọi dòng trong mục "Sắp tới" ở Trang chủ là một việc chưa tick đang có trong kế hoạch đã lưu, đúng tên, đúng giai đoạn,
#   theo đúng kế hoạch hiện tại trong 3 giây khi quay lại Trang chủ (tick, đổi tên, xoá) và khi đổi ngày cưới; không bao giờ là việc bịa, việc đã tick hay việc đã xoá.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (chưa có mục "Sắp tới"). Sau khi PR T-321 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t321/ vào eval/invariants/planner/front/home/, đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t321/check.cjs --only 4 (bản chụp cố định của eval/T-321/check.cjs + eval/T-285/lib.cjs). Server = code thật của back (worker.fetch + R2 giả, không mạng).
#   Chữ hạn trong ca này ("còn 14 tuần", "còn 5 ngày") dùng bảng e của spec điều 3; T-320 đổi bảng thì cập nhật bản chụp qua Chief of Staff.
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t321/check.cjs" --repo "$FRONT" --back "$BACK" --only 4
