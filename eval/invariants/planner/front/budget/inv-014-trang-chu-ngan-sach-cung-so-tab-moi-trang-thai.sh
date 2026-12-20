#!/usr/bin/env bash
# Nguồn: T-295 (spec products/T-295-xoa-hang-muc-mau-khong-bi-tao-lai.md v3, điều 3, "Bất biến đề xuất" INV-E; qua Spec Gate 2026-12-18, spec-critic).
# Bất biến: với MỌI trạng thái dữ liệu ngân sách (chưa từng lưu; đã lưu thiếu hạng mục mẫu; tổng đã lưu lệch tổng hồ sơ; thiếu + lệch),
#   GET /summary budget.spent_tr bằng đúng tổng allocated_tr của danh sách GET /budget trả cho tab cùng lúc, và ô Ngân sách ở Trang chủ
#   ghi cùng trạng thái (Cân đối / Còn Xtr / Vượt Xtr) với dòng "Đã phân bổ" của tab Ngân sách. Không trạng thái dữ liệu nào cho hai bên lệch nhau.
# Vùng đích: planner/front/budget (chạm planner/front/home; cùng hướng INV-C T-285, không đụng INV-D T-293).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 / tohong-back main 74e7a2e (ca a 282/300, b 0/300, c 300/500, d 282/500).
#   Sau khi PR T-295 (front và back, dựng trên back#109) merge và file này xanh trên main, Chief of Staff đưa file này cùng lib/t295/
#   vào eval/invariants/planner/front/budget/ (đổi số nếu trùng; đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t295/check.cjs --only 3 (bản chụp cố định của eval/T-295/check.cjs + lib T-285 có noBudget/W.bucket). Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t295/check.cjs" --repo "$FRONT" --back "$BACK" --only 3
