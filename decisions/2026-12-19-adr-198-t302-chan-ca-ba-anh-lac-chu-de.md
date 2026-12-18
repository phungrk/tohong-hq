# ADR-198: Chặn ảnh lạc chủ đề của cả ba vendor CEM Bridal, Tài Nguyễn Makeup Academy, An Lee Wedding

- Ngày: 2026-12-19
- Người quyết: Capu
- Việc: T-302

## Bằng chứng
- Spec `products/T-302-anh-vendor-sai-chu-de.md`: lọc theo từ khoá lạc chủ đề trên ghi công ảnh ra 3 ca (CEM Bridal Studio "Phượng Hoàng Nhà Phố…", Tài Nguyễn Makeup Academy "Đóng la phông - trần vách thạch cao", An Lee Wedding "Quanh Nhà Ăn Uống (Review Dạo)").
- Chief hỏi chặn luôn hai ca sau cùng CEM không; Capu: "có" (2026-12-19).

## Quyết định
1. Cả ba ca vào mảng `blocked` của blocklist ảnh (đúng mặc định spec v2). Khu du lịch Bình Quới 2 ("tincay group") không chặn, để công cụ liệt kê ở trạng thái `moi` cho người xem.
2. Không gọi Google/dịch vụ trả phí để lấy ảnh thay thế; thẻ vendor dùng hình minh hoạ đúng hạng mục.
