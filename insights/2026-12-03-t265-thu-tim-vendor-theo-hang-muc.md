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

## Google AI Mode chấm 49 dòng, so với Gemini (04/12)

Capu chạy một session khác dùng Google AI Mode (qua trình duyệt) chấm 49 dòng, có nguồn dẫn (website, fanpage, Maps). Lưu ý: session đó dùng file đã có cột nhãn Gemini — câu hỏi gửi AI Mode không chứa nhãn Gemini, nhưng người chấm có thể bị ảnh hưởng (tự tin vừa về tính độc lập). Chi tiết (tên, nguồn) ngoài repo.

| | AI Mode yes | AI Mode no | AI Mode unsure |
| --- | --- | --- | --- |
| Gemini yes (40) | 37 | **0** | 3 |
| Gemini no (5) | 0 | 4 | 1 |
| Gemini unsure (4) | 3 | 0 | 1 |

- Đồng thuận 42/49 (86%); **không có ca nào trái ngược yes↔no** — mọi bất đồng đều liên quan "unsure".
- Theo AI Mode: vendor mới **23/30 yes (77%)**, 4 no, 3 unsure; vendor cũ 10/10 yes; **nhóm bị luật lọc loại 7/9 yes** → luật lọc (≥ 2 đánh giá, loại hình) đang loại oan thợ trang điểm thật.
- AI Mode phát hiện trùng: 2 ghim cùng một doanh nghiệp (Trâm Huỳnh Wedding / Trâm Makeup, 491 Lạc Long Quân); 5 dòng "Trang Beauty…" là 5 chi nhánh của một chuỗi (không phải spam). Tiệm áo dài bị nghi ngờ thực ra có trang điểm cô dâu (website có trang riêng).

## Kết luận (Chief)

1. Tìm theo hạng mục cho nguồn vendor mới chất lượng khá: ~3/4 kết quả mới là đúng thợ trang điểm cưới.
2. Gemini đủ tin làm bộ lọc vòng 1: khi Gemini nói yes, AI Mode không lần nào nói no (0/40); dòng unsure/no mới cần AI Mode hoặc người xem.
3. Cần thêm: gộp trùng (cùng SĐT/địa chỉ, chuỗi chi nhánh), nới luật lọc số đánh giá cho hạng mục trang điểm, và kế hoạch giá/gu cho vendor mới (câu hỏi mở ADR-175).
