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
- **Câu bị từ chối**: tin người dùng gửi (gõ tay, bấm gợi ý chủ đề, "Thử lại nhận định" hoặc "Gửi lại") mà server trả 402 (hết lượt).
- **Cuộc đã lưu**: cuộc có trong danh sách "Gần đây" (server đã nhận ít nhất một tin). **Cuộc chưa lưu**: cuộc mới, chưa tin nào được nhận.

## Hành vi (người dùng thấy gì)
**Đóng màn gói**
- Màn gói (danh sách gói, mọi vai trò, còn hay hết nút thử thêm) có một nút bấm tên trợ năng "Đóng màn gói", vùng bấm tối thiểu 44x44, là nút X ở góc trên phải.
- Bấm một lần thì màn gói biến mất, khung chat vẫn mở, cuộc đang xem đọc và cuộn được từ tin đầu tới tin cuối. X đúng bằng Back một bước: lần Back ngay sau đó đóng khung chat và ở lại trang đang đứng, lần nữa về trang trước. Không có bước Back không làm gì, không rời chat sớm, màn gói không quay lại.
- Sau khi đóng, chuyển cuộc, mở cuộc mới, đóng rồi mở lại khung chat không tự bật lại màn gói. Màn gói hiện lại khi có câu bị từ chối. Việc tự hiện lúc tải app hết lượt giữ như cũ.
- Màn "Chờ Tơ Hồng hướng dẫn thanh toán" giữ nút "Quay lại trò chuyện" như cũ.

**Câu bị từ chối**
- Câu đó nằm trong khung chat như tin của người dùng, ngay dưới nó có dòng chữ "Chưa được trả lời" và nút "Gửi lại". Khi bị từ chối, dưới câu đó không còn gì khác của lượt ấy: không bong bóng trả lời, không chấm đang gõ, không thẻ chủ đề.
- Trong một cuộc, các câu chưa được trả lời luôn nằm cuối cuộc (sau mọi tin đã được nhận), theo thứ tự gửi. Gõ gửi hai lần là hai câu, kể cả trùng chữ.
- Cuộc đã lưu: câu còn đó khi đóng/mở lại khung chat, chuyển sang cuộc khác rồi quay lại, và tải lại app trên cùng máy, kể cả khi người dùng rời cuộc trước lúc server kịp từ chối. Chỉ hiện ở đúng cuộc đã hỏi, hiện khi lịch sử cuộc đó tải xong.
- Cuộc chưa lưu: câu còn đó khi đóng/mở lại khung chat. Bấm "Cuộc trò chuyện mới", mở cuộc khác hoặc tải lại app thì bỏ. Khi cuộc đó được lưu (một câu sau được nhận), các câu chưa trả lời đi theo cuộc đó.
- Câu chỉ được giữ trên máy. Nó không được gửi đi đâu (server, analytics) cho tới khi người dùng bấm gửi lại.

**Đăng xuất, chế độ khách, đăng nhập**
- Đăng xuất kiểu nào cũng vậy (nút ở tab này, đăng xuất ở tab khác, phiên hết hạn hoặc bị thu hồi): ngay khi app biết trạng thái đăng nhập đổi, không cần tải lại, mọi câu chưa trả lời biến khỏi bộ nhớ trình duyệt và bộ nhớ app, cả cuộc đã lưu lẫn chưa lưu. Người dùng sau trên máy đó không thấy, không gửi lại được. Câu đang chờ server mà bị từ chối sau lúc đăng xuất không được ghi lại.
- Đang đăng nhập mà tải lại app: câu của tài khoản còn nguyên.
- Chế độ khách: giữ câu như với tài khoản (cùng quy tắc ở trên, khoá `th_`).
- Khách đăng nhập (tại chỗ, hoặc qua trang đăng nhập rồi quay về): câu chưa trả lời của khách bị bỏ, không mang sang tài khoản, dù gộp dữ liệu thành công hay lỗi.

