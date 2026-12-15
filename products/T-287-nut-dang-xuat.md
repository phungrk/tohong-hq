# Spec T-287: nút đăng xuất, sạch dữ liệu tài khoản cũ trên máy

## Ý định
Người đã đăng nhập có lối đăng xuất rõ ràng; sau đăng xuất máy không còn hiện dữ liệu của tài khoản cũ (kể cả `localStorage`: `th_user`, `th_vendors_*`, nháp onboarding), và luồng gom dữ liệu khách khi đăng nhập (claim, token khách) không hỏng. Nguồn: UAT lần 2, NL-10 / TC-ACC-04 (theo brief `board/T-287.md`).

## Bằng chứng
- `tohong-front` main 62d0bad, đã đọc: `src/AuthGate.jsx` import `useClerk` nhưng không dùng; không có chỗ nào gọi `signOut` (grep `signOut` ra 0 kết quả trong `src/` ngoài admin). Drawer (`App.jsx`, `function Drawer`) không có mục đăng xuất. Chắc chắn.
- Khoá `localStorage` do app ghi, đã grep: `th_user` (`Onboarding.jsx:749`, đọc ở `App.jsx:138`), `th_style` (`Onboarding.jsx:764`), `th_vendors_<coupleId>` (`VendorCtx.jsx:32,63`), `th_connect_contact` (số điện thoại/Zalo, `connectContext.js:25,33`), `th_evt_profile_completed_<coupleId>` và `th_evt_plan_generated_<coupleId>_<loại>` (`journey.js:206-207`), `th_anon_id` (`analytics.js:12`), `th_install_hint_off` (`install.js:9`), `th_guest_token` (`api.js:30`).
- Luồng gom khách: `AuthedApp` (`AuthGate.jsx`) lúc đăng nhập đọc `peekGuestToken()`; có token hợp lệ thì gọi `POST /api/claim` đúng một lần (`claimedFor` ref), thành công mới `clearGuestToken()`, lỗi thì giữ token (ADR-171, spec T-255/T-256). `setTokenProvider(() => getToken())` ghi đè nhà cung cấp token toàn cục và KHÔNG ai trả lại (`resetTokenProvider` tồn tại ở `api.js:81` nhưng không được gọi): nếu đăng xuất tại chỗ mà không trả lại thì khách gửi token Clerk đã hết hạn / rỗng, app báo "Phiên đăng nhập chưa sẵn sàng". Chắc chắn (đọc code); eval 2 bắt lỗi này.
- `analytics.reset()` ("Log out — reset to a fresh anonymous ID", `analytics.js:119`) có sẵn nhưng không được gọi. Chắc chắn.
- `th_vendors_*` là nơi duy nhất giữ danh sách nhà cung cấp đã lưu/đã chốt (chỉ khoản ngân sách đồng bộ lên server qua `syncBudgetItem`). Xoá nó khi đăng xuất là mất danh sách trên máy này. Chắc chắn (đọc `VendorCtx.jsx`), xem Câu hỏi mở.
- Dòng NL-10 / TC-ACC-04 trong Claude Docs: KHÔNG đọc được trong phiên này (công cụ `read` của Claude Docs không có ở Product). Mọi chi tiết UAT trong spec lấy từ brief của Capu và `board/T-287.md`. Chief nên đối chiếu một lần với sheet.
- Clerk thật: `signOut` với `afterSignOutUrl="/"` điều hướng cứng, nên mã chạy sau `await signOut()` có thể không bao giờ chạy. Tự tin ~80% (kiến thức về Clerk, chưa chạy thử với Clerk thật); eval bao cả hai kiểu (tại chỗ và tải lại trang) nên đúng với cả hai.

## Giả thuyết
Nếu có đăng xuất sạch thì người dùng dùng chung máy (bố mẹ, người thân, máy cửa hàng) không còn thấy hồ sơ/số điện thoại người trước. Chỉ số bảo vệ: luồng claim khách → tài khoản vẫn đúng một lần, không mất dữ liệu khách chưa gộp.

