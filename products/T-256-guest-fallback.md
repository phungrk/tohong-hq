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
1. Front sinh một token khách hợp lệ mới (bằng `crypto.randomUUID`, hoặc `crypto.getRandomValues` nếu `randomUUID` không có) vào lần cần đầu tiên trong phiên trang, giữ trong bộ nhớ và dùng cho mọi yêu cầu API của phiên đó. Mọi yêu cầu trong cùng phiên mang cùng một token. Phiên trang khác sinh token khác. Mất khi tải lại.
2. Không có đường nào gửi token cố định hay dùng chung, kể cả `guest_fallback`.
3. Trong chế độ khách (người dùng chưa đăng nhập Clerk), khi localStorage không dùng được, đầu trang hiện thông báo không ẩn được trong phiên, đúng chữ: "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Hãy đăng nhập để lưu." kèm nút "Đăng nhập" mở đúng hộp đăng nhập mà banner "Đăng ký miễn phí" đang mở. Khi localStorage dùng được, thông báo này không hiện; banner hiện có không đổi.

**Khi localStorage dùng được:**
4. Token lưu ở khoá `th_guest_token` (giữ nguyên khoá, vì luồng claim đang đọc khoá này). Token hợp lệ đã lưu được giữ nguyên qua các phiên.
5. Giá trị lưu không phải token khách hợp lệ (kể cả `guest_fallback`, rỗng, chữ hoa, UUID không phải v4) bị thay bằng token hợp lệ mới và lưu lại ngay; từ đó dùng token mới. Dữ liệu đã có dưới giá trị cũ không bị di chuyển.
6. Nếu đọc được nhưng ghi lỗi (hết dung lượng) thì xử như "không dùng được": token trong bộ nhớ, có thông báo ở mục 3.

**Back:**
7. Token bắt đầu bằng `guest_` mà không phải token khách hợp lệ bị từ chối bằng HTTP 401 ở mọi route cần xác thực, trước mọi thao tác đọc/ghi kho, không tạo user record hay couple, không gọi mạng (không tải JWKS Clerk). Không rơi xuống nhánh kiểm JWT. Token đúng dạng hoạt động như cũ: `userId = token`, `isGuest = true`. Áp dụng cả khi `DEV_AUTH_BYPASS` bật.
8. `POST /api/claim`: với người gọi Clerk hợp lệ, `guestToken` trong thân không phải token khách hợp lệ (thiếu, rỗng, không phải chuỗi, `guest_fallback`, bất kỳ chuỗi sai dạng) trả 400, không ghi gì. Với `guestToken` hợp lệ thì hành vi y như cũ (di trú couple, trả `{claimed: n}`, người gọi là khách vẫn 403).

**Luồng claim phía front (c):** không đổi khi localStorage dùng được và token hợp lệ: sau đăng nhập, gửi `POST /api/claim` với token ở `th_guest_token`, thành công thì xoá khoá, lỗi thì im lặng. Khi localStorage không dùng được thì không gửi claim (token trong bộ nhớ không được claim; xem "Không làm").

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (`src/api.js`, `src/AuthGate.jsx`, `src/ui/SaveBanner.jsx` hoặc thành phần mới) và `phungrk/tohong-back` (`lib/auth.js`, `api/claim.js`) · Nhánh: `t-256-guest-token` mỗi repo · Vùng (`area`): `planner/front/auth`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001 không secret trong repo, INV-002, INV-003, INV-004) và `eval/invariants/planner/` (INV-001..007, các thư mục con admin/back/front/profile/vendor). Không có bất biến nào về danh tính khách hay `/api/claim`; spec này không vi phạm INV nào. Bất biến `planner/admin` INV-002 (danh tính cố định Capu khi cờ mở) không chạm tới `guest_`.
- Kiến trúc: giữ khoá `th_guest_token` và route `/api/claim` (hợp đồng đang có). Không đổi Clerk.
- Chạm auth và dữ liệu người dùng: vì thế bậc C.
- Việc sửa fixture test hiện có của back là bắt buộc, không phải "sửa eval cho khớp code": `test/test_admin.js` dùng token `guest_x`, `guest_abc` (dòng ~228-229, 422-447, 610-623) và `test/test_member_*.js` dùng `guest_g1`.. làm userId trong dữ liệu seed. Token gửi lên qua HTTP trong test phải đổi thành dạng hợp lệ; id seed trong kho không đi qua `verifyAuth` thì không cần đổi. Sau thay, `npm test` của back phải xanh.
- Bậc lưới lọc đề xuất: **C** — chạm auth và dữ liệu người dùng (đúng bậc Capu duyệt).

