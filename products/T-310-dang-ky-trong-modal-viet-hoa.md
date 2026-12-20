# Spec T-310: đăng ký ở lại trong modal Tơ Hồng, modal Clerk tiếng Việt (NL-23)

## Ý định
Cặp đôi bấm "Đăng ký" không bị đưa sang trang của Clerk; đăng ký bằng email (kèm mã xác minh) và bằng Google đều xong ngay trong modal Tơ Hồng và quay về Tơ Hồng; chữ trong modal là tiếng Việt. Nguồn: UAT lần 2, NL-23 (Capu giao 20/12, `board/T-310.md`): "modal tiếng Anh + nhãn Development mode"; T-287 để ngoài phạm vi (`products/T-287-nut-dang-xuat.md`).

## Bằng chứng
- `tohong-front/src/AuthGate.jsx` (đã đọc): `SignInOverlay` dựng `<SignIn routing="hash" />`, không có `signUpUrl`, không có URL quay về, `ClerkProvider` không có `localization`. Chắc chắn.
- `@clerk/clerk-react` 5.61.8, types `@clerk/shared` 3.47.7 (đã đọc `node_modules/@clerk/shared/dist/types/index.d.ts`): `SignIn` có prop `withSignUp?: boolean` ("Enable sign-in-or-up flow for `<SignIn />` component instance"), `fallbackRedirectUrl`/`forceRedirectUrl`/`signUpFallbackRedirectUrl`/`signUpForceRedirectUrl`; `ClerkProvider` có `localization`, `signInFallbackRedirectUrl`, `signUpFallbackRedirectUrl`, `afterSignOutUrl`. Chắc chắn là các prop tồn tại; việc `withSignUp` có giữ liên kết "Đăng ký" hay không và nó đưa người dùng đi đâu ở Clerk thật là CHƯA kiểm được (không có mạng tới Clerk): tự tin ~65% (xem "Điểm chưa chắc").
- Tiếng Việt: gói `@clerk/localizations` nhánh 3.x (`dist-tag latest-v5` = 3.37.11, giấy phép MIT, miễn phí; đã tải về đọc) có `viVN` với 845 chuỗi, 12 chuỗi giống tiếng Anh; chuỗi liên kết "Đăng ký" = "Đăng ký", tiêu đề mã xác minh = "Xác minh email". Chính `@clerk/clerk-react` 5.61.8 khai devDependency `@clerk/localizations` 3.37.7 nên cùng thế hệ; bản 4.x (`latest` = 4.30.0) dành cho thế hệ clerk-react sau, KHÔNG dùng. Tự tin ~90% cho khả năng tương thích, ~85% rằng viVN phủ phần lớn chữ trong modal; chữ không dịch được bằng gói: nhãn "Development mode", "Secured by Clerk", lỗi do máy chủ Clerk trả về.
- Google dừng ở Account Portal (NL-23): nguyên nhân gốc chưa kiểm được; giả thuyết hợp lý là khi app không khai URL quay về thì Clerk dùng mặc định theo cài đặt của instance Development. Cách chữa trong code là khai rõ URL quay về cho cả đăng nhập lẫn đăng ký. Tự tin ~70%; UAT U5/U6 xác nhận.
- Chuyển Clerk sang Production: nguồn https://clerk.com/docs/guides/development/deployment/production (tra qua tìm kiếm, không đọc được trang trực tiếp vì phiên không vào được clerk.com) và https://clerk.com/changelog/2026-02-05-new-plans-more-value. Chi tiết và mức tự tin từng mục ở "Việc của Capu".
- Back xác thực token Clerk bằng `CLERK_ISSUER` + `CLERK_JWKS_URL` ghi cứng trong `tohong-back/wrangler.toml` (dòng 15-16, instance Development `social-sculpin-9.clerk.accounts.dev`), và `CLERK_SECRET_KEY` (secret) ở `lib/clerkUsers.js`. Chuyển Production là đổi cả hai, không chỉ khoá ở front. Chắc chắn (đã đọc).

