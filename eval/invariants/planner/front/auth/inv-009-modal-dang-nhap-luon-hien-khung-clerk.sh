#!/usr/bin/env bash
# Nguồn: T-345 (products/T-345-modal-khung-clerk.md v1, "Bất biến đề xuất"; qua Spec Gate 2026-12-26, spec-critic).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main 4163090 (cả hai ca: trang rời app sang trang đăng nhập riêng của Clerk), nên chưa vào bể.
# Chief đưa vào eval/invariants/planner/front/auth/ (số kế tiếp sau inv-008) khi PR T-345 merge và file này xanh trên main.
# Bất biến (planner/front/auth): mở modal Đăng nhập/Đăng ký từ bất kỳ màn nào của app (kể cả trang con, địa chỉ trần, màn rộng)
# và từ mọi lối vào của khách ("Đăng ký miễn phí", "Đăng nhập" trong tờ kết nối vendor, dòng báo chặn lưu trữ, modal bắt buộc)
# thì khung Clerk của tab đang chọn hiện đủ (tiêu đề đúng loại, ô email, nút mạng xã hội đang bật) trong 8 giây, ở yên, đổi tab đổi theo,
# và trang không rời app. Đo bằng clerk-js THẬT 5.128.3 với máy chủ Clerk giả (eval/T-345/lib.cjs), vì bản Clerk giả của T-310 (inv-006)
# không đọc địa chỉ nên xanh trên main dù modal trống. Không khoá cách cài (routing="virtual" một mình vẫn đỏ: rời app).
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HQ="$(cd "$(dirname "$0")" && pwd)"; while [ "$HQ" != "/" ] && [ ! -f "$HQ/scripts/gate.py" ]; do HQ="$(dirname "$HQ")"; done
[ -f "$HQ/scripts/gate.py" ] || { echo "FAIL không tìm thấy gốc tohong-hq (scripts/gate.py)"; exit 2; }
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 1 2; do
  node "$HQ/eval/T-345/check.cjs" --repo "$REPO" --only "$n"; r=$?
  [ $r -eq 2 ] && exit 2
  [ $r -ne 0 ] && rc=1
done
exit $rc
