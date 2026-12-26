# Spec T-345: modal Đăng nhập/Đăng ký luôn hiện khung Clerk, ở mọi màn

Bổ sung cho `products/T-310-dang-ky-trong-modal-viet-hoa.md`. Mọi điều của T-310 và T-311 giữ nguyên; spec này đóng lỗ hổng T-310 không đo.

## Ý định
Cặp đôi bấm "Đăng ký" hoặc "Đăng nhập" ở bất kỳ đâu thì thấy ngay form của Clerk trong modal (ô email, Google, Facebook), không chỉ hai nút. Nguồn: Capu báo 2026-12-26, ảnh `eval/T-345/capu-bao-modal-2-nut.png`.

## Bằng chứng
- Đã dựng lại trên `tohong-front` `origin/main` (4163090) với clerk-js THẬT 5.128.3 và máy chủ Clerk giả. Mở modal ở `#/trang-chu`, `#/ke-hoach`, `#/ngan-sach`, `#/ngan-sach/photography`, `#/khach-moi` và địa chỉ trần: khung Clerk rỗng, chỉ còn ✕ và hai tab, rồi trình duyệt rời app sang trang đăng nhập riêng của Clerk (`…accounts.dev/sign-in#/?redirect_url=…`). Khi chặng chuyển trang bị giữ lại, modal đứng nguyên hai nút ở cả hai tab, khớp ảnh của Capu. Chắc chắn.
- Nguyên nhân: form Clerk trong `src/AuthGate.jsx` đọc phần `#…` của địa chỉ làm "bước đang ở" của nó. App dùng chính phần đó cho tên màn (`#/trang-chu`). Clerk không có bước nào tên như vậy nên không vẽ gì và chuyển sang trang đăng nhập mặc định. Bằng chứng đối chứng: cùng mã, địa chỉ không có tên màn thì cả hai khung hiện đủ. Chắc chắn.
- Địa chỉ trần cũng hỏng vì app tự thêm `#/trang-chu` ngay khi mở. Vậy mọi khách đều gặp. Lỗi không phụ thuộc khoá dev hay tên miền thật.
- Trang thật `tohong-front.vercel.app` (đọc bản đang chạy ngày 2026-12-26): cũng dùng cùng cách dựng form, khoá loại dev. Chưa bấm thử được trên đó: phiên này bị chặn mạng tới máy chủ Clerk. Vì sao Capu thấy modal đứng yên thay vì bị chuyển trang ngay: chưa kiểm (đoán: chụp đúng lúc đang chuyển, tự tin ~60%).
- Vì sao eval cũ không bắt: bản Clerk giả của T-310 không đọc địa chỉ; `eval/T-311/adv-02` chỉ đọc mã; phần Clerk thật để cho UAT.

## Giả thuyết
Nếu modal luôn hiện form thì khách đăng ký được ngay trong app (hiện tại: từ màn nào của app cũng không có form trong modal; trang của Clerk mà khách bị đưa tới có cho đăng ký rồi quay về hay không: chưa kiểm). Chỉ số bảo vệ: gộp dữ liệu khách đúng một lần; điều hướng Back của app không đổi.

## Hành vi (người dùng thấy gì)
Định nghĩa.
- **Modal**: lớp phủ có nút ✕ và hai nút tab "Đăng nhập", "Đăng ký" (giữ như hiện có; tab đang chọn được đánh dấu là đang nhấn, `aria-pressed`).
- **Khung Clerk của một tab**: form do Clerk vẽ, nằm trong modal. Ở bước đầu gồm: tiêu đề của đúng loại (đăng nhập hoặc tạo tài khoản), ô email, và nút cho mỗi mạng xã hội đang bật ở Clerk (Google; Facebook nếu bật).
- **Rời app**: trình duyệt chuyển sang một trang khác tên miền. Chặng sang Google/Facebook do người dùng bấm thì không tính.

