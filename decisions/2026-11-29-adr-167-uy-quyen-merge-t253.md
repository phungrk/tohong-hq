# ADR-167: Capu uỷ quyền merge T-253 (bậc C)

- Ngày: 2026-11-29
- Người quyết: Capu ("merge luôn khi xong")
- Việc: T-252 (spec), T-253 (code — so khớp place_id theo hạng mục)

Chief được merge PR code của T-253 ngay khi adversary accept, `eval/T-253/gate-latest.json` GREEN, PR không xung đột và chỉ chứa thay đổi của việc. Merge chỉ đổi công cụ tìm place_id, không gọi Google. Ngoài phạm vi: chạy Google thật (vẫn theo ADR-158/164: xác minh SKU bằng `--limit 1` + chờ billing, rồi thử 30 vendor để Capu xem ảnh).

## Phụ lục: T-253 merged

https://github.com/phungrk/tohong/pull/145 (709d36b → 2240b26). Adversary accept (adv-01 14 ca cùng địa chỉ không khớp nhầm), gate GREEN 37/37; 12/30 trên 30 ca giả. Thăng `eval/T-252/bat-bien-cho-merge/inv-015-tim-place-id-khong-xin-truong-dat-hon.py` vào `eval/invariants/planner/vendor/`. Bước tiếp: xác minh SKU (chạy thật `limit=1`, Capu xem billing chỉ có "Place Details Enterprise"), rồi thử 30 vendor.

## Phụ lục: chạy xác minh SKU limit=1

Run https://github.com/phungrk/tohong/actions/runs/46268737733 (2026-11-29 ~13:41 UTC): 1 Text Search (IDs Only) + 1 Place Details (mask 8 trường gồm primaryType/types); vendor marry_02105b9b1c6a không khớp (tên thô 0,256, địa chỉ không khớp); máy tính net luỹ kế T-241 = 0,014 USD. PR log https://github.com/phungrk/tohong/pull/146 (chỉ run-logs, 0 vendor). Chờ Capu xem Google Cloud Billing (có thể trễ ~24 giờ): chỉ có dòng "Places API Place Details Enterprise" cho lần gọi này thì xác minh xong, mới chạy thử 30 vendor.

Capu "merge #146": PR log xác minh SKU https://github.com/phungrk/tohong/pull/146 đã merge (chỉ run-logs, 0 vendor). Còn chờ Capu xem billing.

Capu xác nhận billing của run 46268737733 chỉ có "Place Details Enterprise" → xác minh SKU xong (primaryType/types không đổi SKU). Capu: "chạy thử 30 vendor".

## Phụ lục: thử 30 vendor bằng luật T-253 — 0/30

Run https://github.com/phungrk/tohong/actions/runs/46269646599: matched=0; lý do: name 16, business_status 5, few_reviews 3, address 2, type_veto 2, digits 1, no_result 1; 184 vendor bị bỏ trước khi tra (R0/R0b). Chi luỹ kế máy tính vẫn 0,014 USD. PR log https://github.com/phungrk/tohong/pull/147.
Điểm chẩn đoán cho thấy nhiều ca "name" có tên giống cao (raw 0,7–0,86, core đến 0,90) nhưng `address_match=0` (thứ tự kiểm khiến lý do ghi "name"). Giả thuyết (tự tin vừa): khớp địa chỉ là nút thắt — địa chỉ Google sau sắp xếp hành chính 2025 (bỏ cấp quận, đổi tên phường) không khớp địa chỉ nguồn kiểu cũ. Dừng chạy tiếp; cần đối chiếu địa chỉ từ artifact (proxy phiên chặn tải artifact).

## Phụ lục 5 (29/11): merge #147, tạo T-254

Capu: "merge #147, thêm log chuẩn hoá địa chỉ". PR https://github.com/phungrk/tohong/pull/147 (chỉ run log 46269646599 + preview rỗng) đã merge (6dfebf3). Tạo T-254 (bậc C, planner/vendor/images): log chẩn đoán ghi dạng chuẩn hoá các thành phần địa chỉ hai bên và thành phần lệch; không sửa hàm chuẩn address_match, không thêm request Google. Bậc C vì chạm công cụ gọi dịch vụ trả phí; Capu chưa uỷ quyền merge.
