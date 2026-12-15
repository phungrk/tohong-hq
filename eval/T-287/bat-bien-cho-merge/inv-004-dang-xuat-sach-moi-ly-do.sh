#!/usr/bin/env bash
# Nguồn: T-287 (spec products/T-287-nut-dang-xuat.md v3, "Bất biến đề xuất"; qua Spec Gate 2026-12-16 lần 3, spec-critic).
# Bất biến (planner/front/auth): Đăng xuất vì bất kỳ lý do nào (nút, tab khác, phiên hết hạn) không để lại dữ liệu tài khoản trên máy: không còn khoá th_ của tài khoản ở localStorage/sessionStorage (trừ th_guest_token, th_anon_id, th_install_hint_off), mọi phần ghi bền xong TRƯỚC khi gọi Clerk, không còn token/couple/distinct_id/mã ẩn danh cũ trong yêu cầu mạng và analytics, khách dùng được app bằng token khách hợp lệ mới.
# Đo với Clerk giả ba kiểu (spa, reload, clerk5 = đúng clerk-js 5.128.3: đang tải rồi điều hướng cứng, không phát "chưa đăng nhập").
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 62d0bad (chưa có nút Đăng xuất). Sau khi PR T-287 merge và file xanh trên main, Chief of Staff đưa vào
#   eval/invariants/planner/front/auth/ (tên file giữ nguyên). Đo bằng eval/T-287/check.cjs --only 2 6, chạy tuần tự (dùng chung file __t287.*); dò gốc HQ, không đếm cấp.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 2 6; do node "$HQ/eval/T-287/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
