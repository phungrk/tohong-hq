#!/usr/bin/env bash
# Nguồn: T-350 (products/T-350-sheet-dang-ky.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-27 vòng 2, spec-critic; review reviews/T-350-spec-critic.md).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main ee679eb (đã đo: lộ "Sign in with Facebook/Google"). Chief đưa vào eval/invariants/planner/front/auth/ khi PR T-350 merge và file này xanh trên main.
# Bất biến (planner/front/auth): trong modal đăng nhập/đăng ký, khi máy không tải được icon mạng xã hội (img.clerk.com bị chặn), nút Facebook/Google không hiện ảnh vỡ hay chữ thay thế của ảnh ("Sign in with ..."), ở cả hai tab.
# Đo bằng lib/t350_inv.cjs --only 2 (clerk-js THẬT 5.128.3, máy chủ Clerk giả đóng băng eval/T-345/lib.cjs). Không khoá cách cài.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t350_inv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 2
