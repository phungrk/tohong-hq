# ADR-195: Mẫu số ô Nhà cung cấp bỏ cả Dự phòng phát sinh và hạng mục tự thêm

- Ngày: 2026-12-16
- Người quyết: Capu
- Việc: T-285, T-293, T-294

## Bằng chứng
- Câu hỏi mở `products/T-285-trang-chu-ke-hoach-menu-dung-du-lieu.md` dòng 86. Capu: "bỏ dự phòng phát sinh khỏi mẫu số" (2026-12-16).
- Spec T-293 mở rộng sang mọi hạng mục không có chỗ chốt vendor (nhận theo id); Spec Gate chấp nhận là hệ quả hợp lý (board/T-293.md). Chief hỏi lại; Capu: "ok, bỏ cả hạng mục tự thêm" (2026-12-16).

## Quyết định
1. Mẫu số ô Nhà cung cấp ở Trang chủ = hạng mục ngân sách có chỗ chốt vendor (10 id mặc định), không gồm `reserve` và hạng mục người dùng tự thêm. Spec T-293 giữ nguyên như đã qua Spec Gate.
2. Thay ca 4f của spec/eval T-285 ("11 hạng mục") bằng thước của T-293 khi T-294 merge; Chief viết ADR thay eval cùng lúc với việc chuyển INV-C/INV-D vào `planner/front/home/`.
