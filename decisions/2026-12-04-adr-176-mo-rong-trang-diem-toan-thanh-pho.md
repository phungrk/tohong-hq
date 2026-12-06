# ADR-176: Mở rộng tìm vendor trang điểm theo hạng mục ra toàn TP.HCM và đưa vendor mới vào pool

- Ngày: 2026-12-04
- Người quyết: Capu
- Việc: T-268 (spec), tiếp T-265/T-266

## Bối cảnh

Thử T-265 (3 quận, 12 request): 118 kết quả, vendor mới 23/30 là thợ trang điểm cưới thật theo AI Mode; Gemini lọc vòng 1 không sai ngược lần nào (Gemini yes → AI Mode no: 0/40); luật lọc ≥ 2 đánh giá loại oan 7/9. Tìm theo hạng mục không giúp nhận lại vendor cũ (mẫu kiểm 0/6). Chi tiết: insights/2026-12-03-t265-thu-tim-vendor-theo-hang-muc.md.

## Quyết định

Capu: "ok làm cho anh" sau khi Chief ước chi phí ~5–10 USD (Text Search ~3,5 USD cho ~22 quận/huyện; 1 ảnh/vendor mới ~3–5 USD; Gemini < 1 USD).

- Phạm vi: chỉ hạng mục trang điểm, toàn TP.HCM.
- Ngân sách duyệt: Google ≤ 10 USD, Gemini ≤ 1 USD; trần cứng chặn trước khi gửi.
- Vendor mới đi qua: Gemini vòng 1 → dòng unsure/no cho người (Capu) hoặc AI Mode xem → gộp trùng (SĐT, địa chỉ, chuỗi chi nhánh) → thêm vào dữ liệu với place_id + 1 ảnh Google, qua PR dữ liệu bậc C (Capu merge) rồi Sync.
- Giá: dùng khung ước tính theo hạng mục hiện có và nhãn "giá ước tính" (spec 002); gu để trống (điểm trung tính) — cho tới khi có quyết định riêng.
- Không ẩn, không xoá vendor cũ trong việc này (chưa quyết).

## Phụ lục 1 (06/12): các lô còn lại merge luôn

Capu: "các lô còn lại merge luôn" (sau lô 1 #158 và lô 2 #159). Chief tự merge các PR dữ liệu new-vendors/run-<n> còn lại của T-268 và PR pool Sync tương ứng, với điều kiện mỗi lô: 75 bất biến planner/vendor/** PASS trên nhánh PR; PR chỉ chứa makeup/vendors.json, báo cáo dựng lại, enrich-report.json và run-logs/T-268; pool sau Sync chỉ THÊM vendor google_places_ (không vendor cũ nào đổi). Lệch bất kỳ điều kiện nào thì dừng và báo Capu. Trần Google 10 USD / Gemini 1 USD luỹ kế giữ nguyên.