## Tiêu chí chấp nhận và eval
Ghi chú chạy: cần `npm ci` trong tohong-back trước. Mỗi eval in `PASS` hoặc `FAIL <lý do>`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | localStorage không dùng được (đọc/ghi/truy cập ném lỗi): mọi token front gửi đúng dạng `guest_<uuid v4>`, không bao giờ `guest_fallback`; cùng phiên cùng token; 12 phiên trang khác nhau cho 12 token khác nhau; vẫn đúng khi thiếu `crypto.randomUUID` | `cd /home/user/tohong-hq && node eval/T-256/front_check.mjs --repo /home/user/tohong-front --only 1` |
| 2 | localStorage dùng được: token hợp lệ lưu ở `th_guest_token` và giữ nguyên qua phiên; giá trị lưu sai dạng (gồm `guest_fallback`) bị thay bằng token hợp lệ mới và lưu lại | `cd /home/user/tohong-hq && node eval/T-256/front_check.mjs --repo /home/user/tohong-front --only 2` |
| 3 | Chế độ khách + localStorage không dùng được: thấy đúng thông báo mục 3 kèm nút "Đăng nhập"; localStorage dùng được thì không thấy | `eval/T-256/checklist-3.md` (checklist vì harness playwright của repo build không có khoá Clerk nên không dựng được chế độ khách; lý do ghi trong file) |
| 4 | Back: token `guest_*` sai dạng (mười ba mẫu trong eval, gồm `guest_fallback`) -> 401 ở mọi route cần xác thực, không ghi kho, không gọi mạng, cả khi `DEV_AUTH_BYPASS` bật; token hợp lệ vẫn dùng được | `cd /home/user/tohong-hq && node eval/T-256/back_check.mjs --repo /home/user/tohong-back --only 1` |
| 5 | Back claim: token hợp lệ di trú như cũ; `guestToken` sai dạng (gồm `guest_fallback`, không phải chuỗi) -> 400 và không ghi gì; khách gọi claim vẫn 403 | `cd /home/user/tohong-hq && node eval/T-256/back_check.mjs --repo /home/user/tohong-back --only 2` |
| 6 | Luồng claim phía front không đổi với token hợp lệ; không claim khi localStorage không dùng được | `eval/T-256/checklist-6.md` (checklist vì `AuthedApp` chỉ dựng sau đăng nhập Clerk thật; phía server đã có eval máy ở tiêu chí 5) |

Hai tiêu chí 3 và 6 là chỗ máy không phủ được: Capu/adversary kiểm tay trước khi merge bậc C.

## Bất biến đề xuất (tầng 2)
Hai bất biến mới cho `planner/front/auth` (spec-critic rút khi spec qua cổng; viết lại từ cùng logic eval, chạy độc lập với T-256):
1. Back không bao giờ nhận danh tính khách ngoài dạng `guest_<uuid v4>`: mọi token `guest_*` sai dạng -> 401, không ghi kho (từ `back_check.mjs --only 1`).
2. Front không bao giờ gửi token khách cố định: với localStorage hỏng, hai phiên trang cho hai token khác nhau (từ `front_check.mjs --only 1`).

## Không làm
- Không xử lý dữ liệu đã tồn tại dưới `guest_fallback` (không xoá, không di chuyển, không gộp, không tách). Chờ Insight T-257 và Capu quyết. Sau fix này những dữ liệu đó không còn truy cập được qua token (401) và không claim được (400); đó là hệ quả chấp nhận.
- Không claim token trong bộ nhớ khi đăng nhập (khách không lưu được dữ liệu sẽ không mang dữ liệu phiên đó sang tài khoản).
- Không đổi Clerk, route, hoặc khoá `th_guest_token`.
- Không đổi luồng di trú khi token hợp lệ; không thêm giới hạn tần suất; không hỗ trợ trình duyệt thiếu cả `crypto.randomUUID` lẫn `crypto.getRandomValues`.
- Không đổi nội dung banner "Dữ liệu chưa được lưu... Đăng ký miễn phí".

## Câu hỏi mở
Có nên thay phương án (a) bằng "buộc đăng nhập khi localStorage không dùng được" (không có chế độ khách trong trường hợp đó, không tạo couple khách nào) không? Spec chọn token trong bộ nhớ vì giữ được đường vào cho khách (không chặn người dùng ở trình duyệt chặn lưu trữ) và vẫn cô lập danh tính; đánh đổi là dữ liệu mất khi tải lại. Mức tự tin ~70%. Nếu Capu muốn buộc đăng nhập, tiêu chí 1, 2 (nhánh bộ nhớ), 3 và checklist-6 bước 5 đổi, tiêu chí 4, 5 giữ nguyên.
