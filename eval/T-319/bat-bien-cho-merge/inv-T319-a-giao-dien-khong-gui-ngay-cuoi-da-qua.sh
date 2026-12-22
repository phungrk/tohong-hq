#!/usr/bin/env bash
# Nguồn: T-319 (spec products/T-319-ngay-cuoi-va-so-khach.md v3, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-22, spec-critic, lần 3).
# Bất biến (planner/front): không thao tác chọn ngày hay lưu nào trên giao diện gửi đi ngày cưới trước hôm nay theo giờ Việt Nam (kể cả máy ở múi giờ khác):
#   lịch ở onboarding và Trang chủ không lùi về trước tháng hiện tại, ngày đã qua không chọn được; onboarding giữ nháp ngày đã qua thì không gửi lệnh tạo/sửa hồ sơ nào,
#   quay về bước 2 có cảnh báo; ngày đúng hôm nay vẫn lưu được.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (lịch chưa khoá ngày). Sau khi PR T-319 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t319/ vào eval/invariants/planner/front/, đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t319/check.cjs --only 1 và --only 3 (bản chụp cố định của eval/T-319/check.cjs + eval/T-285/lib.cjs). Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
bad=""
for n in 1 3; do
  out="$(node "$HERE/lib/t319/check.cjs" --repo "$FRONT" --back "$BACK" --only "$n" 2>&1)"; rc=$?
  [ $rc -ne 0 ] && bad="$bad [ca $n: $(printf '%s' "$out" | tail -1 | cut -c1-400)]"
done
[ -z "$bad" ] && { echo "PASS giao diện không gửi ngày cưới đã qua (lịch khoá, onboarding không lưu nháp quá hạn)"; exit 0; }
echo "FAIL$bad"; exit 1
