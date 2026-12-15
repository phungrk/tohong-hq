#!/usr/bin/env bash
# Nguồn: T-288 (spec products/T-288-man-goi-so-ngay-va-goi-y.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-16, spec-critic).
# Bất biến (planner/front/paywall): Chữ trên màn gói không nói sai so với số ngày thật: gói có thời hạn nhỏ hơn số ngày còn lại (hoặc không biết ngày cưới) không nói 'đủ', 'ngày cưới', 'cận ngày', 'cần gấp'; còn hơn 365 ngày thì dòng đầu không nói 'đủ'.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 62d0bad (48 ngày ghi cứng). Sau khi PR T-288 merge và file xanh trên main, Chief of Staff đưa vào
#   eval/invariants/planner/front/paywall/ (vùng mới; tên file giữ nguyên). Đo bằng eval/T-288/check.cjs --only 6 (dò gốc HQ, không đếm cấp).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 6; do node "$HQ/eval/T-288/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
