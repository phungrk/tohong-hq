# ADR-175: Thử tìm vendor theo hạng mục trên Google Maps trước khi đổi hướng nguồn vendor

- Ngày: 2026-12-03
- Người quyết: Capu
- Việc: T-265

## Bối cảnh

314/497 vendor trong pool chưa có ảnh (312 chưa có place_id). Dò ngược từng vendor marry.vn hiệu quả thấp (run 6: 0/30, run 7: 1/30; T-264: 5/10 với 10 ứng viên + SĐT). Capu đề xuất đảo hướng: tìm trực tiếp theo hạng mục trên Google ở TP.HCM, so place_id, chưa có thì thêm; xoá vendor không có place_id.

## Góp ý của Chief (Capu đã đọc)

1. Google không có giá/gu; engine ghép dùng 20% điểm ngân sách, 35% gu — vendor mới cần kế hoạch bổ sung giá/gu.
2. Xoá 63% pool quá mạnh (hạng mục như xe hoa còn 1/22); đề xuất ẩn vendor không ảnh, chỉ xoá khi có bằng chứng đóng cửa/không tồn tại.
3. So kết quả với vendor cũ bằng cả SĐT và địa chỉ, không chỉ place_id, để giữ dữ liệu giá cũ.
4. Nhiễu, giới hạn ~60 kết quả/truy vấn, chi phí ước 20–25 USD cho toàn bộ (vượt trần 2 USD), rủi ro điều khoản lưu nội dung Google (tự tin vừa).

## Quyết định

Capu: "đồng ý, giao Product viết spec thử 1 hạng mục". Thử 1 hạng mục, 2–3 quận, công cụ chỉ đo, trần ≤ 1 USD. Chưa quyết ẩn/xoá vendor và chưa duyệt ngân sách chạy toàn bộ.
