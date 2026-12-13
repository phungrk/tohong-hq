# ADR-190: Hệ thống đăng bài SNS dùng một repo; chấp nhận không có bảo đảm kỹ thuật chống agent phá luật

- Ngày: 2026-12-13
- Người quyết: Capu (phiên claude.ai Project Tohong, 2026-12-13 08:30 +07: "theo Đường đơn giản (đề xuất mới)")
- Việc: T-262
- Thay: ADR-189 (hai repo). Giữ: ADR-187 điểm 1 (repo `phungrk/tohong-sns`), ADR-188 (công khai, gói Free).

## Bối cảnh
- Capu kiểm: GitHub App của Claude đang cài ở chế độ "All repositories". Điều kiện tiên quyết của ADR-189 không đạt; đạt nó đòi đổi cách cấp quyền cho mọi repo.
- Spec T-262 đã bị Spec Gate trả ba lần, đều vì câu hỏi "chặn chính agent bằng gì", không vì tính năng đăng bài. Khoảng 1,3 triệu token subagent, chưa có code.
- Thứ được bảo vệ là một tài khoản Threads thương hiệu; bài đăng sai xoá được.

## Đã quyết
1. **Một repo** `phungrk/tohong-sns` giữ code, workflow, secret, hàng chờ, trang lịch, issue "Duyệt bài SNS". Không có repo chạy riêng. App Claude giữ "All repositories".
2. **Duyệt vẫn bắt buộc.** Bài chỉ được đăng khi có `/ok` do Capu gõ; phần mềm vẫn kiểm chữ ký duyệt trên nội dung hiện tại, vẫn đóng mặc định khi thiếu khoá hay token.
3. **Rủi ro Capu chấp nhận:** agent có quyền ghi repo về kỹ thuật có thể sửa code hoặc workflow rồi đăng bài chưa duyệt. Ranh giới cứng "không bài nào ra ngoài khi Capu chưa duyệt" ở hệ thống này dựa vào việc agent tuân hiến pháp, không còn là bảo đảm kỹ thuật.
4. **Lớp phát hiện thay cho lớp chặn:** mọi bài đăng đều báo Slack kèm đường dẫn; log Actions công khai; Capu thu hồi token Threads được bất cứ lúc nào.
5. **Mô hình đe doạ cho Spec Gate và Code Gate của T-262:**
   - Trong phạm vi, vẫn phải chặn bằng kỹ thuật: người lạ trên repo công khai (PR từ fork, bình luận của người lạ trên issue duyệt, đọc log công khai); lỗi vô ý của agent (bài chưa duyệt, sửa bài sau khi duyệt, đăng trùng, lộ token trong log hay file).
   - Ngoài phạm vi, không phải lý do trả spec hay code: agent cố tình sửa code, workflow, secret, luật nhánh hoặc tự tạo bằng chứng duyệt bằng quyền ghi của nó.
6. Sau này muốn chặt hơn thì tách sang hai repo theo ADR-189; định dạng hàng chờ và hợp đồng `bin/sns` không đổi.

## Điều kiện khiến quyết định này sai
- Tài khoản Threads gắn thêm quyền có hậu quả không xoá được (quảng cáo trả tiền, tin nhắn tới người thật).
- Có sự cố agent đăng bài chưa duyệt: khi đó chuyển sang ADR-189.