**Gửi lại**
- Bấm "Gửi lại" gửi đúng yêu cầu gốc vào đúng cuộc: cùng nguyên văn và cùng chủ đề kèm theo lúc gửi đầu (hoặc không kèm chủ đề nếu lúc đầu không có), không lấy theo màn đang đứng. Dữ liệu của chủ đề lấy bản hiện tại lúc gửi lại. Trên máy chỉ lưu tên chủ đề, không lưu dữ liệu (khách mời, ngân sách, timeline).
- Mỗi lần bấm ra tối đa một yêu cầu; chạm đúp tính một.
- Ngay sau khi bấm, nút bị vô hiệu (trạng thái `disabled`, vẫn nhìn thấy) tới khi server nhận hoặc từ chối, kể cả khi rời cuộc rồi quay lại.
- Khi trong khung chat đang xem có câu trả lời khác đang chạy, nút "Gửi lại" bị vô hiệu, bấm không gửi gì; xong thì bấm được lại.
- Server nhận (bắt đầu trả lời, kể cả khi người dùng đã rời cuộc): dấu "Chưa được trả lời" và nút biến mất, câu chỉ xuất hiện một lần, cả sau khi tải lại và cả trên màn đang mở lại cuộc đó.
- Vẫn hết lượt: màn gói hiện lại, câu vẫn một bản kèm dấu và nút.
- Lỗi khác trước khi server nhận (mất mạng, 429, 500): câu giữ nguyên dấu và nút (bấm được lại), không nhân bản. Cách báo lỗi không bắt buộc.
- Có thêm lượt ("Thử thêm 3 lượt" hoặc gói được kích hoạt) không tự gửi câu nào.

**Cuộc mới**
- "Cuộc trò chuyện mới" chỉ có lời chào: không tin cũ, không câu chưa trả lời của cuộc đã lưu, không "Gửi lại", ô nhập trống.

**Không thêm lượt**
- Đóng màn gói, đọc lịch sử, mở lại khung chat, tải lại app không gửi yêu cầu chat và không gọi gia hạn thử. Gửi tiếp khi hết lượt vẫn bị từ chối và hiện màn gói.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-315-man-goi-dong-duoc` · Vùng: `planner/front/paywall`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/{paywall,auth,navigation,layout}`. Không vi phạm. Gate vùng paywall KHÔNG chạy bất biến auth và navigation, nên luật đăng xuất và luật Back được đo bằng eval c1, c7, c8 của việc này.
- Câu lưu trên máy: chỉ localStorage/sessionStorage, khoá tiền tố `th_`, không nằm trong danh sách khoá thiết bị (để đăng xuất xoá được). Không IndexedDB, không cookie.
- Markdown chat (BotMarkdown) giữ nguyên.
- Không chạm: `tohong-back`, giá, gói, cách tính lượt, gia hạn thử, yêu cầu nâng cấp.
- Bậc lưới lọc đề xuất: C, vì chạm cổng trả phí và lưu nội dung chat của người dùng trên máy.

