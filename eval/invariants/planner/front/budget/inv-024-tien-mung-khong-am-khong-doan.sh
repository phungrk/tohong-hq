#!/usr/bin/env bash
# Trong bể (ADR-028, ADR-220): xanh trên front main 5fe8997 sau merge #112/#113.
# Nguồn: T-316 (spec products/T-316-sua-ngan-sach-uat3.md v2, "Bất biến đề xuất" INV-C; qua Spec Gate 2026-12-23, spec-critic; ADR-214).
# Bất biến: có số khách và đã đọc được hồ sơ thì tab Ngân sách có dòng Tiền mừng, hai số không âm, "thực" = max(0, Đã phân bổ - số mừng); không có số khách, hoặc đọc hồ sơ lỗi, thì không có dòng.
# (Chữ sửa ở spec T-316 v3, chờ spec-critic duyệt.) Không khoá tỷ lệ tới, mức mỗi khách, danh sách thành phố (Capu có thể đổi, ADR-214).
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 81a0042 + tohong-back main 4db308a. Sau khi PR T-316 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t316/ vào eval/invariants/planner/front/budget/ và đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t316/inv.cjs --only C (Playwright + vite dev của front + code thật của back với R2 giả; không mạng; không đọc mã nguồn). Cần npm ci ở repo front và back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t316/inv.cjs" --repo "$FRONT" --back "$BACK" --only C
