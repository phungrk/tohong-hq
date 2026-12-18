# Spec T-295: Xoá hạng mục mẫu ở tab Ngân sách không bị tạo lại

## Ý định
Adversary T-294 (Code Gate, đọc code) báo: xoá một hạng mục mẫu ở tab Ngân sách thì `GET /budget` tạo lại nó, còn `GET /summary` đọc `budget.json` thô nên đếm thiếu cho tới lần lưu sau. Ý định: tab Ngân sách và Trang chủ phải nói cùng một sự thật về hạng mục sau khi tải lại (cùng nguyên tắc INV-C của T-285: ô Tổng quan cùng thước đo và cùng số với tab). Nguồn: `board/T-295.md`, `board/T-294.md`.

## Bằng chứng
Đã dựng lại bằng giao diện thật (front main 1e568e0 + code back thật main 74e7a2e, `eval/T-295/check.cjs`):
- Nút "Xoá hạng mục" (`Budget.jsx`, `!isVendorCat`) chỉ có ở hạng mục KHÔNG nằm trong 10 hạng mục có vendor. Đo: `decor`, `honeymoon`, `venue` không có nút. Trong 11 hạng mục mẫu chỉ **Dự phòng phát sinh (`reserve`)** có nút; ngoài ra là hạng mục người dùng tự thêm (id `c<số>`).
- Bấm xoá Dự phòng: front ghi `PUT /budget` với 10 hạng mục (không `reserve`). Ngay sau đó `GET /budget` trả 11, `reserve` quay lại với 18tr (6% của 300tr; backfill ở `api/budget.js`, đoạn "Backfill any template categories"). Tab hiện lại Dự phòng sau khi tải lại; xoá xong thực chất không có tác dụng.
- Trong lúc đó `GET /summary` đọc thô: `budget.spent_tr = 282` thay vì 300. Ô Ngân sách Trang chủ ghi "Còn 18tr", tab ghi "300tr / 300tr Cân đối". Đây là vi phạm INV-C của T-285 (ô Ngân sách ghi Còn/Vượt/Cân đối như tab).
- Ví dụ `decor` của adversary **không tái hiện được qua giao diện**: hạng mục có vendor không có nút xoá. Chỉ tới được bằng `PUT` trực tiếp hoặc dữ liệu cũ. Mức ảnh hưởng: số hạng mục có vendor ở ô Nhà cung cấp (T-293) đếm theo dữ liệu thô; trạng thái này người dùng thường không tạo ra được, nên **ngoài phạm vi** (xem "Không làm").
- Hạng mục tự đặt xoá được và giữ nguyên sau khi tải lại (không bị backfill vì id không thuộc mẫu): eval 2 xanh trên main, giữ làm chốt chặn hồi quy.
- Dữ liệu thật của người dùng: không truy cập được; không biết bao nhiêu cặp đôi đã lưu ngân sách thiếu Dự phòng. Giả định "có, vì nút xoá luôn hiện", tự tin ~60%.

## Giả thuyết
Nếu hạng mục mẫu không còn nút xoá và Trang chủ tính "đã phân bổ" theo đúng danh sách hạng mục mà tab hiện, thì không còn ca tab và Trang chủ lệch nhau về Ngân sách sau khi tải lại. Chỉ số bảo vệ: xoá hạng mục tự đặt vẫn bền; vendor/ô Nhà cung cấp theo T-293 không đổi; không thêm lần gọi API.

## Hành vi (người dùng thấy gì)
**Hướng chọn (mặc định, xem "Câu hỏi mở"):** hạng mục mẫu không xoá được.

Hạng mục mẫu = 11 hạng mục có id `venue, ceremony, photography, jewelry, attire, decor, makeup, transport, stationery, honeymoon, reserve` (nhận bằng id, không theo tên hiển thị). Hạng mục tự đặt = mọi hạng mục khác.

1. **Không có nút xoá ở hạng mục mẫu.** Mở chi tiết một hạng mục mẫu bất kỳ trong 11 (kể cả khi đã đổi tên): màn không có nút "Xoá hạng mục". Người dùng vẫn đổi tên, chỉnh số phân bổ, thêm/xoá mục con như cũ (muốn bỏ Dự phòng thì đặt số phân bổ về 0; không đổi luật rút/trả Dự phòng của T-194).
2. **Hạng mục tự đặt xoá được và xoá thật.** Mở hạng mục tự đặt: có nút "Xoá hạng mục". Bấm xong hạng mục mất khỏi tab; sau khi tải lại trang nó vẫn không có ở tab Ngân sách, `GET /budget` không trả nó, và `GET /summary` `budget.spent_tr` bằng tổng `allocated_tr` của `GET /budget`.
3. **Dữ liệu cũ thiếu hạng mục mẫu khớp tab.** Cặp đôi có ngân sách đã lưu không có `reserve` (đã xoá trước khi sửa, vì nút xoá từng hiện): tab Ngân sách vẫn hiện Dự phòng như cũ (hành vi `GET /budget` giữ nguyên). Khi đó ô Ngân sách ở Trang chủ phải ghi **cùng trạng thái** (Cân đối / Còn Xtr / Vượt Xtr) với dòng "Đã phân bổ" của tab, và `GET /summary` `budget.spent_tr` bằng tổng `allocated_tr` của `GET /budget` cùng lúc; không cần chờ lần lưu sau và không được ghi dữ liệu để làm điều đó (đọc thì không ghi).
4. **Không đổi.** `GET /budget` vẫn backfill hạng mục mẫu thiếu (kể cả `honeymoon` ở dữ liệu cũ); `vendors.total`, `category_ids`, `confirmed`, `empty` của `GET /summary` đúng như spec T-293 (đếm theo dữ liệu đã lưu, không backfill), và 5 eval T-293 giữ nguyên kết quả; Ô Khách mời, Kế hoạch; luật `PUT` (T-169 H3.6, giữ khoá lạ).

