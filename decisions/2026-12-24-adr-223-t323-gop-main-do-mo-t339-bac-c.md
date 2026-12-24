# ADR-223: #105 (T-323) sau gộp main gate RED → mở T-339, PR #105 thành bậc C

- Ngày: 2026-12-24 · Người quyết: Chief of Staff
- Engineering gộp main 5fe8997 vào #105 (head 972d41d) để giải xung đột với T-330/T-319 H5.
- Adversary soát riêng phần gộp: adv-08 ĐỎ — chat AI tải lại danh sách khách làm ô "Số khách dự kiến" giật tiêu điểm; Enter trong chat lưu nhầm số khách vào hồ sơ. Lỗi sinh ra từ cách gộp (main và 38c7427 đều không có).
- T-323 đã done → không evalplus được; làm như ADR-216: việc mới T-339 sửa trên cùng PR #105.
- Lỗi ghi đè số khách hồ sơ = dữ liệu người dùng → T-339 bậc C, và PR #105 merge theo bậc C (Capu merge hoặc nói rõ một câu), như ADR-211. Không hạ bậc.
- Ràng buộc: không thêm lại key màn Khách mời (adv-09 bắt T-318 H5).
- Sau merge: adv-08, adv-09 thành bất biến planner/front/guests cùng T-318 inv-001..003.
- #106 (T-325) chờ #105.
