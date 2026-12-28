# ADR-241 — T-355: máy chủ lưu ghi chú + dấu đã chốt; danh sách trên máy tự lên tài khoản

- Ngày: 2026-12-28 · Capu quyết ("Ok", trả lời câu hỏi của Chief of Staff trong phiên, theo khuyến nghị của product ở `handoffs/T-355-v1.md`).
- Quyết định:
  - Máy chủ lưu theo hồ sơ: vendor đã lưu, ghi chú riêng, dấu "Đã chốt", dấu đã bỏ. Chỉ thêm dữ liệu mới, không sửa dữ liệu cũ, không chạy di trú.
  - Danh sách vendor đang nằm trên máy người dùng tự đưa lên tài khoản một lần khi mở app, chỉ với hồ sơ thuộc tài khoản đó.
- Ràng buộc kèm (từ Spec Gate, `handoffs/T-355-D1.md` B1): spec phải tách luật cho hai nguồn — danh sách cũ trên máy và vendor khách vừa lưu — để vendor khách vừa lưu không bị mất im lặng.
- Bậc giữ C: Capu đọc Diff hành vi và tự merge.
