# ADR-189: Hệ thống đăng bài SNS chạy ở một repo riêng nằm ngoài tầm với của agent

- Ngày: 2026-12-10
- Người quyết: Capu (trả lời Decision Request `inbox/capu/T-262-agent-va-capu-chung-tai-khoan.md` trong phiên claude.ai Project Tohong, 2026-12-10 21:09 +07: "A")
- Việc: T-262

## Vấn đề
Phiên agent và Capu dùng chung tài khoản GitHub `phungrk`. Trong repo mà agent ghi được, luật nhánh và review không tách được "Capu duyệt" khỏi "agent tự làm" (`handoffs/T-262-D2.md`, defect 1).

## Đã quyết
- Chọn **phương án A**: hai repo.
  - `phungrk/tohong-sns` (công khai, ADR-188): nơi agent làm việc — code, và nhánh `claude/…` chứa bài agent đề xuất.
  - Một **repo chạy** công khai thứ hai (tên đề xuất `phungrk/tohong-sns-runner`), **không cấp cho GitHub App của Claude**: giữ workflow, environment secret, hàng chờ đã nhận, trang lịch, issue "Duyệt bài SNS". Nó chạy code của `tohong-sns` tại đúng một mã commit do Capu ghi tay trong repo chạy.
- Cơ sở đã kiểm: token của GitHub App thay mặt người dùng chỉ chạm được tài nguyên mà cả người dùng lẫn App đều có quyền (https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app).
- Cái giá Capu chấp nhận: mỗi lần phát hành sửa tay một dòng mã commit; mỗi repo mới muốn agent dùng phải cấp tay cho App.
- Đã loại: B (giữ một repo, chấp nhận rủi ro bằng ADR) và C (dừng tự đăng).
- Việc bậc C "Capu tự merge" ở hệ thống này nghĩa là: Capu tự ghi mã commit mới vào repo chạy.

## Điều kiện tiên quyết, chỉ Capu làm được
1. GitHub App của Claude trên tài khoản `phungrk` phải ở chế độ "Only select repositories" và không chọn repo chạy. **Chưa kiểm** chế độ hiện tại.
2. Tạo repo chạy; không đặt secret nào trước khi điều 1 được xác nhận.

## Điều spec rework phải phản ánh
- Mọi câu về gốc tin cậy viết lại theo hai repo; agent không có quyền ghi nào ở repo chạy.
- Eval vẫn chạy trên code của `tohong-sns` qua hợp đồng `bin/sns`; workflow của repo chạy được kiểm tĩnh từ bản mẫu nằm trong `tohong-sns` (Capu chép sang).
- Cách phát hiện điều kiện 1 bị vi phạm (ví dụ một phép thử Capu chạy trước khi đặt secret).
