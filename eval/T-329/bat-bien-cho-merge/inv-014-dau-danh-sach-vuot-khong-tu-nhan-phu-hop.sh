#!/usr/bin/env bash
# Nguồn: T-329 (spec products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md v1, "Bất biến đề xuất"; điều 1–3), rút bởi spec-critic khi spec qua Spec Gate 2026-12-24.
# Vùng đích: planner/vendor/matching (số 014 là đề xuất; Chief đặt số khi đưa vào bể).
# TRẠNG THÁI: CHỜ MERGE (ADR-028). Trên front main b223f56 + back main 765c2bf bất biến này ĐỎ (đầu thẻ "GỢI Ý PHÙ HỢP", đoạn "… 5 lựa chọn sát nhu cầu nhất …"),
#   đúng như mong đợi. Khi PR T-329 merge, Chief of Staff chuyển file này + lib/ vào eval/invariants/planner/vendor/matching/ (gốc HQ dò ngược tới scripts/gate.py, không đếm cấp).
# INV (planner/vendor/matching) · Đầu danh sách đều vượt thì thẻ không tự nhận là phù hợp:
#   thẻ danh sách vendor trong chat có 5 hàng đầu đều "Vượt dự toán" (hạng mục còn nơi vừa, tức không phải trạng thái "cả hạng mục đều vượt" của T-312 điều 3)
#   thì phần chữ của thẻ NGOÀI các hàng (đầu thẻ, các dòng trên hàng #1, mọi chữ dưới "Chạm card để xem chi tiết") không có "phù hợp", "sát nhu cầu", "hợp nhất",
#   "hợp với bạn"; lúc mới hiện, sau "Xem thêm" (kể cả khi lộ ra nơi vừa ở hàng 6–10) và sau "Thu gọn". Chữ trong hàng (vd dải "PHÙ HỢP NHẤT" ở nơi vừa hàng 6+) không xét.
#   Không áp khi còn một trong 5 hàng đầu vừa dự toán (ca lẫn lộn để ngỏ cho việc sau). Không khoá chữ đầu thẻ cụ thể, không cấm câu chỉ đường dưới danh sách.
#   Đo trên makeup/ceremony/jewelry 1tr và venue 49tr (20 bàn), pool thật, code thật của back, vite dev + Chromium; chỉ chữ người dùng thấy.
# Mã 2 ("không chạy được": pool đổi làm ca thử hết đúng) tính là FAIL: không biết thì không cho qua; Chief cập nhật ca thử qua decisions/, không sửa khẳng định.
# Chạy: bash <file> [--repo <tohong-front>] [--back <tohong-back>]; biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
out="$(node "$HERE/lib/dau_danh_sach_vuot.cjs" "$@" 2>&1 | tail -1)"
echo "$out"
case "$out" in PASS) exit 0;; *) exit 1;; esac
