# Spec T-256: Khách không có localStorage không dùng chung danh tính

<!-- Spec là thứ máy thực thi; eval là thứ máy kiểm. Mỗi câu chỉ được có một cách hiểu. -->

## Ý định
Capu (29/11, duyệt): không bao giờ có hai người dùng khác nhau cùng một danh tính trên server khi dùng chế độ khách. Hiện khi localStorage lỗi, mọi khách gửi token `guest_fallback`, back coi đó là userId nên họ dùng chung một couple.

## Bằng chứng
- `tohong-front/src/api.js` `getGuestToken`: nhánh `catch` trả chuỗi cố định `'guest_fallback'` (đã đọc, origin/main).
- `tohong-back/lib/auth.js` "GUEST BYPASS": mọi token bắt đầu `guest_` được nhận, `userId = token`, không kiểm dạng (đã đọc, origin/main). Đã dựng lại bằng eval `eval/T-256/back_check.mjs --only 1`: `guest_fallback`, `guest_x`, `guest_` đều nhận 200/201 và tạo couple.
- Phát hiện thêm (đã dựng lại bằng `back_check.mjs --only 2`): `POST /api/claim` nhận `guestToken` bất kỳ bắt đầu `guest_`, kể cả `guest_fallback`. Một người đăng nhập Clerk bất kỳ gửi `{"guestToken":"guest_fallback"}` sẽ kéo toàn bộ couple của `guest_fallback` về tài khoản mình. Đây là đường lộ dữ liệu của khách khác, nằm trong phạm vi tiêu chí "token khách không đúng dạng bị từ chối".
- Mức độ thật của việc trộn dữ liệu: chưa biết. Insight T-257 đang kiểm dữ liệu thật; không dùng ở spec này.
- Không có insight/ADR cũ về `guest_fallback` hay `claimGuest` trong `decisions/` và `insights/` (đã grep): luồng claim chưa có spec trước.

## Giả thuyết
Nếu mỗi phiên trang không có localStorage tự sinh một token riêng và back chỉ nhận đúng dạng thì số danh tính server có hơn một người dùng thật dùng chung giảm về 0, còn tỷ lệ khách tạo được couple ở trình duyệt chặn lưu trữ không giảm. Chỉ số bảo vệ: khách bình thường (localStorage tốt) giữ nguyên token qua các lần mở lại; claim khách -> Clerk với token hợp lệ vẫn thành công.

## Hành vi (người dùng thấy gì)

Định nghĩa. **Token khách hợp lệ** là chuỗi `guest_` + UUID v4 chữ thường dạng 8-4-4-4-12, khớp đúng `^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$` (không khoảng trắng, không hậu tố). **localStorage không dùng được** là khi đọc, ghi hoặc truy cập `localStorage` ném lỗi (chặn cookie/dữ liệu trang, chế độ riêng tư hạn chế, hết dung lượng). **Phiên trang** là một lần tải trang; tải lại là phiên mới.

**Chốt (a): khi localStorage không dùng được, khách có một token ngẫu nhiên trong bộ nhớ cho phiên trang đó, kèm thông báo; không buộc đăng nhập.**
1. Front sinh một token khách hợp lệ mới (UUID v4: `crypto.randomUUID()` nếu có; nếu không có (trang http, ngữ cảnh không an toàn) thì dựng từ `crypto.getRandomValues` đúng chuẩn v4) vào lần cần đầu tiên trong phiên trang, giữ trong bộ nhớ và dùng cho mọi yêu cầu API của phiên đó. Mọi yêu cầu trong cùng phiên mang cùng một token. Phiên trang khác sinh token khác. Mất khi tải lại.
1b. Nếu trình duyệt không có cả `randomUUID` lẫn `getRandomValues` (không sinh nổi UUID v4): không vào chế độ khách; hiện hộp đăng nhập Clerk thay cho App khách, và không gửi yêu cầu API nào mang token khách. Mọi chỗ khác trong app đang gọi `crypto.randomUUID()` (`analytics.js`, `ConnectCtx.jsx`) phải dùng cùng bộ sinh UUID v4 này để app không chết khi thiếu `randomUUID`.
2. Không có đường nào gửi token cố định hay dùng chung, kể cả `guest_fallback`.
3. Trong chế độ khách (người dùng chưa đăng nhập Clerk), khi localStorage không dùng được, đầu trang hiện thông báo không ẩn được trong phiên, đúng chữ: "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Hãy đăng nhập để lưu." kèm nút "Đăng nhập" mở đúng hộp đăng nhập mà banner "Đăng ký miễn phí" đang mở. Khi localStorage dùng được, thông báo này không hiện; banner hiện có không đổi.

