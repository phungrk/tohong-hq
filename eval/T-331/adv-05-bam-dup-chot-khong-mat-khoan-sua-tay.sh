#!/usr/bin/env bash
# T-331 tầng 3 (adversary). A đã chốt, khoản sửa tay 18tr; bấm "Chốt" B rồi bấm lại B khi lần ghi còn chờ.
#   (a) máy chủ từ chối mọi lần ghi có khoản B; (b) mọi lần ghi lỗi rồi bấm "Thử lại" (nếu có). Sau cùng máy chủ và Mục con (sau tải lại) còn khoản Studio Alpha 18tr.
# Câu bị đo: spec products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md H2 "Chỉ khoản vendor đó mất", H3 "mỗi lần áp lên kết quả lần trước ... không khoản hay số nào bị mất";
#   bất biến planner/front/budget inv-005 (ghi lại / "Thử lại" không xoá khoản vendor_<id> đã lưu). Không đo câu báo khi "Chốt" lỗi (T-317 "Không làm", thuộc T-334).
# Đo bằng eval/T-331/_adv.cjs --only 6 (thế giới eval/T-285/lib.cjs: vite dev + Chromium + back thật).
# Chạy: TOHONG_FRONT_REPO=… TOHONG_BACK_REPO=… bash <file>   (in PASS hoặc FAIL <lý do>)
HERE="$(cd "$(dirname "$0")" && pwd)"
export TOHONG_FRONT_REPO="${TOHONG_FRONT_REPO:-/home/user/tohong-front}" TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
node "$HERE/_adv.cjs" --only 6 2>/dev/null | grep -v '^#' | tail -1
exit ${PIPESTATUS[0]}
