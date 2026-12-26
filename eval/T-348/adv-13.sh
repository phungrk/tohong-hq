#!/usr/bin/env bash
# T-348 · eval đối kháng (tầng 3) · adversary 2026-12-26 · PR tohong-front #118 head 2e4e120.
# Ca 13: đăng ký email + mã xong trong modal mở ở B (A trước): ở một màn của app, Back sau đó không bước chết, về được A.
# Đo bằng lib/adv.cjs --only 13 (clerk-js thật 5.128.3, máy chủ Clerk giả của eval/T-345/lib.cjs). Không chạy song song với eval trình duyệt khác.
# Chạy: bash eval/T-348/adv-13.sh   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 13
