# Spec T-310: đăng ký ở lại trong modal Tơ Hồng, modal Clerk tiếng Việt (NL-23)

## Ý định
Cặp đôi bấm "Đăng ký" không bị đưa sang trang của Clerk; đăng ký bằng email (kèm mã xác minh) và bằng Google đều xong ngay trong modal Tơ Hồng và quay về Tơ Hồng; chữ trong modal là tiếng Việt. Nguồn: UAT lần 2, NL-23 (Capu giao 20/12, `board/T-310.md`): "modal tiếng Anh + nhãn Development mode"; T-287 để ngoài phạm vi (`products/T-287-nut-dang-xuat.md`).

## Bằng chứng
- `tohong-front/src/AuthGate.jsx` (đã đọc): `SignInOverlay` dựng `<SignIn routing="hash" />`, không có `signUpUrl`, không có URL quay về, `ClerkProvider` không có `localization`. Chắc chắn.
- `@clerk/clerk-react` 5.61.8, types `@clerk/shared` 3.47.7 (đã đọc `node_modules/@clerk/shared/dist/types/index.d.ts`): `SignIn` có prop `withSignUp?: boolean` ("Enable sign-in-or-up flow for `<SignIn />` component instance"), `fallbackRedirectUrl`/`forceRedirectUrl`/`signUpFallbackRedirectUrl`/`signUpForceRedirectUrl`; `ClerkProvider` có `localization`, `signInFallbackRedirectUrl`, `signUpFallbackRedirectUrl`, `afterSignOutUrl`. Chắc chắn là các prop tồn tại. ĐÃ BIẾT từ mã clerk-js 5.128.3 (adversary T-311 đọc): `withSignUp` bật màn gộp "đăng nhập hoặc đăng ký" (`isCombinedFlow`), và dòng "Không có tài khoản? Đăng ký" chỉ hiện khi KHÔNG ở màn gộp; vậy `withSignUp` KHÔNG tạo lối vào chữ "Đăng ký" và không đạt điều 1. (v1/v2 của spec đoán ngược, tự tin 65%, sai.).
- Tiếng Việt: gói `@clerk/localizations` nhánh 3.x (`dist-tag latest-v5` = 3.37.11, giấy phép MIT, miễn phí; đã tải về đọc) có `viVN` với 845 chuỗi, 12 chuỗi giống tiếng Anh; chuỗi liên kết "Đăng ký" = "Đăng ký", tiêu đề mã xác minh = "Xác minh email". Chính `@clerk/clerk-react` 5.61.8 khai devDependency `@clerk/localizations` 3.37.7 nên cùng thế hệ; bản 4.x (`latest` = 4.30.0) dành cho thế hệ clerk-react sau, KHÔNG dùng. Tự tin ~90% cho khả năng tương thích, ~85% rằng viVN phủ phần lớn chữ trong modal; chữ không dịch được bằng gói: nhãn "Development mode", "Secured by Clerk", lỗi do máy chủ Clerk trả về.
- Google dừng ở Account Portal (NL-23): nguyên nhân gốc chưa kiểm được; giả thuyết hợp lý là khi app không khai URL quay về thì Clerk dùng mặc định theo cài đặt của instance Development. Eval chỉ bắt được địa chỉ quay về trỏ ra ngoài app; phần còn lại do UAT. Tự tin ~70%; UAT U5/U6 xác nhận.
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
1. **Đăng ký không đổi trang.** Trong modal, người mới thấy một lối vào ghi đúng chữ "Đăng ký" (một nút hay một liên kết, nhìn thấy được, của Clerk hay của app đều được). Bấm vào: trang không đổi nguồn, modal vẫn mở, form tạo tài khoản (có ô email) hiện trong cùng modal. Không bước nào đưa người dùng sang Account Portal của Clerk (`accounts.…`). Một màn gộp "đăng nhập hoặc đăng ký" mà không có lối vào ghi chữ "Đăng ký" thì KHÔNG đạt (Chief of Staff chốt).
2. **Email + mã xác minh trong modal.** Nhập email, bấm nút tiếp tục: modal chuyển sang màn nhập mã xác minh (vẫn trong modal, vẫn cùng nguồn). Mã sai: báo lỗi trong modal, chưa đăng nhập. Mã đúng: modal đóng, người dùng vào app như người đã đăng nhập (thấy nút "Mở menu"), không còn khung Clerk. Trang kết thúc cùng nguồn với app. Dữ liệu khách được gộp đúng một `POST /api/claim` mang token khách đang có, bằng token Clerk của tài khoản mới (luồng sẵn có, không đổi).
3. **Google quay về Tơ Hồng.** Bấm nút Google trong modal (cả ở màn đăng nhập lẫn màn đăng ký): sau chặng Google, trang quay về cùng nguồn với app, đã đăng nhập, gộp dữ liệu khách đúng một lần. Cho người đã có tài khoản và cho người mới (đăng ký lần đầu bằng Google). Nếu app khai địa chỉ quay về thì địa chỉ đó phải cùng nguồn với app. Không khai thì dùng mặc định của Clerk (`/`, theo types). Nguyên nhân Google dừng ở Account Portal ở UAT NL-23 chưa tái hiện được offline: eval bắt được địa chỉ quay về trỏ ra ngoài, phần còn lại do UAT (U5, U6).
4. **Tiếng Việt.** Mọi chữ do Clerk dựng trong modal ở ba màn (đăng nhập, đăng ký, nhập mã) là tiếng Việt: tiêu đề, lời chào, nhãn ô, nút, chữ "hoặc", dòng "Không có tài khoản? Đăng ký", "Gửi lại mã". Dùng gói `@clerk/localizations` 3.x (`viVN`) khai ở `ClerkProvider`; được phép ghi đè một số chuỗi cho đúng giọng Tơ Hồng miễn gói đầy đủ (≥ 500 chuỗi) và không còn chuỗi nào ở trên là tiếng Anh. Ngoài phạm vi, chấp nhận còn tiếng Anh: nhãn "Development mode", "Secured by Clerk", thông báo lỗi do máy chủ Clerk trả về (mất khi sang Production hoặc cần việc riêng).
5. **Việc của Capu** (mục dưới): spec liệt kê từng bước chuyển Clerk sang Production; code của việc này không chuyển, không đặt khoá, không đổi back.
6. **Không phá cái cũ.** Khách chưa bấm gì thì không thấy modal; nút ✕ "Đóng" vẫn đóng modal; đăng nhập bằng email của người đã có tài khoản vẫn vào được và gộp khách đúng một lần; `afterSignOutUrl` vẫn là `/`; khoá công khai vẫn lấy từ biến môi trường `VITE_CLERK_PUBLISHABLE_KEY`; các thành phần frontend được bảo vệ (`BotMarkdown`, `react-markdown`, `remark-gfm`, CSS `.md`) còn nguyên.
7. Hình dáng modal, cách cài và bố trí là việc của Engineering, miễn đủ các điều trên. **Cách đạt** (đã đo với eval): (i) khai `signUpUrl` (ở `SignIn` hoặc `ClerkProvider`, dạng hash) để liên kết "Đăng ký" của Clerk mở `<SignUp>` do app dựng trong modal; hoặc (ii) app tự vẽ nút "Đăng ký" kèm `<SignUp routing="hash" />` trong modal. **Không đạt:** chỉ dùng `withSignUp` (màn gộp không có chữ "Đăng ký" của Clerk), trừ khi app tự vẽ thêm lối vào "Đăng ký". Eval không đòi tên prop nào: nó tìm lối vào theo chữ nhìn thấy.

