#!/usr/bin/env bash
# Trong bể (ADR-028, ADR-220): xanh trên front main 5fe8997 sau merge #112/#113.
# Nguồn: T-316 (spec products/T-316-sua-ngan-sach-uat3.md v2, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-23, spec-critic; ADR-214).
# Bất biến: sau mọi lần cặp đôi sửa một hạng mục trên màn Ngân sách (thêm/sửa/xoá mục con, kéo thanh, Reset, tải lại), Dự toán trên màn và đã lưu >= tổng tiền mục con tự nhập của hạng mục; sửa tiền khoản vendor không làm đổi Dự toán. Không khoá luật tăng (ADR-214 luật B).
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 81a0042 + tohong-back main 4db308a. Sau khi PR T-316 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t316/ vào eval/invariants/planner/front/budget/ và đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t316/inv.cjs --only A (Playwright + vite dev của front + code thật của back với R2 giả; không mạng; không đọc mã nguồn). Cần npm ci ở repo front và back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t316/inv.cjs" --repo "$FRONT" --back "$BACK" --only A