**Khi localStorage dùng được:**
4. Token lưu ở khoá `th_guest_token` (giữ nguyên khoá, vì luồng claim đang đọc khoá này). Token hợp lệ đã lưu được giữ nguyên qua các phiên.
5. Giá trị lưu không phải token khách hợp lệ (kể cả `guest_fallback`, rỗng, chữ hoa, UUID không phải v4) bị thay bằng token hợp lệ mới và lưu lại ngay; từ đó dùng token mới. Dữ liệu đã có dưới giá trị cũ không bị di chuyển.
6. Chỉ ghi khi cần: front ghi `th_guest_token` chỉ khi chưa có token hợp lệ đã lưu (lần đầu, hoặc thay giá trị sai dạng); đã có token hợp lệ thì không ghi lại ở các lần mở sau, nên ổ đầy cũng không đổi token đã lưu và không hiện thông báo mục 3. Khi cần ghi mà ghi lỗi (hết dung lượng) thì xử như "không dùng được": token trong bộ nhớ, có thông báo ở mục 3.

**Back:**
7. Token bắt đầu bằng `guest_` mà không phải token khách hợp lệ bị từ chối bằng HTTP 401 ở mọi route cần xác thực **trừ `/api/admin/*`**, trước mọi thao tác đọc/ghi kho, không tạo user record hay couple, không gọi mạng (không tải JWKS Clerk). Không rơi xuống nhánh kiểm JWT. Token đúng dạng hoạt động như cũ: `userId = token`, `isGuest = true`. Áp dụng cả khi `DEV_AUTH_BYPASS` bật. **`/api/admin/*` giữ nguyên đúng 403 `{"error":"forbidden"}` (từng byte) với token khách sai dạng, kể cả khi id đó nằm trong `ADMIN_USER_IDS`**, vì bất biến `planner/admin` INV-001 và `planner/admin/members` INV-002 đòi thế (Chief of Staff phân xử, ADR-171 §3). Hệ quả: việc chặn token sai dạng không được làm đổi mã trả về của route admin; `requirePlatformAdmin` vẫn đổi mọi lỗi xác thực thành 403.
8. `POST /api/claim` kiểm người gọi trước, rồi mới kiểm thân. Người gọi không có token hoặc token sai dạng: 401 (như mục 7). Người gọi là khách (token hợp lệ): 403 `guest cannot claim`, bất kể `guestToken` trong thân là gì (kể cả sai dạng). Với người gọi Clerk hợp lệ, `guestToken` trong thân không phải token khách hợp lệ (thiếu, rỗng, không phải chuỗi, `guest_fallback`, bất kỳ chuỗi sai dạng) trả 400, không ghi gì. Với `guestToken` hợp lệ thì hành vi y như cũ (di trú couple, trả `{claimed: n}`, người gọi là khách vẫn 403).

