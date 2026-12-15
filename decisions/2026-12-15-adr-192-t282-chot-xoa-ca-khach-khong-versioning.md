# ADR-192: T-282 — Capu chốt xoá cả dữ liệu chế độ khách; bucket không versioning

- Ngày: 2026-12-15
- Người quyết: Capu ("xoá cả khách, bucket không có versioning")
- Việc: T-282, T-284

## Quyết định
1. Xoá cả couple do người dùng chế độ khách (`guest_*`) tạo và `data/users/guest_*.json`. Đúng mặc định của spec T-282, không cần sửa script.
2. Bucket `wedding-planner-chat-data` không bật versioning (Capu kiểm trong Cloudflare). Khôi phục chỉ có một đường: thư mục sao lưu trên máy Capu (`~/tohong-wipe-backup/<thời-điểm>/`), theo mục "Rủi ro" của spec.
3. Câu hỏi hoàn tiền/báo trước không còn: dry-run 2026-12-15 cho `subscriptions_active = 0`, `connect_open = 0` (handoffs/T-284-dry-run-2026-12-15.md).
4. Capu tự chạy `--execute` trên máy mình. Sau khi chạy: Capu gửi dòng JSON cuối; Chief ghi kết quả và kiểm tiêu chí 8 (checklist-8) cùng Capu.
