#!/usr/bin/env bash
# T-156 tiêu chí 6 (front admin). Chạy từ gốc tohong-hq: bash eval/T-156/check_6_admin_ngan_keo_va_hop_ket_noi.sh · Biến: TOHONG_FRONT_REPO, PLAYWRIGHT_PATH
set -u
# T-275 (ADR-182): check_6 không dùng pool (khung T-152, dữ liệu mẫu cố định) nên KHÔNG có bản thay: wrapper này chạy nguyên eval/T-156/check_6_admin_ngan_keo_va_hop_ket_noi.cjs, chỉ để inv-006 trỏ một thư mục. HQ dò ngược tới scripts/gate.py (ADR-070).
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
FRONT="${TOHONG_FRONT_REPO:-$HQ/../tohong-front}"
[ -f "$FRONT/package.json" ] || { echo "FAIL không thấy repo tohong-front (đặt TOHONG_FRONT_REPO)"; exit 2; }
exec node "$HQ/eval/T-156/check_6_admin_ngan_keo_va_hop_ket_noi.cjs" --repo "$FRONT"
