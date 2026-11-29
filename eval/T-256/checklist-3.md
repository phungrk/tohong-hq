# T-256 tiêu chí 3: thông báo khi trình duyệt không lưu được dữ liệu

Vì sao là checklist: thông báo nằm trong chế độ khách của AuthGate (`GuestApp`), chỉ dựng khi build có `VITE_CLERK_PUBLISHABLE_KEY` và Clerk tải được; harness playwright của repo (xem eval T-255, T-061) build không có khoá Clerk nên `Root.jsx` dựng `<App/>` thẳng, không qua chế độ khách. Không tự động hoá được mà không gọi Clerk thật.

Cách kiểm chung: chạy `npm run dev` trong tohong-front với `VITE_CLERK_PUBLISHABLE_KEY` thật của môi trường test, chưa đăng nhập; trỏ `VITE_API_BASE` vào back local.

1. Mở trang trong cửa sổ bình thường (localStorage dùng được). Có thấy dòng chữ chứa "chặn lưu trữ" ở đâu không? Phải KHÔNG. (Banner cũ "Dữ liệu chưa được lưu... Đăng ký miễn phí" vẫn như trước.)
2. Mở DevTools > Console, chạy `Object.defineProperty(window,'localStorage',{get(){throw new DOMException('x','SecurityError')}})` rồi tải lại bằng cách mở trang với script chặn sẵn (Playwright `addInitScript`) hoặc dùng trình duyệt chặn "Block all cookies/site data". Sau khi App hiện ra, trên cùng có dòng chữ đúng: "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Hãy đăng nhập để lưu." không? Phải CÓ.
3. Dòng đó có nút/liên kết chữ "Đăng nhập" không, bấm vào thì hộp đăng nhập Clerk mở ra không (cùng hộp mở bởi "Đăng ký miễn phí")? Phải CÓ.
4. Bấm X "Ẩn thông báo" trên banner "Dữ liệu chưa được lưu" thì thông báo ở bước 2 có còn không? Phải CÒN (thông báo chặn lưu trữ không ẩn được trong phiên).
5. Trong tab Network, mọi yêu cầu tới API có header Authorization dạng `Bearer guest_<uuid v4>` (không bao giờ `guest_fallback`) không? Phải CÓ.
