#!/usr/bin/env bash
# Nguồn: T-317 (spec products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md v3, "Bất biến đề xuất" INV-C; qua Spec Gate 2026-12-22, spec-critic; D1/D2 handoffs/T-317-D1.md, T-317-D2.md).
# INV (planner/front/budget) · Huỷ chốt hoặc bỏ vendor đang chốt mà ghi lỗi: khoản và trạng thái vendor trên màn khớp bản máy chủ lưu (trừ số sửa tay chưa lưu, được giữ trên màn kèm
#   câu báo, inv-005); hiện "Chưa lưu được dự toán" với "Thử lại" (còn khi rời/quay lại); thao tác vendor mới cùng hạng mục (kể cả với chính vendor vừa lỗi) bỏ thao tác lỗi
#   của hạng mục đó; "Thử lại" chỉ làm lại các thao tác lỗi còn đang báo, không đổi hạng mục đã có thao tác mới.
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (spec-critic chạy 2026-12-22). Sau khi PR T-317 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t317/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t317/check.cjs (bản chụp cố định của eval/T-317/check.cjs v3; vite dev front + Chromium + code thật của back với R2 giả; không mạng; không đọc mã nguồn).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t317/check.cjs" --repo "$FRONT" --back "$BACK" --only 5
