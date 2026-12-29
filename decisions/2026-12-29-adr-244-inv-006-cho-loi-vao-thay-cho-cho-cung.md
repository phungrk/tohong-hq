# ADR-244: inv-006 chờ đến khi nút vào đăng nhập hiện ra, không chờ cứng 800 ms

- Ngày: 2026-12-29
- Người quyết: Chief of Staff
- Việc: T-357. Cách đo này chạm `planner/front/auth/inv-006`, `eval/T-310` và `eval/T-311/adv-01`.

## Bối cảnh

- Gate T-357 trên head `3dbe0e8` cho 94/95 PASS; chỉ đỏ ở `planner/front/auth/inv-006`.
- inv-006 cũng đỏ trên front main `57fc042`. Kết quả chập chờn theo tốc độ máy: có đợt main và nhánh cùng PASS 4/4, có đợt cả hai đều đỏ.
- Nguyên nhân: hàm `openModal` trong `eval/T-310/lib.cjs` chờ cứng 800 ms rồi tìm nút vào đăng nhập. Trên máy chạy eval, nút hiện sau khoảng 0,9–1,1 giây. Hàm không thấy nút nên báo "không mở được modal".

## Quyết định

- Thay đoạn chờ cứng 800 ms bằng vòng chờ: chờ đến khi có một nút "Đăng ký", "Đăng nhập" hoặc "Mở menu" hiện ra, tối đa 8 giây, rồi chờ thêm 300 ms cho trang ổn định.
- Điều bất biến đo không đổi:
  - vẫn phải mở được modal từ nút nhìn thấy;
  - vẫn phải có lối "Đăng ký";
  - vẫn phải xong trong modal.
- Nút không hiện sau 8 giây thì vẫn đỏ như cũ. Nghĩa là cách đo không nới cho code, chỉ bỏ cuộc chạy đua với lúc trang tải.
- Đây không phải sửa eval cho khớp code: inv-006 đỏ cả trên main đang chạy, trước khi có thay đổi của T-357.

## Kiểm

- Chạy inv-006 ba lần trên main `57fc042` và ba lần trên nhánh T-357 `3dbe0e8` bằng `eval/T-310/lib.cjs` mới: 6/6 PASS (log `/tmp/claude-0/s/106576737155/scratchpad/inv006/`).
- Sau khi sửa, gate T-357 chạy lại; kết quả ở `eval/T-357/gate-latest.json`.
