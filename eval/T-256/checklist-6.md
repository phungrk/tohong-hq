# T-256 tiêu chí 6: luồng claim khách -> Clerk phía front không đổi khi token hợp lệ

Vì sao là checklist: `AuthedApp` chỉ dựng sau khi Clerk đăng nhập thật (xem lý do ở checklist-3.md). Phía server đã có eval máy (back_check.mjs --only 2).

Cách kiểm: tohong-front chạy với khoá Clerk test, back local. Mở trang chưa đăng nhập (localStorage dùng được), tạo hồ sơ, rồi đăng nhập một tài khoản Clerk test.

1. Trước đăng nhập, `localStorage.th_guest_token` có dạng `guest_<uuid v4>` không? Phải CÓ.
2. Ngay sau đăng nhập, Network có đúng một `POST /api/claim` với thân `{"guestToken":"<đúng giá trị trên>"}` và header Authorization là JWT Clerk (không phải guest_) không? Phải CÓ.
3. Claim trả 200 thì `localStorage.th_guest_token` bị xoá không? Phải CÓ. Claim trả lỗi (chặn route bằng 500) thì App vẫn hiện bình thường, không lỗi trắng trang không? Phải CÓ.
4. Sau đăng nhập, hồ sơ cặp đôi vừa tạo khi còn là khách có hiện ra dưới tài khoản Clerk không? Phải CÓ.
5. Trong phiên mà localStorage bị chặn (như checklist-3 bước 2) rồi đăng nhập: có KHÔNG có `POST /api/claim` nào gửi đi không (không claim token trong bộ nhớ)? Phải KHÔNG có yêu cầu claim.
