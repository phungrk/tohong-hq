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

## Hoàn tất (06/12)

Vòng tự động theo ADR-176 phụ lục 1 (script của Chief, dừng khi lệch điều kiện): 6 vòng, mỗi vòng 75/75 bất biến PASS trên PR dữ liệu và pool chỉ thêm vendor google_places_. PR dữ liệu đã merge: tohong #158, #159–#164, #165 (chỉ sổ của lần add cuối, n=0). PR pool đã merge: tohong-back #92–#98.

- **Pool: 497 → 693 vendor (+196 trang điểm có ảnh thật).** 4/200 bỏ qua vì Google không có ảnh (no_photo).
- inv-017 trên tohong main: 196 vendor google_places hợp lệ.
- Request luỹ kế T-268: search 73, details 204, media 196 → Google ≈ 5,72 USD (đơn giá giả định spec) trên trần 10; Gemini ≈ 0,68 USD trên trần 1.
- Chưa làm: 80 tiệm chờ duyệt (Gemini no/unsure), 46 trùng/nghi trùng vendor cũ (đề xuất nhận lại place_id) — nằm trong artifact private của run 47586181795 (hết hạn ~20/12).

## Artifact private (Capu gửi 06/12)

- de_xuat_nhan_lai_place_id = 0; nghi_trung_vendor_cu = 24 (5 phone_only, 19 name_only). Chief đọc: ~6 có thể đúng là vendor cũ chưa có place_id (Hanah Bridal, Đẹpp Studio, Makeup mimi ↔ Mimi Beauty, Áo Dài Cưới Tài Lộc Gò Vấp — trùng SĐT; Makeup Myka ↔ Myka Makeup Academy, MyMy Makeup ↔ MyMy Makeup Academy & Studio — tên); phần lớn name_only là doanh nghiệp khác (vd TWedding ↔ Qwedding, Minh Khoa ↔ Hoàng Linh) — có thể là vendor mới bị chặn oan.
- 80 dòng chờ duyệt (Gemini no 47 / unsure 33; 18 makeup_artist) gửi Capu để chấm bằng AI Mode.
