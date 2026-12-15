# Spec T-285: Trang chủ, Kế hoạch, menu hiện đúng dữ liệu của cặp đôi

## Ý định
Mọi số và nhãn ở menu trái, Trang chủ, Kế hoạch lấy từ hồ sơ và dữ liệu mới nhất của chính cặp đôi, tính ngày theo giờ Việt Nam. Nguồn: UAT lần 2 của Capu, sheet "Nghi lỗi từ code" và "Test case" (`board/T-285.md`: NL-01 TC-HOME-05; NL-26 TC-HOME-01; NL-27 TC-HOME-02; NL-30, NL-22 TC-HOME-03; NL-19 TC-PLAN-01).

## Bằng chứng
Đọc `tohong-front` main 62d0bad (T-255 đã merge) và `tohong-back` main 24d91fe. Không đọc được sheet UAT (không có công cụ đọc trong phiên này); các NL dưới đây dựa vào mô tả trong board và tái hiện được bằng eval trên main (xem cột "Đo trên main").
- NL-01: `src/App.jsx` `Drawer` ghi cứng "M&B", "Minh Anh & Quốc Bảo", "Cưới · 12·12·2026". Tái hiện: eval 1 ĐỎ.
- NL-26: `tohong-back/api/summary.js:73-80` tính `days_left = ceil((new Date('YYYY-MM-DD' = nửa đêm UTC) - now)/86400000)`; Dashboard và Timeline hiển thị nguyên số đó (`Dashboard.jsx` `s.days_left`, `Timeline.jsx` `summary.days_left`). Từ 00:00 đến 07:00 giờ VN số này lớn hơn số ngày lịch thật 1 ngày. Tái hiện ở 02:00 ngày 16/12/2026 giờ VN: ngày cưới 20/12 ghi "5 ngày nữa", đúng là 4. Eval 2 ĐỎ. Back cũng có lỗi này nhưng spec này chỉ sửa phía front (xem "Không làm").
- NL-27: màn Kế hoạch nằm sẵn trong App và chỉ tải một lần khi có `coupleId`; `handleDateSave` (Dashboard) chỉ cập nhật Trang chủ. Đổi ngày cưới xong, Kế hoạch giữ ngày và "còn N ngày" cũ, giai đoạn "Đang làm" giữ theo ngày cũ (`status` được tính một lần lúc tạo kế hoạch, `checklistTemplates.js` `assignStatus`). Eval 3 ĐỎ.
- NL-30, NL-22: Trang chủ chỉ tải `summary` một lần; bốn ô không đổi khi dữ liệu đổi ở tab khác. Còn một ca lệch chắc chắn: lần đầu mở Kế hoạch mới tạo (37 việc, tab ghi "0/37 việc xong") thì ô Kế hoạch ở Trang chủ ghi "0/0". Eval 4 ĐỎ (cả 4 ca 4a-4d).
- NL-19: `Timeline.jsx` `PH_LABEL.done.note = 'Đã xong'` dùng cho mọi giai đoạn đã qua theo ngày, kể cả 0/10 việc xong. Eval 5 ĐỎ.
- Hiểu NL-30 và NL-22 là cùng một lỗi "bốn ô Tổng quan lệch với tab tương ứng": GIẢ ĐỊNH, tự tin ~60% (không đọc được sheet). Hiểu NL-27 gồm cả giai đoạn "Đang làm" theo ngày mới: GIẢ ĐỊNH, tự tin ~55%.

## Giả thuyết
Nếu mọi số/nhãn lấy từ dữ liệu hiện tại của cặp đôi và ngày theo giờ VN thì UAT lần 3 không còn lỗi TC-HOME-01/02/03/05 và TC-PLAN-01. Chỉ số bảo vệ: thời gian hiện Trang chủ không tăng (không hiện skeleton lại mỗi lần quay về Trang chủ), số lần gọi API không tăng quá 1 lần `summary` cho mỗi lần quay về Trang chủ.

## Hành vi (người dùng thấy gì)
Thuật ngữ. **Hôm nay** = ngày lịch hiện tại ở múi giờ Asia/Ho_Chi_Minh (UTC+7), không phụ thuộc múi giờ của thiết bị. **Ngày cưới** = `profile.wedding_date` (phần `YYYY-MM-DD`) của cặp đôi. **N** = số ngày lịch từ hôm nay đến ngày cưới; ngày cưới là hôm nay thì N = 0; ngày cưới đã qua thì N = 0; chưa có ngày cưới thì không có N. N không lấy từ trường `days_left` của server.

