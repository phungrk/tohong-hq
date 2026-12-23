#!/usr/bin/env bash
# T-335 tầng 3 (adversary, Code Gate 23/12/2026). Đổi tên: khoảng trắng hai đầu, chạm ra ngoài thì lưu, dán 80 ký tự còn 60, trùng tên hạng mục khác (cho phép, không đổi số, không hiện nút xoá), Esc khi sửa tên không rời màn.
# Spec: products/T-316-sua-ngan-sach-uat3.md v2. Đo bằng eval/T-335/_adv.cjs --only 4 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả, không mạng).
# Kết quả 23/12 trên front 0c409a9 (#112) + back 4db308a: PASS
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 4 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
