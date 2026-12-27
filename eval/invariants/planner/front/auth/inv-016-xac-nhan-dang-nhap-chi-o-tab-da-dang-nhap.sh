#!/usr/bin/env bash
# Nguồn: T-352 (products/T-352-man-xong.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-28 vòng 2, spec-critic; review reviews/T-352-spec-critic.md).
# Đo 2026-12-27: XANH trên front main e91f36b. Thử ngược: bản sao main cài sai (cờ ghi lúc mở sheet vào localStorage, đã đăng nhập thì hiện "Đã lưu kế hoạch…", không chờ gộp) ĐỎ 4/4 ca. Xanh trên main nên vào bể ngay khi spec qua cổng, không chờ merge (khác ADR-028: không có gì để chờ). 2026-12-28 đo lại xanh trên main e91f36b và trên bản dựng thử đúng spec v2 của product.
# Bất biến (planner/front/auth): lời xác nhận sau đăng nhập chỉ xuất hiện do lượt đăng nhập trong sheet của chính tab đó.
# Tab đã mở sẵn khi tab khác đăng nhập (rồi tải lại), và tab mở mới khi đã đăng nhập sẵn, không hiện chữ xác nhận nào (đã lưu / đã sẵn sàng / "Tiếp tục lên kế hoạch").
# Đo bằng lib/t352_inv.cjs --only 2 (clerk-js THẬT 5.128.3, máy chủ Clerk giả đóng băng eval/T-345/lib.cjs). Không khoá cách cài, không ghi dữ liệu thật.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t352_inv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 2
