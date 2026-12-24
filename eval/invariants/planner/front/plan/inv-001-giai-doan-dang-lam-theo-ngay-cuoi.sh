#!/usr/bin/env bash
# Nguồn: T-320 (spec products/T-320-sua-xoa-viec-moc-giai-doan.md v3, H8, H10; "Bất biến đề xuất" INV-A; defect T-320-D1). Rút bởi spec-critic khi spec qua Spec Gate v3 (2026-12-22).
# Trong bể (ADR-028, ADR-227): rút từ T-320, xanh trên front main e0d0c63 + back main 9c7a566 sau merge #108/#119.
# Vùng: planner/front/plan. Đỏ trên main front 1f55f37 / back 4db308a, nên nằm ở eval/T-320/bat-bien-cho-merge/ (tên tạm). Sau khi PR T-320 merge, Chief of Staff đưa file này cùng lib/t320/ vào eval/invariants/planner/front/plan/ và đặt số.
# INV-A · Kế hoạch có ngày cưới và mọi giai đoạn là giai đoạn mẫu: giai đoạn "Đang làm" luôn là giai đoạn đầu tiên chưa qua (R <= e là đã qua, R = ngày lịch giờ VN tới ngày cưới hiệu lực),
#   không theo trạng thái đã lưu; theo ngay khi đổi ngày (không tải lại). Đổi/xoá ngày cưới, mở app, mở tab KHÔNG ghi kế hoạch. Chưa có ngày cưới hoặc có giai đoạn tên ngoài bảng: giữ trạng thái đã lưu.
# Đo bằng lib/t320/check.cjs --only 6 (bản chụp cố định của eval/T-320/check.cjs + eval/T-285/lib.cjs). Server = code thật của back (R2 giả, không mạng). Cần npm ci ở hai repo.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Thoát 0 = đạt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t320/check.cjs" --repo "$FRONT" --back "$BACK" --only 6
