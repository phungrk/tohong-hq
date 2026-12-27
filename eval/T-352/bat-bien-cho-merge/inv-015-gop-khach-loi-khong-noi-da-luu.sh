#!/usr/bin/env bash
# Nguồn: T-352 (products/T-352-man-xong.md v1, "Bất biến đề xuất" 1; NHÁP của spec-critic 2026-12-27: spec v1 bị trả (handoffs/T-352-D1.md), chỉ rút chính thức khi spec v2 qua cổng; review reviews/T-352-spec-critic.md).
# Đo 2026-12-27: XANH trên front main e91f36b. Thử ngược: bản sao main cài sai (cờ ghi lúc mở sheet vào localStorage, đã đăng nhập thì hiện "Đã lưu kế hoạch…", không chờ gộp) ĐỎ 4/4 ca. Xanh cả trên main nên khi spec v2 qua cổng có thể vào bể ngay, không cần chờ merge.
# Bất biến (planner/front/auth): đăng nhập hay đăng ký trong sheet xong mà gộp dữ liệu khách KHÔNG thành công (máy chủ trả lỗi, hoặc mất mạng)
# thì app không hiện chữ nào khẳng định kế hoạch đã được lưu hay đã sẵn sàng (đo trên toàn trang, trong 10 giây). Không được nói "Đã lưu" khi chưa lưu.
# Đo bằng lib/t352_inv.cjs --only 1 (clerk-js THẬT 5.128.3, máy chủ Clerk giả đóng băng eval/T-345/lib.cjs). Không khoá cách cài, không ghi dữ liệu thật.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t352_inv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1
