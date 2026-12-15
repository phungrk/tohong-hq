# Spec T-288: màn gói hiện đúng số ngày tới đám cưới và gợi ý gói theo đó

## Ý định
Câu "Đám cưới còn X ngày" và gói được gợi ý trên màn gói tính từ ngày cưới thật của cặp đôi, không ghi cứng 48 ngày và không luôn gợi ý gói 3 tháng. Không đổi giá gói, không đổi luồng thanh toán. Nguồn: UAT lần 2, NL-02 / TC-PAY-02 (theo brief `board/T-288.md`).

## Bằng chứng
- `tohong-front` main 62d0bad, đã đọc `src/screens/chat/paywall.jsx`: `const DAYS_LEFT = 48;` dùng trong câu "Đám cưới còn <b>{DAYS_LEFT} ngày</b> — gói <b>3 tháng</b> là đủ…"; `useState('m3')` chọn sẵn gói 3 tháng; nhãn "Hợp với bạn" gắn cứng vào gói `m3` (`rec: true`). Chắc chắn.
- Gói hiện có (`PLANS`): m1 = 1 tháng 99k, m3 = 3 tháng 249k, m6 = 6 tháng 399k, m12 = 12 tháng 599k (nghìn đồng); m1 mô tả "Cận ngày, cần gấp", m12 mang nhãn "Tiết kiệm nhất". Chắc chắn.
- Màn gói là lớp trong chat (`screens/chat/index.jsx`, `ChatTabWrapper`), không nhận dữ liệu couple. Ngày cưới có ở `GET /api/couples/:id/summary` → `profile.wedding_date` (đã dùng ở `Dashboard.jsx`, `Timeline.jsx`).
- Back `api/summary.js` tính `days_left = ceil((wedding_date UTC 00:00 − now)/86400000)`: lệch 1 ngày so với lịch Việt Nam trong khoảng 00:00-07:00 giờ VN (đã đọc, `tohong-back` main). Vì vậy spec KHÔNG dùng `days_left` của back mà tính ở front từ `wedding_date`; sửa back/Dashboard nằm ngoài phạm vi. Chắc chắn về công thức; mức ảnh hưởng thực tế chưa đo.
- UAT (Chief chép nguyên văn, vòng sửa 1): NL-02 / TC-PAY-02: "Màn gói ghi cứng 'Đám cưới còn 48 ngày' và luôn gợi ý gói 3 tháng — Thông tin sai đúng lúc người dùng quyết định trả tiền". Mong đợi: "X bằng số ngày thật tới ngày cưới; gói được gợi ý hợp với thời gian đó". Lần 2: "còn 48 ngày" khi thật ra còn 277 ngày. Từ đó suy ra: mọi chữ trên màn gói nói về ngày cưới đều phải đúng với số ngày thật, không riêng dòng đầu (điều 7).
- Thời hạn gói ở back: `tohong-back/lib/subscriptionStore.js:7` `PLAN_DAYS = { m1: 30, m3: 90, m6: 180, m12: 365 }`; gói bắt đầu tính từ lúc admin duyệt (`subscriptionStore.js:95-109`), nên "gói ngắn nhất còn phủ tới ngày cưới" không hụt vì độ trễ duyệt (ghi nhận của Spec Gate). Ngưỡng 30/90/180 của điều 2 khớp đúng bảng này.
- Chữ ghi cứng dưới từng gói (`PLANS[].frame`, `paywall.jsx`): m1 "Cận ngày, cần gấp", m3 "Đủ đồng hành tới ngày cưới", m6 "Lên kế hoạch trọn vẹn", m12 "Từ dạm ngõ đến ngày cưới". Với ca còn 277 ngày, dòng gói 3 tháng vẫn khẳng định "đủ tới ngày cưới": cùng loại lỗi NL-02.
- Ngưỡng ngày → gói: gói ngắn nhất còn phủ tới ngày cưới, theo `PLAN_DAYS` ở trên. Đây là mặc định Chief đặt (Q3), **chờ Capu xác nhận**; không có dữ liệu mua hàng để kiểm.

## Giả thuyết
Nếu số ngày đúng và gói gợi ý khớp thời gian còn lại thì người dùng tin màn gói hơn và chọn đúng gói hơn (tỷ lệ `subscribe_clicked`/`paywall_shown` không xấu đi). Chỉ số bảo vệ: giá gói, số yêu cầu nâng cấp trên mỗi lần mở màn gói, lượt "Thử thêm 3 lượt" không đổi.

