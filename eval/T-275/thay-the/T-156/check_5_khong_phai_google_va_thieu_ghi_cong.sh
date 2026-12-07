#!/usr/bin/env bash
# T-156: bọc check_5_khong_phai_google_va_thieu_ghi_cong.cjs (tohong-front, vite dev). Chạy từ gốc tohong-hq: bash eval/T-156/check_5_khong_phai_google_va_thieu_ghi_cong.sh · Biến: TOHONG_FRONT_REPO, TOHONG_BACK_REPO (pool thật), PLAYWRIGHT_PATH. T156_ALL=1 in đủ lỗi.
set -u
# T-275 BẢN THAY (ADR-182) của eval/T-156/check_5_khong_phai_google_va_thieu_ghi_cong.sh: chạy bản sao ở eval/T-275/thay-the/T-156/ (dựng ca bằng twin/ảnh mẫu). HQ dò ngược tới scripts/gate.py (ADR-070).
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
FRONT="${TOHONG_FRONT_REPO:-$HQ/../tohong-front}"
[ -f "$FRONT/package.json" ] || { echo "FAIL không thấy repo tohong-front (đặt TOHONG_FRONT_REPO)"; exit 2; }
exec node "$HQ/eval/T-275/thay-the/T-156/check_5_khong_phai_google_va_thieu_ghi_cong.cjs" --repo "$FRONT"
