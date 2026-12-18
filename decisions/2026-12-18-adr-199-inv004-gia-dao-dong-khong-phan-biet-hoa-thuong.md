# ADR-199: inv-004 (planner/vendor) so "giá dao động" không phân biệt hoa thường

- Ngày: 2026-12-18
- Người quyết: Chief of Staff (phân xử bất biến lỗi thời theo CLAUDE.md; mức "Tự làm", báo sau)
- Việc: T-306 (Engineering của T-300, NL-03)

## Bối cảnh

Gate T-306 RED đúng một bất biến tầng 2: `eval/invariants/planner/vendor/inv-004-venue-so-gia-ban-voi-tong-theo-so-ban.py`, file đo `eval/T-274/thay-the/inv-004-check_8.mjs`. File đo đòi câu tóm tắt venue khớp `/giá dao động 4–9tr\/bàn/` (chữ "g" thường). Chữ thường chỉ có vì trước đó có mệnh đề "Tất cả còn lịch tháng N, ". Spec T-300 v2 (qua Spec Gate) Hành vi 4 bỏ mệnh đề này khi vendor chưa xác nhận lịch, nên câu đúng mới là "... Giá dao động 4–9tr/bàn." Output T-306 đúng nội dung bất biến (giá venue theo bàn 4–9tr/bàn, E1 ước tính không tính), chỉ khác chữ hoa đầu câu.

## Quyết định

Theo tiền lệ ADR-101/108/114/181: không sửa file đo cũ. Thêm bản thay `eval/T-306/thay-the/inv-004-check_8.mjs`, giống hệt bản T-274 trừ một điều: regex có cờ `i`. Trỏ inv-004 sang bản thay ngay, vì bản thay PASS cả trên main (back 74e7a2e) lẫn trên T-306 (worktree nhánh fix/t300-lich-trong-that), đã chạy kiểm.

Ý nghĩa INV-D (giá venue tr/bàn so với tổng theo số bàn) giữ nguyên; chỉ nới cách viết hoa của một cụm chữ không thuộc ý nghĩa bất biến.

## Ghi chú quy trình

Spec Gate T-300 đã chạy tầng 2 trên main (xanh) nhưng không thấy xung đột vì bản vá giả không chạm câu tóm tắt venue. Không tính lỗi ai; bể giàu hơn ở chỗ bất biến bớt phụ thuộc câu chữ.
