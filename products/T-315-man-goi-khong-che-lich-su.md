# Spec T-315: màn gói đóng được, câu chưa trả lời không mất

## Ý định
Cặp đôi hết lượt dùng thử vẫn đóng được màn gói để đọc lại cuộc cũ, và câu vừa hỏi mà chưa được trả lời không mất (UAT lần 3, TC-AI-08; `board/T-315.md`). Không đổi giá, gói, số lượt, cách tính lượt, cách thanh toán.

## Bằng chứng
- UAT lần 3 (21/12/2026, app thật, chế độ khách, front 720aef9): nút X trên màn "Mở khóa Tơ Hồng AI" không đóng được; câu chưa trả lời mất khi mở lại cuộc cũ.
- Code `tohong-front` main 1f55f37: nút X là hình vẽ, không bấm được (`src/screens/chat/paywall.jsx`).
- Code `tohong-back` main 4db308a: hết lượt thì server từ chối TRƯỚC khi lưu tin (`api/coupleChat.js`, mã 402). Vì vậy server không có câu đó; chỉ máy người dùng giữ được.
- Chưa có số liệu bao nhiêu người gặp: GIẢ ĐỊNH mọi người hết lượt đều gặp nút X chết, tự tin ~95%.

## Giả thuyết
Nếu màn gói đóng được và câu đã hỏi còn đó, người hết lượt ít bỏ app hơn và quay lại hỏi tiếp khi có lượt. Chỉ số bảo vệ: số yêu cầu chọn gói không giảm; số câu AI trả lời miễn phí không tăng.

## Thuật ngữ
- **Màn gói**: màn "Mở khóa Tơ Hồng AI" phủ lên khung chat.
- **Câu bị từ chối**: tin người dùng gửi (gõ tay, bấm gợi ý, "Thử lại nhận định" hoặc "Gửi lại") mà server trả 402 (hết lượt).
- **Cuộc đã lưu**: cuộc có trong danh sách "Gần đây" (server đã nhận ít nhất một tin). **Cuộc chưa lưu**: cuộc mới, chưa tin nào được nhận.

## Hành vi (người dùng thấy gì)
**Đóng màn gói**
- Màn gói (danh sách gói, mọi vai trò, còn hay hết nút thử thêm) có một nút bấm tên trợ năng "Đóng màn gói", vùng bấm tối thiểu 44x44, là nút X ở góc trên phải.
- Bấm một lần thì màn gói biến mất, khung chat vẫn mở, cuộc đang xem đọc và cuộn được từ tin đầu tới tin cuối. Kết quả giống bấm Back một lần.
- Sau khi đóng, chuyển cuộc, mở cuộc mới, đóng rồi mở lại khung chat không tự bật lại màn gói. Màn gói hiện lại khi có câu bị từ chối. Việc tự hiện lúc tải app hết lượt giữ như cũ.
- Màn "Chờ Tơ Hồng hướng dẫn thanh toán" giữ nút "Quay lại trò chuyện" như cũ.

**Câu bị từ chối**
- Câu đó nằm trong khung chat như tin của người dùng, ngay dưới nó có dòng chữ "Chưa được trả lời" và nút "Gửi lại". Không có bong bóng trả lời hay chấm đang gõ cho nó.
- Trong một cuộc, các câu chưa được trả lời luôn nằm cuối cuộc (sau mọi tin đã được nhận), theo thứ tự gửi. Gõ gửi hai lần là hai câu, kể cả trùng chữ.
- Cuộc đã lưu: câu còn đó khi đóng/mở lại khung chat, chuyển sang cuộc khác rồi quay lại, và tải lại app trên cùng máy, kể cả khi người dùng rời cuộc trước lúc server kịp từ chối. Chỉ hiện ở đúng cuộc đã hỏi, hiện khi lịch sử cuộc đó tải xong.
- Cuộc chưa lưu: câu còn đó khi đóng/mở lại khung chat. Bấm "Cuộc trò chuyện mới", mở cuộc khác hoặc tải lại app thì bỏ. Khi cuộc đó được lưu (một câu sau được nhận), các câu chưa trả lời đi theo cuộc đó.
- Câu chỉ được giữ trên máy. Nó thuộc dữ liệu tài khoản: đăng xuất là mất. Nó không được gửi đi đâu (server, analytics) cho tới khi người dùng bấm gửi lại.

