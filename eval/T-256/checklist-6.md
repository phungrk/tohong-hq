# T-256 tiêu chí 6: luồng claim khách -> Clerk phía front (token lưu: không đổi; token bộ nhớ: claim một lần trong cùng phiên trang)

Vì sao là checklist: `AuthedApp` chỉ dựng sau khi Clerk đăng nhập thật (xem lý do ở checklist-3.md). Phía server đã có eval máy (back_check.mjs --only 2).

Cách kiểm: tohong-front chạy với khoá Clerk test, back local. Mở trang chưa đăng nhập (localStorage dùng được), tạo hồ sơ, rồi đăng nhập một tài khoản Clerk test.

1. Trước đăng nhập, `localStorage.th_guest_token` có dạng `guest_<uuid v4>` không? Phải CÓ.
2. Ngay sau đăng nhập, Network có đúng một `POST /api/claim` với thân `{"guestToken":"<đúng giá trị trên>"}` và header Authorization là JWT Clerk (không phải guest_) không? Phải CÓ.
3. Claim trả 200 thì `localStorage.th_guest_token` bị xoá không? Phải CÓ. Claim trả lỗi (chặn route bằng 500) thì App vẫn hiện bình thường, không lỗi trắng trang không? Phải CÓ.
4. Sau đăng nhập, hồ sơ cặp đôi vừa tạo khi còn là khách có hiện ra dưới tài khoản Clerk không? Phải CÓ.
5. Chặn localStorage như checklist-3 bước 2 (addInitScript), tạo hồ sơ, ghi lại token ở header Authorization của yêu cầu API (dạng `guest_<uuid v4>`). Đăng nhập tài khoản Clerk test bằng email/mật khẩu NGAY trong phiên đó (không tải lại, không đăng nhập mạng xã hội chuyển hướng). Network có đúng một `POST /api/claim` với `{"guestToken":"<đúng token vừa ghi>"}` và Authorization là JWT Clerk không? Phải CÓ. Hồ sơ vừa tạo có hiện dưới tài khoản Clerk không? Phải CÓ.
6. Như bước 5 nhưng tải lại trang trước khi đăng nhập: không có `POST /api/claim` nào gửi đi (token bộ nhớ đã mất) và App vẫn chạy bình thường không? Phải CÓ.
7. Chặn route `POST /api/claim` trả 500 ngay sau khi đăng nhập (token bộ nhớ hoặc token đã lưu): App vẫn chạy, có đúng một `POST /api/claim` trong lần đăng nhập đó (không tự thử lại) không? Phải CÓ. Với token đã lưu thì `th_guest_token` còn nguyên (chỉ xoá khi thành công) không? Phải CÓ.
8. Chặn localStorage kiểu "đọc được giá trị cũ sai dạng, ghi lỗi" (getItem trả `guest_fallback`, setItem ném lỗi), tạo hồ sơ rồi đăng nhập: Network có đúng một `POST /api/claim`, thân mang token bộ nhớ (v4), không có claim nào mang `guest_fallback` không? Phải CÓ.
