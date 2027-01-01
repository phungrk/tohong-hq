# ADR-247: INV-005 (vendor-images) tìm cột bảng so sánh theo tên vendor, không chỉ chữ đầu

- Ngày: 2027-01-01
- Người quyết: Chief of Staff, phân xử bất biến lỗi thời. Spec critic báo ở T-358 D2.
- Việc: T-358. Chạm `eval/invariants/planner/front/vendor-images/lib/no_visible_label.cjs` (bước S4 của INV-005).

## Bối cảnh

- Capu (2027-01-01, T-358 điểm 1): bỏ `name.split(' ')[0]`. Bảng so sánh phải hiện đủ tên để phân biệt vendor.
- Bước S4 của INV-005 tìm cột bảng so sánh bằng một phần tử có chữ đúng bằng chữ đầu của tên (`'Hong'`, `'Khong'`, `'Tot'`).
- Vì vậy mọi bản code làm đúng ý Capu đều làm INV-005 đỏ. Spec critic đã kiểm trên bản dựng đúng spec v2: eval 1–7 PASS, INV-005 FAIL "không thấy cột Hong".
- Tính chất INV-005 đo vẫn đúng: không có chữ ảnh minh hoạ nào nhìn thấy, ô ảnh hỏng có đúng một `role=img`. Chỉ cách tìm cột đã lỗi thời.

## Quyết định

- S4 nhận phần tử có chữ đúng bằng chữ đầu **hoặc** bắt đầu bằng chữ đầu kèm dấu cách (tức đủ tên, vd "Hong Studio").
- Các kiểm khác của S4 và của INV-005 giữ nguyên.
- Không thấy cột thì vẫn đỏ như cũ.
- Đây không phải sửa bất biến cho khớp code. Đây là cập nhật cách đo theo ý định mới của Capu. Bản code cũ vẫn phải qua.

## Kiểm

- INV-005 PASS trên front main `dc79e02` (chữ đầu).
- INV-005 PASS trên bản dựng đúng spec T-358 v2 (đủ tên, `scratchpad/fix358`).

## Kèm theo

- `spec_returns` của T-358 là 2. Lần trả này do bất biến lỗi thời, không do ý định mơ hồ.
- Product chỉ sửa câu "không vi phạm bất biến nào" trong spec, trỏ tới ADR này, rồi `respec`.
