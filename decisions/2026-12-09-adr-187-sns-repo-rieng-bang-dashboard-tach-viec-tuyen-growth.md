# ADR-187: Hệ thống đăng bài SNS — code ở repo riêng tohong-sns; bảng bài đăng trên dashboard tách việc; tuyển bộ phận Growth (Biên tập viên)

- Ngày: 2026-12-09
- Người quyết: Capu (trả lời Chief of Staff trong phiên claude.ai Project Tohong, 2026-12-09 22:01 +07: "1. đã tạo tohong-sns… 2. tách riêng 3. có")
- Việc: T-262 (spec hệ thống đăng bài SNS), T-281 (bảng bài đăng trên dashboard)

## Đã quyết
1. **Code của hệ thống đăng bài SNS nằm ở repo riêng `phungrk/tohong-sns`** (Capu đã tạo, riêng tư, đã thêm vào phiên). Không đặt trong tohong-hq.
   - Lý do: hiến pháp cấm code sản phẩm trong sổ cái; token Threads và khoá ký duyệt không nằm trong repo mà mọi agent HQ đều ghi được.
   - Trạng thái hoạt động của agent vẫn hiện chung một dashboard vì dashboard đọc sổ cái (`scripts/export_dashboard.py` đọc `board/`, `ledger/events.jsonl`, `org/roster.json`), không đọc repo code.
   - Thay cho lựa chọn trước đó "đặt trong tohong-hq" (Chief of Staff đề xuất sai ngày 2026-11-30, trước khi đọc hiến pháp).
2. **Bảng trạng thái bài đăng trên dashboard là việc riêng (T-281)**, không gộp vào T-262.
   - Lý do: T-262 đã có 11 tiêu chí; bảng này chạm repo `tohong-hq-dashboard`.
3. **Lập bộ phận nội dung ngay bây giờ.** Chief of Staff hiện thực bằng cách tuyển ghế `growth` đã có sẵn trong `org/roster.json` ("Bản tin, nội dung, kéo cặp đôi tới Tơ Hồng"), vai gọi là **Biên tập viên**: thêm `.claude/agents/growth.md` và một dòng trong danh sách bộ phận của `CLAUDE.md`.
   - Đây là thay đổi ngoài sổ cái: workflow mở pull request, Capu duyệt. Bộ phận chỉ có hiệu lực khi PR đó được merge.
   - Phạm vi đợt đầu của T-262 không đổi: hàng chờ + duyệt + đăng. Biên tập viên chỉ đưa được bài vào hàng chờ sau khi hệ thống của T-262 được merge.

## Còn mở
- Tên ghế: Capu nói "Biên tập viên"; Chief of Staff dùng id `growth` vì roster đã có ghế này. Capu đổi tên trong PR nếu muốn.
- Ai soát nội dung bài trước khi tới Capu: file vai ghi mặc định của `task.py` (adversary) và ranh giới cứng (mỗi bài Capu `/ok`). Bộ kiểm nội dung riêng cho bài viết chưa có spec.
- Gói GitHub của tài khoản quyết định environment secret có dùng được ở repo riêng tư hay không (phát hiện của Spec Writer trong `handoffs/T-262-v1.md`); chưa kiểm.
