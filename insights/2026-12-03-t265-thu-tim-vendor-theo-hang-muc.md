# T-265: kết quả chạy thật — tìm vendor trang điểm theo hạng mục (Quận 3, Quận 10, Phú Nhuận)

- Chạy: Chief, 03/12, công cụ PR https://github.com/phungrk/tohong/pull/152 (fa3bb2c, qua Code Gate T-266), uỷ quyền ADR-175 phụ lục 1. 12 request (ước 0,48 USD theo đơn giá giả định 0,04), dừng tự nhiên (hết trang), không lỗi.
- Nội dung Google chi tiết nằm ngoài repo (scratchpad phiên); file này chỉ số đếm và vendor_id.

## Số liệu

| Chỉ số | Giá trị | Mẫu số |
| --- | --- | --- |
| Kết quả duy nhất | 118 | 6 truy vấn |
| Nhiễu (lọc) | 9 (ít đánh giá 4, sai loại hình 5) | |
| Trùng vendor cũ đã có place_id | 13 — **toàn vendor hạng mục khác** (áo cưới, chụp ảnh, hoa) | |
| **Mẫu kiểm tìm lại (vendor trang điểm đã có place_id)** | **0/6** | 6 |
| **Vendor trang điểm chưa place_id nhận lại** | **1/11** (qua SĐT) + 1 trùng SĐT tên khác | 11 |
| Vendor mới | 94 (5 có tên giống vendor cũ) | |
| precision (tỉ lệ đúng vendor cưới) | chờ Capu chấm 50 dòng mẫu | |

## Đọc nhanh (Chief, trước khi có nhãn)

1. **Tìm theo hạng mục không tìm lại được vendor cũ**: 0/6 vendor trang điểm đã biết chắc có trên Maps ở 3 quận này không xuất hiện trong 118 kết quả. Google xếp theo độ nổi, nên kho vendor marry.vn và kho Google gần như là hai tập khác nhau.
2. Vì thế "nhận lại place_id cho vendor cũ" bằng cách này gần như không hiệu quả (1/11).
3. Nguồn **vendor mới** dồi dào: 94 ứng viên mới chỉ với 12 request ở 3 quận. Có dùng được hay không phụ thuộc tỉ lệ đúng (Capu chấm) và việc bổ sung giá/gu (câu hỏi mở ADR-175).
4. 13/118 kết quả là tiệm áo cưới/studio đã có trong pool ở hạng mục khác — nhiều tiệm cưới làm trọn gói, nên có thể cần gắn thêm hạng mục trang điểm cho họ (đề xuất, chưa đo).

## Gemini chấm 49 dòng mẫu (04/12)

Capu: "dùng gemini chấm luôn 50 dòng đó đi". File mẫu thực có 49 dòng (30 mới, 10 cũ, 9 nhiễu — chỉ có 9 kết quả nhiễu). Mô hình `gemini-flash-latest`, nhiệt độ 0; lượt 1 không tra web (49 lần gọi), lượt 2 tra Google Search cho dòng chưa chắc (17 lần). Đầu ra chi tiết (tên, lý do) ngoài repo.

| Nhóm | yes | no | unsure |
| --- | --- | --- | --- |
| Mới (30) | 21 | 5 | 4 |
| Cũ (10) | 10 | 0 | 0 |
| Nhiễu bị luật lọc (9) | 9 | 0 | 0 |

- "no" của Gemini hợp lý khi đọc lý do: trường đào tạo thẩm mỹ (2), cửa hàng mỹ phẩm, phụ kiện cưới, studio chụp ảnh em bé.
- Cả 9 dòng bị luật lọc coi là nhiễu (ít đánh giá / sai loại hình) Gemini đều chấm yes → luật lọc có thể đang loại oan vendor thật; cần nhãn của Capu để xác nhận.
- Rủi ro thấy được: 5 dòng cùng tên "Trang Beauty Nail, Nối Mi, Gội Đầu, M…" ở 5 place_id khác nhau (có dấu hiệu ghim trùng/spam) — Gemini chấm yes 4/5, không tự phát hiện trùng. Một tiệm áo dài được chấm yes (đáng ngờ).
- **Chưa đo được độ đúng của Gemini**: cần nhãn của Capu chấm độc lập (không xem nhãn Gemini) rồi so.
