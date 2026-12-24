#!/usr/bin/env bash
# Nguồn: T-321 (spec products/T-321-trang-chu-sap-toi.md v2, "Trang chủ không ghi kế hoạch" + "Bất biến đề xuất" INV-C; qua Spec Gate 2026-12-22, spec-critic; ADR theo D1 của Chief of Staff).
# Trong bể (ADR-028, ADR-226): rút từ T-321, xanh trên front main dc6a043 sau merge tohong-front#106.
# Bất biến (planner/front/home): mở, xem, đổi ngày cưới, bấm "Thử lại" trên Trang chủ không bao giờ sinh lệnh ghi kế hoạch (yêu cầu không phải GET tới /timeline).
#   Đo bằng cách đếm mọi lệnh ghi /timeline trong từng ca của lib/t321/check.cjs --only 1 và --only 3, so với số lệnh ghi do màn Kế hoạch gây ra theo hành vi hiện có:
#   hồ sơ mới có ngày cưới = đúng 1 (màn Kế hoạch dựng sẵn tự lưu lần đầu, kể cả khi lần lưu đó lỗi); kế hoạch đã lưu sẵn hoặc chưa có ngày cưới = 0.
#   Chỉ tính lỗi đếm lệnh ghi (và ca không đo được); lỗi khác của hai eval đó (mục "Sắp tới" sai, thiếu dòng mời ...) không thuộc bất biến này.
#   Spec nào đổi lúc/nơi màn Kế hoạch tự tạo kế hoạch lần đầu thì phải cập nhật số trong bản chụp qua Chief of Staff (decisions/).
# CHỜ MERGE (ADR-028): tên tạm; Chief of Staff đưa file này cùng lib/t321/ vào eval/invariants/planner/front/home/ khi PR T-321 merge và file này xanh trên main.
#   (Đo trên main 1f55f37 bằng bộ lọc này: kỳ vọng xanh, vì main chưa có mục "Sắp tới" và Trang chủ chưa ghi gì.)
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
rc=0
for n in 1 3; do
  out="$(node "$HERE/lib/t321/check.cjs" --repo "$FRONT" --back "$BACK" --only "$n")"; c=$?
  if [ "$c" -ge 2 ]; then echo "FAIL [$n] không chạy được: $out"; exit 2; fi
  hits="$(printf '%s\n' "$out" | sed 's/^FAIL //' | tr '|' '\n' | grep -E 'lệnh ghi kế hoạch|Trang chủ không hiện|app không còn tự lưu' || true)"
  if [ -n "$hits" ]; then echo "FAIL [$n] $(printf '%s' "$hits" | tr '\n' '|')"; rc=1; else echo "[$n] không có lệnh ghi kế hoạch từ Trang chủ"; fi
done
[ "$rc" -eq 0 ] && echo PASS
exit "$rc"
