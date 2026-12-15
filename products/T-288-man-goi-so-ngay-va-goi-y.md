# Spec T-288: màn gói hiện đúng số ngày tới đám cưới và gợi ý gói theo đó

## Ý định
Câu "Đám cưới còn X ngày" và gói được gợi ý trên màn gói tính từ ngày cưới thật của cặp đôi, không ghi cứng 48 ngày và không luôn gợi ý gói 3 tháng. Không đổi giá gói, không đổi luồng thanh toán. Nguồn: UAT lần 2, NL-02 / TC-PAY-02 (theo brief `board/T-288.md`).

## Bằng chứng
- `tohong-front` main 62d0bad, đã đọc `src/screens/chat/paywall.jsx`: `const DAYS_LEFT = 48;` dùng trong câu "Đám cưới còn <b>{DAYS_LEFT} ngày</b> — gói <b>3 tháng</b> là đủ…"; `useState('m3')` chọn sẵn gói 3 tháng; nhãn "Hợp với bạn" gắn cứng vào gói `m3` (`rec: true`). Chắc chắn.
- Gói hiện có (`PLANS`): m1 = 1 tháng 99k, m3 = 3 tháng 249k, m6 = 6 tháng 399k, m12 = 12 tháng 599k (nghìn đồng); m1 mô tả "Cận ngày, cần gấp", m12 mang nhãn "Tiết kiệm nhất". Chắc chắn.
- Màn gói là lớp trong chat (`screens/chat/index.jsx`, `ChatTabWrapper`), không nhận dữ liệu couple. Ngày cưới có ở `GET /api/couples/:id/summary` → `profile.wedding_date` (đã dùng ở `Dashboard.jsx`, `Timeline.jsx`).
- Back `api/summary.js` tính `days_left = ceil((wedding_date UTC 00:00 − now)/86400000)`: lệch 1 ngày so với lịch Việt Nam trong khoảng 00:00-07:00 giờ VN (đã đọc, `tohong-back` main). Vì vậy spec KHÔNG dùng `days_left` của back mà tính ở front từ `wedding_date`; sửa back/Dashboard nằm ngoài phạm vi. Chắc chắn về công thức; mức ảnh hưởng thực tế chưa đo.
- Dòng NL-02 / TC-PAY-02 trong Claude Docs: KHÔNG đọc được trong phiên này (công cụ Claude Docs `read` không có ở Product). Chi tiết UAT lấy từ brief; Chief nên đối chiếu với sheet.
- Ngưỡng ngày → gói: GIẢ ĐỊNH, tự tin ~60%, không có dữ liệu mua hàng. Lấy theo độ dài từng gói (1 tháng = 30 ngày, v.v.): chọn gói ngắn nhất còn đủ phủ tới ngày cưới. Xem Câu hỏi mở.

## Giả thuyết
Nếu số ngày đúng và gói gợi ý khớp thời gian còn lại thì người dùng tin màn gói hơn và chọn đúng gói hơn (tỷ lệ `subscribe_clicked`/`paywall_shown` không xấu đi). Chỉ số bảo vệ: giá gói, số yêu cầu nâng cấp trên mỗi lần mở màn gói, lượt "Thử thêm 3 lượt" không đổi.

## Hành vi (người dùng thấy gì)
Định nghĩa. "Hôm nay" = ngày lịch theo múi giờ Asia/Ho_Chi_Minh của đồng hồ máy, bất kể múi giờ cài trên máy. "Ngày cưới" = phần `YYYY-MM-DD` ở đầu `profile.wedding_date` của `/api/couples/:id/summary` (chuỗi có thêm giờ như `2027-02-02T00:00:00.000Z` vẫn lấy đúng phần ngày đó). `N` = số ngày lịch từ hôm nay đến ngày cưới (cùng ngày = 0). "Biết ngày cưới" = có ngày cưới hợp lệ (đúng dạng, là ngày có thật trong lịch) và `N >= 0`. Mọi trường hợp khác (thiếu, `null`, sai dạng, ngày không tồn tại như 2027-02-30, đã qua, summary lỗi HTTP/mạng, chưa tải xong) là "không biết ngày cưới".

