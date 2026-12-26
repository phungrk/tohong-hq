#!/usr/bin/env bash
# Nguồn: T-341 (spec products/T-341-tom-tat-khi-mot-phan-vuot-du-toan.md v1, "Bất biến đề xuất"; trạng thái "lẫn lộn", điều 1–2), rút bởi spec-critic khi spec qua Spec Gate 2026-12-25.
# Vùng đích: planner/vendor/matching (số 015 là đề xuất; Chief đặt số khi đưa vào bể).
# TRẠNG THÁI: CHỜ MERGE (ADR-028). Trên front main 4069b7c bất biến này ĐỎ (dưới danh sách còn "… 5 lựa chọn sát nhu cầu nhất …", "Nơi đứng đầu hợp với bạn nhất"),
#   đúng như mong đợi. Khi PR T-341 merge, Chief of Staff chuyển file này + lib/ vào eval/invariants/planner/vendor/matching/ (gốc HQ dò ngược tới scripts/gate.py, không đếm cấp).
# INV (planner/vendor/matching) · Danh sách lẫn lộn không gọi chung là phù hợp:
#   thẻ danh sách vendor trong chat có trong 5 hàng đầu CẢ hàng "Vượt dự toán" LẪN hàng không vượt thì phần chữ của thẻ NGOÀI các hàng (đầu thẻ, các dòng trên hàng #1,
#   mọi chữ dưới "Chạm card để xem chi tiết") không gọi cả nhóm là phù hợp: không có "sát nhu cầu", "mỗi nơi phù hợp", "hợp nhất" (trừ "phù hợp nhất");
#   và khi hàng #1 vượt thì không gọi nơi đứng đầu là hợp ("đứng đầu … hợp"). Lúc mới hiện, sau "Xem thêm" và sau "Thu gọn".
#   CỐ Ý KHÔNG khoá: nguyên văn câu mới (để Capu còn chỉnh lời), chữ đầu thẻ, việc nói nơi không vượt là phù hợp, chữ trong các hàng.
#   Đo trên nhẫn cưới 4tr/5tr, ăn hỏi 1,5tr/9tr, nhà hàng 50tr/60tr (20 bàn), pool thật, code thật của back, vite dev + Chromium; chỉ chữ người dùng thấy.
# Mã 2 ("không chạy được": pool đổi làm ca thử hết đúng) tính là FAIL: không biết thì không cho qua; Chief cập nhật ca thử qua decisions/, không sửa khẳng định.
# Chạy: bash <file> [--repo <tohong-front>] [--back <tohong-back>]; biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
out="$(node "$HERE/lib/danh_sach_lan_lon.cjs" "$@" 2>&1 | tail -1)"
echo "$out"
case "$out" in PASS) exit 0;; *) exit 1;; esac
