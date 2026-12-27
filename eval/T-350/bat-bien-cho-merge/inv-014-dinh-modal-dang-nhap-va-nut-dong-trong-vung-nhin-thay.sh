#!/usr/bin/env bash
# Nguồn: T-350 (products/T-350-sheet-dang-ky.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-27 vòng 2, spec-critic; review reviews/T-350-spec-critic.md).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main ee679eb (đã đo: cuộn hết thì đỉnh modal và nút Đóng ra ngoài màn). Chief đưa vào eval/invariants/planner/front/auth/ khi PR T-350 merge và file này xanh trên main.
# Bất biến (planner/front/auth): modal đăng nhập/đăng ký mở ở màn hẹp, thấp và rộng (390x664, 390x480, 320x568, 1280x500; bước đầu và bước sau của Đăng ký): đỉnh modal và nút Đóng luôn trong vùng nhìn thấy và bấm được, cả lúc mở lẫn sau khi cuộn hết; chiều cao/vị trí modal và tổ tiên tới lớp cố định không khai báo bằng vh/lvh (Safari có thanh công cụ thì vh lớn hơn vùng nhìn thấy; cách đo như planner/front/layout/inv-013).
# Đo bằng lib/t350_inv.cjs --only 3 (clerk-js THẬT 5.128.3, máy chủ Clerk giả đóng băng eval/T-345/lib.cjs). Không khoá cách cài.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t350_inv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 3
