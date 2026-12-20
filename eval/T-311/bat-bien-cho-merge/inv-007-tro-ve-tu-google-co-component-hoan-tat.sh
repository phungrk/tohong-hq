#!/usr/bin/env bash
# Nguồn: T-311 (adversary, Code Gate vòng v3, 2026-12-20; eval đối kháng eval/T-311/adv-03.cjs).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main 720aef9 và trên PR 396d32a, nên chưa vào bể. Chief đưa vào eval/invariants/planner/front/auth/ (số kế tiếp sau inv-006) khi bản sửa merge và file này xanh trên main.
# Bất biến (planner/front/auth): trang app mở ở #/sso-callback (trở về từ Google/OAuth) khi chưa đăng nhập phải dựng ngay một cách hoàn tất của Clerk
# (AuthenticateWithRedirectCallback, useClerk().handleRedirectCallback, hoặc SignIn/SignUp routing="hash" thấy được hash #/sso-callback) TRƯỚC khi app đổi hash.
# Lý do: clerk-js 5.x không tự xử lý callback lúc tải trang (clerk.browser.js 5.128.3 không có chuỗi "sso-callback"); thiếu thì người dùng quay về ở chế độ khách, chưa đăng nhập.
# Chạy offline (vite dev + Chromium, Clerk giả chỉ ghi việc dựng). Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
exec node "$HQ/eval/T-311/adv-03.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
