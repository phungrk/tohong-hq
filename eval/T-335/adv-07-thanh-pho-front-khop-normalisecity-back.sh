#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate lần 2, 23/12/2026). Spec products/T-316-sua-ngan-sach-uat3.md v3 H5 "cùng bộ nhận với tab Vendor và chat (normaliseCity)".
# So khác biệt 300+ cách viết (NFC/NFD, hoa/thường, NBSP/tab, dấu chấm, kèm quận, mã chat ghi, tỉnh gần tên): mức 1tr của front == normaliseCity(back) ∈ {HCMC, HANOI}; chỉ trừ hồ sơ không có thành phố (0,5tr, có chủ ý).
# Không cần trình duyệt. Kết quả 23/12 trên front f795125 (#112) + back 4db308a: PASS (304 cách viết).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv07-thanh-pho.mjs" 2>/dev/null | tail -1
exit ${PIPESTATUS[0]}