## Việc của Capu
Việc này KHÔNG nằm trong code của T-310 và không làm thay Capu. Chưa làm thì app vẫn chạy, chỉ còn nhãn "Development mode".
Nguồn: tài liệu Clerk https://clerk.com/docs/guides/development/deployment/production (tra qua tìm kiếm, chưa đọc trực tiếp).
Mức tự tin chung cho các bước dưới đây: khoảng 75%. Trang hướng dẫn trong Clerk Dashboard đúng hơn mục này.

Cần có trước
- Một tên miền riêng của Tơ Hồng. Tên miền miễn phí của nơi chạy web không dùng được.
- Quyền sửa DNS (bản ghi tên miền) của tên miền đó.
- Một tài khoản Google Cloud, miễn phí.
- Giá tên miền do nhà đăng ký đặt, em chưa có số. Hỏi nhà đăng ký.

Các bước
- Bước 1: vào Clerk Dashboard, tạo bản Production của ứng dụng, nhập tên miền.
- Bước 2: Clerk hiện khoảng 5 bản ghi DNS cần thêm.
- Bước 3: dán từng bản ghi vào nơi quản lý DNS.
- Bước 4: nếu dùng Cloudflare, tắt chế độ proxy cho các bản ghi này.
- Bước 5: chờ DNS có hiệu lực, tối đa 1-2 ngày, rồi bấm Verify.
- Bước 6: Clerk tự cấp chứng chỉ bảo mật. Nếu treo quá vài phút, báo Chief of Staff.
- Bước 7: tạo khoá Google riêng trong Google Cloud, vì Production bắt buộc khoá riêng.
- Bước 8: dán khoá Google riêng vào phần Google của Clerk Dashboard.
- Bước 9: công bố màn hình đồng ý của Google, để mọi người đăng nhập được.
- Bước 10: lấy khoá công khai mới và khoá bí mật mới trong Clerk Dashboard.
- Bước 11: đặt khoá công khai mới ở nơi chạy web, môi trường Production, rồi cho chạy lại bản mới.
- Tên biến: VITE_CLERK_PUBLISHABLE_KEY
- Bước 12: đặt khoá bí mật mới ở máy chủ. Không dán khoá vào chat hay tài liệu.
- Bước 13: báo Chief of Staff mở việc riêng, bậc C, để đổi địa chỉ xác thực ở máy chủ.
- Bước 14: bật khoá mới ở web và địa chỉ mới ở máy chủ cùng lúc. Lệch nhau thì ai cũng bị báo lỗi đăng nhập.
- Bước 15: đăng ký lại tài khoản của Capu trên bản Production.
- Bước 16: cập nhật danh sách quản trị bằng mã người dùng mới. Bỏ bước này thì trang admin khoá Capu.
- Bước 17: thử lại bằng danh sách kiểm UAT; nhãn "Development mode" phải biến mất.

