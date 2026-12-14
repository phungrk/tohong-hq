# T-282 · Tiêu chí 8: user Clerk cũ đăng nhập lại vào onboarding mới (checklist, người kiểm)

Phụ thuộc cứng: T-283 phải deploy production TRƯỚC khi chạy script (bước 0). Code T-282 merge độc lập; việc CHẠY trên production, và vì thế việc đóng T-282, phụ thuộc T-283.

Vì sao là checklist: cần đăng nhập Clerk thật trên production sau khi Capu chạy script; eval tự động offline không có Clerk. Phần back của hành vi này (api/me trả couples rỗng, không 5xx, tạo couple mới sạch) đã có eval tự động `wipe_check.mjs --only 6`. Phần front (có mở onboarding hay không) cần việc front riêng, nên có eval tự động ở việc đó.

Điều kiện: script đã chạy `--execute` trên production (báo cáo remaining = 0). Dùng một tài khoản Clerk cũ đã từng có couple.

0. ĐIỀU KIỆN BẮT BUỘC TRƯỚC KHI CHẠY `--execute` (kiểm TRƯỚC, không phải sau): việc T-283 (`board/T-283.md`, front mở onboarding khi `/api/me` trả `couples` rỗng, bất kể `th_user`) đã `done` VÀ đã deploy lên production (kiểm: trên production, một tài khoản chưa có couple nhưng trình duyệt còn `th_user` thấy onboarding)? Có/không. Nếu KHÔNG: dừng, không chạy `--execute`; không có nhánh "ghi KHÔNG ĐẠT rồi đóng việc".

1. Trình duyệt SẠCH (cửa sổ ẩn danh, chưa có localStorage của app): đăng nhập tài khoản cũ. Thấy màn onboarding (chào mừng, rồi hỏi tên cô dâu/chú rể, ngày cưới...), KHÔNG thấy tên/ngân sách/khách/chat cũ ở bất cứ tab nào? Có/không.
2. Trình duyệt CŨ của chính user đó (localStorage còn `th_user` từ trước khi xoá): đăng nhập lại. Vẫn thấy onboarding (không rơi vào app trống không có hồ sơ)? Có/không. (Đã bảo đảm bởi bước 0: T-283 đã deploy trước khi chạy.)
3. Hoàn tất onboarding ở bước 1: vào app, hồ sơ chỉ có dữ liệu vừa nhập, ngân sách trống, danh sách khách trống, chat trống, gói là dùng thử? Có/không.
4. Mở DevTools > Network trong bước 1-3: không có yêu cầu nào tới /api trả 500? Có/không (404 cho id couple cũ chỉ được phép nếu app còn nhớ id cũ; app mới tải sạch thì không có).
5. Admin: trang thành viên mở được, danh sách couple trống hoặc chỉ có couple mới; yêu cầu kết nối và nâng cấp trống; trang vendor admin vẫn hiện giá/ẩn đã chỉnh trước đó? Có/không.
6. Tài khoản Clerk của user vẫn tồn tại (dashboard Clerk còn nguyên số user, đăng nhập bằng cùng email không phải đăng ký lại)? Có/không.
