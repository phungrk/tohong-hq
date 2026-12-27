#!/usr/bin/env bash
# Nguồn: T-350 (products/T-350-sheet-dang-ky.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-27 vòng 2, spec-critic; review reviews/T-350-spec-critic.md).
# XANH trên tohong-front main ee679eb (đã đo 2026-12-27; thử ngược 6 cách ghi lén trên bản sao main đều đỏ). Không bắt buộc chờ merge: Chief có thể đưa vào bể ngay (cùng lib/t350_inv.cjs).
# Bất biến (planner/front/auth): email và mật khẩu gõ trong modal đăng nhập/đăng ký không bao giờ bị ghi vào localStorage, sessionStorage, cookie hay địa chỉ trước khi đăng nhập xong: lúc gõ, khi đổi tab ở bước đầu và bước sau, sau khi đóng modal; kể cả ghi rồi xoá ngay (setItem, gán thẳng, History.prototype). Có đối chứng: bộ theo dõi phải bắt được 5 cách ghi lén, không thì thoát 2.
# Đo bằng lib/t350_inv.cjs --only 1 (clerk-js THẬT 5.128.3, máy chủ Clerk giả đóng băng eval/T-345/lib.cjs). Không khoá cách cài.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t350_inv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1
