#!/usr/bin/env bash
# Nguồn: T-317 (spec products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md v3, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-22, spec-critic; D1/D2 handoffs/T-317-D1.md, T-317-D2.md).
# INV (planner/front/budget) · Mọi lối bỏ lưu vendor (nút X trên thẻ, "Bỏ khỏi danh sách" ở chi tiết; vendor đang chốt hay không) đều hỏi "Bỏ <tên> khỏi danh sách?"
#   với "Huỷ" / "Xác nhận xoá". Chưa xác nhận (đang hỏi, rời màn khi đang hỏi, bấm Huỷ, tải lại) thì vendor và khoản vendor còn nguyên; xác nhận bỏ đúng một vendor.
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (spec-critic chạy 2026-12-22). Sau khi PR T-317 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t317/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t317/check.cjs (bản chụp cố định của eval/T-317/check.cjs v3; vite dev front + Chromium + code thật của back với R2 giả; không mạng; không đọc mã nguồn).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t317/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
