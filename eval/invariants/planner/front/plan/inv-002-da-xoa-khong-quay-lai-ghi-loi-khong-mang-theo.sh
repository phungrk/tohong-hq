#!/usr/bin/env bash
# Nguồn: T-320 (spec products/T-320-sua-xoa-viec-moc-giai-doan.md v3, H4, H5, H6, H6b; "Bất biến đề xuất" INV-B; defect T-320-D2). Rút bởi spec-critic khi spec qua Spec Gate v3 (2026-12-22).
# Trong bể (ADR-028, ADR-227): rút từ T-320, xanh trên front main e0d0c63 + back main 9c7a566 sau merge #108/#119.
# Vùng: planner/front/plan. Đỏ trên main front 1f55f37 / back 4db308a, nên nằm ở eval/T-320/bat-bien-cho-merge/ (tên tạm). Sau khi PR T-320 merge, Chief of Staff đưa file này cùng lib/t320/ vào eval/invariants/planner/front/plan/ và đặt số.
# INV-B · Việc hay mốc đã xoá không bao giờ quay lại (tải lại, đổi ngày cưới); kế hoạch đã lưu chỉ gồm thao tác có lệnh ghi thành công: một lệnh ghi lỗi
#   (500 hay mất mạng) không bao giờ được lần ghi sau mang theo, app không tự thử lại; và mọi lần ghi lỗi (sửa, xoá, tick, thêm) đều được báo, không im lặng.
# Đo bằng lib/t320/check.cjs --only 2 rồi --only 4 (bản chụp cố định của eval/T-320/check.cjs + eval/T-285/lib.cjs). Cần npm ci ở hai repo.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO). Thoát 0 = đạt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
node "$HERE/lib/t320/check.cjs" --repo "$FRONT" --back "$BACK" --only 2 || exit $?
exec node "$HERE/lib/t320/check.cjs" --repo "$FRONT" --back "$BACK" --only 4
