# T-354 · Checklist thử tay (bản xem trước của PR)

Vì sao không tự động: eval dùng máy chủ Clerk giả, không mô phỏng được trình duyệt thật chặn cookie, webview hay Google thật.
**Cảnh báo:** các dòng đăng nhập, đăng ký tạo tài khoản thật và ghi dữ liệu thật (Clerk bản dev). Chỉ dùng tài khoản thử của Capu.

Mỗi dòng trả lời có/không. "Có" hết là đạt. Dòng nào không dựng được tình huống (không thấy dải báo chặn lưu trữ) thì ghi "không đo được".

| # | Làm | Thấy |
| --- | --- | --- |
| U1 | Mở app trong trình duyệt hay webview mà dải báo "chặn lưu trữ" hiện. Nhập hồ sơ, đăng ký bằng email | Trang không tải lại, hồ sơ vẫn đó |
| U2 | Sau U1, xem đầu màn khi đang đăng nhập | Có dải báo danh sách vendor đã lưu sẽ mất, không có nút |
| U2b | Tải lại trang rồi đăng nhập lại nếu bị hỏi | Hồ sơ vẫn đó, dải báo ở U2 vẫn hiện |
| U3 | Lặp U1, bấm Google | Đã thấy dòng báo mất dữ liệu trước khi bấm |
| U4 | Chrome, Settings, chặn mọi cookie, mở app | Ghi lại: app vào được hay trang trắng (phát hiện 2 của spec) |
| U5 | Safari riêng tư trên iPhone | Ghi lại: có dải báo chặn lưu trữ hay không |