Cần biết trước khi quyết
- Người dùng ở bản Development không tự sang Production. Hai bản là hai danh sách riêng, tài khoản thử sẽ mất dữ liệu liên kết (tự tin 85%).
- Gói miễn phí của Clerk: 50.000 người dùng quay lại mỗi tháng, theo thông báo 05/02/2026 (tự tin 70%).
- Nguồn con số này: https://clerk.com/changelog/2026-02-05-new-plans-more-value. Nhiều trang khác còn ghi 10.000.
- Gói Pro 25 đô một tháng chỉ cần để bỏ chữ "Secured by Clerk", gửi mã qua SMS, xác thực hai lớp (tự tin 75%).
- Đăng nhập bằng email và Google không cần Pro. Khoá Google Cloud miễn phí.
- Thời gian: phần lớn là chờ DNS. Thao tác khoảng 1-2 giờ.

## Ghi chú kỹ thuật cho việc chuyển Production (việc riêng, bậc C, ngoài T-310)
Cho Chief of Staff và Engineering khi mở việc đó. Capu không cần đọc.
- Back xác thực token Clerk bằng `CLERK_ISSUER` và `CLERK_JWKS_URL` ghi cứng trong `tohong-back/wrangler.toml` (dòng 15-16, instance Development `social-sculpin-9.clerk.accounts.dev`). Đổi sang `https://clerk.<tên miền>` và `https://clerk.<tên miền>/.well-known/jwks.json` (dạng địa chỉ: tự tin ~85%).
- Khoá bí mật: `npx wrangler secret put CLERK_SECRET_KEY` với `sk_live_…` (dùng ở `lib/clerkUsers.js`). Không để khoá vào repo (`_shared/inv-001`).
- Front: đặt `VITE_CLERK_PUBLISHABLE_KEY` = `pk_live_…` ở môi trường Production của nơi chạy web (Vercel), build lại vì Vite nhúng lúc build. Giữ `pk_test_…` cho Preview và máy dev.
- Danh sách `ADMIN_USER_IDS`, `CAPU_USER_IDS` phải dùng mã người dùng Production của Capu (ADR-126, ADR-072).
- Bật cùng lúc khoá ở front và địa chỉ ở back, nếu không mọi token bị từ chối (issuer lệch).

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-310-dang-ky-trong-modal` · Vùng (`area`): `planner/front/auth`.
- Thêm một dependency: `@clerk/localizations` bản `^3.37.11` (MIT, miễn phí; KHÔNG 4.x). Cập nhật `package.json` và `package-lock.json`. Không đổi phiên bản `@clerk/clerk-react` (thế hệ 5).
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004); `planner/front/auth/` (001-005: token khách đúng dạng, không gửi token khách cố định, claim đúng dạng, đăng xuất sạch mọi lý do, token khách đã gộp/bỏ không quay lại). Spec này không mâu thuẫn: luồng gộp khách sau đăng ký đi qua luồng sẵn có; không chạm đăng xuất. Engineering PHẢI chạy lại các eval T-287 (`eval/T-287/check.cjs` mục 1-7) vì `AuthGate.jsx` được sửa.
- Decisions đã grep "Clerk": ADR-072, ADR-126, ADR-173, T-013 tự quyết: không mâu thuẫn; chúng nói về khoá chữ ký admin, danh sách admin và thứ tự merge, không đổi hành vi modal. ADR-126/072 liên quan "Việc của Capu" bước 9.
- Không chạm: back (kể cả `wrangler.toml`), `afterSignOutUrl`, luồng khách và token khách, nhãn Development mode, khoá/secret, `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Bậc lưới lọc đề xuất: **C**, đúng bậc đã đặt (auth, đụng đăng nhập và thêm dependency của dịch vụ danh tính).

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `AuthGate` thật; Clerk thay bằng bản giả mô phỏng hợp đồng của Clerk (ghi ở đầu `eval/T-310/lib.cjs`: chân hộp "Đăng ký" của `SignIn` có thể ẩn bằng `appearance`; có `withSignUp` thì là màn gộp, KHÔNG có liên kết "Đăng ký" (clerk-js 5.128.3); không thì chân hộp đi tới `signUpUrl` của `SignIn` hoặc của `ClerkProvider`, không có thì sang Account Portal; `<SignUp>` là form đăng ký; địa chỉ quay về = prop force/fallback của component rồi của `ClerkProvider`, không khai thì về `/` như types Clerk; chữ lấy từ `localization`). Eval tìm lối vào "Đăng ký" theo chữ nhìn thấy trong modal, không theo mã của bản giả); `/api/*` giả bằng `page.route`; không mạng ngoài, không khoá thật. In `PASS`/`FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Khung 390 px.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Người mới thấy lối vào ghi đúng chữ "Đăng ký" trong modal (tìm theo chữ nhìn thấy); bấm: trang vẫn cùng nguồn, không chạm Account Portal, form đăng ký (ô email) hiện trong cùng modal (điều 1) | `node eval/T-310/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only 1` |
| 2 | Đăng ký email: ô nhập mã trong modal; mã sai báo lỗi, chưa đăng nhập; mã đúng vào app đã đăng nhập, trang cùng nguồn, gộp khách đúng một claim bằng token tài khoản mới (điều 2) | `... --only 2` |
| 3 | Google (người cũ và người mới): quay về cùng nguồn, đã đăng nhập, đúng một claim; địa chỉ quay về nếu app có khai thì cùng nguồn với app, không trỏ ra ngoài (điều 3) | `... --only 3` |
| 4 | Tiếng Việt: `@clerk/localizations` 3.x trong `package.json`, `ClerkProvider` nhận localization đầy đủ (≥ 500 chuỗi, ≤ 3% còn giống tiếng Anh), 15 khoá chính khác tiếng Anh, ba màn trong modal không còn cụm tiếng Anh, có chữ "Đăng ký" (điều 4) | `... --only 4` |
| 5 | Spec có mục "Việc của Capu" với đủ chủ đề: tên miền, DNS, khoá công khai/bí mật mới, chỗ đặt khoá, Google khoá riêng, chi phí, nguồn Clerk, mức tự tin, đổi địa chỉ xác thực ở máy chủ, danh sách quản trị, tài khoản cũ không sang (điều 5; kiểm văn bản, không phải hành vi) | `node eval/T-310/check.cjs --only 5` |
| 6 | Không phá cái cũ: khách không thấy modal khi chưa bấm, ✕ đóng được, đăng nhập người cũ vào được và gộp một lần, `afterSignOutUrl="/"`, khoá công khai lấy từ biến môi trường, thành phần frontend được bảo vệ còn nguyên (điều 6; xanh trên main, là hồi quy thật) | `... --only 6` |
| UAT | Phần cần Clerk thật: liên kết "Đăng ký" ở lại, email thật + mã, Google thật (người cũ, người mới), chữ tiếng Việt | `eval/T-310/checklist.md` (Capu; không tự động được vì cần Clerk, email và Google thật) |

Hiện trạng đo: trên `tohong-front` hiện tại (chưa sửa) eval 1, 2, 3, 4 ĐỎ ("không thấy lối vào ghi đúng chữ Đăng ký" vì bấm đi Account Portal / chưa có gói chữ), eval 5 XANH khi spec đủ mục, eval 6 XANH (hồi quy: main đang đúng các điều đó). Ba bản thử của spec-critic (`signUpUrl` khai ở `ClerkProvider` kèm `<SignUp>`; nút "Đăng ký" tự vẽ kèm `<SignUp routing="hash"/>`), mỗi bản thêm gói chữ: eval 1, 2, 3, 4, 6 đều XANH; bản chỉ `withSignUp` (PR T-311 #104) eval 1 ĐỎ. Đột biến bị bắt: `withSignUp` (màn gộp, không có chữ "Đăng ký": eval 1); bỏ `localization` hay chỉ khai vài khoá (eval 4). Không còn bắt được "bỏ địa chỉ quay về" vì mặc định là `/`, chỉ bắt địa chỉ quay về trỏ ra ngoài; U5/U6 đo phần Google thật.
Eval không kiểm: giao diện thật của Clerk (bố cục, màu), hành vi Clerk thật, Google thật, nhãn Development mode, chữ do máy chủ Clerk trả về.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front/auth`: "Modal đăng nhập/đăng ký của Clerk giữ người dùng ở Tơ Hồng (lối vào ghi chữ "Đăng ký" nhìn thấy, đăng ký email + mã, Google người cũ/người mới, địa chỉ quay về cùng nguồn). Không khoá cách cài nào (chỉ `withSignUp` thì không đạt) và nói tiếng Việt (gói localization 3.x đủ chuỗi)" = `check.cjs --only 1`, `2`, `3`, `4`. Bản chạy được: `eval/T-310/inv-proposed-006-modal-clerk-o-lai-to-hong-tieng-viet.sh`. Spec-critic rút vào bể khi spec qua cổng. Lưu ý: khi sang Production, bất biến vẫn đúng (không phụ thuộc tên miền Clerk).