## Ràng buộc (vòi)
- Repo: `tohong-front` (`src/screens/Budget.jsx`: điều kiện hiện nút xoá) và `tohong-back` (`api/summary.js`: `budget.spent_tr`). Dựng trên main sau khi back#109 (T-294, đang sửa `api/summary.js`) merge hoặc rebase lên nó; **không sửa PR #109**; phần `vendors.*` của summary không đổi trong việc này. Nhánh `t-295-...`.
- Vùng: `planner/front/budget` (chính), chạm `planner/back` và `planner/front/home`.
- Bất biến đã đọc: `_shared/`; `planner/front/budget` inv-001..013; `planner/front/home` inv-001, 002, 005 (+ INV-C T-285 và INV-D T-293 chờ merge: spec này đưa Trang chủ về đúng INV-C, không đụng INV-D); `planner/back` inv-001 và `chat/` — spec này không vi phạm INV nào; không thêm khoá R2 mới (inv-001 planner/back).
- Không chạm: schema `budget.json`, payment, auth, dữ liệu cá nhân. Không thêm khoá mới vào tài liệu ngân sách.
- Bậc đề xuất: **B**, vì không đổi schema và không ghi dữ liệu. Nếu Capu chọn phương án A (dưới) thì **C**: đổi schema `budget.json`.

## Tiêu chí chấp nhận và eval
Chạy trong `/home/user/tohong-hq`; cần `npm ci` trong hai repo (front: vite + playwright; back: code thật).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Hạng mục mẫu (cả 11 id) không có nút "Xoá hạng mục"; hạng mục tự đặt có (điều 1, 2) | `node eval/T-295/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 1` |
| 2 | Xoá hạng mục tự đặt bền: sau tải lại tab không còn, `GET /budget` không tạo lại, `spent_tr` = tổng `GET /budget` (điều 2) | `node eval/T-295/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 2` |
| 3 | Ngân sách đã lưu thiếu Dự phòng: ô Ngân sách Trang chủ cùng trạng thái với tab, `spent_tr` = tổng `GET /budget` (điều 3) | `node eval/T-295/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 3` |

Trạng thái trên main hiện tại (đo): 1 ĐỎ ("hạng mục mẫu reserve còn nút Xoá"), 2 XANH (chốt chặn), 3 ĐỎ ("spent_tr=282 ... tổng 300"; ô Trang chủ "Còn 18tr", tab "Cân đối"). Chống lùi: eval T-293 `--only 1..5` và T-290 phải giữ xanh.

## Bất biến đề xuất (tầng 2)
INV-E (`planner/front/budget`): sau tải lại, "đã phân bổ" ở Trang chủ (`GET /summary` `budget.spent_tr` và trạng thái ô Ngân sách) luôn bằng tổng `allocated_tr` của danh sách mà tab Ngân sách hiện, kể cả khi ngân sách đã lưu thiếu hạng mục mẫu; và hạng mục mẫu không có nút xoá. Đo bằng `check.cjs --only 1` và `--only 3`.

## Không làm
- Không đổi `GET /budget` thôi backfill (không "xoá hẳn" hạng mục mẫu).
- Không đổi cách đếm `vendors.*` của `GET /summary` (T-293 điều 3): dữ liệu thiếu hạng mục có vendor (`PUT` trực tiếp, hoặc dữ liệu cũ thiếu `honeymoon`) vẫn có thể làm ô Nhà cung cấp đếm thiếu so với tab. Giao diện hiện không tạo được trạng thái này; nếu cần, mở việc riêng (và sửa điều 2d T-293, vốn giả định xoá hạng mục có vendor là xoá hẳn nhưng người dùng không làm được).
- Không đổi bất kỳ số liệu, luật Dự phòng/Tuần trăng mật (T-194), tên hiển thị hạng mục.
- Không migration, không ghi lại ngân sách cũ.

## Câu hỏi mở
Capu có muốn người dùng **xoá hẳn** được Dự phòng phát sinh không? Spec này chọn **không** (phương án B, bậc B, chỉ sửa front + cách tính ở back; muốn bỏ thì đặt số về 0). Phương án A (cho xoá hẳn) cần `budget.json` ghi nhớ hạng mục mẫu đã xoá để `GET /budget` thôi tạo lại: đổi schema dữ liệu người dùng, bậc C, và phải viết lại eval 1, 3. Nếu Capu không trả lời thì giữ B.
