# Spec T-287: nút đăng xuất, sạch dữ liệu tài khoản cũ trên máy

## Ý định
Người đã đăng nhập có lối đăng xuất rõ ràng; sau đăng xuất máy không còn hiện dữ liệu của tài khoản cũ (kể cả `localStorage`: `th_user`, `th_vendors_*`, nháp onboarding), và luồng gom dữ liệu khách khi đăng nhập (claim, token khách) không hỏng. Nguồn UAT (Chief chép nguyên văn): NL-10 / TC-ACC-04: "Không có nút đăng xuất ở phía người dùng — Người dùng máy chung không đăng xuất được". Mong đợi: "Có lối đăng xuất rõ ràng; sau đăng xuất không còn thấy dữ liệu tài khoản cũ". Kịch bản gốc là **máy dùng chung**: quyền riêng tư trên máy ưu tiên hơn việc giữ dữ liệu cục bộ.

## Bằng chứng
- `tohong-front` main 62d0bad, đã đọc: không có chỗ nào gọi `signOut` (`useClerk` được import ở `src/AuthGate.jsx` nhưng không dùng); Drawer (`App.jsx`) không có mục đăng xuất. Chắc chắn.
- Khoá `localStorage` do app ghi (grep): `th_user` (`Onboarding.jsx:749`, đọc `App.jsx:138`), `th_style` (`Onboarding.jsx:764`), `th_vendors_<coupleId>` (`VendorCtx.jsx:32,63`), `th_connect_contact` (SĐT/Zalo, `connectContext.js:25,33`), `th_evt_profile_completed_<coupleId>`, `th_evt_plan_generated_<coupleId>_<loại>` (`journey.js:206-207`), `th_anon_id` (`analytics.js:12`), `th_install_hint_off` (`install.js:9`), `th_guest_token` (`api.js:30`). App không dùng `sessionStorage`.
- Luồng gom khách: `AuthedApp` lúc đăng nhập đọc `peekGuestToken()`, có token hợp lệ thì gọi `POST /api/claim` một lần, thành công mới `clearGuestToken()`, lỗi thì giữ token (ADR-171, T-255/T-256). `setTokenProvider(() => getToken())` ghi đè nhà cung cấp token toàn cục và không ai trả lại (`resetTokenProvider` có ở `api.js:81` nhưng không được gọi), nên đăng xuất tại chỗ mà không trả lại thì khách gửi token Clerk rỗng và app báo "Phiên đăng nhập chưa sẵn sàng". Chắc chắn.
- Analytics (Spec Gate D1 mục 3, đã kiểm `analytics.js:34-35,58-67,110-124`, `journey.js:45-54`): `reset()` chỉ đổi `_distinctId`/`_anonId`; `_journeyCtx` (có `coupleId`) không bị xoá và `setJourneyContext` chỉ gộp khoá khác `undefined`, nên sau `reset()` sự kiện của khách vẫn mang `couple_id` của tài khoản cũ. Nếu chỉ ghi `th_anon_id` mà không reset bộ nhớ thì ở kiểu đăng xuất tại chỗ sự kiện vẫn mang `distinct_id` = id tài khoản cũ. Chắc chắn.
- Clerk thật đồng bộ đăng xuất giữa các tab và có thể hết hạn/bị thu hồi từ nơi khác: những lúc đó không ai bấm nút, nên dọn dẹp phải gắn với sự kiện chuyển trạng thái chứ không với cú bấm (D1 mục 2). Tự tin ~85% về hành vi Clerk (chưa chạy Clerk thật); eval giả cả hai ca.
- Token khách chưa gộp G1 là dữ liệu của chính người vừa đăng xuất (tên, ngày cưới, ngân sách gõ lúc còn là khách); giữ nó trên máy chung là để người sau thấy hồ sơ của họ (D1 mục 4). Vì vậy mặc định là thử gộp một lần rồi bỏ.
- `th_vendors_*` là nơi duy nhất giữ danh sách nhà cung cấp đã lưu (chỉ khoản ngân sách đồng bộ lên server). Xoá nó là mất danh sách trên máy này: lý do có hộp xác nhận.
- **Clerk 5 thật** (Spec Gate D2, đã đọc `@clerk/clerk-js` 5.128.3, bản `@clerk/clerk-react` 5.61.8 của front nạp lúc chạy): `signOut` xoá phiên, đặt trạng thái **đang tải** (`SignedIn` và `SignedOut` đều render null), rồi điều hướng cứng tới `afterSignOutUrl`; chỉ khi không rời trang mới phát "chưa đăng nhập". Với `afterSignOutUrl="/"` trang luôn rời đi, nên **tab đã bấm không bao giờ đi qua trạng thái chưa đăng nhập** và trang mới khởi động đã ở trạng thái chưa đăng nhập, không có chuyển trạng thái nào. Hệ quả: mọi việc ghi bền (xoá khoá, đổi mã analytics, cờ dòng báo, bỏ token khách) phải xong TRƯỚC khi gọi Clerk; điều chỉ nằm ở "sự kiện đăng xuất" sẽ không chạy ở ca phổ biến nhất (một tab, bấm nút). Đã xác nhận bằng mã nguồn, chắc chắn; eval có kiểu Clerk giả `clerk5` mô phỏng đúng như vậy.

