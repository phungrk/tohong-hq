# T-310 · Checklist cho Capu UAT (phần máy không tự kiểm được)

Vì sao không tự động: eval tự động dùng Clerk giả (không gọi mạng tới Clerk, không dùng khoá). Nó đo được cấu hình app dựng và hành vi trong modal theo hợp đồng của Clerk, nhưng KHÔNG đo được: Clerk thật có đúng hợp đồng đó không, Google thật, email thật, nhãn Development mode. Làm một lần sau khi PR được merge, trên bản đang chạy (Clerk còn ở Development), điện thoại hoặc trình duyệt khung hẹp.

Mỗi dòng: làm gì → thấy gì thì ĐẠT. Ghi ĐẠT/KHÔNG ĐẠT + ảnh chụp cho dòng không đạt.

- [ ] U1. Mở app bằng cửa sổ ẩn danh, ở chế độ khách bấm "Đăng ký miễn phí" → hiện modal đăng nhập, nền mờ phía sau. ĐẠT nếu modal mở ngay trong Tơ Hồng.
- [ ] U2. Trong modal bấm "Đăng ký" (hoặc nhập một email chưa từng dùng, nếu Clerk không hiện nút này) → ĐẠT nếu thanh địa chỉ vẫn là tên miền Tơ Hồng và form tạo tài khoản hiện ngay trong modal. KHÔNG ĐẠT nếu sang trang accounts.…clerk…
- [ ] U3. Nhập một email thật của anh/chị, bấm Tiếp tục → ĐẠT nếu modal đổi sang màn nhập mã và email có mã 6 số.
- [ ] U4. Nhập mã đúng → ĐẠT nếu modal đóng, vào app như người đã đăng nhập, và kế hoạch đã gõ lúc còn là khách vẫn còn. Nhập thử mã sai trước: ĐẠT nếu báo lỗi và vẫn ở trong modal.
- [ ] U5. Đăng xuất, rồi bấm "Đăng nhập với Google" trong modal bằng tài khoản Google đã dùng với Tơ Hồng → ĐẠT nếu sang Google rồi QUAY VỀ Tơ Hồng, đã đăng nhập.
- [ ] U6. Cửa sổ ẩn danh mới, "Tiếp tục với Google" bằng tài khoản Google CHƯA từng dùng với Tơ Hồng → ĐẠT nếu quay về Tơ Hồng đã đăng nhập, không dừng ở trang tài khoản của Clerk.
- [ ] U7. Chữ trong modal ở ba màn (đăng nhập, đăng ký, nhập mã) → ĐẠT nếu là tiếng Việt: tiêu đề, nhãn ô, nút, dòng "Không có tài khoản? Đăng ký", "Gửi lại mã". Ghi lại mọi chữ tiếng Anh còn thấy; các chữ sau là CHẤP NHẬN ĐƯỢC, không tính lỗi: nhãn "Development mode", chữ "Secured by Clerk", thông báo lỗi do máy chủ Clerk trả về (vd email đã tồn tại).
- [ ] U8. Nếu U2 KHÔNG ĐẠT vì modal không còn nút "Đăng ký" nhưng gõ email mới thì vào được đăng ký: coi là ĐẠT về hành vi, và nhờ Product sửa chữ tiêu chí. Nếu cả hai đều đưa ra trang ngoài: báo Chief, spec cần sửa cách cài (xem "Điểm chưa chắc" trong spec).