**Gửi lại**
- Bấm "Gửi lại" gửi đúng nguyên văn câu đó, một lần, vào đúng cuộc đó.
- Khi một câu trả lời đang chạy, nút "Gửi lại" không bấm được.
- Server nhận (bắt đầu trả lời, kể cả khi người dùng đã rời cuộc): dấu "Chưa được trả lời" và nút biến mất, câu chỉ xuất hiện một lần, cả sau khi tải lại.
- Vẫn hết lượt: màn gói hiện lại, câu vẫn một bản kèm dấu và nút.
- Lỗi khác trước khi server nhận (mất mạng, 429, 500): câu giữ nguyên dấu và nút, không nhân bản. Cách báo lỗi không bắt buộc.
- Có thêm lượt ("Thử thêm 3 lượt" hoặc gói được kích hoạt) không tự gửi câu nào.

**Cuộc mới**
- "Cuộc trò chuyện mới" chỉ có lời chào: không tin cũ, không câu chưa trả lời của cuộc đã lưu, không "Gửi lại", ô nhập trống.

**Không thêm lượt**
- Đóng màn gói, đọc lịch sử, mở lại khung chat, tải lại app không gửi yêu cầu chat và không gọi gia hạn thử. Gửi tiếp khi hết lượt vẫn bị từ chối và hiện màn gói.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-315-man-goi-dong-duoc` · Vùng: `planner/front/paywall`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/{paywall,auth,navigation,layout}`. Không vi phạm; phải giữ: paywall INV-001..004, auth inv-004 (đăng xuất sạch), navigation inv-001/002 (đóng lớp không để lại bước Back chết).
- Câu lưu trên máy: chỉ localStorage/sessionStorage, khoá tiền tố `th_`, không nằm trong danh sách khoá thiết bị (để đăng xuất xoá được). Không IndexedDB, không cookie.
- Markdown chat (BotMarkdown) giữ nguyên.
- Không chạm: `tohong-back`, giá, gói, cách tính lượt, gia hạn thử, yêu cầu nâng cấp.
- Bậc lưới lọc đề xuất: C, vì chạm cổng trả phí và lưu nội dung chat của người dùng trên máy.

## Tiêu chí chấp nhận và eval
Mọi eval: `node eval/T-315/check.cjs --only <n>` (đặt `TOHONG_FRONT_REPO` để trỏ repo khác).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Nút "Đóng màn gói" (>=44x44) đóng màn gói ở mọi biến thể; chat còn mở, đọc được tin đầu và tin cuối; không tự bật lại khi chuyển cuộc | `eval/T-315/c1-dong-man-goi.sh` |
| 2 | Câu bị từ chối hiện một lần kèm "Chưa được trả lời" và "Gửi lại", còn sau khi đóng màn gói và đóng/mở khung chat | `eval/T-315/c2-cau-con-do.sh` |
| 3 | Ở cuộc đã lưu, câu còn sau khi chuyển cuộc và tải lại, đúng cuộc, đúng thứ tự, chỉ lưu dưới khoá tài khoản, không gửi đi đâu | `eval/T-315/c3-mo-lai-cuoc-cu.sh` |
| 4 | Cuộc mới sạch; câu của cuộc chưa lưu bị bỏ khi mở cuộc mới | `eval/T-315/c4-cuoc-moi-sach.sh` |
| 5 | "Gửi lại" đúng cuộc, đúng một lần; được nhận thì hết dấu; bị từ chối hoặc lỗi thì không nhân bản | `eval/T-315/c5-gui-lai.sh` |
| 6 | Đóng, đọc, mở lại, tải lại, thử thêm lượt không tự gửi chat, không tự gia hạn; gửi khi hết lượt vẫn ra màn gói | `eval/T-315/c6-khong-them-luot.sh` |

## Bất biến đề xuất (tầng 2)
- Màn che khung chat vì hết lượt luôn đóng được bằng một nút bấm được, đóng xong đọc được lịch sử (eval c1).
- Số yêu cầu chat gửi đi bằng số lần người dùng tự bấm gửi; số lần gia hạn thử bằng số lần người dùng bấm "Thử thêm" (eval c6).
- Chữ chat lưu trên máy chỉ nằm dưới khoá tài khoản `th_` (eval c3).

## Không làm
- TC-PAY-01, TC-ONB-06, NL-04; đổi giá, gói, số lượt, thanh toán.
- Đồng bộ câu chưa trả lời sang máy khác hoặc lưu ở server.
- Dải báo "hết lượt" hay nút mở màn gói mới trong chat.
- Câu lỗi vì lý do khác 402 ở lần gửi đầu (mất mạng, 500): giữ hành vi cũ.
- Luồng "Tìm nhà cung cấp": đi qua luồng này rồi quay lại chat, màn gói có thể tự hiện lại (đóng được như trên) và câu của cuộc chưa lưu có thể mất.

## Câu hỏi mở
Câu chưa trả lời chỉ giữ trên máy đã hỏi (đăng xuất là mất) có đủ không? Spec mặc định là đủ; muốn thấy ở máy khác thì phải sửa máy chủ và là việc riêng.
