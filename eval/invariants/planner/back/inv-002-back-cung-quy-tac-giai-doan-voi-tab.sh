#!/usr/bin/env bash
# Nguồn: T-320 (spec products/T-320-sua-xoa-viec-moc-giai-doan.md v3, H8, H9; "Bất biến đề xuất" INV-C). Rút bởi spec-critic khi spec qua Spec Gate v3 (2026-12-22).
# Trong bể (ADR-028, ADR-227): rút từ T-320, xanh trên front main e0d0c63 + back main 9c7a566 sau merge #108/#119.
# Vùng: planner/back (KHÔNG phải planner/front/plan). Đỏ trên back main 4db308a (chat tìm trạng thái "in_progress", app lưu "current"), nên nằm ở eval/T-320/bat-bien-cho-merge/ (tên tạm).
#   Sau khi PR back T-320 merge, Chief of Staff đưa file này cùng lib/t320/check_chat.mjs vào eval/invariants/planner/back/ và đặt số.
# INV-C · Back xác định giai đoạn hiện tại của kế hoạch cùng quy tắc với tab Kế hoạch (H8): chat thêm việc không nêu giai đoạn thì việc vào giai đoạn tab ghi "Đang làm"
#   theo ngày cưới hiệu lực (kể cả hồ sơ lệch hai trường ngày, trạng thái đã lưu cũ, ngày cưới đã qua, đúng biên R = e); nêu tên giai đoạn đang có thì vào đó; tên ngoài bảng thì theo trạng thái lưu.
# Đo bằng lib/t320/check_chat.mjs (bản chụp cố định của eval/T-320/check_chat.mjs). Offline: back thật, R2 giả, provider LLM giả. Cần npm ci ở repo back.
# Chạy: bash <file>  (đặt TOHONG_BACK_REPO, mặc định /home/user/tohong-back như eval gốc). Thoát 0 = đạt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t320/check_chat.mjs" ${TOHONG_BACK_REPO:+--back "$TOHONG_BACK_REPO"}