Hành vi.
1. **Mọi màn.** Mở modal ở bất kỳ màn nào của app (kể cả trang con của Ngân sách) thì khung Clerk của tab đang chọn hiện đủ trong vài giây (eval: tối đa 8 giây, mạng giả) và ở yên. Đổi tab thì khung đổi theo, không còn khung của tab kia; đổi qua lại nhiều lần vẫn đúng. Không rời app. Tab nào mở sẵn: giữ như hiện tại.
2. **Mọi lối vào của khách.** Điều 1 đúng với: dòng "Đăng ký miễn phí"; nút "Đăng nhập" trong tờ nhờ kết nối vendor; dòng báo trình duyệt chặn lưu trữ; modal bắt buộc khi máy không tạo được mã khách.
3. **Đóng modal (✕ hoặc bấm nền mờ)**, kể cả khi đã đi tới bước hai (ví dụ bước mật khẩu): người dùng thấy đúng màn trước khi mở, địa chỉ đúng như trước khi mở. Mở lại thì khung lại hiện đủ. Sau đó một lần Back đưa tới đúng nơi mà nó sẽ đưa tới nếu chưa từng mở modal, không mở lại modal. Modal bắt buộc không đóng được, điều này không áp dụng cho nó.
4. **Đăng ký email + mã** xong trong modal: modal đóng, app ở trạng thái đã đăng nhập (thấy nút "Mở menu"), địa chỉ là địa chỉ của một màn trong app, không rời app, gộp dữ liệu khách đúng một lần bằng tài khoản mới.
5. **Đăng nhập email + mật khẩu** (hai bước) xong trong modal: như điều 4, bằng tài khoản cũ.
6. **Google**: bấm trong modal ở tab nào cũng quay về app ở `#/sso-callback` (T-311), đăng nhập xong, gộp đúng một lần, kết thúc ở một màn của app.
7. **Back của trình duyệt khi modal đang mở** (đã ở bước hai, phía dưới còn ít nhất hai màn của app): mỗi lần bấm, hoặc modal đóng, hoặc modal còn mở và có form của Clerk. Không bao giờ còn modal trống, không rời app.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-345-modal-khung-clerk` · Vùng: `planner/front/auth`.
- Bất biến đã đọc: `_shared/`, `planner/front/auth/` (inv-001..008), `planner/front/navigation/` (inv-001..007). Spec không mâu thuẫn. Engineering phải giữ xanh cả hai vùng, nhất là inv-006, inv-007 (auth) và các inv Back/hash (navigation), dù việc này đặt vùng auth.
- Cách cài do Engineering chọn. Giữ: nhận `#/sso-callback` như T-311; nhãn tiếng Việt như T-310.
- Không chạm: back, khoá/secret, `package.json` phiên bản Clerk, luồng gộp khách, đăng xuất, trang admin, thành phần frontend được bảo vệ (`BotMarkdown`, `react-markdown`, `remark-gfm`, CSS `.md`).
- Bậc: **C** (đăng nhập).

### Ghi chú cho Engineering (đã đo, không bắt buộc cách làm)
- `routing="virtual"` một mình KHÔNG đạt: điều 3, 4, 5, 6 đỏ; `eval/T-311/adv-02` cũng cấm cho đăng nhập.
- Chỉ đổi địa chỉ khi mở modal cũng KHÔNG đủ: bấm trong modal đang đóng tờ vendor phía sau (tờ tự đóng khi bấm ra ngoài khung app) làm địa chỉ quay lại tên màn (điều 2); Back đưa tên màn trở lại (điều 7).
- Bộ eval thoả được: một bản nháp ngoài repo đạt 7/7.

## Tiêu chí chấp nhận và eval
Chạy từ `tohong-hq`. Dùng clerk-js thật 5.128.3 (tải miễn phí từ npm lần đầu, cần mạng tới npm registry) trong vite dev + Chromium; máy chủ Clerk, Google và `/api/*` là giả. Không khoá thật. Thoát 0/1; 2 = không chạy được. Không chạy song song.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Mọi màn: khung Clerk đúng tab, đổi tab đổi khung, không rời app (điều 1) | `node eval/T-345/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1` |
| 2 | Bốn lối vào của khách đều đạt (điều 2) | `... --only 2` |
| 3 | Đóng modal trả đúng màn, địa chỉ, Back; mở lại được (điều 3) | `... --only 3` |
| 4 | Đăng ký email + mã xong trong app (điều 4) | `... --only 4` |
| 5 | Đăng nhập email + mật khẩu xong trong app (điều 5) | `... --only 5` |
| 6 | Google quay về `#/sso-callback` và đăng nhập xong (điều 6) | `... --only 6` |
| 7 | Back khi modal mở: không trống, không rời app (điều 7) | `... --only 7` |

Hiện trạng: cả 7 ĐỎ trên main 4163090, cùng một lý do "trang rời app sang …/sign-in".

Eval không kiểm: cấu hình thật của Clerk (mạng xã hội nào bật, email có mật khẩu hay chỉ mã), Google/Facebook thật, giao diện. Máy chủ giả cho rằng bật email + mật khẩu + mã, Google, Facebook (đoán theo lời Capu và T-310). Sau khi merge, Capu thử trên trang thật: mở modal ở Trang chủ, thấy form ở cả hai tab, đăng nhập bằng Google một lần.

## Bất biến đề xuất (tầng 2)
`planner/front/auth`: "Mở modal đăng nhập/đăng ký từ bất kỳ màn hay lối vào nào đều hiện khung Clerk của tab đang chọn, đo bằng clerk-js thật, và không rời app" = `check.cjs --only 1` và `--only 2`.

## Không làm
Đổi tab mở sẵn; làm modal thành một lớp mới của app ngoài những gì điều 3 và 7 đòi; chuyển Clerk sang Production; cửa đăng nhập trang admin; đổi giao diện khung Clerk.

## Câu hỏi mở
Bấm "Đăng ký miễn phí" có nên mở sẵn tab "Đăng ký" không? Hiện đang mở tab "Đăng nhập". Spec giữ nguyên, câu này không chặn việc.
