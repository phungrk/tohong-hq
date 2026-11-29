# T-256 tiêu chí 7: không sinh được UUID v4 thì không vào chế độ khách

Vì sao là checklist: cần Clerk (chế độ khách và hộp đăng nhập nằm trong AuthGate; harness playwright build không có khoá Clerk). Phần máy kiểm được ("không có yêu cầu API nào mang token sai dạng hay guest_fallback khi thiếu cả hai hàm") nằm ở ca 1g của `front_check.cjs --only 1`; ca 1f kiểm trang http thiếu `randomUUID` vẫn chạy bằng `getRandomValues`.

Cách kiểm: tohong-front với khoá Clerk test, chưa đăng nhập; Playwright `context.addInitScript` chạy `Object.defineProperty(crypto,'randomUUID',{value:undefined}); Object.defineProperty(crypto,'getRandomValues',{value:undefined})` trước mọi script.

1. Mở trang: có thấy hộp đăng nhập Clerk (không thấy App khách với tab ngân sách/kế hoạch) không? Phải CÓ hộp đăng nhập.
2. Trong Network, có yêu cầu nào tới API mang header `Authorization: Bearer guest_...` không? Phải KHÔNG.
3. Đăng nhập tài khoản Clerk test: App chạy bình thường, không lỗi trắng trang không (không còn chỗ nào gọi `crypto.randomUUID()` làm app chết)? Phải CÓ.
4. Đổi init script chỉ xoá `randomUUID` (vẫn có `getRandomValues`): App khách chạy, thấy token `guest_<uuid v4>` ở Authorization, không bị yêu cầu đăng nhập? Phải CÓ.