## Mặc định do Chief đặt (chờ Capu xác nhận)
- **Q1 (chờ Capu xác nhận):** còn dữ liệu khách chưa gộp thì khi đăng xuất thử gộp một lần; vẫn lỗi thì bỏ token khách đó khỏi máy, báo người dùng một dòng. Quyền riêng tư trên máy chung ưu tiên hơn việc giữ dữ liệu khách chưa gộp.
- **Q2 (chờ Capu xác nhận):** có hộp xác nhận trước khi đăng xuất, nói rõ danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá.
Capu đổi thì sửa nhỏ: Q1 là điều 3a, 5 và eval 3; Q2 là điều 2 và eval 1.

## Giả thuyết
Nếu có đăng xuất sạch thì người dùng chung máy (bố mẹ, người thân, máy cửa hàng) không còn thấy hồ sơ/số điện thoại người trước. Chỉ số bảo vệ: luồng claim khách → tài khoản vẫn đúng một lần cho mỗi lần đăng nhập; analytics không nối phiên người sau vào người trước.

## Hành vi (người dùng thấy gì)
Định nghĩa.
- **"Khoá của tài khoản"** = mọi khoá có tiền tố `th_` trong `localStorage` **và `sessionStorage`** của trang, TRỪ ba khoá của thiết bị (chỉ ở `localStorage`): `th_guest_token`, `th_anon_id`, `th_install_hint_off`. Khoá không có tiền tố `th_` không bao giờ bị đụng. Quy tắc theo tiền tố, không theo danh sách, để khoá mới tự nằm trong phạm vi.
- **"Sự kiện đăng xuất"** = app của một trang chuyển từ đã đăng nhập sang chưa đăng nhập, vì BẤT KỲ lý do nào: bấm nút ở trang này, đăng xuất ở tab khác, phiên hết hạn hoặc bị thu hồi. Mỗi trang tự xử lý sự kiện của chính nó.
- **"Token khách hợp lệ"** = `guest_` + UUID v4 chữ thường (bất biến `auth/inv-002`), sinh bằng bộ sinh có sẵn.

