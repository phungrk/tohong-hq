#!/usr/bin/env bash
# T-189 adv-02: bọc adv-02-chat-khong-diem-ten-dai.cjs. Biến: TOHONG_FRONT_REPO, TOHONG_BACK_REPO, PLAYWRIGHT_PATH.
set -u
# T-275 BẢN THAY (ADR-182) của eval/T-189/adv-02-chat-khong-diem-ten-dai.sh: chạy bản sao ở eval/T-275/thay-the/T-189/ (dựng ca bằng twin/ảnh mẫu). HQ dò ngược tới scripts/gate.py (ADR-070).
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
FRONT="${TOHONG_FRONT_REPO:-$HQ/../tohong-front}"
[ -f "$FRONT/package.json" ] || { echo "FAIL không thấy repo tohong-front (đặt TOHONG_FRONT_REPO)"; exit 2; }
exec node "$HQ/eval/T-275/thay-the/T-189/adv-02-chat-khong-diem-ten-dai.cjs" --repo "$FRONT"
