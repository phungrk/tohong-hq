# ADR-167: Capu uỷ quyền merge T-253 (bậc C)

- Ngày: 2026-11-29
- Người quyết: Capu ("merge luôn khi xong")
- Việc: T-252 (spec), T-253 (code — so khớp place_id theo hạng mục)

Chief được merge PR code của T-253 ngay khi adversary accept, `eval/T-253/gate-latest.json` GREEN, PR không xung đột và chỉ chứa thay đổi của việc. Merge chỉ đổi công cụ tìm place_id, không gọi Google. Ngoài phạm vi: chạy Google thật (vẫn theo ADR-158/164: xác minh SKU bằng `--limit 1` + chờ billing, rồi thử 30 vendor để Capu xem ảnh).

## Phụ lục: T-253 merged

https://github.com/phungrk/tohong/pull/145 (709d36b → 2240b26). Adversary accept (adv-01 14 ca cùng địa chỉ không khớp nhầm), gate GREEN 37/37; 12/30 trên 30 ca giả. Thăng `eval/T-252/bat-bien-cho-merge/inv-015-tim-place-id-khong-xin-truong-dat-hon.py` vào `eval/invariants/planner/vendor/`. Bước tiếp: xác minh SKU (chạy thật `limit=1`, Capu xem billing chỉ có "Place Details Enterprise"), rồi thử 30 vendor.