**Luồng claim phía front (c):** không đổi khi localStorage dùng được và token hợp lệ: sau đăng nhập, gửi `POST /api/claim` với token ở `th_guest_token`, thành công thì xoá khoá, lỗi thì im lặng.
9. Khi localStorage không dùng được: nếu người dùng đăng nhập ngay trong phiên trang đó (hộp `SignIn` là modal `routing="hash"` nên không rời trang, module vẫn giữ token bộ nhớ), front gửi `POST /api/claim` đúng một lần với token bộ nhớ của phiên đó, Claim thành công thì bỏ token bộ nhớ; claim lỗi thì im lặng, giữ token bộ nhớ và không tự thử lại (như luồng cũ chỉ xoá khi thành công). Mỗi lần đăng nhập front gửi tối đa một claim, với đúng token đang dùng trong phiên (token đã lưu hợp lệ, hoặc token bộ nhớ); không bao giờ claim giá trị đọc được mà sai dạng. Đã kiểm tính khả thi theo `AuthGate.jsx`: `SignedOut` gỡ `GuestApp`, `AuthedApp` dựng sau đăng nhập và hiện chỉ đọc `localStorage`; token bộ nhớ nằm ở `api.js` nên còn nguyên. Nếu trang tải lại trước khi đăng nhập (kể cả đăng nhập mạng xã hội chuyển hướng ra ngoài) thì token mất, không claim được: thông báo mục 3 đã nói "mất khi tải lại trang". Nhờ vậy "Hãy đăng nhập để lưu" đúng nghĩa: lưu cả hồ sơ vừa tạo.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (`src/api.js`, `src/AuthGate.jsx`, `src/ui/SaveBanner.jsx` hoặc thành phần mới) và `phungrk/tohong-back` (`lib/auth.js`, `api/claim.js`) · Nhánh: `t-256-guest-token` mỗi repo · Vùng (`area`): `planner/front/auth`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001 không secret trong repo, INV-002, INV-003, INV-004) và `eval/invariants/planner/` (INV-001..007, các thư mục con admin/back/front/profile/vendor). Không có bất biến nào về danh tính khách hay `/api/claim`; spec này không vi phạm INV nào. Bất biến `planner/admin` INV-002 (danh tính cố định Capu khi cờ mở) không chạm tới `guest_`.
- Kiến trúc: giữ khoá `th_guest_token` và route `/api/claim` (hợp đồng đang có). Không đổi Clerk.
- Chạm auth và dữ liệu người dùng: vì thế bậc C.
- **Bất biến `planner/admin/**` (mọi tệp, gồm `members/`) phải xanh sau thay đổi**, vì việc này sửa `lib/auth.js` mà `requirePlatformAdmin` gọi. Gate của vùng `planner/front/auth` không tự chạy chúng: Chief of Staff chạy tay ở Code Gate (ADR-171 §3).
- Sửa fixture test hiện có của back là bắt buộc, không phải "sửa eval cho khớp code": ý định từng test giữ nguyên (khách bị từ chối), **assertion không đổi**. Chỉ đổi giá trị token khách gửi qua HTTP sang dạng hợp lệ, và đổi **cùng giá trị** ở mọi chỗ cùng id (token, thành viên seed, `ADMIN_USER_IDS`). Danh sách: `test/test_admin.js` (~228-229, 422-447, 610-623; `ADMIN_USER_IDS: "guest_x"` ở 229), `test/test_member_list.js` (267-268, `ADMIN_USER_IDS: "guest_x"` ở 268), `test/test_member_stats.js` (243). Id seed không đi qua `verifyAuth` (vd `guest_g1`) không cần đổi. Không sửa gì trong `eval/invariants/planner/admin/**`. Sau thay, `npm test` của back phải xanh.
- Bậc lưới lọc đề xuất: **C** — chạm auth và dữ liệu người dùng (đúng bậc Capu duyệt).

