# T-255 tiêu chí 10 · Khách đăng nhập: chờ gộp (claim) xong mới quyết "chưa có couple"

Vì sao là checklist tay: `POST /api/claim` do khung đăng nhập Clerk gọi; harness eval build không có Clerk (`VITE_CLERK_PUBLISHABLE_KEY` rỗng) nên không dựng được ca này bằng máy. Phần hậu quả nặng nhất (couple thứ hai, ghi đè) đã có lưới an toàn bằng máy ở `check.cjs --only 8`. Đây là phần còn lại: người dùng không thấy onboarding thừa.

Chuẩn bị: bản preview có Clerk thật; một trình duyệt sạch. Làm onboarding đầy đủ như khách (chưa đăng nhập) tới hết, vào được app (có `th_guest_token` và `th_user` trong localStorage). Dùng một email Clerk chưa từng dùng. Làm chậm `POST /api/claim` 3 giây (DevTools > Network > chặn/Throttle chỉ yêu cầu đó).

- [ ] Bấm đăng nhập bằng email mới. Trong 3 giây `/api/claim` đang chạy: trên màn hình KHÔNG xuất hiện sheet onboarding ("Bắt đầu" hay "BƯỚC n / 3"). Các tab ở trạng thái chờ (skeleton), không có chữ rỗng giả.
- [ ] Sau khi claim xong: thấy couple đã tạo lúc làm khách (ngân sách, số khách, tên) ở Trang chủ, Ngân sách, Kế hoạch. Không có onboarding. Tab Network: không có `POST /api/couples` nào sau khi đăng nhập.
- [ ] Làm lại với `/api/claim` bị chặn hẳn (trả 500). Sau khi claim lỗi: app không kẹt ở trạng thái chờ; hành vi theo mục 2-4 của spec (`/api/me` 2xx rỗng + `th_user` dùng được -> onboarding mở ở màn gu).