1. **Đếm ngược (NL-26).** Số lớn ở thẻ đếm ngược Trang chủ và chữ "còn N ngày" ở đầu màn Kế hoạch đều bằng N. Thanh hành trình ghi `round((total_days - N) / total_days * 100)`% với `total_days` là giá trị server trả (hiện 365); thiếu `total_days` thì giữ cách hiện tại. Ví dụ: 02:00 ngày 16/12/2026 giờ VN, ngày cưới 20/12/2026 thì N = 4, dù thiết bị đặt múi giờ nào.
2. **Menu trái (NL-01).** Khối cặp đôi ở đáy menu ghi `<tên cô dâu> & <tên chú rể>` và `Cưới · dd·mm·yyyy` (dấu chấm giữa) từ hồ sơ. Ô tròn viết tắt ghi `<chữ đầu của từ cuối tên cô dâu>&<chữ đầu của từ cuối tên chú rể>` viết hoa (Thu Hà & Văn Long thì "H&L"). Thiếu tên: ghi "Cô dâu" hoặc "Chú rể" tương ứng cho phần thiếu; thiếu một trong hai tên thì ô tròn ghi "&". Thiếu ngày cưới: ghi "Chưa chọn ngày cưới". Lúc hồ sơ chưa tải xong cũng theo quy tắc thiếu dữ liệu này; không bao giờ hiện cặp đôi, ngày hay chữ viết tắt không thuộc hồ sơ.
3. **Đổi ngày cưới ở Trang chủ (NL-27).** Sau khi người dùng chọn ngày mới ở Trang chủ và lưu thành công, không cần tải lại trang:
   a. Kế hoạch ghi "còn N ngày" theo ngày mới, thẻ ngày ở đầu ghi `dd.mm` mới và tab thứ hai ghi "Ngày cưới dd.mm" mới.
   b. Menu trái ghi `Cưới · dd·mm·yyyy` mới.
   c. Giai đoạn đang làm của Kế hoạch theo ngày mới: đúng một giai đoạn "Đang làm"; các giai đoạn đứng trước nó mang nhãn "Đã qua" hoặc "Đã xong" (điều 5); các giai đoạn đứng sau nó không có nhãn trạng thái. Áp dụng cho giai đoạn của kế hoạch mẫu có sẵn của Tơ Hồng (các id `t12_ph*`, `t9_ph*`, `t6_ph*`, `t3_ph*`); giai đoạn khác giữ trạng thái đã lưu.
   d. Việc người dùng đã tick, việc đã thêm, tên giai đoạn không đổi; không tạo lại kế hoạch mới, không đổi sang mẫu kế hoạch khác.
4. **Bốn ô Tổng quan (NL-30, NL-22).** Bốn ô (Ngân sách, Khách mời, Kế hoạch, Nhà cung cấp) ghi số theo dữ liệu hiện tại tại thời điểm người dùng ở Trang chủ, không phải số lúc tải ứng dụng:
   a. Mỗi lần người dùng chuyển sang Trang chủ từ tab khác, trong vòng 3 giây các ô ghi số mới nhất của `summary` (số cũ vẫn hiện trong lúc chờ, không quay lại màn chờ).
   b. Ô Kế hoạch ghi `d/n` bằng đúng `d/n` ở dòng "d/n việc xong" của tab Kế hoạch, kể cả lần đầu kế hoạch vừa được tạo, và kể cả khi vừa tick một việc rồi về Trang chủ ngay (trong 3 giây).
   c. Ô Khách mời ghi tổng số khách bằng số "N người" ở đầu tab Khách mời, kể cả khi vừa thêm khách rồi về Trang chủ ngay (trong 3 giây).
