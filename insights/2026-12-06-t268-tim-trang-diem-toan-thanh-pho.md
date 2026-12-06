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

## Lô add 1 (06/12)

Capu: "merge #157 rồi chạy add lô đầu". Chief merge https://github.com/phungrk/tohong/pull/157 (05545b8), chạy add https://github.com/phungrk/tohong/actions/runs/47607243724 (limit 30): P268_ADDED n=30, 60 request ảnh (details + media). PR dữ liệu https://github.com/phungrk/tohong/pull/158 (bậc C — Capu xem ảnh rồi merge). Chief chạy 75 bất biến planner/vendor/** trên nhánh PR: 75/75 PASS (inv-017: 30 vendor google_places hợp lệ; inv-026: báo cáo nhận theo tên dựng lại đúng).

## Lô 1 lên app, lô 2 (06/12)

Capu: "merge #158 rồi chạy sync và lô tiếp". Chief merge https://github.com/phungrk/tohong/pull/158 (cef56ef); Sync → https://github.com/phungrk/tohong-back/pull/92: pool 497 → 527, chỉ thêm 30 vendor google_places (hạng mục makeup, có ảnh, giá estimate_default 3–8 triệu, gu trống), không vendor cũ nào đổi; Chief merge (e877dcd). Lô 2: run https://github.com/phungrk/tohong/actions/runs/47608181934, P268_ADDED n=30, PR https://github.com/phungrk/tohong/pull/159; 75/75 bất biến planner/vendor/** PASS trên nhánh PR.