Hành vi.
1. **Nút.** Mở menu bên trái ("Mở menu"): người đã đăng nhập thấy đúng một nút **"Đăng xuất"** trong vùng nhìn thấy; khách không thấy nút này ở bất kỳ đâu.
2. **Hộp xác nhận (Q2).** Bấm "Đăng xuất" chỉ mở một hộp (`role="dialog"`) có chữ nói rõ danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá (chứa cả cụm "nhà cung cấp đã lưu" và "máy này"), nút **"Xác nhận đăng xuất"** và nút **"Huỷ"**. Khi hộp đang mở hoặc sau "Huỷ": không gọi đăng xuất, không xoá gì, không gọi API nào do việc này; người dùng vẫn đăng nhập. Bấm "Xác nhận đăng xuất" hai lần liền (cách ~30 ms) chỉ gọi đăng xuất của Clerk đúng một lần.
3. **Xác nhận xong, theo thứ tự (chỉ ở trang đã bấm). Bước a-d là phần ghi bền và PHẢI xong hết trước khi gọi Clerk (bước e)**, vì Clerk 5 điều hướng cứng và không bao giờ phát "chưa đăng nhập" ở trang này:
   a. (Q1) Nếu `th_guest_token` hợp lệ đang có: gọi `POST /api/claim` đúng một lần với `{guestToken}` đó, bằng token Clerk của người dùng, thời hạn tối đa 5 giây (hết hạn tính như lỗi). Dù thành công, lỗi hay hết hạn, `th_guest_token` bị xoá khỏi máy. Không có token thì không gọi `/api/claim`. **Trong lúc chờ (tới 5 giây) người dùng thấy:** hộp xác nhận vẫn mở, nút xác nhận đổi chữ thành **"Đang đăng xuất…"** và không bấm lại được, nút "Huỷ" cũng không bấm được; phần còn lại của app đứng yên, chưa xoá gì, chưa gọi Clerk.
   b. Xoá mọi khoá của tài khoản (điều định nghĩa), ở `localStorage` và `sessionStorage`.
   c. Analytics: `distinct_id` mới ẩn danh, `th_anon_id` đổi sang mã mới (ghi vào `localStorage`), xoá toàn bộ ngữ cảnh couple/ngày cưới/ngân sách/số khách trong bộ nhớ analytics.
   d. Nếu điều 3a lỗi hoặc hết hạn: ghi cờ dòng báo (điều 5).
   e. Gọi đăng xuất của Clerk.
   Phần chỉ có tác dụng trong bộ nhớ của trang cũ (trả nhà cung cấp token về token khách) KHÔNG làm ở đây mà ở điều 4c, để lỗi Clerk (điều 7) không làm người đang đăng nhập mất token.
4. **Sự kiện đăng xuất** (trang thấy mình chuyển sang chưa đăng nhập, vì BẤT KỲ lý do nào: tab khác đăng xuất, phiên hết hạn/thu hồi, hay kiểu Clerk phát chuyển trạng thái). Ở trang đã bấm với Clerk 5 điều này có thể không bao giờ xảy ra (điều 3 đã làm hết phần ghi bền); với các trang khác nó là lối duy nhất. Mỗi trang tự làm, làm xong thì app chạy như khách; làm lại phần đã xong ở điều 3 cũng không sao:
   a. Xoá mọi khoá của tài khoản của trang đó. Từ đó không có đường nào ghi lại khoá của tài khoản cũ.
   b. Analytics như điều 3c: không sự kiện nào gửi đi có `distinct_id` của tài khoản cũ, dùng lại mã ẩn danh cũ, hay có `couple_id` của tài khoản cũ.
   c. Trả nhà cung cấp token về mặc định (token khách). Chỉ làm ở bước này, KHÔNG làm lúc bấm (điều 7).
   d. Nếu `th_guest_token` còn đúng giá trị trang đó đã thấy lúc đăng nhập thì xoá nó; nếu giá trị đã khác hoặc không còn (tab khác đã xử lý và khách đã có token mới) thì không đụng.
   e. Không bao giờ gọi `/api/claim` ở bước này (không còn token Clerk).
   Sau bước này (hoặc sau khi trang tải lại ở trạng thái chưa đăng nhập) khách dùng một token khách hợp lệ MỚI (khác mọi token đã bị bỏ/gộp, khớp `th_guest_token`), không còn yêu cầu mạng nào mang token hay couple của tài khoản cũ, màn hình và ô nhập không còn dữ liệu tài khoản cũ (kể cả khi server vẫn giữ hồ sơ dưới token khách cũ).
