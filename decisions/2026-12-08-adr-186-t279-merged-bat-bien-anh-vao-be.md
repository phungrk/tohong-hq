# ADR-186: T-279 merged — bất biến ảnh theo tuổi vào bể

- Ngày: 2026-12-08
- Người quyết: Capu (merge #169; "merge #105 và #104"), Chief of Staff (chuyển bất biến theo ADR-028)
- Việc: T-276, T-279

## Đã merge
- https://github.com/phungrk/tohong/pull/169 (Capu, 0dc2144): lịch làm mới hằng tuần, cổng hạn mức tháng, fetchedAt, lọc tuổi khi sinh pool.
- Sync 48087040480 → https://github.com/phungrk/tohong-back/pull/105 (Chief, bc7cd66): thêm fetchedAt cho 377 ảnh + VENDOR_PHOTOS_AS_OF 2026-12-08; 0 vendor mất ảnh; 86/86 bất biến planner/vendor/** + INV-A PASS trước merge.
- https://github.com/phungrk/tohong-back/pull/104 (Chief, b0326a4, head 16ac883 = bản adversary accept): ẩn ảnh Google theo đồng hồ lúc phục vụ; xếp hạng đọc bản ghi pool.

## Bất biến chuyển vào eval/invariants/planner/vendor/images/ (PASS trên main mới tohong 0dc2144+ / back b0326a4)
- inv-050 (INV-A, T-276): ảnh Google trong pool có fetchedAt, tuổi tại VENDOR_PHOTOS_AS_OF thuộc (-1, 25).
- inv-051 (INV-C, T-276): back chỉ trả ảnh Google có fetchedAt và tuổi < 25 ngày tính tới lúc yêu cầu.
- inv-052 (INV-035 v2, T-276): điều kiện của ngoại lệ lịch làm mới (cổng hạn mức tháng, chỉ SKU ảnh). Chỉ đổi dòng tìm inv-035 gốc sang thư mục của chính nó.
- inv-035: chỉ sửa dòng chú thích "NỢ ĐÃ GHI … xoá khi T-137 xong" thành ngoại lệ lâu dài theo ADR-184; phép đo không đổi.
- Trước đó trong ngày: inv-018, inv-019 (planner/vendor), inv-011 (matching).