## Không làm
- Chuyển Clerk sang Production, mua tên miền, đặt secret/khoá, đổi `CLERK_ISSUER`/`CLERK_JWKS_URL` ở back; đổi back.
- Bỏ nhãn Development mode bằng code; dịch lỗi do máy chủ Clerk trả về.
- Đổi `afterSignOutUrl`, luồng khách (token khách), luồng gộp `/api/claim`, đăng xuất (T-287).
- UAT đợt 3 khác (NL-04, NL-06/07, NL-09).

## Câu hỏi mở
Đã có người dùng thật nào ở bản Development (ngoài các tài khoản thử) cần giữ khi sang Production không? Nếu có, việc chuyển cần thêm bước di chuyển người dùng (Capu quyết); nếu không, chấp nhận bắt đầu lại. Câu này không chặn T-310.

## Điểm chưa chắc (cho Spec critic và Engineering)
- Cách cài lối vào "Đăng ký": `withSignUp` một mình không đạt (xem Bằng chứng); chỉ còn (i) `signUpUrl` + `<SignUp>` hoặc (ii) nút tự vẽ + `<SignUp>`. Hành vi Clerk thật của (i) vẫn nên kiểm ở UAT U2/U8.
- Nguyên nhân Google dừng ở Account Portal chưa kiểm trên Clerk thật; có thể nằm ở cài đặt đường dẫn của instance trong Clerk Dashboard (U5/U6).
- Giá, gói và các bước Production lấy từ tìm kiếm web, không đọc trực tiếp clerk.com.

