# ADR-208: T-323 — khung báo lỗi Khách mời cuộn bên trong là ngoại lệ của layout INV-007

- Ngày: 2026-12-22
- Người quyết: Chief of Staff (Code Gate T-323, adversary accept note)
- Việc: T-318, T-323

## Bối cảnh
- Spec T-318 H4c: lỗi ghi sau khi đã Back khỏi hộp → dòng báo trên màn Khách mời, không che vĩnh viễn điều khiển nào.
- Bản v2 (front#105, 38c7427): khung báo tối đa 30% màn, nhiều dòng thì cuộn bên trong, mới nhất ở trên.
- Khung đó có scrollTop > 0 nằm ngoài mọi lớp phủ — trái tinh thần layout INV-007 (bản chạy được hiện không đo ca có báo).

## Quyết định
- Chấp nhận khung báo lỗi của màn Khách mời là ngoại lệ có tên của INV-007: chỉ khung báo lỗi ghi (H4c), tối đa 30% chiều cao màn, mọi dòng đóng được bằng chuột và bàn phím (adv-06).
- Không sửa INV-007. Ngoại lệ khác cần ADR riêng.
- Khi merge #105: inv-001..003 (eval/T-318/bat-bien-cho-merge/) cùng adv-02, adv-07 (dạng bất biến "tải lại không đè lần ghi đã thành công") vào eval/invariants/planner/front/guests/ nếu xanh trên main.
