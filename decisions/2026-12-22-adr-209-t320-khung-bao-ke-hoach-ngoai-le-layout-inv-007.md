# ADR-209: T-320 — khung báo lỗi màn Kế hoạch là ngoại lệ của layout INV-007 (như ADR-208)

- Ngày: 2026-12-22
- Người quyết: Chief of Staff
- Việc: T-320

## Quyết định
- Khung báo lỗi ghi của màn Kế hoạch (T-320 H6b) được cuộn bên trong, cùng điều kiện ADR-208: chỉ khung báo lỗi ghi, tối đa 30% chiều cao màn, mọi dòng đóng được bằng chuột và bàn phím, không che vĩnh viễn điều khiển nào, không đẩy danh sách.
- Chief đồng ý ba diễn giải của product ở T-320 v3:
  - Thêm lỗi khi hộp còn mở: báo trong hộp (hộp giữ chữ); đã Back khỏi hộp hoặc thêm từ gợi ý AI: dòng báo trên màn Kế hoạch.
  - "Thao tác ghi sau thành công thì dòng báo mất" chỉ tính thao tác làm sau khi dòng đã hiện; áp cho cả dòng báo sửa/xoá.
  - Thêm từ gợi ý AI lỗi: gợi ý còn đó, có dòng báo.
- Không sửa INV-007.
