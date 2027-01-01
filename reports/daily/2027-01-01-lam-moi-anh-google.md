# 2027-01-01 — Chạy bù làm mới ảnh Google (ADR-183 phụ lục 6)

- Nhắc việc trig_01Josjvg98hoYZp7q3w9hccC bắn 02:13 UTC.
- Capu duyệt (chat 2027-01-01): merge tohong#171 (log lượt bị chặn tháng 12), đóng tohong#176 (chỉ sửa enrich-report).
- Sổ hạn mức tháng 1: reset, used=0, allowed=900 (dry run 53074406247).

## Lượt 1 — run 53096592482
- 120 vendor làm mới, 240 request (120 details + 120 media), 0 lỗi.
- PR dữ liệu tohong#178: so dữ liệu chỉ đổi `google_photos` (121 bản ghi), 0 vendor mất ảnh; bể planner/vendor/** 102/103 (inv-008 matching đỏ do khung API giả, sửa ADR-246, không liên quan dữ liệu) → merge 156b925.
- Sync pool lần đầu đỏ do test back phụ thuộc ngày → T-360 sửa (back#123). Sync lại 53111278530 → back#124: 198 vendor đổi ảnh, 79 ảnh 26 ngày (đã ẩn lúc phục vụ) rời pool, 0 đổi trường khác; bể planner/vendor/** 103/103 PASS → merge 0f7cce2, deploy Cloudflare 53113042426 success.
- Đóng back#106, #121 (PR pool cũ của run-6/run-8, bị back#124 thay).

## Lượt 2 — run 53109899170
- 119 vendor làm mới, 239 request; 1 vendor gỡ vì place_id 404 (Hân Tuệ makeup, google_places_33d0836e65fe → makeup/removed_vendors.json).
- Sau lượt: PHOTO_AGE vendors=400, over_hide=0.
- PR dữ liệu tohong#179 đỏ inv-026 (name-match-accepted.csv còn id đã gỡ) → T-361. Chưa merge, chưa sync.

## Tổng
- Request tháng 1: 479 / 950 (0 USD).
- Vendor có ảnh hiện được (dữ liệu nguồn): ~200/401 trước → 400/400 sau lượt 2 (ảnh lượt 2 lên app khi T-361 xong).