## Tiêu chí chấp nhận và eval
Ghi chú chạy: cần `npm ci` trong tohong-back và tohong-front trước (eval front dựng build bằng vite không khoá Clerk và dùng playwright). Mỗi eval in `PASS` hoặc `FAIL <lý do>`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | localStorage không dùng được (đọc/ghi/truy cập ném lỗi): mọi token front gửi đúng dạng `guest_<uuid v4>`, không bao giờ `guest_fallback`; cùng phiên cùng token; tải lại trang (phiên thật) cho token khác; trang http thiếu `randomUUID` vẫn chạy với token v4 (ca 1f); thiếu cả hai thì không gửi token sai dạng (ca 1g); 5 trình duyệt khác nhau cho 5 token khác nhau. Đo bằng header Authorization thực sự gửi đi, qua Chromium thật | `cd /home/user/tohong-hq && node eval/T-256/front_check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | localStorage dùng được: token hợp lệ lưu ở `th_guest_token` và giữ nguyên qua phiên; đã lưu token hợp lệ mà ghi lỗi thì vẫn dùng token đó, không đổi (ca 2e); giá trị lưu sai dạng (gồm `guest_fallback`) bị thay bằng token hợp lệ mới và lưu lại | `cd /home/user/tohong-hq && node eval/T-256/front_check.cjs --repo /home/user/tohong-front --only 2` |
| 3 | Chế độ khách + localStorage không dùng được: thấy đúng thông báo mục 3 kèm nút "Đăng nhập"; localStorage dùng được thì không thấy | `eval/T-256/checklist-3.md` (checklist vì harness playwright của repo build không có khoá Clerk nên không dựng được chế độ khách; lý do ghi trong file) |
| 4 | Back: token `guest_*` sai dạng (mười ba mẫu trong eval, gồm `guest_fallback`) -> 401 ở `/api/me`, `/api/couples*`, không ghi kho, không gọi mạng, cả khi `DEV_AUTH_BYPASS` bật; `/api/admin/*` vẫn đúng 403 `{"error":"forbidden"}`; token hợp lệ vẫn dùng được | `cd /home/user/tohong-hq && node eval/T-256/back_check.mjs --repo /home/user/tohong-back --only 1` |
| 5 | Back claim: token hợp lệ di trú như cũ; `guestToken` sai dạng (gồm `guest_fallback`, không phải chuỗi) -> 400 và không ghi gì; khách gọi claim 403 bất kể thân; người gọi token sai dạng 401 (mục 8) | `cd /home/user/tohong-hq && node eval/T-256/back_check.mjs --repo /home/user/tohong-back --only 2` |
| 6 | Luồng claim phía front không đổi với token hợp lệ; khi localStorage không dùng được và đăng nhập trong cùng phiên trang thì claim đúng một lần với token bộ nhớ (mục 9) | `eval/T-256/checklist-6.md` (checklist vì `AuthedApp` chỉ dựng sau đăng nhập Clerk thật; phía server đã có eval máy ở tiêu chí 5) |
| 7 | Không sinh được UUID v4 (thiếu cả `randomUUID` và `getRandomValues`): hiện hộp đăng nhập thay vì App khách, không yêu cầu API nào mang token khách | `eval/T-256/checklist-7.md` (checklist: cần Clerk; phần máy kiểm "không gửi token sai dạng" nằm ở ca 1g của tiêu chí 1) |

Ba tiêu chí 3, 6 và 7 là chỗ máy không phủ được: Capu/adversary kiểm tay trước khi merge bậc C.

## Bất biến đề xuất (tầng 2)
Cài sẵn dạng chạy được ở `eval/T-256/bat-bien-cho-merge/` (inv-a, inv-b, inv-c); chưa vào bể trực tiếp, Chief đưa vào `eval/invariants/planner/front/auth/` và đặt số sau khi PR T-256 merge (ADR-028).
Ba bất biến mới cho `planner/front/auth` (spec-critic rút khi spec qua cổng; viết lại từ cùng logic eval, chạy độc lập với T-256):
1. Back không bao giờ nhận danh tính khách ngoài dạng `guest_<uuid v4>`: mọi token `guest_*` sai dạng -> 401, không ghi kho (từ `back_check.mjs --only 1`).
2. Front không bao giờ gửi token khách cố định: với localStorage hỏng, hai phiên trang cho hai token khác nhau (từ `front_check.cjs --only 1`).
3. `/api/claim` chỉ nhận `guestToken` đúng dạng (từ `back_check.mjs --only 2`, ca 2g/2h).

## Không làm
- Không xử lý dữ liệu đã tồn tại dưới `guest_fallback` (không xoá, không di chuyển, không gộp, không tách). Chờ Insight T-257 và Capu quyết. Sau fix này những dữ liệu đó không còn truy cập được qua token (401) và không claim được (400); đó là hệ quả chấp nhận.
- Không lưu token bộ nhớ ở nơi nào khác (cookie, sessionStorage, IndexedDB) để sống qua tải lại.
- Không đổi Clerk, route, hoặc khoá `th_guest_token`.
- Không đổi luồng di trú khi token hợp lệ; không thêm giới hạn tần suất; không hỗ trợ chế độ khách khi không sinh nổi UUID v4 (mục 1b: buộc đăng nhập).
- Không đổi mã trả về của `/api/admin/*`; không sửa token `guest_abc123`/`guest_x` trong `eval/invariants/planner/admin/**`.
- Không đổi nội dung banner "Dữ liệu chưa được lưu... Đăng ký miễn phí".

## Câu hỏi mở
Có nên thay phương án (a) bằng "buộc đăng nhập khi localStorage không dùng được" (không có chế độ khách trong trường hợp đó, không tạo couple khách nào) không? Spec chọn token trong bộ nhớ vì giữ được đường vào cho khách (không chặn người dùng ở trình duyệt chặn lưu trữ) và vẫn cô lập danh tính; đánh đổi là dữ liệu mất khi tải lại. Mức tự tin ~70%. Ghi chú từ Spec Gate (đoán ~65%): khi trình duyệt chặn mọi lưu trữ, Clerk cũng có thể không giữ được phiên, nên nút "Đăng nhập" có thể không dùng được đúng trong tình huống này; điều đó làm phương án buộc đăng nhập yếu hơn nữa. Chưa kiểm. Nếu Capu muốn buộc đăng nhập, tiêu chí 1, 2 (nhánh bộ nhớ), 3 và mục 9 của tiêu chí 6 đổi, tiêu chí 4, 5 giữ nguyên.

## Lịch sử sửa (spec rework, vòng 1, theo handoffs/T-256-D1.md và ADR-171 §3)
- Mục 7: thêm ngoại lệ `/api/admin/*` giữ 403; thêm ràng buộc `planner/admin/**` phải xanh; thêm ca admin vào eval 4. Vì sao: câu cũ "401 ở mọi route" mâu thuẫn INV-001/INV-002 của planner/admin.
- `front_check`: thay bản chép `api.js` bằng playwright đo header Authorization thật. Vì sao: bản cũ buộc vào cấu trúc module, tên hàm export và coi "bản module mới" là "phiên trang".
- Mục 3 vs không claim: chọn claim token bộ nhớ khi đăng nhập trong cùng phiên trang (mục 9), vì khả thi theo AuthGate và để chữ "đăng nhập để lưu" đúng. Vì sao: "để lưu" có hai cách hiểu.
- Mục 8: chốt khách gọi claim nhận 403 bất kể thân; người gọi sai dạng nhận 401.
- Fixture test: bổ sung `test_member_list.js:267-268`, `test_member_stats.js:243`, quy tắc đổi cùng giá trị, assertion không đổi.
- checklist-3 bước 2: chỉ giữ một cách chặn (addInitScript).
- Vòng 2 (T-256-D2): sửa lỗi cú pháp front_check.cjs; chốt thiếu `randomUUID` dùng `getRandomValues`, thiếu cả hai thì buộc đăng nhập (mục 1b, ca 1f/1g, checklist-7); chốt claim lỗi giữ token và tối đa một claim mỗi lần đăng nhập (mục 9); chốt chỉ ghi khi cần (mục 6, ca 2e); thêm ca người gọi sai dạng 401 ở `/api/claim`; bất biến đề xuất đặt ở thư mục chờ merge.
