#!/usr/bin/env bash
# Nguồn: T-287 (spec products/T-287-nut-dang-xuat.md v3, "Bất biến đề xuất"; qua Spec Gate 2026-12-16 lần 3, spec-critic).
# Bất biến (planner/front/auth): Đăng xuất vì bất kỳ lý do nào (nút, tab khác, phiên hết hạn) không để lại dữ liệu tài khoản trên máy: không còn khoá th_ của tài khoản ở localStorage/sessionStorage (trừ th_guest_token, th_anon_id, th_install_hint_off), mọi phần ghi bền xong TRƯỚC khi gọi Clerk, không còn token/couple/distinct_id/mã ẩn danh cũ trong yêu cầu mạng và analytics, khách dùng được app bằng token khách hợp lệ mới.
# Đo với Clerk giả ba kiểu (spa, reload, clerk5 = đúng clerk-js 5.128.3: đang tải rồi điều hướng cứng, không phát "chưa đăng nhập").
# Vào bể 2026-12-16 sau merge tohong-front#95/#98, xanh trên main 5d3ea05 (ADR-194).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 2 6; do node "$HQ/eval/T-287/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
