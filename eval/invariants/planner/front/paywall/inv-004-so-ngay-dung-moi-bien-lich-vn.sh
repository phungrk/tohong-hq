#!/usr/bin/env bash
# Nguồn: eval đối kháng T-289 adv-01 (adversary đề xuất đưa vào bể khi accept T-289), xanh trên tohong-front main 5d3ea05 (ADR-194).
# Bất biến: số ngày tới cưới ở màn gói đúng theo ngày lịch Việt Nam ở mọi biên (00:00:00 / 23:59:59 / 06:59 / 07:00 VN, ngày nhuận, qua năm),
#   ở cả hai múi giờ máy; wedding_date có offset hay giờ chỉ lấy phần YYYY-MM-DD đầu; ngày không tồn tại hoặc đã qua = "không biết".
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front)
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
exec node "$HQ/eval/T-289/adv_t289.cjs" --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --check 1
