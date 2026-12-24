#!/usr/bin/env bash
# Trong bể (ADR-028, ADR-220): xanh trên front main 5fe8997 sau merge #112/#113.
# Nguồn: T-316 (spec products/T-316-sua-ngan-sach-uat3.md v3, "Bất biến đề xuất" INV-D; qua Spec Gate 2026-12-23, spec-critic). Rút từ Code Gate T-335 (eval/T-335/adv-01).
# Bất biến: cùng số khách và cùng "Đã phân bổ", hai cách viết của cùng một thành phố (mã chat ghi "HCMC"/"HN"/"DN" và chữ "TP.HCM"/"Sài Gòn"/"Hà Nội"/"Ha Noi"/"Đà Nẵng")
#   cho đúng cùng một dòng Tiền mừng ở tab Ngân sách. Không khoá tỷ lệ tới, mức mỗi khách, hay thành phố nào được mức nào (ADR-214).
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 81a0042 (chưa có dòng Tiền mừng) và trên #112 0c409a9 (HCMC/HN khác TP.HCM/Hà Nội). Sau khi PR T-316 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t316/ vào eval/invariants/planner/front/budget/ và đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t316/inv-d.cjs (Playwright + vite dev của front + code thật của back với R2 giả; không mạng; không đọc mã nguồn). Cần npm ci ở repo front và back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t316/inv-d.cjs" --repo "$FRONT" --back "$BACK"
