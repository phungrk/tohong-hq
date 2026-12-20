#!/usr/bin/env bash
# Nguồn: T-301 (spec products/T-301-gia-vendor-nhat-quan.md v2, điều 2-3, INV-G; qua Spec Gate 2026-12-19, spec-critic; ADR-200 trung điểm; D1 handoffs/T-301-D1.md).
# INV-017 (planner/front/budget) · Vendor (không phải nhà hàng) đã chốt có MỘT số tiền: amt của khoản vendor trong GET /budget = ô Mục con
#   = số ở dòng hạng mục của tab = "Còn dư/Vượt" của hàng vendor = dòng "Dự toán" của sheet; "Đã chốt" = tổng amt các khoản vendor đã chốt;
#   còn nguyên sau tải lại; sửa tay thì mọi chỗ theo số mới; chạm ô rồi rời đi không gõ gì thì số không đổi; huỷ chốt thì khoản và số mất;
#   vendor còn "Đã chốt" mà không còn khoản (bấm Bỏ) thì không có số ở chỗ nào (không lấy giá vendor làm số dự phòng).
#   Số khi chốt = trung điểm khoảng giá làm tròn 1 chữ số lẻ (ADR-200); thiếu một đầu lấy đầu còn lại; thiếu cả hai thì 0. Mở rộng INV-001 (T-045), không sửa INV-001.
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 (dòng hạng mục 5tr so với 10,6tr; Còn dư 25tr so với 19,4tr; 3.25; chạm ô 10,6 thành 10; Bỏ khoản vẫn còn số).
#   Sau khi PR T-301 merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t301/ vào eval/invariants/planner/front/budget/.
# Đo bằng lib/t301/check.cjs --only 2 (bản chụp cố định của eval/T-301/check.cjs v2; không sửa cho khớp code).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t301/check.cjs" --repo "$FRONT" --back "$BACK" --only 2