5. **Dòng báo (Q1).** Chỉ ở trang đã bấm xác nhận và chỉ khi điều 3a lỗi hoặc hết hạn: một phần tử `role="alert"` có đúng chữ **"Dữ liệu dùng thử chưa gộp được đã bị xoá khỏi máy này"** (có thể kèm câu tiếp theo), nằm trên mọi lớp khác (không bị onboarding hay menu che).
   - **Thời gian:** hiện từ lúc người dùng thấy chế độ khách lần đầu; **ít nhất 8 giây và nhiều nhất 12 giây** kể từ lúc hiện lần đầu, rồi tự ẩn. Nếu trang tải lại trong lúc đó (Clerk 5 luôn tải lại) thì nó tiếp tục hiện tới hạn đã định từ lần hiện đầu, không bắt đầu lại.
   - **Đúng một lần:** đã ẩn thì không bao giờ hiện lại, kể cả khi tải lại trang hay mở lại app. Cờ được xoá khi dòng báo ẩn.
   - **Chỗ lưu cờ:** `sessionStorage`, khoá KHÔNG có tiền tố `th_` (điều 3d ghi trước khi gọi Clerk, nên không bị điều 3b xoá nhầm, và cũng không bị định nghĩa "khoá của tài khoản" làm vướng). Tuyệt đối không ở `localStorage`: tab mới hay lần mở app sau (kể cả người khác dùng máy chung) không được thấy dòng báo hay dấu vết của cờ.
   - Không hiện khi gộp thành công, khi không có token khách, hay khi đăng xuất không qua nút; không hiện ở tab khác.
