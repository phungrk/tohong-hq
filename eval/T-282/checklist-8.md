# T-282 · Tiêu chí 8: user Clerk cũ đăng nhập lại vào onboarding mới (checklist, người kiểm)

Vì sao là checklist: cần đăng nhập Clerk thật trên production sau khi Capu chạy script; eval tự động offline không có Clerk. Phần back của hành vi này (api/me trả couples rỗng, không 5xx, tạo couple mới sạch) đã có eval tự động `wipe_check.mjs --only 6`. Phần front (có mở onboarding hay không) cần việc front riêng, nên có eval tự động ở việc đó.

Điều kiện: script đã chạy `--execute` trên production (báo cáo remaining = 0). Dùng một tài khoản Clerk cũ đã từng có couple.

1. Trình duyệt SẠCH (cửa sổ ẩn danh, chưa có localStorage của app): đăng nhập tài khoản cũ. Thấy màn onboarding (chào mừng, rồi hỏi tên cô dâu/chú rể, ngày cưới...), KHÔNG thấy tên/ngân sách/khách/chat cũ ở bất cứ tab nào? Có/không.
2. Trình duyệt CŨ của chính user đó (localStorage còn `th_user` từ trước khi xoá): đăng nhập lại. Vẫn thấy onboarding (không rơi vào app trống không có hồ sơ)? Có/không. (Cần việc front; nếu chưa có, ghi KHÔNG ĐẠT kèm "chờ việc front".)
3. Hoàn tất onboarding ở bước 1: vào app, hồ sơ chỉ có dữ liệu vừa nhập, ngân sách trống, danh sách khách trống, chat trống, gói là dùng thử? Có/không.
4. Mở DevTools > Network trong bước 1-3: không có yêu cầu nào tới /api trả 500? Có/không (404 cho id couple cũ chỉ được phép nếu app còn nhớ id cũ; app mới tải sạch thì không có).
5. Admin: trang thành viên mở được, danh sách couple trống hoặc chỉ có couple mới; yêu cầu kết nối và nâng cấp trống; trang vendor admin vẫn hiện giá/ẩn đã chỉnh trước đó? Có/không.
6. Tài khoản Clerk của user vẫn tồn tại (dashboard Clerk còn nguyên số user, đăng nhập bằng cùng email không phải đăng ký lại)? Có/không.