5. **Nhãn giai đoạn (NL-19).** Mỗi giai đoạn ở tab Chuẩn bị ghi `<nhãn> · d/n` (d việc xong trên n việc):
   - giai đoạn đã qua (trạng thái đã lưu là "done") và `d = n`, `n >= 1`: "Đã xong · d/n";
   - giai đoạn đã qua nhưng `d < n` (kể cả `d = 0`, kể cả `n = 0`): "Đã qua · d/n";
   - giai đoạn hiện tại: "Đang làm · d/n" (kể cả khi `d = n`);
   - giai đoạn sắp tới: chỉ "d/n", không có nhãn trạng thái.
   Nhãn đổi ngay khi người dùng tick hoặc bỏ tick việc (không cần tải lại).

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-285-du-lieu-trang-chu-ke-hoach` · Vùng: `planner/front`
- Bất biến đã đọc: `eval/invariants/_shared/` (001-004) và `eval/invariants/planner/front/{auth,budget,layout,loading,navigation,onboarding,vendor-images}`. Spec không mâu thuẫn. Điểm cần giữ: `loading/inv-001` (lúc chờ không có chữ rỗng giả; điều 2 và 4a đã cấm chữ giả/skeleton lặp), `navigation/*` (đổi tab bằng hash vẫn một bước lịch sử; điều 4a không được thêm bước lịch sử), `layout/inv-008` (header và thanh tab dính). Engineering chạy cả bể `planner/front` trước khi bàn giao. Đã chạy `onboarding/inv-001..005` trên main: PASS (không bị spec này chạm).
- Không chạm thành phần được bảo vệ: `BotMarkdown`, `import Markdown`/`remarkGfm` trong `AppChat.jsx`, khối CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Không chạm: payment, auth, schema DB, API back (hợp đồng `GET /summary`, `PATCH /couples/:id`, `PUT /timeline` giữ nguyên). Không thêm trường dữ liệu mới.
- Bậc đề xuất: B (đúng với board). Logic hiển thị và đồng bộ giữa màn; eval tự động phủ cả năm NL; có đổi cách tính trạng thái giai đoạn đã lưu (điều 3c) nên không hạ xuống A.
- Hai việc T-285 và T-286 cùng sửa `src/App.jsx` (khác vùng hàm): Engineering rebase theo thứ tự merge.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline (vite dev của `tohong-front` + Chromium qua Playwright; `/api/*` giả có trạng thái bằng `page.route`; mount `App` đã đăng nhập, không qua Clerk; đồng hồ trang cố định 02:00 ngày 16/12/2026 giờ VN = 15/12/2026 19:00 UTC; "server giả" tính `days_left` theo đúng công thức UTC của back). Chạy từ `/home/user/tohong-hq`. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Eval chỉ đo chữ người dùng thấy và yêu cầu HTTP, không đọc mã, không bám class.

| # | Tiêu chí (có/không) | Eval | Đo trên main 62d0bad |
| --- | --- | --- | --- |
| 1 | NL-01: menu trái ghi đúng tên, ngày, chữ viết tắt từ hồ sơ; hồ sơ trống hoặc đang tải thì không hiện cặp đôi giả (điều 2) | `node eval/T-285/check.cjs --repo /home/user/tohong-front --only 1` | ĐỎ |
| 2 | NL-26: Trang chủ và Kế hoạch ghi N theo giờ VN ở 4 ngày cưới (cách 4, 1, 0 ngày và đã qua) x 2 múi giờ thiết bị, thanh hành trình khớp (điều 1) | `... --only 2` | ĐỎ |
| 3 | NL-27: đổi ngày cưới ở Trang chủ thì Kế hoạch, thẻ ngày, tab "Ngày cưới", giai đoạn "Đang làm" và menu trái đổi theo, việc đã tick còn nguyên (điều 3) | `... --only 3` | ĐỎ |
| 4 | NL-30 + NL-22: bốn ô khớp dữ liệu hiện tại khi quay lại Trang chủ (4a); ô Kế hoạch khớp tab lúc kế hoạch mới tạo (4b), sau khi tick (4c); ô Khách mời khớp tab sau khi thêm khách (4d) (điều 4) | `... --only 4` | ĐỎ |
| 5 | NL-19: nhãn giai đoạn "Đã xong / Đã qua / Đang làm / không nhãn" đúng quy tắc và đổi khi tick, bỏ tick (điều 5) | `... --only 5` | ĐỎ |

Tiêu chí 4 chỉ phủ ô Ngân sách và Nhà cung cấp bằng ca 4a (dữ liệu đổi phía server rồi quay lại Trang chủ), không lái các luồng sửa ngân sách và chọn vendor qua giao diện (quá nặng cho eval hành vi; ô đọc cùng một `summary`).

Bản tham chiếu tạm ngoài repo (sửa nhỏ trên bản chép của main, không đưa vào repo) cho cả 5 eval XANH và `onboarding/inv-*` không bị ảnh hưởng; tiêu chí 4 chạy lặp 3 lần đều XANH.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front` (thư mục đề nghị `home/`), dạng script gọi `check.cjs` như `onboarding/`:
- INV-A "Số ngày còn lại luôn theo ngày lịch giờ Việt Nam, không theo UTC hay múi giờ thiết bị" = eval 2.
- INV-B "Khối cặp đôi ở menu trái không bao giờ có chữ ghi cứng ngoài hồ sơ" = eval 1.
- INV-C "Bốn ô Tổng quan ở Trang chủ phản ánh dữ liệu hiện tại, khớp tab tương ứng" = eval 4.
Eval 3 và 5 phụ thuộc kế hoạch mẫu hiện tại nên không đề nghị làm bất biến.

## Không làm
- Màn gói/paywall; đăng xuất; onboarding (ngoài phạm vi theo board).
- Sửa `tohong-back/api/summary.js` (cũng tính `days_left` và `done_days` theo UTC): chỉ ghi nhận, nên có việc riêng ở vùng back. Front không được phụ thuộc vào số đó nữa.
- Tạo lại kế hoạch mẫu khi đổi ngày; đổi sang mẫu kế hoạch khác; đổi nội dung việc trong kế hoạch.
- Cập nhật menu trái hoặc Trang chủ khi hồ sơ đổi qua chat AI (`update_profile`): ngoài NL đã nêu.
- Lái luồng sửa ngân sách / chọn vendor trong eval.

## Câu hỏi mở
Chief xác nhận với sheet "Nghi lỗi từ code": (a) NL-30 và NL-22 (TC-HOME-03) có đúng là "bốn ô Tổng quan lệch số với tab" không, hay có ô nào lệch theo cách khác (vd Nhà cung cấp đếm sai ở back)? (b) Từ "Đã qua" cho giai đoạn đã qua còn việc chưa xong có hợp ý Capu không? Nếu khác thì điều 5 và eval 5 đổi theo.