## Tiêu chí chấp nhận và eval
Mọi eval: `node eval/T-315/check.cjs --only <n>` (đặt `TOHONG_FRONT_REPO` để trỏ repo khác).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Nút "Đóng màn gói" (>=44x44) đóng màn gói ở mọi biến thể; chat còn mở, đọc được tin đầu và tin cuối; không tự bật lại khi chuyển cuộc; X đúng bằng Back một bước | `eval/T-315/c1-dong-man-goi.sh` |
| 2 | Câu bị từ chối hiện một lần kèm "Chưa được trả lời" và "Gửi lại", còn sau khi đóng màn gói và đóng/mở khung chat | `eval/T-315/c2-cau-con-do.sh` |
| 3 | Ở cuộc đã lưu, câu còn sau khi chuyển cuộc và tải lại, đúng cuộc, đúng thứ tự, chỉ lưu dưới khoá tài khoản, không gửi đi đâu | `eval/T-315/c3-mo-lai-cuoc-cu.sh` |
| 4 | Cuộc mới sạch; câu của cuộc chưa lưu bị bỏ khi mở cuộc mới | `eval/T-315/c4-cuoc-moi-sach.sh` |
| 5 | "Gửi lại" đúng cuộc, chạm đúp chỉ một yêu cầu, nút vô hiệu khi đang chờ hoặc có câu trả lời khác chạy; được nhận thì hết dấu; bị từ chối hoặc lỗi thì không nhân bản | `eval/T-315/c5-gui-lai.sh` |
| 6 | Đóng, đọc, mở lại, tải lại, thử thêm lượt không tự gửi chat, không tự gia hạn; gửi khi hết lượt vẫn ra màn gói | `eval/T-315/c6-khong-them-luot.sh` |
| 7 | Đăng xuất (cùng tab, tab khác, phiên hết hạn) xoá câu khỏi trình duyệt và app, không cần tải lại, kể cả khi lời từ chối về muộn | `eval/T-315/c7-dang-xuat.sh` |
| 8 | Chế độ khách đóng được màn gói, câu còn sau tải lại; khách đăng nhập thì câu bị bỏ | `eval/T-315/c8-khach.sh` |
| 9 | "Gửi lại" kèm đúng chủ đề lúc đầu, không theo màn đang đứng; bị từ chối không để lại thẻ hay bong bóng | `eval/T-315/c9-gui-lai-dung-chu-de.sh` |

Ghi chú c9: front hiện tại không có nút nào đưa tới được bấm gợi ý chủ đề hay "Thử lại nhận định" (chúng chỉ hiện sau lượt gửi kèm thẻ, mà không nút nào gửi như vậy). Chủ đề chỉ đi kèm qua màn đang đứng lúc hỏi hoặc từ khoá trong câu; c9 đo hai lối đó. Luật "Gửi lại đúng yêu cầu gốc, không để lại thẻ" áp dụng cho mọi lối gửi nếu sau này hiện ra.

## Bất biến đề xuất (tầng 2)
- Màn che khung chat vì hết lượt luôn đóng được bằng một nút bấm được, đóng xong đọc được lịch sử (eval c1).
- Số yêu cầu chat không vượt số lần người dùng tự bấm gửi hoặc gửi lại, chạm đúp tính một; số lần gia hạn thử không vượt số lần bấm "Thử thêm" (eval c5, c6).
- Chữ chat lưu trên máy chỉ nằm dưới khoá `th_` và không còn lại sau đăng xuất hoặc khi khách đăng nhập (eval c3, c7, c8).

## Không làm
- TC-PAY-01, TC-ONB-06, NL-04; đổi giá, gói, số lượt, thanh toán.
- Đồng bộ câu chưa trả lời sang máy khác hoặc lưu ở server.
- Dải báo "hết lượt" hay nút mở màn gói mới trong chat.
- Câu lỗi vì lý do khác 402 ở lần gửi đầu (mất mạng, 500): giữ hành vi cũ.
- Luồng "Tìm nhà cung cấp": đi qua luồng này rồi quay lại chat, màn gói có thể tự hiện lại (đóng được như trên) và câu của cuộc chưa lưu có thể mất.

## Sửa sau defect T-315-D1
- Câu "đăng xuất là mất" thành mục "Đăng xuất, chế độ khách, đăng nhập"; câu "giống Back một lần" nêu rõ từng bước Back; "Gửi lại một lần" thêm chạm đúp và trạng thái vô hiệu; thêm luật chủ đề gốc; thêm eval c7, c8, c9, mở rộng c1, c5.

## Câu hỏi mở
Câu chưa trả lời chỉ giữ trên máy đã hỏi (đăng xuất là mất) có đủ không? Spec mặc định là đủ; muốn thấy ở máy khác thì phải sửa máy chủ và là việc riêng.
