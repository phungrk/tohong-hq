#!/usr/bin/env bash
# Nguồn: eval đối kháng T-348 adv-04 (adversary, 2026-12-26; spec products/T-345-modal-khung-clerk.md).
# Chờ merge (ADR-028): ĐỎ trên PR #118 head 47f390e (đã đo), XANH trên head 2e4e120 (đã đo); main 4163090 suy ra đỏ vì modal rời app (chưa đo riêng). Chưa vào bể.
# Chief đưa vào eval/invariants/planner/front/auth/ (số kế tiếp sau inv-009 của T-345) khi PR #118 merge và file này xanh trên main.
# Bất biến (planner/front/auth): modal đăng nhập/đăng ký đang mở (bước đầu hoặc bước hai) mà địa chỉ đổi sang tên một màn của app (gõ địa chỉ, link ngoài mở trong cùng tab) thì trang không rời app, không còn modal trống, và Back sau đó không có bước chết, về được màn trước.
# Đo bằng eval/T-348/lib/adv.cjs --only 4 (clerk-js THẬT 5.128.3, máy chủ Clerk giả eval/T-345/lib.cjs). Khi vào bể nên chụp bản cố định của lib vào lib/ của vùng.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
[ -f "$HQ/scripts/gate.py" ] || { echo "FAIL không tìm thấy gốc tohong-hq (scripts/gate.py)"; exit 2; }
exec node "$HQ/eval/T-348/lib/adv.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 4
