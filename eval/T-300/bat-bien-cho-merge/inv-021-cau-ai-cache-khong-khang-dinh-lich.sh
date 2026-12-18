#!/usr/bin/env bash
# Nguồn: T-300 (spec products/T-300-lich-trong-vendor-chi-hien-khi-co-du-lieu-that.md v2, Hành vi 6 và "Bất biến đề xuất" INV-C; D1 B1, tiền lệ T-172 H6);
# rút bởi spec-critic khi spec qua Spec Gate lần 2, 2026-12-18. Vùng planner/vendor (chi tiết vendor, câu AI "vì sao hợp").
# ADR-028: ĐỎ trên back main 74e7a2e (cache theo hash hồ sơ trả nguyên câu cũ "Còn lịch 20.3…"). Nằm ở eval/T-300/bat-bien-cho-merge/ tới khi PR back T-300 merge;
# Chief of Staff chuyển vào eval/invariants/planner/vendor/ (đặt số) sau merge, nếu PASS trên main mới.
# INV (planner/vendor) · Câu "vì sao hợp" cặp đôi thấy cho vendor CHƯA xác nhận lịch không bao giờ khẳng định lịch, dù câu đến từ cache cũ, từ LLM mới hay khi LLM lỗi;
#   cache cũ bẩn sinh lại đúng 1 lượt rồi dùng bản sạch; vendor có lịch thật giữ câu cache (không lọc oan).
#   Đo bằng eval/T-300/check_6_cache_cau_ai_cu.mjs (bốn ca a-d; LLM giả, R2 giả, không mạng; chỉ chữ trả về, số lượt LLM và nội dung cache).
# Chạy: bash <file>. Repo back: TOHONG_BACK_REPO hoặc ../tohong-back. Gốc HQ dò ngược tới scripts/gate.py.
set -u
D="$(cd "$(dirname "$0")" && pwd)"; R="$D"; while [ "$R" != "/" ] && [ ! -f "$R/scripts/gate.py" ]; do R="$(dirname "$R")"; done
out="$(node "$R/eval/T-300/check_6_cache_cau_ai_cu.mjs" 2>&1 | tail -1)"
case "$out" in PASS) echo PASS;; *) echo "FAIL T-300 check_6: $out"; exit 1;; esac
