#!/usr/bin/env bash
# Nguồn: T-319 (spec products/T-319-ngay-cuoi-va-so-khach.md v3, H3, "Bất biến đề xuất" INV-B; qua Spec Gate 2026-12-22, spec-critic, lần 3).
# Bất biến (planner/front/home): hồ sơ có ngày cưới đã qua (theo giờ VN, kể cả máy ở múi giờ khác) thì Trang chủ, với MỌI vai trò, nói rõ "Ngày cưới đã qua"
#   và ghi "0 ngày nữa", không bao giờ số âm; chủ hồ sơ (owner) thấy "Ngày cưới đã qua. Chạm vào ngày để đổi nếu chưa đúng." và bấm vào ngày thì mở lịch;
#   thành viên và người chỉ xem (member, viewer) thấy "Ngày cưới đã qua. Chủ hồ sơ có thể đổi ngày cưới." và bấm vào ngày KHÔNG mở lịch;
#   ngày hôm nay hoặc tương lai thì không có câu cảnh báo; mở Trang chủ không tự đổi ngày đã lưu; đổi sang ngày hợp lệ thì cảnh báo mất ngay.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 1f55f37 (chưa có cảnh báo). Sau khi PR T-319 merge và file này xanh trên main,
#   Chief of Staff đưa file này cùng lib/t319/ vào eval/invariants/planner/front/home/, đặt số inv-nnn (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t319/check.cjs --only 4 (bản chụp cố định của eval/T-319/check.cjs + eval/T-285/lib.cjs). Server = code thật của back (worker.fetch + R2 giả, không mạng).
# Cần npm ci trong repo front (vite + playwright) và repo back.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/lib/t319/check.cjs" --repo "$FRONT" --back "$BACK" --only 4
