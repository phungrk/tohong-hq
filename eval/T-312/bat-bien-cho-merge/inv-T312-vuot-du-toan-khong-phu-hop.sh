#!/usr/bin/env bash
# Nguồn: T-312 (spec products/T-312-gia-uoc-tinh-va-vuot-du-toan.md v2, phần P: điều 2, điều 3, "Bất biến đề xuất" thứ hai; ADR-207),
#   rút bởi spec-critic khi spec v2 qua Spec Gate 2026-12-22. Vùng đích: planner/vendor/matching (Chief đặt số khi đưa vào bể).
# ADR-028: ĐỎ trên front main 1f55f37 + back main (chưa có "Vượt dự toán"). Nằm ở eval/T-312/bat-bien-cho-merge/ tới khi PR của phần P (front + back) merge;
#   Chief of Staff chép vào eval/invariants/planner/vendor/matching/ sau merge, nếu PASS trên main mới. KHÔNG gồm phần E (điều 1, "(ước tính)"): phần đó chờ Capu.
# INV (planner/vendor/matching) · Vượt dự toán thì không "phù hợp":
#   (1) vendor có ĐẦU THẤP của giá (nhà hàng theo bàn: × số bàn) lớn hơn hẳn dự toán hạng mục mà điểm của bề mặt đó dùng không bao giờ mang điểm %, nhãn "phù hợp" hay dải
#       "PHÙ HỢP NHẤT" ở danh sách, thẻ chọn, bảng so sánh (kể cả dấu ô cao nhất và khối xếp hạng) và thẻ chi tiết; mà ghi "Vượt dự toán";
#   (2) bằng dự toán, chỉ có "Đến Ytr", nhà hàng chưa có số khách: không phải vượt (giữ % và nhãn);
#   (3) mọi vendor của CẢ hạng mục (không chỉ nơi đang hiện) đều vượt thì danh sách nói "Chưa tìm thấy vendor phù hợp với dự toán …" + gợi ý giá thấp nhất; còn một nơi vừa thì không;
#   (4) dự toán đổi sau khi in danh sách: chi tiết/so sánh mới theo số đã lưu, danh sách cũ giữ nguyên.
#   Đo bằng eval/T-312/check.cjs --only 4 và --only 5 (vite dev + Chromium + code thật của back + pool thật; chỉ chữ người dùng thấy).
#   Câu giá thấp nhất chấp nhận có hoặc không hậu tố "(ước tính)" (phần E quyết), nên bất biến đứng được dù Capu trả lời thế nào.
# Mã 2 của eval ("không chạy được": pool đổi làm ca thử hết đúng, vd không còn "Saigon Limo" hay hạng mục xe hoa không còn mọi nơi vượt 1tr) tính là FAIL:
#   không biết thì không cho qua; Chief cập nhật ca thử qua decisions/, không sửa khẳng định.
# Chạy: bash <file> [--repo <tohong-front>] [--back <tohong-back>]; biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO, PLAYWRIGHT_PATH. Gốc HQ dò ngược tới scripts/gate.py (không đếm cấp).
set -u
D="$(cd "$(dirname "$0")" && pwd)"; R="$D"; while [ "$R" != "/" ] && [ ! -f "$R/scripts/gate.py" ]; do R="$(dirname "$R")"; done
[ -f "$R/scripts/gate.py" ] || { echo "FAIL không tìm thấy gốc tohong-hq"; exit 1; }
FRONT="${TOHONG_FRONT_REPO:-$R/../tohong-front}"; BACK="${TOHONG_BACK_REPO:-$R/../tohong-back}"
while [ $# -gt 0 ]; do case "$1" in --repo) FRONT="$2"; shift 2;; --back) BACK="$2"; shift 2;; *) shift;; esac; done
fail=0
for n in 4 5; do
  out="$(node "$R/eval/T-312/check.cjs" --repo "$FRONT" --back "$BACK" --only "$n" 2>&1 | tail -1)"
  case "$out" in PASS) ;; *) echo "FAIL T-312 --only $n: $out"; fail=1;; esac
done
[ "$fail" = 0 ] && echo PASS; exit "$fail"