## Đã sửa ở vòng 1 (đáp `handoffs/T-310-D1.md`)
- D1.1: điều 1 chốt một lối vào ghi đúng chữ "Đăng ký" trong modal; màn gộp không có chữ đó không đạt; bỏ chuyện để UAT quyết.
- D1.2: eval tìm lối vào theo chữ nhìn thấy; Clerk giả tôn trọng `signUpUrl` ở `ClerkProvider`, `appearance` ẩn chân hộp, có `<SignUp>`; kiểm ba bản thử, cả ba XANH, main ĐỎ.
- D1.3: "Việc của Capu" viết lại mỗi dòng một ý, không thuật ngữ code (ngoại lệ một dòng tên biến); chi tiết kỹ thuật sang mục riêng; eval 5 kiểm bằng từ thường và độ dài dòng.
- D1.4: Clerk giả mặc định về `/` như types Clerk; eval 6 xanh trên main.
- D1.5: eval 4 ghi rõ phần package.json là kiểm ràng buộc; bỏ mã chết.
- Bất biến đề xuất 006 không khoá cách cài.

## Đã sửa sau evalplus T-311
Clerk giả trong `eval/T-310/lib.cjs` giả định ngược: `withSignUp` giữ liên kết "Đăng ký". Mã clerk-js 5.128.3 cho thấy ngược lại (màn gộp, không có liên kết). Đã sửa Clerk giả; câu nói `withSignUp` đạt điều 1 đã bỏ khỏi spec (Bằng chứng, điều 7, Điểm chưa chắc) và checklist. Hành vi spec không đổi.
