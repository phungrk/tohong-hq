# ADR-180: T-271 khung trang điểm 1,5–5 tr; gắn cờ closed Chi Đinh Make Up; nới inv-017 cho cờ gỡ

- Ngày: 2026-12-06
- Người quyết: Capu (khung, cờ closed); Chief of Staff (sửa bất biến)
- Việc: T-271

1. Capu chọn phương án 2: PRICE_DEFAULTS.makeup 3–8 → **1,5–5 tr** (bằng chứng ADR-179: giá makeup riêng 1,5–2,5 tr, n=4; tự tin vừa). Spec T-271 v1 (13,5–20) chưa qua Spec Gate — Product sửa thành v1 cập nhật trước khi spec-critic đọc. Bất biến planner/vendor/inv-001 (bảng DEFAULTS makeup 3,8) đổi thành (1.5, 5) cùng lúc PR T-271 merge.
2. Capu: "gắn cờ closed cho Chi Đinh". Chief mở PR dữ liệu https://github.com/phungrk/tohong/pull/166 (google_places_22f891ed197c: ai_mode_result=closed + dòng google_ai_mode; enrich-report sinh lại; ai_mode_flags OK; 75 bất biến PASS). Merge do Capu (hệ thống từ chối Chief tự merge PR dữ liệu do chính Chief mở). Sau merge: Sync, vendor rời pool.
3. inv-017 (T-268) bắt ai_mode_result null cho vendor google_places — không lường trước việc vendor đóng cửa. Sửa (không phải để khớp code mà để khớp quyết định dữ liệu của Capu): cho phép closed/not_found **khi** dòng google_ai_mode cuối ghi đúng cờ đó; giá trị khác vẫn đỏ. PASS 196/196 trên main và trên nhánh PR #166.

## Phụ lục 1 (06/12)

Capu: "merge #166 rồi chạy sync". Chief merge https://github.com/phungrk/tohong/pull/166 (2d53427); Sync → PR https://github.com/phungrk/tohong-back/pull/99: pool 693 → 692, chỉ gỡ google_places_22f891ed197c; Chief merge. Spec T-271 qua Spec Gate vòng 2; tạo việc Engineering T-272.

## Phụ lục 2 (06/12): eval T-271 check_1 phụ thuộc dữ liệu

Gate T-272 đỏ chỉ vì check_1 đòi ">= 196 vendor google_places" — viết trước khi Capu cho gỡ Chi Đinh (#166), pool còn 195. Lỗi dựng eval phụ thuộc dữ liệu, không phải lỗi code và không phải eval bị sửa cho khớp code: Product đổi sang đếm động (mọi vendor google_places sẽ vào pool phải mang khung mới, số đó ≥ 1). Không tính vòng rework (tiền lệ T-232/T-248).

## Phụ lục 3 (06/12): tách việc sửa formatPrice ở back (T-273)

Adversary T-272 (evalplus adv-01): tohong-back lib/matchFormatter.js formatPrice() làm tròn triệu về số nguyên → prompt chat ghi "2-5tr" thay vì "1,5-5tr" khi PR #167 merge; lỗi có sẵn với giá lẻ legacy (1,7; 16,6…). Phân xử: không mở rộng T-272 (tiêu chí một dòng); tách việc T-273 (back, bậc B) sửa formatPrice giữ một chữ số thập phân, merge TRƯỚC PR #167. T-272 chờ T-273; adv-01 xanh khi back đã sửa.

## Phụ lục 4 (06/12): Capu "T-274 và T-272 merge luôn"

Uỷ quyền merge không chờ 48 giờ cho hai việc bậc B. T-274 merge https://github.com/phungrk/tohong-back/pull/100; inv-009 (giá prompt chat = giá thẻ) vào bể planner/back/chat. T-272 chạy lại gate (adv-01 giờ phải xanh vì back đã sửa) + adversary rồi merge PR https://github.com/phungrk/tohong/pull/167, Sync, thay inv-001 bằng bản v3 (DEFAULTS makeup 1.5, 5) lúc Sync.

## Phụ lục 5 (06/12): T-272 lên app

Chief merge https://github.com/phungrk/tohong/pull/167 (22e6bd9); Sync → https://github.com/phungrk/tohong-back/pull/101: đúng 224 vendor makeup đổi priceMin/priceMax 3–8 → 1,5–5 (estimate_default), không vendor/hạng mục nào khác đổi; Chief merge (f5daa18). inv-001 (planner/vendor) thay bằng bản v3 (DEFAULTS makeup 1.5, 5) đúng lúc Sync xong; PASS 692 vendor trên back main.
