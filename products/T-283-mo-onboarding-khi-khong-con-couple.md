# Spec T-283: mở onboarding khi tài khoản không còn couple

## Ý định
Người dùng đã đăng nhập mà `/api/me` trả `couples` rỗng thì luôn vào onboarding để tạo couple mới, bất kể `localStorage.th_user`. Là điều kiện tiên quyết để chạy xoá dữ liệu T-282 trên production (`handoffs/T-282-D1.md` B4).

## Bằng chứng
- `tohong-front/src/App.jsx:142-143` (đã đọc ở main hiện tại): `obOpen` ban đầu = `!localStorage.th_user`; `/api/me` (`loadMe`, :226-246) không bao giờ mở onboarding. Người đã onboarding trên trình duyệt này (có `th_user`, do `Onboarding.jsx:729` ghi) mà mất couple sẽ vào app trống, không có đường tạo couple (lối khác duy nhất: `?ob=1`, `App.jsx:219-223`).
- `handleObDone` (:254+) chỉ tạo couple khi `coupleId` rỗng, nên tái dùng được cho luồng mới; không cần đổi.
- Hệ quả hiện có: người có couple nhưng không có `th_user` (máy mới) đang bị mở onboarding ngay lúc vào, trước khi `/api/me` trả lời. Spec này đổi điều đó (hành vi 1), xem Câu hỏi mở.

## Giả thuyết
Nếu mở onboarding theo `/api/me` thay vì `th_user` thì 100% tài khoản cũ sau đợt xoá T-282 tạo được couple mới. Chỉ số bảo vệ: không có couple trùng cho người đã có couple (đếm POST `/api/couples`).

## Hành vi (người dùng thấy gì)
"Đã đăng nhập" = `<App isGuest={false}>` (cái `AuthedApp` render). "Khách" = `<App isGuest>`. "Onboarding hiện" = màn onboarding nằm trong vùng nhìn thấy. `/api/me` "thành công có couple rỗng" = HTTP 2xx, thân JSON có trường `couples` là mảng độ dài 0. Mọi trường hợp khác (HTTP không 2xx, lỗi mạng, thân không phải JSON, thiếu `couples`, `couples` không phải mảng) gọi là "`/api/me` không dùng được".

Người dùng đã đăng nhập:
1. Trong lúc `/api/me` chưa trả lời, onboarding không hiện (trừ khi URL có `?ob=1`, hành vi cũ giữ nguyên). `th_user` không còn ảnh hưởng gì tới việc có mở onboarding hay không.
2. `/api/me` thành công có couple rỗng: onboarding hiện, dù `th_user` có hay không. Hiện ngay khi nhận được phản hồi, không cần tải lại.
3. `/api/me` thành công, `couples` có ít nhất một phần tử: onboarding không hiện ở bất kỳ thời điểm nào (kể cả thoáng qua), dù `th_user` có hay không.
4. `/api/me` không dùng được: onboarding không hiện và app không gọi POST `/api/couples`; màn lỗi/thử lại hiện có của `/api/me` giữ nguyên. Khi thử lại thành công thì áp dụng điều 2 hoặc 3.
5. Xong onboarding (cả "Bỏ qua" ở bước chọn gu lẫn "xem Gu của tôi → hoàn tất"): gọi POST `/api/couples` đúng một lần với tên cô dâu/chú rể vừa nhập, onboarding đóng, người dùng ở trong app. Tải lại trang: `/api/me` giờ có couple nên không onboarding, không POST thêm. Phần cài đặt `handleObDone` hiện tại giữ nguyên.

