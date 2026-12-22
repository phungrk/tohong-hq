#!/usr/bin/env bash
# T-319 tiêu chí 8: các bất biến vùng lân cận mà gate KHÔNG tự chạy cho planner/front/onboarding nhưng T-319 dựa vào hoặc chạm tới.
# home/inv-001 (đếm ngược: ngày đã qua = 0), profile/inv-002 (ghi không mất dữ liệu), layout/inv-012,013,015,016 (sheet và footer bước 2 onboarding).
# Dùng: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash eval/T-319/regress.sh   (in PASS hoặc FAIL <tên>; thoát 0/1)
HQ="$(cd "$(dirname "$0")/../.." && pwd)"
export TOHONG_FRONT_REPO="$(cd "${TOHONG_FRONT_REPO:-$HQ/../tohong-front}" && pwd)"
export TOHONG_BACK_REPO="$(cd "${TOHONG_BACK_REPO:-$HQ/../tohong-back}" && pwd)"
V="$HQ/eval/invariants/planner"; bad=""
for f in front/home/inv-001 profile/inv-002 front/layout/inv-012 front/layout/inv-013 front/layout/inv-015 front/layout/inv-016; do
  s=$(ls "$V/$f"-*.sh) || { bad="$bad $f(không thấy)"; continue; }
  out=$(cd "$TOHONG_FRONT_REPO" && bash "$s" 2>&1) || { bad="$bad $f"; echo "$out" | tail -5; }
done
[ -z "$bad" ] && { echo PASS; exit 0; }
echo "FAIL$bad"; exit 1