## Hành vi (người dùng thấy gì)
Định nghĩa. "Đã đăng nhập" = `AuthedApp` đang render. "Khoá của tài khoản" = mọi khoá `localStorage` có tiền tố `th_` TRỪ ba khoá của thiết bị: `th_guest_token`, `th_anon_id`, `th_install_hint_off`. (Quy tắc theo tiền tố, không theo danh sách, để khoá mới tự nằm trong phạm vi.) Khoá không có tiền tố `th_` không bao giờ bị đụng.

1. Nút. Mở menu bên trái ("Mở menu"): người đã đăng nhập thấy đúng một nút tên **"Đăng xuất"**, nằm trong vùng nhìn thấy của menu. Khách (chưa đăng nhập) không thấy nút này ở bất kỳ đâu.
2. Bấm "Đăng xuất" thì, theo thứ tự: (a) xoá mọi khoá của tài khoản khỏi `localStorage`; (b) đặt `th_anon_id` sang mã ẩn danh mới (khác giá trị cũ); (c) trả nhà cung cấp token về mặc định (token khách); (d) gọi đăng xuất của Clerk. Bước (a)-(c) xong TRƯỚC khi gọi (d), vì (d) có thể tải lại trang.
3. Sau đăng xuất app chạy như khách: gọi API bằng token khách hợp lệ (`guest_` + UUID v4 chữ thường, bất biến `auth/inv-002`), không còn yêu cầu mạng nào mang token hay couple của tài khoản cũ, màn hình và ô nhập không còn tên/số liệu của tài khoản cũ.
4. `th_guest_token` (nếu có và hợp lệ, tức khách chưa gộp được, ví dụ claim từng lỗi) giữ nguyên giá trị; đăng xuất không gọi `/api/claim`. Nếu không có (đã gộp thành công) thì khách nhận một token mới hợp lệ, KHÁC token đã gộp, và `th_guest_token` bằng đúng token đó.
5. Đăng nhập lại (cùng hay khác tài khoản) sau đăng xuất: đúng một `POST /api/claim` mang đúng `th_guest_token` lúc đó (nếu có), đi bằng token Clerk của tài khoản mới; thành công thì xoá `th_guest_token`. Không yêu cầu nào mang token hay couple của tài khoản cũ; không còn dữ liệu tài khoản cũ trên màn hình.
6. Bấm "Đăng xuất" hai lần liền (cách nhau ~30 ms) chỉ gọi đăng xuất của Clerk đúng một lần.
7. Clerk báo lỗi khi đăng xuất: hiện dòng `role="alert"` có chữ **"Chưa đăng xuất được"**; người dùng vẫn đăng nhập, app còn dùng được, nút "Đăng xuất" bấm lại được; bấm lại thành công thì áp dụng điều 2-4. (Khoá tài khoản trên máy đã bị xoá ở điều 2 và không phục hồi: dữ liệu thật vẫn ở server.)
8. Không có hộp xác nhận (mặc định, xem Câu hỏi mở). Vị trí nút trong menu và kiểu dáng do Engineering chọn theo design system, miễn đủ điều 1 và không gây cuộn ngang (`layout/inv-002`).

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-287-dang-xuat` · Vùng (`area`): `planner/front/auth`
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004); `planner/front/auth/` (001-003: token khách đúng dạng, front không gửi token cố định, claim đúng dạng; spec này giữ nguyên, điều 4 dùng bộ sinh token có sẵn); `planner/front/onboarding/` (001-005: sau đăng xuất người dùng là khách, onboarding theo quy tắc khách của T-283, không đổi); `planner/front/layout/`, `navigation/` (nút mới và menu không được gây cuộn ngang, Back không đổi). Không mâu thuẫn. Decisions đã grep: ADR-171 (T-255/T-256: token khách, claim), ADR-191/192 (T-283, T-282): không đổi. Không có ADR nào về đăng xuất.
- Không chạm `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`. Không đổi Clerk sang production (NL-23).
- Không chạm back, schema DB, cách Clerk cấp token. Không đổi `afterSignOutUrl`.
- Bậc đề xuất: **C** (auth và xoá dữ liệu người dùng trên máy), đúng bậc Chief đã đặt.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `AuthGate` thật, Clerk bị thay bằng bản giả (đăng nhập/đăng xuất điều khiển được, hai kiểu: `spa` và `reload` với promise `signOut` không bao giờ kết thúc), `/api/*` giả bằng `page.route`, không mạng ngoài, không dữ liệu thật. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Mọi ca chạy cả hai kiểu Clerk giả.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Người đã đăng nhập thấy đúng một nút "Đăng xuất" trong menu; khách không thấy; bấm hai lần liền gọi đăng xuất một lần (điều 1, 6) | `node eval/T-287/check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | Sau đăng xuất: không còn khoá tài khoản (kể cả khoá `th_` lạ), `th_install_hint_off` và khoá ngoài `th_` còn, `th_anon_id` đổi, màn hình không còn dấu vết, khách gọi API bằng token khách hợp lệ và không còn token/couple cũ (điều 2, 3) | `... --only 2` |
| 3 | `th_guest_token` chưa gộp giữ nguyên và không claim thêm; token đã gộp thì khách có token mới hợp lệ, khác token cũ, khớp `th_guest_token` (điều 4) | `... --only 3` |
| 4 | Đăng xuất rồi đăng nhập tài khoản B: đúng một claim mang đúng token khách hiện tại bằng token Clerk của B, không dính A, `th_guest_token` bị xoá sau claim, B thấy nút "Đăng xuất" (điều 5) | `... --only 4` |
| 5 | Clerk lỗi khi đăng xuất: hiện "Chưa đăng xuất được" (`role="alert"`), vẫn đăng nhập, bấm lại thành công, sạch dữ liệu, token khách chưa gộp còn (điều 7) | `... --only 5` |

Hiện trạng đo trên `tohong-front` main 62d0bad (2026-12-16): cả 5 ĐỎ ("không thấy nút Đăng xuất…"). Bản tham chiếu tạm ngoài repo (thêm nút ở menu, xoá khoá `th_*` trừ 3 khoá thiết bị, `analytics.reset()`, `resetTokenProvider()`, rồi `signOut`): cả 5 XANH. Đột biến đã thử và bị bắt: xoá sau `await signOut()` (eval 2, kiểu `reload`), `localStorage.clear()` (eval 2), quên `resetTokenProvider()` (eval 2: "khách không dùng được app").
Eval không tính các tiêu chí: vị trí/giao diện chính xác của nút, chữ trên dòng lỗi ngoài "Chưa đăng xuất được". `th_install_hint_off` chỉ kiểm giữ nguyên, không kiểm tác dụng.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front/auth`:
1. "Đăng xuất không để lại dữ liệu tài khoản trên máy: sau đăng xuất không còn khoá `th_*` ngoài ba khoá thiết bị, không còn token/couple cũ trong yêu cầu mạng, khách dùng được app" = `check.cjs --only 2`.
2. "Đăng xuất không làm mất `th_guest_token` chưa gộp và không làm khách dùng lại token đã gộp" = `check.cjs --only 3`.
Spec-critic rút vào bể khi spec qua cổng; có thể trỏ thẳng `--only 2/3` như các bất biến `auth/` hiện có.

## Không làm
- Đổi Clerk sang production (NL-23), đổi cấu hình Clerk, đổi `afterSignOutUrl`.
- Xoá dữ liệu trên server, đăng xuất khỏi mọi thiết bị, hộp xác nhận, "đăng xuất" cho khách, trang admin (`?admin`, có `signOut` riêng).
- Đổi luồng claim, token khách, onboarding, API back.

## Câu hỏi mở
Danh sách nhà cung cấp đã lưu/đã chốt (`th_vendors_*`) hiện chỉ nằm trên máy, nên đăng xuất xoá nó là mất vĩnh viễn trên máy đó; mặc định spec là xoá và KHÔNG hỏi xác nhận (đúng yêu cầu "không còn dữ liệu tài khoản cũ"). Capu muốn thêm hộp xác nhận "Đăng xuất sẽ xoá danh sách đã lưu trên máy này" không? (Nếu có thì điều 8 và eval đổi: thêm một bước bấm.)
