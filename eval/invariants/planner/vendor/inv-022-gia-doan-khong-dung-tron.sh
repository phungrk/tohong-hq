#!/usr/bin/env bash
# INV (đề xuất, planner/vendor) · giá đoán không đứng trơn
# Khẳng định: mọi chỗ app cặp đôi in giá riêng của một vendor có price_basis estimate_category / estimate_default
# đều kèm " (ước tính)" (danh sách chat, đầu thẻ chi tiết, thẻ chọn so sánh, ô Giá bảng so sánh, câu "Nếu ưu tiên tiết kiệm",
# hàng Vendor đã lưu, dòng giá đầu sheet, câu "Giá hiện tại trên Tơ Hồng", câu "Giá thấp nhất hiện có"); "Chưa có giá"
# và giá có nguồn không bao giờ kèm chữ này.
# Nguồn: spec products/T-312-gia-uoc-tinh-va-vuot-du-toan.md điều 1, ADR-215 (Capu "có"); Code Gate T-333.
# Đo bằng eval T-312 --only 1, 2, 3 (thế giới T-285: vite dev + Chromium + code thật của back, pool thật).
# Thoát 0 = PASS; 1 = FAIL; 2 = không chạy được.
set -u
# Gốc HQ: thư mục cha đầu tiên có scripts/gate.py (không đếm cấp: file có thể nằm ở eval/T-333/… hay eval/invariants/<vùng>/…)
d="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
while [ "$d" != "/" ] && [ ! -f "$d/scripts/gate.py" ]; do d="$(dirname "$d")"; done
if [ ! -f "$d/scripts/gate.py" ]; then echo "FAIL (không chạy được) không tìm thấy gốc HQ (scripts/gate.py)"; exit 2; fi
FRONT="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"; BACK="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
rc=0; out=""
for n in 1 2 3; do
  r="$(node "$d/eval/T-312/check.cjs" --repo "$FRONT" --back "$BACK" --only "$n" 2>/dev/null | tail -n 1)"; c=$?
  c=${PIPESTATUS[0]:-$c}
  case "$r" in
    PASS*) ;;
    "FAIL (không chạy được)"*) [ $rc -eq 0 ] && rc=2; out="$out | --only $n: $r" ;;
    *) rc=1; out="$out | --only $n: ${r:-không có kết quả}" ;;
  esac
done
if [ $rc -eq 0 ]; then echo PASS; exit 0; fi
echo "FAIL giá đoán đứng trơn${out}"; exit $rc
