#!/usr/bin/env bash
# Nguồn: T-295 (spec products/T-295-xoa-hang-muc-mau-khong-bi-tao-lai.md v3, điều 1–2, "Bất biến đề xuất" INV-E phần hai; qua Spec Gate 2026-12-18, spec-critic).
# Bất biến: 11 hạng mục mẫu (venue, ceremony, photography, jewelry, attire, decor, makeup, transport, stationery, honeymoon, reserve), nhận bằng id
#   kể cả khi đã đổi tên, KHÔNG có nút "Xoá hạng mục" (GET /budget luôn tạo lại chúng nên xoá không có tác dụng); hạng mục tự đặt, kể cả mang tên
#   mẫu như "Dự phòng phát sinh", VẪN có nút. Phương án B của T-295; nếu Capu chọn phương án A (xoá hẳn) thì bất biến này phải sửa qua Chief of Staff + decisions/.
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1e568e0 (reserve còn nút Xoá). Sau khi PR T-295 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t295/ vào eval/invariants/planner/front/budget/ (đổi số nếu trùng; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t295/check.cjs --only 1 (bản chụp cố định). Cần npm ci trong repo front và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t295/check.cjs" --repo "$FRONT" --back "$BACK" --only 1
