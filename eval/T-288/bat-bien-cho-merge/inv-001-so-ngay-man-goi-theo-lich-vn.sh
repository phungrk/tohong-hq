#!/usr/bin/env bash
# Nguồn: T-288 (spec products/T-288-man-goi-so-ngay-va-goi-y.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-16, spec-critic).
# Bất biến (planner/front/paywall): Số ngày tới đám cưới trên màn gói tính từ ngày cưới thật theo lịch Asia/Ho_Chi_Minh, không ghi cứng, không phụ thuộc múi giờ máy; không biết ngày cưới (thiếu, hỏng, đã qua, lỗi tải, đang tải) thì không hiện số ngày nào và không gắn nhãn gợi ý.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 62d0bad (48 ngày ghi cứng). Sau khi PR T-288 merge và file xanh trên main, Chief of Staff đưa vào
#   eval/invariants/planner/front/paywall/ (vùng mới; tên file giữ nguyên). Đo bằng eval/T-288/check.cjs --only 1 3 (dò gốc HQ, không đếm cấp).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 1 3; do node "$HQ/eval/T-288/check.cjs" --repo "$REPO" --only "$n" || rc=1; done
exit $rc
