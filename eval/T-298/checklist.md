# Checklist T-298 tiêu chí 4 (nhãn agent trên giao diện)

Vì sao là checklist: nhãn "BUDGET-AGENT" do front tự vẽ khi bấm chip chủ đề, chỉ hiện trong phiên chạy thật sau cú bấm; tohong-front không có môi trường DOM test (không jsdom/testing-library). Engineering có thể thay bằng test tự động nếu thêm được mà không đổi `package.json` ngoài phạm vi (nếu thêm thì ghi vào bàn giao).

Chạy trên bản build của tohong-front, đăng nhập một cặp đôi có hồ sơ, mở màn Chat AI. Mỗi dòng trả lời có/không.

1. Bấm chip "Ngân sách". Trong cả ba bong bóng AI hiện ra (thẻ ngân sách, lời nhận định đang stream, lời nhận định đã xong), có chữ nào khớp `-agent` (không phân biệt hoa thường), kể cả dạng chữ hoa do CSS? Đúng = KHÔNG (đạt).
2. Lặp lại cho chip "Khách mời", "Timeline", "Checklist", "Vendor": có nhãn dạng GUEST-AGENT, TIMELINE-AGENT, PLANNER-AGENT, VENDOR-AGENT? Đúng = KHÔNG.
3. Bấm chip "Ngân sách": thẻ ngân sách mini (card) và các gợi ý nhanh vẫn hiện như trước (không mất tính năng)?  Đúng = CÓ.
4. Gõ tay "xin chào" và gửi: bong bóng AI không có nhãn nào phía trên, không có khối mã, không có `{`/`"`: tên trường JSON? Đúng = KHÔNG có.
5. Tải lại trang, mở lại cuộc trò chuyện vừa rồi từ lịch sử: các bong bóng AI cũ không có nhãn agent, không có khối "MATCHING DEBUG" (kể cả tin đã lưu trước khi sửa)? Đúng = KHÔNG có.
