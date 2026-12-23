#!/usr/bin/env bash
# T-338 tầng 3 (adversary, vòng v2 trên front 855f8ba). Màn NGANG 568x320 (trình duyệt; app cài đặt khoá dọc theo public/manifest.json), 5 hạng mục chốt lỗi, tên dài, còn số sửa tay chưa lưu.
# Cặp đôi TỰ VUỐT (window.scrollTo từng 8px, bấm bằng toạ độ, không có máy tự cuộn nên scroll-padding-top của bản sửa không giúp).
# Đạt khi: mọi vị trí cuộn, các dòng "Chưa chốt được" trọn trong khung nhìn (H3); có vị trí "Thử lại" bấm được (H4, lối thoát); có vị trí nút "Chốt" Tiệm Nhài (Trang điểm, không lỗi) hiện trọn, không bị che; bấm ở đó thì lưu được và khung giữ đủ dòng cũ (H4).
# Spec: products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md v2. Đo bằng eval/T-338/_adv.cjs --only 21 (thế giới eval/T-285/lib.cjs).
# Kết quả 23/12 trên front 855f8ba (#113): FAIL (Chốt hạng mục khác không có vị trí bấm được; Thử lại bấm được ở 6/100 vị trí nên còn lối thoát). Minor ghi nhận khi accept, ngoài hướng màn hỗ trợ; không đưa vào gate.
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 21 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
