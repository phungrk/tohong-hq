# ADR-206: Chữ chat người dùng thấy = câu báo + lời AI + dòng số; thay T-072 R6 ở dòng "Phù hợp vì"

- Ngày: 2026-12-22
- Người quyết: Chief of Staff (trong phạm vi Capu giao: sửa fail case UAT vòng 3)
- Việc: T-313, T-314 (code: T-322, việc engineering của T-313)

## Bối cảnh
- T-298 hành vi 1 ghi "tin AI lưu lại đúng bằng lời LLM" (sau bộ lọc R1-R4).
- T-313 cho máy chủ chèn câu báo (hỏi theo quận khi dữ liệu không có quận; không vendor nào khớp gu).
- T-314 cho máy chủ nối một dòng "Tab Ngân sách: …" sau lượt thêm khoản.
- T-072 R6 cho hồ sơ gu `korean` nhận cả thẻ `soft` khi ghi "Phù hợp vì" trong prompt chat, nên AI nói "hợp gu Hàn Quốc" với studio chỉ có gu nhẹ nhàng (lỗi UAT AI-03).

## Quyết định
- Chữ chat người dùng thấy và được lưu = câu báo của T-313 (nếu có) + lời LLM đã qua bộ lọc R1-R4 (không sửa từng byte) + dòng số của T-314 (nếu có), theo đúng thứ tự đó.
- T-298 hành vi 1 đọc theo câu trên; inv-012 planner/back/chat không đổi (vẫn xanh).
- T-072 R6 gạch 2 và gạch 4 bị thay **chỉ ở dòng "Phù hợp vì" của prompt chat**: dòng phong cách lấy đúng thẻ của vendor. Chấm điểm và xếp hạng ghép vendor giữ nguyên (ADR-026, ADR-183, inv-001, inv-011 planner/vendor/matching không đổi).
- `eval/T-072/check_4` sẽ đỏ nếu chạy lại; coi là lỗi thời theo ADR này, không sửa.

## Còn mở
- Tab Nhà cung cấp vẫn ghi "Hợp gu Hàn Quốc" theo R6: hỏi Capu có tách việc riêng không.