## Hành vi (người dùng thấy gì)
Định nghĩa. "Hôm nay" = ngày lịch theo múi giờ Asia/Ho_Chi_Minh của đồng hồ máy, bất kể múi giờ cài trên máy. "Ngày cưới" = phần `YYYY-MM-DD` ở đầu `profile.wedding_date` của `/api/couples/:id/summary` (chuỗi có thêm giờ như `2027-02-02T00:00:00.000Z` vẫn lấy đúng phần ngày đó). `N` = số ngày lịch từ hôm nay đến ngày cưới (cùng ngày = 0). "Biết ngày cưới" = có ngày cưới hợp lệ (đúng dạng, là ngày có thật trong lịch) và `N >= 0`. Mọi trường hợp khác (thiếu, `null`, sai dạng, ngày không tồn tại như 2027-02-30, đã qua, summary lỗi HTTP/mạng, chưa tải xong) là "không biết ngày cưới".

1. Biết ngày cưới, `N >= 1`: màn gói có dòng bắt đầu bằng đúng **"Đám cưới còn N ngày"** (N đúng, số nguyên không đệm), thay cho câu cũ. `N = 0`: dòng bắt đầu bằng **"Đám cưới diễn ra hôm nay"** và không có chữ "còn N ngày". Số 48 không xuất hiện trừ khi N thật sự là 48.
2. Gói gợi ý theo N (mặc định, xem Câu hỏi mở): `N <= 30` → 1 tháng; `31..90` → 3 tháng; `91..180` → 6 tháng; `>= 181` → 12 tháng (kể cả N lớn hơn 365).
3. Gói gợi ý: (a) là gói duy nhất mang nhãn **"Hợp với bạn"**; (b) được dùng để chọn sẵn theo điều 4; (c) được nêu trong dòng ở điều 1 dưới dạng `gói <tháng> tháng` (số tháng khớp). Gói 12 tháng khi được gợi ý mang nhãn "Hợp với bạn" thay cho "Tiết kiệm nhất"; khi không được gợi ý vẫn mang "Tiết kiệm nhất". Phần chữ còn lại của dòng ở điều 1 tuân điều 7.
4. Gói được chọn (nút `Chọn gói <tháng> tháng · <giá>` luôn đọc đúng gói này). **Lựa chọn của người dùng luôn thắng gợi ý.** "Lựa chọn của người dùng" = (i) gói người dùng bấm vào một hàng gói, hoặc (ii) từ màn chờ bấm "Chọn lại gói khác": gói của yêu cầu đang chờ coi như vừa được người dùng chọn. Quy tắc:
   a. Đã có lựa chọn của người dùng: gói được chọn = lựa chọn đó, mãi mãi trong lần mở màn gói này. Dữ liệu về muộn, đổi gợi ý, mở lại danh sách không được đổi nó.
   b. Chưa có lựa chọn của người dùng: gói được chọn = gói gợi ý nếu biết ngày cưới (kể cả khi dữ liệu về muộn: lúc đó nút đổi từ 3 tháng sang gói gợi ý), nếu không thì 3 tháng.
   c. Nhãn "Hợp với bạn" luôn ở gói gợi ý, không chạy theo lựa chọn.
