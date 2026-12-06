# T-268: lượt discover thật — trang điểm toàn TP.HCM (06/12)

- Run: https://github.com/phungrk/tohong/actions/runs/47586181795 (REAL, thành công, ~70 phút). Trần đặt: Google 6,5 USD, Gemini 1 USD (ADR-176).
- Chi: 73 lượt Text Search ≈ **2,92 USD Google**; Gemini ≈ **0,68 USD** (cao hơn ước 0,3–0,6; còn 0,32 trong trần 1 USD). PR chỉ-sổ: https://github.com/phungrk/tohong/pull/157.

## Phân loại 384 kết quả duy nhất

| Lớp | Số |
| --- | --- |
| **Đủ điều kiện thêm (Gemini yes)** | **200** |
| Chờ duyệt — Gemini no | 47 |
| Chờ duyệt — Gemini unsure | 33 |
| Trùng vendor cũ | 22 |
| Nghi trùng vendor cũ | 24 |
| Gộp trùng trong kết quả mới / nghi trùng mới | 1 / 2 |
| Chi nhánh dư (quá 3/chuỗi) | 3 |
| Dưới 2 đánh giá (không thêm, INV-029) | 39 |
| Ngoài phạm vi TP.HCM | 13 |

## Bước tiếp

1. Merge PR sổ #157 (bước add đọc chi luỹ kế từ main).
2. Chạy add theo lô 30 cho 200 vendor (≈ 7 lô; ảnh ước 200 × ~0,014 ≈ 2,8 USD → tổng Google ≈ 5,7 USD < 10).
3. Danh sách chờ duyệt (80) và đề xuất nhận lại place_id cho vendor cũ nằm trong artifact `private/` của run (14 ngày) — phiên cloud không tải được artifact (proxy chặn); Capu tải ở trang run nếu muốn duyệt.
