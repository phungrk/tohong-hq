#!/usr/bin/env bash
# INV planner/vendor · loại giá LÚC LƯU quyết định chữ "(ước tính)" ở vendor đã lưu; "Giá hiện tại" theo giá hiện tại.
# Nguồn: spec products/T-312-gia-uoc-tinh-va-vuot-du-toan.md điều 1.6–1.8; Code Gate T-333 adv-03; ADR-228.
# Chạy eval/T-333/adv-03-loai-gia-luc-luu.cjs. Thoát 0 = PASS; 1 = FAIL; 2 = không chạy được.
set -u
d="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
while [ "$d" != "/" ] && [ ! -f "$d/scripts/gate.py" ]; do d="$(dirname "$d")"; done
if [ ! -f "$d/scripts/gate.py" ]; then echo "FAIL (không chạy được) không tìm thấy gốc HQ (scripts/gate.py)"; exit 2; fi
FRONT="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"; BACK="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$d/eval/T-333/adv-03-loai-gia-luc-luu.cjs" --repo "$FRONT" --back "$BACK"
