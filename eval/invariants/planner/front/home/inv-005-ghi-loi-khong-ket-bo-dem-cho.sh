#!/usr/bin/env bash
# Nguồn: eval đối kháng T-290 adv-02 (adversary đề xuất đưa vào bể khi accept T-290); xanh trên main front 1e568e0 / back 74e7a2e (ADR-196).
# Bất biến (planner/front/home): lần ghi lỗi (mạng đứt / 500) ở Kế hoạch và Khách mời không làm kẹt bộ đếm "đang chờ" của api.js:
#   quay về Trang chủ vẫn gọi summary trong 1,5 giây.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
exec bash "$HQ/eval/T-290/adv-02.sh"
