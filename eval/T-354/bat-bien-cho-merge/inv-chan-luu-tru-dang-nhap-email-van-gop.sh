#!/usr/bin/env bash
# Nguồn: T-354 (products/T-354-chan-luu-tru-giu-du-lieu.md v3, "Bất biến đề xuất"; qua Spec Gate 2026-12-28 vòng 3, spec-critic; review reviews/T-354-spec-critic.md).
# Chờ merge (ADR-028): ĐỎ trên tohong-front main e91f36b (đăng nhập xong trang tải lại, mã khách mất, gộp 0 lần), nên chưa vào bể.
# Xanh trên bản dựng thử đúng spec v3 của product (2026-12-28). Chief đưa vào eval/invariants/planner/front/auth/ (số kế tiếp sau inv-016,
# chép lib/t354_inv.cjs sang lib/ của vùng) khi PR T-354 merge và file này xanh trên main.
# Bất biến (planner/front/auth): trên trình duyệt chặn lưu trữ (đọc/ghi ném lỗi, chỉ ghi ném lỗi, localStorage là null), khách đăng nhập
# (mật khẩu, mã email, quên mật khẩu) hay đăng ký bằng email trong sheet thì dữ liệu khách được gộp vào tài khoản đúng một lần bằng đúng mã khách
# đang dùng; app ở trạng thái đã đăng nhập, đúng màn cũ, sheet đóng, không màn xong, không rời app. Không mất dữ liệu khách vì đăng nhập email.
# Bền qua T-355: không đo dải "vendor sẽ mất" hay câu chữ mà T-355 đổi. Gộp lỗi thì inv-015 và T-354 eval 4 lo, không thuộc bất biến này.
# Chạy: bash <file>   (đặt TOHONG_FRONT_REPO nếu repo không ở /home/user/tohong-front). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}"
rc=0
for n in 1 2; do
  node "$HERE/lib/t354_inv.cjs" --repo "$REPO" --only "$n"; r=$?
  [ $r -eq 2 ] && exit 2
  [ $r -ne 0 ] && rc=1
done
exit $rc