1. Biết ngày cưới, `N >= 1`: màn gói có dòng bắt đầu bằng đúng **"Đám cưới còn N ngày"** (N đúng, số nguyên không đệm), thay cho câu cũ. `N = 0`: dòng bắt đầu bằng **"Đám cưới diễn ra hôm nay"** và không có chữ "còn N ngày". Số 48 không xuất hiện trừ khi N thật sự là 48.
2. Gói gợi ý theo N (mặc định, xem Câu hỏi mở): `N <= 30` → 1 tháng; `31..90` → 3 tháng; `91..180` → 6 tháng; `>= 181` → 12 tháng (kể cả N lớn hơn 365).
3. Gói gợi ý: (a) là gói duy nhất mang nhãn **"Hợp với bạn"**; (b) được chọn sẵn, nghĩa là nút CTA đọc `Chọn gói <tháng> tháng · <giá>` của đúng gói đó; (c) được nêu trong dòng ở điều 1 dưới dạng `gói <tháng> tháng` (số tháng khớp, phần chữ còn lại tuỳ Engineering, nhưng không được nói "đủ tới ngày cưới" khi N lớn hơn thời hạn gói). Gói 12 tháng khi được gợi ý mang nhãn "Hợp với bạn" thay cho "Tiết kiệm nhất"; khi không được gợi ý vẫn mang "Tiết kiệm nhất".
4. Người dùng chọn tay gói khác: CTA đổi theo, nhãn "Hợp với bạn" vẫn ở gói gợi ý (không chạy theo lựa chọn).
5. Không biết ngày cưới: không có dòng nào bắt đầu bằng "Đám cưới" và không có số ngày nào trong màn gói; không có nhãn "Hợp với bạn"; chọn sẵn gói 3 tháng như hiện nay. Đang chờ summary: không hiện số ngày nào (kể cả 48), khi summary về thì áp dụng điều 1-3.
6. Không đổi: giá 4 gói (99.000đ, 249.000đ, 399.000đ, 599.000đ), chữ "Mở khóa Tơ Hồng AI", dòng "Thử thêm 3 lượt · miễn phí" và việc gọi `POST …/subscription/trial` đúng một lần khi bấm; gửi yêu cầu nâng cấp vẫn là đúng một `POST /api/couples/:id/upgrade-request` với thân chỉ có `plan` (`m1|m3|m6|m12`) và `contact` (nếu nhập); màn chờ sau đó vẫn ghi `Gói <tháng> tháng · <giá>`; chế độ chỉ xem (`viewer`) không đổi.

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-288-so-ngay-goi-y-goi` · Vùng (`area`): `planner/front`
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004) và `planner/front/{auth,budget,layout,loading,navigation,onboarding,vendor-images}`. Không mâu thuẫn: `layout/` (màn gói và dòng mới không gây cuộn ngang, không tràn khung), `loading/` (trạng thái chờ không nói dối: đúng điều 5), `navigation/` (Back đóng màn gói trước chat, không đổi). Decisions đã grep: ADR-171/191/192 (guest/onboarding/xoá dữ liệu) không liên quan; không có ADR nào về gói/paywall.
- Không chạm `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Không chạm: giá gói, `PLANS[].price`, luồng thanh toán/duyệt thủ công, back, đếm lượt dùng thử (TC-PAY-01), `Dashboard`/`Timeline` và `days_left` của back.
- Bậc đề xuất: **C** theo Chief (màn thanh toán). Lưu ý nhẹ: nội dung chỉ đổi hiển thị và chọn sẵn; nếu Capu muốn hạ bậc thì quyết ở Chief, spec không tự hạ.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `App` (đã đăng nhập, không qua Clerk), `/api/*` giả bằng `page.route` (giả cả `days_left` theo đúng công thức lệch của back), đồng hồ trình duyệt cố định bằng `page.clock.setFixedTime` ở các mốc giờ Asia/Ho_Chi_Minh, ca ở điều 1 chạy ở hai múi giờ máy (Asia/Ho_Chi_Minh và America/Los_Angeles). Không dữ liệu thật. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Số ngày đúng theo lịch VN: 1, 49, 400 ngày; cùng ngày trong lúc 00:30 giờ VN; 03:00 giờ VN ra 4 (không phải 5); 23:59 ra 5; không còn 48 ghi cứng (điều 1) | `node eval/T-288/check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | Gói gợi ý đúng ở các biên 30/31, 90/91, 180/181: đúng một nhãn "Hợp với bạn", chọn sẵn, nêu trong câu (điều 2, 3) | `... --only 2` |
| 3 | Không biết ngày cưới (null, đã qua, sai dạng, ngày không tồn tại, summary 500, mất mạng, đang chờ): không số ngày, không nhãn, chọn sẵn 3 tháng; khi summary về chậm thì đúng "còn 91 ngày" (điều 5) | `... --only 3` |
| 4 | Giá không đổi; còn 120 ngày thì chọn sẵn 6 tháng và gửi đúng `{plan:"m6"}` một lần; chọn tay 12 tháng đổi CTA mà nhãn đứng yên; màn chờ ghi "Gói 6 tháng · 399.000đ"; "Thử thêm 3 lượt" gọi trial một lần (điều 4, 6) | `... --only 4` |

Hiện trạng đo trên `tohong-front` main 62d0bad (2026-12-16): cả 4 ĐỎ (hiện "Đám cưới còn 48 ngày — gói 3 tháng…" cho mọi ngày cưới, chọn sẵn 3 tháng). Bản tham chiếu tạm ngoài repo: cả 4 XANH; đột biến "tính theo múi giờ máy" bị eval 1 bắt (ca Los_Angeles).
Eval không kiểm: phần chữ sau "gói N tháng" trong dòng, màu/kiểu nhãn, trình tự chữ của gói 12 tháng khi không được gợi ý (ngoài ràng buộc điều 3 chỉ kiểm nhãn "Hợp với bạn" là duy nhất).

## Bất biến đề xuất (tầng 2)
Vùng `planner/front` (đề nghị thư mục mới `paywall/`): "Số ngày tới đám cưới hiển thị trên màn gói luôn tính từ ngày cưới thật theo lịch Asia/Ho_Chi_Minh, không ghi cứng và không phụ thuộc múi giờ máy" = `check.cjs --only 1` (và 3 cho trạng thái không biết). Spec-critic rút vào bể khi spec qua cổng.

## Không làm
- Giá gói, thêm/bớt gói, luồng thanh toán và duyệt thủ công, đếm lượt dùng thử (TC-PAY-01).
- Sửa `days_left` của back hay số ngày ở Dashboard/Timeline (lệch 1 ngày trong 00:00-07:00 giờ VN; nên mở việc riêng).
- Gợi ý bằng dữ liệu khác ngoài ngày cưới (ngân sách, số khách).

## Câu hỏi mở
Ngưỡng gợi ý mặc định (còn <=30 ngày → 1 tháng; 31-90 → 3; 91-180 → 6; >=181 → 12, tức gói ngắn nhất còn phủ tới ngày cưới) có đúng ý kinh doanh không, hay Capu muốn đẩy sang gói dài hơn một bậc (vì gói dài rẻ hơn theo tháng, -16% đến -50%), ví dụ còn 31-60 ngày vẫn gợi ý 3 tháng nhưng còn 61-120 ngày gợi ý 6 tháng? Nếu đổi chỉ cần sửa ba con số ở điều 2 và `recFor` trong `eval/T-288/check.cjs`.
