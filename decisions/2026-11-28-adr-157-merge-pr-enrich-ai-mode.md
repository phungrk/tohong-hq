# ADR-157: Merge toàn bộ PR enrich Google AI Mode và PR hợp lý còn lại; thăng inv-014

- Ngày: 2026-11-28
- Người quyết: Capu ("merge toàn bộ vendor đã được enrich bởi google ai mode; các PR còn lại, nếu hợp lý thì merge luôn"); Chief thực hiện

## Đã merge (phungrk/tohong)

Enrich AI Mode, theo thứ tự (mỗi PR: merge main vào nhánh, gỡ xung đột duy nhất `enrich-report.json` bằng `build_enrich_report.py`, `ai_mode_flags.py check` thoát 0, rồi merge): #120 invitation, #121 wedding_gift, #123 makeup, #125 photography (+makeup, tự gộp sạch), #124 cờ ceremony/flower, #126 wedding_attire, #127 wedding_ring, #128 honeymoon, #129 other, #130 wedding_car, #132 wedding_interior, #133 wedding_planner. Main 999b3c6: báo cáo sinh lại khớp từng byte; check OK 918 bản ghi có cờ; test liên quan ok.

Khác: #119 (log P0 run 45131576443, cần cho check_runs), #131 (PM tuần W48, chỉ docs).

## Chưa xử lý

- #107, #96, #63, #57, #49: PM tuần cũ, đã được #131 thay. #106: cùng nhánh venue đã vào main qua #108, không còn thay đổi. Đóng cần Capu đồng ý (lệnh đóng bị chặn vì chưa được yêu cầu).
- Sync vendor pool chưa chạy: pool/inv-010 đỏ (291 vendor not_found còn trong pool app), pool/inv-011 đỏ (26 closed) — độ trễ dữ liệu → pool.
- Prompt enrich `tools/scraper/prompts/`: các prompt mới đã yêu cầu ghi `ai_mode_result` vào `enrichment_log.changes` nhưng chưa có giá trị `closed` (ADR-155); prompt ceremony, flower và prompt chung chưa có cờ.

## Bể

Thăng `eval/T-234/bat-bien-cho-merge/inv-014-co-ai-mode-du-lieu-main-hop-le.py` vào `eval/invariants/planner/vendor/`; PASS trên main 999b3c6 (918 bản ghi). Bản cũ `eval/T-232/bat-bien-cho-merge/inv-014` (4 giá trị) không dùng.

## Phụ lục: Capu "Chạy sync, đóng 6 PR và sửa prompt luôn"

- Đã đóng #107, #96, #63, #57, #49 (thay bởi #131) và #106 (đã vào qua #108), mỗi PR có comment lý do.
- Đã chạy `sync-vendor-pool.yml` (tohong-back) với `tohong_ref` eed652c (main sau #131), nhãn `enrich-vendors/ai-mode-2026-11-28`.
- Sửa prompt: giao việc T-236 (bậc A).

## Phụ lục: sync đỏ lần 1, T-237/T-238

- Sync run tohong-back 46161543323 (tohong eed652c) đỏ 1/223: `test/test_ai_mode_not_found.js` chỉ nhận null|found|not_found (viết từ T-231). T-237 (eval do adversary viết) sửa test, merge https://github.com/phungrk/tohong-back/pull/82 → 3d624c5.
- T-238 sửa 13 prompt enrich (5 giá trị + ghi `enrichment_log.changes`), merge https://github.com/phungrk/tohong/pull/137 → 80fa673.
- Chạy lại sync với tohong_ref 80fa673.
- Bài học quy trình: checkout chính tohong/tohong-back cũ hoặc thiếu `node_modules` làm gate RED giả; đã fast-forward hai checkout chính; luôn chạy gate trên worktree origin/main có `npm ci`.

## Phụ lục: Sync xong (Capu "merge #83 và đóng #73 luôn")

- Sync run 46162221891 (tohong 80fa673) xanh; Chief merge https://github.com/phungrk/tohong-back/pull/83 → 427e1eb, deploy Worker xanh. Pool app 867 → 551 vendor (gỡ vendor `not_found`/`closed`, cập nhật dữ liệu enrich 12 hạng mục).
- Sau deploy: pool/inv-010, pool/inv-011 PASS (dữ liệu thật: mọi id mang cờ vắng pool); planner/vendor/inv-014 PASS (918 bản ghi).
- Đóng https://github.com/phungrk/tohong-back/pull/73 (sync cũ 18/11, lỗi thời), có comment lý do.