## Giả thuyết
Nếu modal giữ người dùng ở Tơ Hồng và nói tiếng Việt thì ít người bỏ ngang ở bước đăng ký (lỗi "sang trang lạ", NL-23). Chỉ số bảo vệ: luồng gộp dữ liệu khách → tài khoản (`/api/claim`) vẫn đúng một lần mỗi lần đăng nhập, kể cả với tài khoản mới tạo (bất biến `auth/inv-003`, `inv-005`); luồng khách không đổi.

## Hành vi (người dùng thấy gì)
Định nghĩa.
- **Modal** = lớp phủ đăng nhập hiện khi khách bấm đăng ký/đăng nhập (`SignInOverlay`), kể cả ở khung 390 px.
- **Ở lại Tơ Hồng** = địa chỉ trang luôn cùng nguồn (cùng tên miền và cổng) với trang app, ở mọi bước, trừ chặng sang Google của Google.
- **Quay về** = sau khi xong (email hay Google, người mới hay người cũ), trang kết thúc ở một địa chỉ cùng nguồn với app, app ở trạng thái đã đăng nhập.

Hành vi.
1. **Đăng ký không đổi trang.** Từ màn đăng nhập trong modal, người mới có đường tới đăng ký ngay trong modal. Bấm liên kết "Đăng ký" (chữ đúng "Đăng ký") thì trang không đổi nguồn, modal vẫn mở, và form tạo tài khoản (có ô email) hiện trong cùng modal. Không có bước nào đưa người dùng sang Account Portal của Clerk (`accounts.…`).
2. **Email + mã xác minh trong modal.** Nhập email, bấm nút tiếp tục: modal chuyển sang màn nhập mã xác minh (vẫn trong modal, vẫn cùng nguồn). Mã sai: báo lỗi trong modal, chưa đăng nhập. Mã đúng: modal đóng, người dùng vào app như người đã đăng nhập (thấy nút "Mở menu"), không còn khung Clerk. Trang kết thúc cùng nguồn với app. Dữ liệu khách được gộp đúng một `POST /api/claim` mang token khách đang có, bằng token Clerk của tài khoản mới (luồng sẵn có, không đổi).
3. **Google quay về Tơ Hồng.** Bấm nút Google trong modal (cả ở màn đăng nhập lẫn màn đăng ký): sau chặng Google, trang quay về cùng nguồn với app, đã đăng nhập, gộp dữ liệu khách đúng một lần. Cho người đã có tài khoản và cho người mới (đăng ký lần đầu bằng Google). Địa chỉ quay về phải được app khai rõ cho cả đăng nhập và đăng ký (không để Clerk tự chọn theo cài đặt instance), và là địa chỉ cùng nguồn với app.
4. **Tiếng Việt.** Mọi chữ do Clerk dựng trong modal ở ba màn (đăng nhập, đăng ký, nhập mã) là tiếng Việt: tiêu đề, lời chào, nhãn ô, nút, chữ "hoặc", dòng "Không có tài khoản? Đăng ký", "Gửi lại mã". Dùng gói `@clerk/localizations` 3.x (`viVN`) khai ở `ClerkProvider`; được phép ghi đè một số chuỗi cho đúng giọng Tơ Hồng miễn gói đầy đủ (≥ 500 chuỗi) và không còn chuỗi nào ở trên là tiếng Anh. Ngoài phạm vi, chấp nhận còn tiếng Anh: nhãn "Development mode", "Secured by Clerk", thông báo lỗi do máy chủ Clerk trả về (mất khi sang Production hoặc cần việc riêng).
5. **Việc của Capu** (mục dưới): spec liệt kê từng bước chuyển Clerk sang Production; code của việc này không chuyển, không đặt khoá, không đổi back.
6. **Không phá cái cũ.** Khách chưa bấm gì thì không thấy modal; nút ✕ "Đóng" vẫn đóng modal; đăng nhập bằng email của người đã có tài khoản vẫn vào được và gộp khách đúng một lần; `afterSignOutUrl` vẫn là `/`; khoá công khai vẫn lấy từ biến môi trường `VITE_CLERK_PUBLISHABLE_KEY`; các thành phần frontend được bảo vệ (`BotMarkdown`, `react-markdown`, `remark-gfm`, CSS `.md`) còn nguyên.
7. Hình dáng modal, cách đặt khoá cấu hình và cách bố trí là việc của Engineering, miễn đủ các điều trên. Gợi ý (không bắt buộc): `withSignUp` cho điều 1; `fallbackRedirectUrl`/`signUpFallbackRedirectUrl` (hoặc bản trên `ClerkProvider`) cho điều 2-3; `localization={viVN}` cho điều 4. Eval không đòi tên prop nào: nó đòi kết quả nhìn thấy.

