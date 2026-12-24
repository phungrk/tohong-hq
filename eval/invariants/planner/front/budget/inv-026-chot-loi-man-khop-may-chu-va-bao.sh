#!/usr/bin/env bash
# Trong bể (ADR-028, ADR-220): xanh trên front main 5fe8997 sau merge #112/#113.
# Nguồn: T-334 (spec products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-12-23, spec-critic; D1 handoffs/T-334-D1.md; ADR-215).
# INV (planner/front/budget) · "Chốt" vendor (thẻ, chi tiết, đổi vendor, nhà hàng) mà máy chủ không lưu được: khi mọi lần ghi vendor của hạng mục đã có trả lời, trạng thái chốt,
#   khoản vendor, Mục con và "Đã chốt vendor" khớp bản máy chủ lưu (vendor cũ và số đã sửa tay giữ nguyên, không khoản mới), cả sau rời màn và tải lại. Lần bấm cuối của hạng mục
#   là lần chốt không lưu được thì có "Chưa chốt được <tên>" cùng "Chưa lưu được dự toán" và "Thử lại". Cặp đôi tự rút lần chốt đang chờ (huỷ/bỏ chính vendor đó) thì
#   không báo và không mất khoản sửa tay của vendor cũ. Chuỗi nhiều lần bấm: màn bằng đúng kết quả áp lần lượt các lần bấm ghi được.
# Thay INV-C của T-317 (eval/T-317/bat-bien-cho-merge/inv-T317-c-...) theo ADR-215 khi đưa vào bể: Chief of Staff quyết gộp/thu hẹp (spec-critic không sửa file T-317).
# Vùng đích: planner/front/budget.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front main 81a0042 + back 4db308a (spec-critic chạy 2026-12-23, thiếu câu "Chưa chốt được"). Sau khi PR T-334 merge và file này xanh
#   trên main, Chief of Staff đưa file này cùng lib/t334/ vào eval/invariants/planner/front/budget/ và đặt số (lib tự dò gốc HQ, không đếm cấp).
# Đo bằng lib/t334/check.cjs (bản chụp cố định của eval/T-334/check.cjs v2; vite dev front + Chromium + code thật của back với R2 giả; không mạng; không đọc mã nguồn). Chạy ~6 phút.
# Chạy: bash <file>   (cwd = repo tohong-front, hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định thư mục tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
node "$HERE/lib/t334/check.cjs" --repo "$FRONT" --back "$BACK" --only 1 || exit $?
node "$HERE/lib/t334/check.cjs" --repo "$FRONT" --back "$BACK" --only 2 || exit $?
exec node "$HERE/lib/t334/check.cjs" --repo "$FRONT" --back "$BACK" --only 6
