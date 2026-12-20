# ADR-204: Clerk giả của eval T-310 và T-287 sửa theo Clerk thật (withSignUp là màn gộp)

- Ngày: 2026-12-20
- Người quyết: Chief of Staff
- Việc: T-310, T-311, T-287

## Bằng chứng
- Adversary (Code Gate T-311) đọc mã clerk-js 5.128.3 (bản clerk-react 5.x tải): `withSignUp` bật màn gộp; dòng "Không có tài khoản? Đăng ký" chỉ hiện khi không ở màn gộp. Eval `eval/T-311/adv-01.cjs` đỏ trên PR tohong-front #104.
- Clerk giả `eval/T-310/lib.cjs` giả định ngược lại → tầng 1 xanh sai.
- Clerk giả `eval/T-287/lib.cjs` thiếu `SignUp` → cách làm đúng (`signUpUrl`/nút + `<SignUp>`) làm eval T-287 sập.

## Quyết định
- Đây là sửa bộ đo cho đúng Clerk thật, không phải sửa eval cho khớp code: hành vi và tiêu chí T-310 không đổi.
- `eval/T-310/lib.cjs`: `withSignUp` → màn gộp, không có chữ "Đăng ký".
- `eval/T-287/lib.cjs`: chỉ thêm `SignUp`; mọi kiểm của T-287 cho kết quả y hệt trên main (xanh 7/7).
- Kiểm lại: main đỏ T-310 1-4, xanh 5-6; PR #104 đỏ eval 1; hai cách đúng (signUpUrl + SignUp, nút tự vẽ + SignUp) xanh T-310 1-4,6 và T-287 1-7.
