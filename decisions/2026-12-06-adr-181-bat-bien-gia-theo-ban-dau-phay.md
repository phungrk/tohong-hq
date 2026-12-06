# ADR-181: inv-004/inv-005 (planner/vendor) đổi file đo theo định dạng giá dấu phẩy của T-273/T-274

- Ngày: 2026-12-06
- Người quyết: Chief of Staff
- Việc: T-274 (đã merge https://github.com/phungrk/tohong-back/pull/100)

Sau khi merge T-274 (Capu duyệt: lời AI ghi giá giống thẻ, dấu phẩy, 1 chữ số thập phân), hai bất biến planner/vendor đỏ trên back main vì file đo T-183 cố ý giữ định dạng prompt cũ ("dòng 'Theo số bàn' gửi AI giữ dấu chấm (không đổi prompt)"):
- inv-004: "Giá: a-btr/bàn" chỉ nhận số nguyên; thấy "Giá: 4-4,6tr/bàn".
- inv-005: mong "Theo số bàn: ≈ 4.6tr/bàn"; thấy "4,6tr/bàn".

Gate T-274 (vùng planner/back/chat) không chạy bất biến planner/vendor nên không bắt được — lỗ hổng quy trình: việc đổi chuỗi prompt chat phải chạy cả bất biến planner/vendor (ghi nhận; đề xuất gate chạy thêm vùng có bất biến đọc prompt chat).

Quyết định: theo tiền lệ ADR-101/108/114 (đổi file đo khi định dạng hiển thị đổi có chủ đích), tạo eval/T-274/thay-the/inv-004-check_8.mjs và inv-005a.mjs — giống hệt bản T-183, chỉ đổi đúng các biểu thức đo định dạng prompt (Giá cho phép ",d"; Theo số bàn dấu phẩy). Tính chất bất biến (giá venue theo bàn so với tổng theo số bàn; một số khách hiệu lực) không đổi. Cả hai PASS trên back main e76e848.
