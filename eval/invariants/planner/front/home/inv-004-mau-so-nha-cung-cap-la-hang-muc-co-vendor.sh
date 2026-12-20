#!/usr/bin/env bash
# Nguồn: T-293 (spec products/T-293-bo-du-phong-khoi-mau-so-nha-cung-cap.md v1, "Bất biến đề xuất" INV-D; qua Spec Gate 2026-12-16, spec-critic).
# Bất biến: mẫu số ô Nhà cung cấp ở Trang chủ chỉ gồm hạng mục ngân sách có chỗ chốt vendor, nhận bằng id (không theo tên):
#   Dự phòng (reserve) và hạng mục người dùng tự thêm không bao giờ vào mẫu số, vào "đã chốt", hay chặn "Đã đủ vendor";
#   GET /summary vendors.total / category_ids / confirmed / empty theo đúng tập đó; số trên ô và số của back luôn bằng nhau.
#   Tập id hạng mục có vendor (hiện 10) là quyết định sản phẩm: thêm/bớt phải qua spec, rồi cập nhật bản chụp này qua Chief of Staff.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 5d3ea05 / tohong-back main 24d91fe. Sau khi PR T-290 và PR T-293 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t293/ vào eval/invariants/planner/front/home/ (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
#   Đi cùng ADR thay ca 4f của T-285: inv-003 (INV-C) của T-285 phải đổi sang số 10 trước, nếu không hai bất biến cùng vùng đối nhau.
# Đo bằng lib/t293/check.cjs --only 4 (back) và --only 5 (ô khớp back) — bản chụp cố định của eval/T-293/check.cjs + lib T-285. Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
rc=0
for n in 4 5; do
  out="$(node "$HERE/lib/t293/check.cjs" --repo "$FRONT" --back "$BACK" --only "$n")"; c=$?
  echo "[$n] $out"
  if [ "$c" -ne 0 ]; then rc=1; fi
done
exit $rc