5. Không biết ngày cưới (kể cả lúc đang chờ summary): không có dòng nào bắt đầu bằng "Đám cưới" và không có số ngày nào trong màn gói; không có nhãn "Hợp với bạn"; điều 4b cho gói 3 tháng như hiện nay. Khi summary về thì áp dụng điều 1-4.
6. Không đổi: giá 4 gói (99.000đ, 249.000đ, 399.000đ, 599.000đ), chữ "Mở khóa Tơ Hồng AI", "Chờ Tơ Hồng hướng dẫn thanh toán", dòng "Thử thêm 3 lượt · miễn phí" và việc gọi `POST …/subscription/trial` đúng một lần khi bấm; gửi yêu cầu nâng cấp vẫn là đúng một `POST /api/couples/:id/upgrade-request` với thân chỉ có `plan` (`m1|m3|m6|m12`) và `contact` (nếu nhập); màn chờ sau đó vẫn ghi `Gói <tháng> tháng · <giá>`.
7. Chữ trên màn gói không nói sai so với số ngày thật. Thời hạn gói: 1 tháng = 30, 3 tháng = 90, 6 tháng = 180, 12 tháng = 365 ngày. (a) Với mỗi gói có thời hạn **nhỏ hơn** N, hoặc khi không biết ngày cưới: chữ dưới gói đó không chứa "đủ", "ngày cưới", "cận ngày", "cần gấp" (không phân biệt hoa thường); Engineering thay bằng chữ trung tính (ví dụ "Dùng trong 3 tháng"). Gói có thời hạn không nhỏ hơn N giữ chữ cũ hoặc chữ trung tính, tuỳ chọn. (b) Dòng ở điều 1 không chứa "đủ" khi gói gợi ý có thời hạn nhỏ hơn N (tức N > 365).
8. Chế độ chỉ xem (`role = viewer`) — nghĩa chốt: **như người quản lý ở mọi thứ chỉ để đọc** (số ngày thật theo điều 1, dòng, nhãn "Hợp với bạn", giá, chữ dưới gói theo điều 7), còn lại giữ như cũ: không có nút `Chọn gói…` và không có ô liên hệ, vẫn hiện "Tài khoản của bạn đang ở chế độ chỉ xem…", bấm hàng gói không gửi yêu cầu nào (không có `POST upgrade-request`).

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-288-so-ngay-goi-y-goi` · Vùng (`area`): `planner/front`
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004) và `planner/front/{auth,budget,layout,loading,navigation,onboarding,vendor-images}`. Không mâu thuẫn: `layout/` (màn gói, dòng mới và chữ dưới gói không gây cuộn ngang, không tràn khung), `loading/` (trạng thái chờ không nói dối: đúng điều 5), `navigation/` (Back đóng màn gói trước chat, không đổi). Decisions đã grep: ADR-171/191/192 (guest/onboarding/xoá dữ liệu) không liên quan; không có ADR nào về gói/paywall.
- Không chạm `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- **Gate không chạy bất biến của vùng con** (`planner/front/auth`, `layout`, `loading`, `navigation`, `onboarding`, …) khi việc ở vùng `planner/front`. Engineering PHẢI chạy tay toàn bộ `eval/invariants/planner/front/**` trước khi bàn giao và ghi kết quả vào handoff: `cd /home/user/tohong-hq && for f in $(find eval/invariants/planner/front -type f \( -name 'inv-*.sh' -o -name 'inv-*.py' \) | sort); do case $f in *.sh) bash $f;; *.py) python3 -I $f;; esac >/tmp/o.txt 2>&1 && echo "PASS $f" || { echo "FAIL $f"; tail -3 /tmp/o.txt; }; done`.
- Không chạm: giá gói, `PLANS[].price`, luồng thanh toán/duyệt thủ công, back, đếm lượt dùng thử (TC-PAY-01), `Dashboard`/`Timeline` và `days_left` của back.
- Bậc đề xuất: **C** theo Chief (màn thanh toán). Lưu ý nhẹ: nội dung chỉ đổi hiển thị và chọn sẵn; nếu Capu muốn hạ bậc thì quyết ở Chief, spec không tự hạ.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `App` (đã đăng nhập, không qua Clerk), `/api/*` giả bằng `page.route` (giả cả `days_left` theo đúng công thức lệch của back), đồng hồ trình duyệt cố định bằng `page.clock.setFixedTime` ở các mốc giờ Asia/Ho_Chi_Minh, ca ở điều 1 chạy ở hai múi giờ máy (Asia/Ho_Chi_Minh và America/Los_Angeles). Không dữ liệu thật. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Số ngày đúng theo lịch VN: 1, 49, 400 ngày; cùng ngày trong lúc 00:30 giờ VN; 03:00 giờ VN ra 4 (không phải 5); 23:59 ra 5; không còn 48 ghi cứng (điều 1) | `node eval/T-288/check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | Gói gợi ý đúng ở các biên 30/31, 90/91, 180/181: đúng một nhãn "Hợp với bạn", chọn sẵn, nêu trong câu (điều 2, 3, 4b) | `... --only 2` |
| 3 | Không biết ngày cưới (null, đã qua, sai dạng, ngày không tồn tại, summary 500, mất mạng, đang chờ): không số ngày, không nhãn, chọn sẵn 3 tháng; summary về chậm thì "còn 91 ngày" và chưa chọn gì thì chuyển sang 6 tháng (điều 5, 4b) | `... --only 3` |
| 4 | Giá không đổi; còn 120 ngày thì chọn sẵn 6 tháng và gửi đúng `{plan:"m6"}` một lần; chọn tay 12 tháng đổi nút mà nhãn đứng yên; màn chờ ghi "Gói 6 tháng · 399.000đ"; "Thử thêm 3 lượt" gọi trial một lần (điều 4, 6) | `... --only 4` |
| 5 | Lựa chọn của người dùng thắng gợi ý: bấm 12 tháng trước khi summary về thì sau khi về vẫn 12 tháng; "Chọn lại gói khác" từ màn chờ (dữ liệu về trước hoặc sau khi bấm) giữ gói đang chờ, nhãn vẫn ở gói gợi ý (điều 4a, 4c) | `... --only 5` |
| 6 | Chữ dưới từng gói và dòng đầu không nói sai: ở còn 20/120/277/400/0 ngày và không biết ngày cưới, gói có thời hạn nhỏ hơn N không chứa "đủ/ngày cưới/cận ngày/cần gấp"; N=400 dòng đầu không có "đủ" (điều 7) | `... --only 6` |
| 7 | Chế độ chỉ xem: thấy "Đám cưới còn 120 ngày", nhãn ở 6 tháng, giá đủ, có thông báo chỉ xem, không có nút chọn gói, bấm hàng gói không gửi POST (điều 8) | `... --only 7` |

Hiện trạng đo trên `tohong-front` main 62d0bad: cả 7 ĐỎ (48 ngày ghi cứng, luôn 3 tháng, chữ "Đủ đồng hành tới ngày cưới" ở mọi N, viewer thấy 48). Bản tham chiếu tạm ngoài repo: cả 7 XANH. Đột biến đã thử và bị bắt: tính theo múi giờ máy (eval 1, ca Los_Angeles); gợi ý đè lựa chọn tay (eval 5).
Eval không kiểm: chữ trung tính thay thế ở điều 7, phần chữ sau "gói N tháng" trong dòng ngoài chữ "đủ", màu/kiểu nhãn.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front` (đề nghị thư mục mới `paywall/`, để gate chạy được): (1) "Số ngày tới đám cưới trên màn gói tính từ ngày cưới thật theo lịch Asia/Ho_Chi_Minh, không ghi cứng, không phụ thuộc múi giờ máy" = `check.cjs --only 1` (và 3); (2) "Chọn tay của người dùng không bị gợi ý đè" = `--only 5`; (3) "Chữ trên màn gói không nói sai so với số ngày" = `--only 6`. Khi T-285 và T-288 cùng qua Code Gate, đề nghị rút thêm: "Trang chủ, Kế hoạch và màn gói hiện cùng một N" (Spec Gate đã gợi ý).