## Việc của Capu
Việc này KHÔNG làm thay Capu và KHÔNG nằm trong code của T-310. Làm khi sẵn sàng; app vẫn chạy bình thường (còn nhãn Development mode) nếu chưa làm. Nguồn chung: tài liệu Clerk "Deploy your Clerk app to production" (https://clerk.com/docs/guides/development/deployment/production), tra qua tìm kiếm; tự tin ~75% cho từng chi tiết dưới đây, chưa đọc trực tiếp trang vì phiên cloud không vào được clerk.com. Khi làm, trang hướng dẫn trong Clerk Dashboard (mục Domains) là bản đúng nhất, hơn mục này.

Cần có trước
- Một tên miền riêng của Tơ Hồng, ví dụ `tohong.vn` hoặc `tohong.app` (Clerk Production không chạy trên tên miền miễn phí kiểu `vercel.app`). Mua ở nhà đăng ký tên miền; chi phí do nhà đăng ký đặt, em chưa có số (hỏi nhà đăng ký, `.vn` và `.com` thường vài trăm nghìn đồng một năm, tự tin ~50%).
- Quyền sửa DNS của tên miền đó (ở nhà đăng ký hoặc nơi quản lý DNS).
- Một tài khoản Google Cloud (miễn phí) để lấy khoá đăng nhập Google riêng.

Các bước
- Bước 1: trong Clerk Dashboard, bấm tạo bản "Production" của ứng dụng (nút Deploy / Create production instance), nhập tên miền ở trên. Clerk sao chép cài đặt, KHÔNG sao chép người dùng.
- Bước 2: Clerk hiện danh sách bản ghi DNS (khoảng 5 dòng loại CNAME: một cho đăng nhập `clerk.<tên miền>`, một cho trang tài khoản `accounts.<tên miền>`, các dòng còn lại cho email gửi mã và chống giả mạo). Dán đúng từng dòng vào nơi quản lý DNS. Nếu dùng Cloudflare: tắt chế độ đám mây cam (proxy) cho các dòng này, nếu không Clerk không xác minh được.
- Bước 3: chờ DNS có hiệu lực (Clerk ghi tối đa 24 đến 48 giờ), bấm "Verify" trong Dashboard. Clerk tự cấp chứng chỉ bảo mật (SSL); nếu treo quá vài phút thì kiểm tra bản ghi CAA của tên miền.
- Bước 4: đăng nhập Google. Bản Production bắt buộc dùng khoá Google riêng của Tơ Hồng (bản Development dùng khoá chung của Clerk). Trong Google Cloud Console: tạo OAuth Client loại "Web application", dán địa chỉ "Authorized redirect URI" mà Clerk hiện trong phần Google của Dashboard, lấy Client ID và Client Secret, dán ngược vào Clerk Dashboard. Đưa màn hình đồng ý (consent screen) sang trạng thái công bố, nếu để "Testing" thì chỉ người trong danh sách thử đăng nhập được.
- Bước 5: lấy hai khoá mới của bản Production trong Clerk Dashboard (mục API Keys): khoá công khai (bắt đầu bằng `pk_live_`) và khoá bí mật (bắt đầu bằng `sk_live_`). Hai khoá khác hẳn khoá Development đang dùng.
- Bước 6: đặt khoá công khai mới ở nơi chạy web (Vercel: Project → Settings → Environment Variables → tên `VITE_CLERK_PUBLISHABLE_KEY`, môi trường Production), rồi cho triển khai lại web (khoá được nhúng lúc build, đổi xong phải build lại). Giữ khoá `pk_test_` cho môi trường Preview và máy của em, vì khoá `pk_live_` chỉ chạy trên tên miền chính.
- Bước 7: đặt khoá bí mật mới ở phía máy chủ (Cloudflare Worker của back): chạy `npx wrangler secret put CLERK_SECRET_KEY` rồi dán `sk_live_…`. Không dán khoá vào chat, repo hay tài liệu (bất biến `_shared/inv-001`).
- Bước 8: báo Chief of Staff để mở việc riêng (bậc C) đổi hai địa chỉ ở back: `CLERK_ISSUER` thành `https://clerk.<tên miền>` và `CLERK_JWKS_URL` thành `https://clerk.<tên miền>/.well-known/jwks.json` trong `tohong-back/wrangler.toml` (hiện đang là địa chỉ Development `social-sculpin-9.clerk.accounts.dev`). Hai việc phải bật cùng lúc (khoá ở web + địa chỉ ở back), nếu lệch thì mọi người đăng nhập sẽ bị báo lỗi phiên. Đây là việc ngoài T-310, không tự làm. Tự tin ~85% về dạng địa chỉ.
- Bước 9: đăng ký lại tài khoản của Capu trên bản Production, lấy mã người dùng mới, rồi đặt lại hai danh sách quản trị (`ADMIN_USER_IDS`, `CAPU_USER_IDS`) bằng mã mới (ADR-126, ADR-072). Nếu bỏ bước này, trang admin sẽ khoá Capu.
- Bước 10: thử lại bằng checklist `eval/T-310/checklist.md` (U1-U7) trên bản Production; nhãn "Development mode" phải biến mất. Thử luôn Google bằng tài khoản mới.

Cần biết trước khi quyết
- Người dùng ở bản Development KHÔNG tự sang bản Production: hai bản là hai danh sách người dùng tách nhau, mã người dùng khác nhau, nên các tài khoản thử hiện nay sẽ không còn dữ liệu liên kết (tự tin ~85%). Nếu đã có người dùng thật ở bản Development, cần Capu quyết cách xử lý trước (di chuyển hoặc chấp nhận bắt đầu lại); câu hỏi mở bên dưới.
- Chi phí Clerk: theo changelog 05/02/2026, gói miễn phí cho tới 50.000 người dùng quay lại mỗi tháng cho mỗi ứng dụng, gồm đăng nhập xã hội và tên miền riêng (nguồn: https://clerk.com/changelog/2026-02-05-new-plans-more-value; nhiều trang khác còn ghi con số cũ 10.000, tự tin ~70% về con số mới). Gói Pro 25 đô một tháng (20 đô nếu trả theo năm) chỉ cần nếu muốn bỏ chữ "Secured by Clerk", gửi mã qua SMS, xác thực hai lớp. Đăng nhập bằng email và Google không cần Pro (tự tin ~75%). Google Cloud: tạo khoá OAuth miễn phí. Tên miền: xem trên.
- Thời gian: phần lớn là chờ DNS (tới 1-2 ngày); phần thao tác khoảng 1-2 giờ.

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-310-dang-ky-trong-modal` · Vùng (`area`): `planner/front/auth`.
- Thêm một dependency: `@clerk/localizations` bản `^3.37.11` (MIT, miễn phí; KHÔNG 4.x). Cập nhật `package.json` và `package-lock.json`. Không đổi phiên bản `@clerk/clerk-react` (thế hệ 5).
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004); `planner/front/auth/` (001-005: token khách đúng dạng, không gửi token khách cố định, claim đúng dạng, đăng xuất sạch mọi lý do, token khách đã gộp/bỏ không quay lại). Spec này không mâu thuẫn: luồng gộp khách sau đăng ký đi qua luồng sẵn có; không chạm đăng xuất. Engineering PHẢI chạy lại các eval T-287 (`eval/T-287/check.cjs` mục 1-7) vì `AuthGate.jsx` được sửa.
- Decisions đã grep "Clerk": ADR-072, ADR-126, ADR-173, T-013 tự quyết: không mâu thuẫn; chúng nói về khoá chữ ký admin, danh sách admin và thứ tự merge, không đổi hành vi modal. ADR-126/072 liên quan "Việc của Capu" bước 9.
- Không chạm: back (kể cả `wrangler.toml`), `afterSignOutUrl`, luồng khách và token khách, nhãn Development mode, khoá/secret, `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Bậc lưới lọc đề xuất: **C**, đúng bậc đã đặt (auth, đụng đăng nhập và thêm dependency của dịch vụ danh tính).

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `AuthGate` thật; Clerk thay bằng bản giả mô phỏng hợp đồng của Clerk (ghi ở đầu `eval/T-310/lib.cjs`: có `withSignUp` thì đăng ký ngay trong component, không thì sang Account Portal; địa chỉ quay về = prop force/fallback của component rồi của `ClerkProvider`, không khai thì coi là Account Portal; chữ lấy từ `localization`); `/api/*` giả bằng `page.route`; không mạng ngoài, không khoá thật. In `PASS`/`FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Khung 390 px.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Bấm "Đăng ký" trong modal: trang vẫn cùng nguồn, không chạm Account Portal, form đăng ký (ô email) hiện trong cùng modal (điều 1) | `node eval/T-310/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1` |
| 2 | Đăng ký email: ô nhập mã trong modal; mã sai báo lỗi, chưa đăng nhập; mã đúng vào app đã đăng nhập, trang cùng nguồn, gộp khách đúng một claim bằng token tài khoản mới (điều 2) | `... --only 2` |
| 3 | Google (người cũ và người mới): quay về cùng nguồn, đã đăng nhập, đúng một claim; địa chỉ quay về khai rõ cho cả đăng nhập và đăng ký (điều 3) | `... --only 3` |
| 4 | Tiếng Việt: `@clerk/localizations` 3.x trong `package.json`, `ClerkProvider` nhận localization đầy đủ (≥ 500 chuỗi, ≤ 3% còn giống tiếng Anh), 15 khoá chính khác tiếng Anh, ba màn trong modal không còn cụm tiếng Anh, có chữ "Đăng ký" (điều 4) | `... --only 4` |
| 5 | Spec có mục "Việc của Capu" với đủ chủ đề: tên miền, DNS, khoá công khai/bí mật mới, chỗ đặt khoá, Google khoá riêng, chi phí, nguồn Clerk, mức tự tin, đổi `CLERK_ISSUER` ở back, tài khoản cũ không sang (điều 5; kiểm văn bản, không phải hành vi) | `node eval/T-310/check.cjs --only 5` |
| 6 | Không phá cái cũ: khách không thấy modal khi chưa bấm, ✕ đóng được, đăng nhập người cũ vào được và gộp một lần, `afterSignOutUrl="/"`, khoá công khai lấy từ biến môi trường, thành phần frontend được bảo vệ còn nguyên (điều 6) | `... --only 6` |
| UAT | Phần cần Clerk thật: liên kết "Đăng ký" ở lại, email thật + mã, Google thật (người cũ, người mới), chữ tiếng Việt | `eval/T-310/checklist.md` (Capu; không tự động được vì cần Clerk, email và Google thật) |

Hiện trạng đo trên `tohong-front` hiện tại (chưa sửa): eval 1, 2, 3, 4, 6 ĐỎ ("bấm Đăng ký làm trang rời Tơ Hồng, tới accounts.eval.invalid", "quay về ở default-redirect", "repo chưa có gói @clerk/localizations", đăng nhập người cũ cũng rơi về default-redirect vì chưa khai địa chỉ quay về); eval 5 XANH khi spec này đủ mục. Bản tham chiếu tạm ngoài repo (`withSignUp`, hai địa chỉ quay về, `localization={viVN}`, thêm dependency): eval 1, 2, 3, 4, 6 XANH. Đột biến đã thử và bị bắt: bỏ `withSignUp` (eval 1, 2); bỏ mọi URL quay về của đăng ký (eval 2, 3); bỏ URL quay về của đăng nhập (eval 3); bỏ `localization` (eval 4); `localization` chỉ vài khoá (eval 4).
Eval không kiểm: giao diện thật của Clerk (bố cục, màu), hành vi Clerk thật, Google thật, nhãn Development mode, chữ do máy chủ Clerk trả về.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front/auth`: "Modal đăng nhập/đăng ký của Clerk giữ người dùng ở Tơ Hồng (đăng ký email + mã, Google người cũ/người mới, địa chỉ quay về khai rõ cùng nguồn) và nói tiếng Việt (gói localization 3.x đủ chuỗi)" = `check.cjs --only 1`, `2`, `3`, `4`. Bản chạy được: `eval/T-310/inv-proposed-006-modal-clerk-o-lai-to-hong-tieng-viet.sh`. Spec-critic rút vào bể khi spec qua cổng. Lưu ý: khi sang Production, bất biến vẫn đúng (không phụ thuộc tên miền Clerk).

## Không làm
- Chuyển Clerk sang Production, mua tên miền, đặt secret/khoá, đổi `CLERK_ISSUER`/`CLERK_JWKS_URL` ở back; đổi back.
- Bỏ nhãn Development mode bằng code; dịch lỗi do máy chủ Clerk trả về.
- Đổi `afterSignOutUrl`, luồng khách (token khách), luồng gộp `/api/claim`, đăng xuất (T-287).
- UAT đợt 3 khác (NL-04, NL-06/07, NL-09).

## Câu hỏi mở
Đã có người dùng thật nào ở bản Development (ngoài các tài khoản thử) cần giữ khi sang Production không? Nếu có, việc chuyển cần thêm bước di chuyển người dùng (Capu quyết); nếu không, chấp nhận bắt đầu lại. Câu này không chặn T-310.

## Điểm chưa chắc (cho Spec critic và Engineering)
- `withSignUp` ở Clerk thật có thể biến màn đăng nhập thành "đăng nhập hoặc đăng ký" và ẩn liên kết "Đăng ký" (người mới chỉ cần nhập email). Eval giả định liên kết vẫn có. Nếu UAT thấy không còn liên kết thì hành vi (người mới đăng ký được ngay trong modal) vẫn đạt; khi đó Product sửa chữ điều 1 và eval 1 theo (checklist U8). Phương án dự phòng nếu `withSignUp` không giữ người dùng ở lại: dựng `<SignUp routing="hash" />` trong chính modal và nút chuyển đổi do app tự vẽ; eval 1-3 vẫn đo được vì đo kết quả nhìn thấy.
- Nguyên nhân Google dừng ở Account Portal chưa được kiểm trên Clerk thật; có thể còn nằm ở cài đặt Paths/Home URL của instance trong Clerk Dashboard (việc của Capu nếu UAT U5/U6 vẫn đỏ sau khi code đã khai địa chỉ quay về).
- Số liệu giá và gói Clerk lấy từ tìm kiếm web, không phải trang chính thức đọc trực tiếp.

## Đã sửa ở vòng nào
Bản đầu (v1), chưa có vòng rework.