6. **Đăng nhập lại** (cùng hay khác tài khoản) sau đăng xuất: đúng một `POST /api/claim` mang đúng `th_guest_token` lúc đó, bằng token Clerk của tài khoản mới; thành công thì xoá `th_guest_token`. Không có yêu cầu nào mang token hay couple của tài khoản cũ khác với couple của chính tài khoản đăng nhập; không khôi phục khoá tài khoản từ lần trước. Analytics: đúng một `$identify`, `distinct_id` = id tài khoản mới, nối với mã ẩn danh MỚI (của khách sau đăng xuất), không bao giờ nối mã ẩn danh trước đăng xuất; không sự kiện nào của phiên mới mang `distinct_id`/`couple_id` của tài khoản trước (khi khác tài khoản).
7. **Clerk báo lỗi khi đăng xuất.** Hiện `role="alert"` có chữ **"Chưa đăng xuất được"**; người dùng vẫn đăng nhập; **mọi yêu cầu API sau đó đi bằng token Clerk của chính tài khoản đó, tuyệt đối không bằng token khách** (nhà cung cấp token chỉ đổi ở sự kiện đăng xuất, điều 4c); nút "Đăng xuất" và hộp xác nhận mở lại được; analytics định danh lại tài khoản này (gọi lại `identify`, nên sự kiện sau đó mang `distinct_id` của tài khoản, không phải mã ẩn danh trước đó; `couple_id` có thể trống tới lần tải sau); bấm lại thành công thì áp dụng điều 3-5. Lần thử lại không gọi claim lần hai (token khách đã bỏ ở lần đầu). Hậu quả chấp nhận được: dữ liệu cục bộ đã xoá và token khách đã bỏ ở điều 3 không phục hồi (dữ liệu thật vẫn ở server).
8. **Nhiều tab và phiên hết hạn.** Tab khác (đang đăng nhập) nhận đăng xuất từ tab đã bấm, hoặc phiên hết hạn, thì chạy điều 4 và trở thành khách dùng được, sạch, không tự tải lại trang, không gọi `/api/claim` (toàn bộ các tab chỉ gọi claim đúng một lần, ở tab đã bấm), không ghi lại khoá `th_*` của tài khoản cũ về sau, không hiện dòng báo điều 5.
9. Vị trí nút trong menu, hình dáng hộp và dòng báo do Engineering chọn theo design system, miễn đủ các điều trên, không gây cuộn ngang (`layout/inv-002`) và chạy tốt ở khung 390 px.

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-287-dang-xuat` · Vùng (`area`): `planner/front/auth`
- **Gate không chạy bất biến của vùng con anh em** (`planner/front/onboarding`, `layout`, `loading`, `navigation`, …) khi việc ở `planner/front/auth`, dù điều 4 và 9 dựa vào chúng. Engineering PHẢI chạy tay toàn bộ `eval/invariants/planner/front/**` trước khi bàn giao và ghi kết quả vào handoff: `cd /home/user/tohong-hq && for f in $(find eval/invariants/planner/front -type f \( -name 'inv-*.sh' -o -name 'inv-*.py' \) | sort); do case $f in *.sh) bash $f;; *.py) python3 -I $f;; esac >/tmp/o.txt 2>&1 && echo "PASS $f" || { echo "FAIL $f"; tail -3 /tmp/o.txt; }; done`.
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004); `planner/front/auth/` (001-003: token khách đúng dạng, không gửi token cố định, claim đúng dạng; spec này dùng bộ sinh token có sẵn, không đổi); `planner/front/onboarding/` (001-005: sau đăng xuất người dùng là khách, onboarding theo quy tắc khách của T-283); `layout/`, `navigation/`. Không mâu thuẫn. Decisions đã grep: ADR-171, 191, 192: không đổi. Không có ADR nào về đăng xuất.
- Không chạm `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`. Không đổi Clerk sang production (NL-23), không đổi `afterSignOutUrl`, không đổi back.
- Bậc đề xuất: **C** (auth và xoá dữ liệu người dùng trên máy), đúng bậc Chief đã đặt.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline từ `/home/user/tohong-hq`: vite dev của `tohong-front` + Chromium Playwright, mount `AuthGate` thật; Clerk thay bằng bản giả (đăng nhập/đăng xuất/hết hạn điều khiển được, phát đăng xuất giữa các trang bằng `BroadcastChannel`, ba kiểu: `spa` phát "chưa đăng nhập" tại chỗ; `reload` phát rồi tải lại trang; `clerk5` đúng Clerk 5: trạng thái đang tải, điều hướng cứng, KHÔNG BAO GIỜ phát "chưa đăng nhập" ở trang đã bấm; và ghi lại ảnh chụp kho tại lúc `signOut` được gọi để đo "ghi bền xong trước Clerk"); PostHog giả ghi mọi sự kiện gửi đi; `/api/*` giả bằng `page.route` (server giả giữ hồ sơ ZQ dưới token khách G1 để đo đúng điều 3a/4d); không mạng ngoài, không dữ liệu thật. In `PASS`/`FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Eval 2, 3, 4, 7 chạy cả ba kiểu Clerk; eval 6a chạy `spa` và `clerk5`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Người đã đăng nhập thấy đúng một nút "Đăng xuất"; khách không thấy; bấm mở hộp xác nhận nói rõ danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá; "Huỷ" không làm gì; xác nhận hai lần liền gọi đăng xuất một lần (điều 1, 2) | `node eval/T-287/check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | Sau xác nhận: không còn khoá tài khoản ở localStorage và sessionStorage (kể cả khoá `th_` lạ), khoá thiết bị và khoá ngoài `th_` còn, `th_anon_id` đổi, màn hình sạch, khách dùng token khách hợp lệ, không còn yêu cầu mạng của A, analytics không còn `distinct_id`/`couple_id`/mã ẩn danh cũ (điều 3b-c, 4a-b) và các phần đó đã xong tại lúc gọi `signOut` của Clerk | `... --only 2` |
| 3 | Gộp lúc đăng xuất: đúng một claim (có token) hoặc không claim (không token); lỗi hoặc treo quá 5 giây thì bỏ token G1, khách có token mới, không thấy hồ sơ ZQ, hiện đúng dòng báo trên cùng, cờ đã ghi trước khi gọi Clerk; trong 5 giây chờ gộp hộp còn mở với nút "Đang đăng xuất…" không bấm được và chưa gọi Clerk; thành công/không token thì không hiện dòng báo (điều 3a, 3d, 5) | `... --only 3` |
| 4 | Đăng nhập lại tài khoản khác (B) và cùng tài khoản (A): đúng một claim mang token khách hiện tại, đúng một `$identify` nối mã ẩn danh mới, không dính dữ liệu/analytics của phiên trước, không khôi phục khoá cũ (điều 6) | `... --only 4` |
| 5 | Clerk lỗi: hiện "Chưa đăng xuất được", vẫn đăng nhập, mọi yêu cầu sau đó (kích bằng thao tác gửi một tin nhắn của người dùng) đi bằng token Clerk của A, analytics mang `distinct_id` của A, thử lại được, không claim lần hai, thử lại xong thì sạch và có dòng báo (điều 7) | `... --only 5` |
| 6 | Tab khác và phiên hết hạn: tab 2 (cùng trình duyệt, nhận qua BroadcastChannel) và phiên hết hạn đều thành khách sạch, token khách hợp lệ khác G1, không ghi lại khoá A, không claim, analytics sạch, không dòng báo; token chưa gộp bị bỏ khi hết hạn (điều 4, 8) | `... --only 6` |
| 7 | Dòng báo: hiện ở khoảng 1 giây và 7,5 giây kể từ lúc hiện lần đầu, tắt trước 12,5 giây, không hiện lại sau khi tải lại, không hiện ở tab mới, cờ không ở `localStorage` và bị xoá khi ẩn (điều 5) | `... --only 7` |

Hiện trạng đo trên `tohong-front` main 62d0bad: cả 7 ĐỎ ("không thấy nút Đăng xuất…"; eval 6b đỏ thật: "còn localStorage.th_user", vì không có dọn dẹp nào). Bản tham chiếu tạm ngoài repo (nút + hộp xác nhận, gộp một lần có thời hạn, dọn dẹp theo sự kiện, analytics reset kèm xoá ngữ cảnh, dòng báo bền qua tải lại): cả 7 XANH. Đột biến đã thử và bị bắt (vòng 2 thêm: ghi bền chỉ ở sự kiện đăng xuất, bắt bằng ảnh chụp kho lúc `signOut` và kiểu `clerk5`; đổi mã analytics chỉ ở sự kiện; dòng báo tự ẩn ở giây thứ 4; cờ dòng báo không bao giờ xoá): xoá sau `await signOut()` (eval 2 kiểu `reload`); `localStorage.clear()` (eval 2); quên trả nhà cung cấp token (eval 2); trả nhà cung cấp token ngay lúc bấm (eval 5); `analytics.reset()` mà không xoá ngữ cảnh couple (eval 2); dọn dẹp chỉ ở cú bấm (eval 6); dòng báo bị xoá khi hiện lần đầu rồi trang tải lại (eval 3, kiểu `reload`).
Eval không kiểm: vị trí/hình dáng nút và hộp; chữ ngoài các cụm đã nêu; `th_install_hint_off` chỉ kiểm giữ nguyên.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front/auth`:
1. "Sau sự kiện đăng xuất (bất kể lý do): không còn khoá tài khoản ở local/sessionStorage, không còn token/couple/analytics của tài khoản cũ, khách dùng được app" = `check.cjs --only 2` và `--only 6`.
2. "Token khách đã gộp hoặc đã bỏ không bao giờ được dùng lại; claim đúng một lần mỗi lần đăng nhập" = `--only 3` và `--only 4`.
Spec-critic rút vào bể khi spec qua cổng.

## Không làm
- Đổi Clerk sang production (NL-23), đổi cấu hình Clerk, đổi `afterSignOutUrl`.
- Xoá dữ liệu trên server, đăng xuất khỏi mọi thiết bị, "đăng xuất" cho khách, trang admin (`?admin`, có `signOut` riêng).
- Đổi luồng claim lúc đăng nhập, bộ sinh token khách, onboarding, API back. Phục hồi dữ liệu cục bộ đã xoá.

## Câu hỏi mở
Chỉ cần Capu xác nhận hai mặc định ở mục "Mặc định do Chief đặt" (Q1 thử gộp rồi bỏ token khách, Q2 có hộp xác nhận). Không có câu hỏi nào khác.

## Đã sửa ở vòng 1 (đáp `handoffs/T-287-D1.md`)
- Mục 1 (Clerk lỗi dùng token nào): điều 7 nay ghi rõ mọi yêu cầu đi bằng token Clerk của chính người dùng; nhà cung cấp token chỉ đổi ở sự kiện đăng xuất (điều 4c); eval 5 đo `Authorization` của yêu cầu sau lỗi.
- Mục 2 (không qua nút): định nghĩa "sự kiện đăng xuất" theo chuyển trạng thái, điều 4 và 8; eval 6 có hai trang và ca hết hạn.
- Mục 3 (analytics): điều 4b xoá cả ngữ cảnh couple; eval 2 và 4 đo bằng PostHog giả (`distinct_id`, `couple_id`, `$identify`).
- Mục 4 (token khách chưa gộp): Q1 (thử gộp, rồi bỏ, báo một dòng); server giả trả hồ sơ ZQ cho G1 để đo; điều 3a, 5 và eval 3.
- Ghi nhận: quy tắc tiền tố áp dụng cả `sessionStorage`; thêm ca đăng nhập lại cùng tài khoản A vào eval 4; thêm hộp xác nhận (Q2); thêm việc Engineering chạy tay `planner/front/**` vì gate không chạy bất biến vùng con.

## Đã sửa ở vòng 2 (đáp `handoffs/T-287-D2.md`)
- Mục 1 (Clerk 5 không phát "chưa đăng nhập" ở tab đã bấm): điều 3 nay chia rõ phần ghi bền (a-d, xong hết TRƯỚC khi gọi Clerk ở bước e) và điều 4 chỉ còn cho các trang khác; thêm kiểu Clerk giả `clerk5`; eval 2 và 3 đọc ảnh chụp kho lúc `signOut` được gọi; eval 2, 3, 4, 7 chạy cả ba kiểu.
- Mục 2 (dòng báo): điều 5 chốt 8-12 giây từ lúc hiện lần đầu (tiếp tục qua tải lại), đúng một lần, cờ ở `sessionStorage` không tiền tố `th_` và không bao giờ ở `localStorage`; thêm eval 7 đo ở 1 giây, 7,5 giây, 12,5 giây, tải lại, tab mới.
- Mục 3: eval 5 kích yêu cầu bằng thao tác người dùng (mở chat, gửi một tin nhắn), không còn import module; điều 3a nêu người dùng thấy gì trong 5 giây chờ gộp (nút "Đang đăng xuất…" không bấm được), eval 3d đo.
- Hệ quả phụ chốt ở điều 7: Clerk lỗi thì analytics định danh lại tài khoản (vì analytics đã reset ở điều 3c).
- Race có sẵn không thuộc spec này: hai tab cùng sinh token khách khi `localStorage` trống có thể dùng hai token khác nhau trong vài mili giây (`getGuestToken`); eval 6a chỉ đòi token hợp lệ và khác G1.