## Không làm
- Giá gói, thêm/bớt gói, luồng thanh toán và duyệt thủ công, đếm lượt dùng thử (TC-PAY-01).
- Sửa `days_left` của back hay số ngày ở Dashboard/Timeline: thuộc **T-285** (`products/T-285-trang-chu-ke-hoach-menu-dung-du-lieu.md`), định nghĩa N giống hệt điều 1 ở đây (lịch Asia/Ho_Chi_Minh, bỏ qua `days_left` của server). Khác duy nhất: ngày cưới đã qua thì T-285 cho N = 0, còn màn gói coi là "không biết ngày cưới" (không thể mua gói cho đám cưới đã qua); hai màn khác cách hiện chứ không mâu thuẫn số. Trước khi T-285 merge, Trang chủ/Kế hoạch có thể lệch +1 ngày so với màn gói trong 00:00-07:00 giờ VN.
- Gợi ý bằng dữ liệu khác ngoài ngày cưới (ngân sách, số khách).

## Câu hỏi mở
Mặc định Chief đặt (Q3), **chờ Capu xác nhận**: gợi ý gói ngắn nhất còn phủ tới ngày cưới, ngưỡng 30/90/180 khớp `PLAN_DAYS` của back (điều 2). Nếu Capu muốn đẩy lên gói dài hơn một bậc thì chỉ sửa ba con số ở điều 2, `recFor` trong `eval/T-288/check.cjs` và `PLAN_DAYS` không đổi.

## Đã sửa ở vòng 1 (đáp `handoffs/T-288-D1.md`)
- Điều 3(b) và điều 5 cho phép hai cách hiểu về "chọn sẵn" khi dữ liệu về muộn hoặc "Đổi gói": nay điều 4 chốt "lựa chọn của người dùng luôn thắng", thêm eval 5 và ca chờ trong eval 3.
- Điều 3(c) chỉ ràng buộc dòng đầu, chữ dưới từng gói vẫn nói sai: thêm điều 7 và eval 6.
- Điều 6 gán viewer cho eval 4 nhưng không có ca: chốt nghĩa ở điều 8 (như người quản lý, chỉ đọc) và eval 7.
- Câu "nên mở việc riêng" thay bằng tham chiếu T-285.
- Ghi việc Engineering phải chạy tay `planner/front/**` vì gate không chạy bất biến vùng con.
