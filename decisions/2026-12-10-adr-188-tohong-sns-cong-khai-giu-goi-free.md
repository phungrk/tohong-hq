# ADR-188: tohong-sns là repo công khai, giữ gói GitHub Free — gốc tin cậy cho secret của hệ thống đăng bài SNS

- Ngày: 2026-12-10
- Người quyết: Capu (trả lời Decision Request `inbox/capu/T-262-goc-tin-cay-secret.md` trong phiên claude.ai Project Tohong, 2026-12-10 05:36 +07: "B")
- Việc: T-262

## Đã quyết
- Chọn **phương án B**: chuyển `phungrk/tohong-sns` thành repo công khai, giữ gói GitHub Free.
- Hệ quả Capu chấp nhận: code và hàng chờ, kể cả bài nháp chưa duyệt nếu để chung repo, ai cũng đọc được.
- Lý do chọn so với A (GitHub Pro + riêng tư): không tốn phí tháng; environment secret, deployment branch và bảo vệ nhánh dùng được miễn phí ở repo công khai (nguồn: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).
- Đã loại C (giữ Free + riêng tư): không có lớp nào chặn agent đọc khoá ký duyệt.
- Sửa điểm 1 của ADR-187: repo vẫn là `tohong-sns`, nhưng công khai chứ không riêng tư.

## Việc chỉ Capu làm được (Chief of Staff không đổi cài đặt repo thay Capu)
1. Đổi `tohong-sns` sang công khai trong cài đặt GitHub.
2. Gỡ quyền admin của danh tính phiên agent trên `tohong-sns` (spec-critic đo được `admin: true`); lớp bảo vệ chỉ vững khi agent không tự đổi được environment và luật nhánh.
3. Sau khi hệ thống được dựng: tạo environment, đặt secret, bật bảo vệ nhánh theo hướng dẫn trong spec.

## Điều spec rework phải phản ánh
- Mọi thứ trong repo là công khai: không secret, không dữ liệu cá nhân; trang lịch và ảnh có thể phục vụ từ chính repo công khai.
- Repo công khai nhận được pull request từ fork của người lạ: không workflow nào dùng secret được chạy bằng trigger từ fork.
