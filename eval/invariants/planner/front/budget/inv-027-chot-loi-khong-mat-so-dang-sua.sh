#!/usr/bin/env bash
# Trong bể (ADR-028, ADR-220): xanh trên front main 5fe8997 sau merge #112/#113.
# Nguồn: T-334 (spec products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2, H6; qua Spec Gate 2026-12-23, spec-critic; ADR-215).
# INV (planner/front/budget) · Lần "Chốt" vendor không lưu được không làm mất số mục con cặp đôi gõ trước, trong hay sau nó: số lưu được thì máy chủ có số đó (lần chốt lỗi không
#   được lưu kèm) và câu báo có "Đóng"; số chưa lưu được thì còn trên màn (cả khi rời rồi quay lại), câu báo không có "Đóng", "Thử lại" lưu cả số lẫn lần chốt.
#   Sửa số sau khi câu báo đã hiện không tắt dòng "Chưa chốt được".
# Vùng đích: planner/front/budget. Cùng họ inv-005 (khoản ghi xen không mất) và T-317 INV-C (số sửa tay chưa lưu được giữ trên màn kèm câu báo).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 81a0042 + back 4db308a (spec-critic chạy 2026-12-23). Sau khi PR T-334 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t334/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t334/check.cjs --only 5 (bản chụp cố định của eval/T-334/check.cjs v2; không mạng; không đọc mã nguồn).
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t334/check.cjs" --repo "$FRONT" --back "$BACK" --only 5