Khách:
6. Không đổi gì: onboarding mở khi và chỉ khi không có `th_user` lúc vào, quyết ngay lúc mount, không phụ thuộc `/api/me` (kể cả khi `/api/me` trả couple rỗng, có couple hay lỗi).

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-283-onboarding-theo-api-me` · Vùng: `planner/front`
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004) và `eval/invariants/planner/front/{auth,layout,loading,navigation,...}`. Không mâu thuẫn. `auth/` nói về token khách, không đụng. `layout/inv-012,015,016` đo bước 2 của Onboarding: không đổi giao diện onboarding nên không ảnh hưởng. Không có ADR nào về onboarding/guest mode cần đổi.
- Không chạm thành phần được bảo vệ: `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Không chạm: auth (token, Clerk), payment, schema DB, API back. Chỉ đổi cách quyết định mở onboarding ở front. Không có thay đổi về dữ liệu người dùng ngoài việc tạo couple qua luồng có sẵn.
- Bậc đề xuất: A (UI, eval tự động phủ hết 5 tiêu chí). Lưu ý: thao tác tạo couple đi qua luồng cũ; không thêm lối ghi mới.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline (vite dev của `tohong-front` + Chromium qua Playwright, `/api/*` giả bằng `page.route`, không mạng ngoài, không dữ liệu thật), mount `App` trực tiếp không qua Clerk. Chạy từ `/home/user/tohong-hq`. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đã đăng nhập, `/api/me` trả `couples=[]`: onboarding hiện, cả khi có và không có `th_user` (hành vi 2) | `node eval/T-283/check.cjs --repo /home/user/tohong-front --only 1` |
| 2 | Xong onboarding: đúng 1 POST `/api/couples` mang tên đã nhập, onboarding đóng, vào app; tải lại thì không onboarding và không POST thêm (hành vi 5) | `... --only 2` |
| 3 | Đã có couple (có/không `th_user`, kể cả `/api/me` chậm 1,5 giây): onboarding không hiện lúc nào; `?ob=1` vẫn mở (hành vi 1, 3) | `... --only 3` |
| 4 | Khách: 6 ca (th_user có/không x me rỗng / có couple / 500) cho kết quả đúng quy tắc cũ (hành vi 6) | `... --only 4` |
| 5 | `/api/me` lỗi (500, 503, 401, ngắt mạng, thân `{}`, `couples:null`, không phải JSON), có/không `th_user`: onboarding không hiện và không có POST `/api/couples` (hành vi 4) | `... --only 5` |

Hiện trạng đo trên `tohong-front` main (2026-12-14): 1, 2, 3, 5 ĐỎ, 4 XANH (đúng kỳ vọng, vì 4 chốt hành vi không đổi). Đã kiểm bằng bản tham chiếu tạm ngoài repo: cả 5 XANH; hai bản đột biến (mở onboarding khi `/api/me` lỗi; mở khi thiếu `couples`) bị eval 5 bắt.

Cách đo "onboarding hiện" theo hành vi: dấu hiệu riêng của onboarding (nút "Bắt đầu", chữ "BƯỚC n / 3", "Thông tin cặp đôi", nút "Xem Gu của tôi") có tâm nằm trong viewport, lấy mẫu mỗi 25 ms từ lúc tải trang. Không phụ thuộc tên class hay cấu trúc component.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front` (đề nghị thư mục `onboarding/`): "Người đã đăng nhập: onboarding hiện khi và chỉ khi `/api/me` thành công với `couples` là mảng rỗng (hoặc `?ob=1`); `/api/me` lỗi không bao giờ mở onboarding" = đúng eval 3 + 5 (và 1). Spec-critic rút khi spec qua cổng; có thể trỏ thẳng `check.cjs --only 1/3/5` hoặc chụp lib như `layout/lib/t115`.

## Không làm
- Xoá dữ liệu (T-282); đổi API back; đổi giao diện/bước của onboarding; đổi `handleObDone`; đổi logic khách; đổi màn lỗi `/api/me`.
- Không dọn `th_user` (vẫn do onboarding ghi, chỉ khách còn đọc).

## Câu hỏi mở
Một thay đổi hành vi ngoài ca xoá: người đã có couple nhưng chưa có `th_user` (máy/trình duyệt mới) từng thấy onboarding ngay khi vào, nay sẽ không thấy (hành vi 1 và 3, đúng tiêu chí "người có couple không vào onboarding" của Capu). Chief xác nhận đây là ý Capu; nếu Capu muốn giữ onboarding cho ca này thì tiêu chí 3 đổi.
