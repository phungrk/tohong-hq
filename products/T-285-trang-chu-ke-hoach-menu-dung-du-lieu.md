# Spec T-285: Trang chủ, Kế hoạch, menu hiện đúng dữ liệu của cặp đôi

## Ý định
Mọi số và nhãn ở menu trái, Trang chủ, Kế hoạch lấy từ hồ sơ và dữ liệu mới nhất của chính cặp đôi, tính ngày theo giờ Việt Nam. Nguồn: UAT lần 2 của Capu, sheet "Nghi lỗi từ code" và "Test case" (`board/T-285.md`: NL-01 TC-HOME-05; NL-26 TC-HOME-01; NL-27 TC-HOME-02; NL-30, NL-22 TC-HOME-03; NL-19 TC-PLAN-01).

## Bằng chứng
Đọc `tohong-front` main 62d0bad và `tohong-back` main 24d91fe (đã `git pull --ff-only`). Không đọc được sheet UAT (phiên không có công cụ đọc); dùng mô tả trong board và hai defect của Spec Gate (`handoffs/T-285-D1.md`). Mỗi lỗi tái hiện bằng eval chạy CODE THẬT của back (xem "Tiêu chí và eval"); số "Đo trên main" ở bảng là đo thật.
- NL-01: `src/App.jsx` `Drawer` ghi cứng "M&B", "Minh Anh & Quốc Bảo", "Cưới · 12·12·2026".
- NL-26: `tohong-back/api/summary.js` tính `days_left = ceil((new Date('YYYY-MM-DD') [nửa đêm UTC] - now)/86400000)` và `done_days` từ đó; front hiển thị nguyên số này (Dashboard `s.days_left`, Timeline `summary.days_left`). Từ 00:00 đến 07:00 giờ VN số lớn hơn thực tế 1 ngày (02:00 ngày 16/12/2026, cưới 20/12: ghi 5, đúng 4).
- NL-27: màn Kế hoạch nằm sẵn trong App và chỉ tải một lần; `handleDateSave` chỉ cập nhật Trang chủ; menu trái không đọc ngày cưới.
- NL-30 (Ngân sách): back tính `spent = Σ c.amt` trên từng hạng mục, mà hạng mục chỉ có `allocated_tr` (`amt` chỉ ở các khoản con) nên `spent_tr = 0`, `over = false` với mọi cặp đôi: ô luôn ghi "Cân đối 👌". Tab Ngân sách tính `tổng = Σ allocated_tr` so với mục tiêu (`useBudget.js`, `Budget.jsx` `statusText`): ca UAT Chụp ảnh sửa lên 127tr ra 397/300tr, tab ghi "Vượt 97tr", ô Trang chủ ghi "300tr · Cân đối 👌".
- NL-22 (Nhà cung cấp): back đếm `confirmed` theo `vendor_status === 'confirmed'` nhưng front ghi `status: 'confirmed'` (`VendorCtx.jsx` `syncBudgetItem`) nên `confirmed = 0`; back không bao giờ đặt `empty`; `Dashboard.jsx` ghi "Đã đủ vendor 👌" khi `empty == 0`, tức luôn luôn. Đo thật: ô ghi "0 hạng mục ... Đã đủ vendor 👌" ngay cả khi mới chốt 1. Thước đo đúng là 11 hạng mục ngân sách của tab Ngân sách (TC-BUD-01), không phải 10 danh mục vendor.
- Ngoài ra ô Kế hoạch ghi "0/0" khi tab ghi "0/37" ở lần đầu kế hoạch được tạo (Trang chủ chỉ tải `summary` một lần); số ở các ô không đổi khi dữ liệu đổi ở tab khác.
- NL-19: `Timeline.jsx` `PH_LABEL.done.note = 'Đã xong'` dùng cho mọi giai đoạn đã qua theo ngày, kể cả 0/10.
- NL-27 KHÔNG gồm việc đổi giai đoạn "Đang làm" (Spec Gate phân xử, `T-285-D1` lỗi 2). "Đã qua" là chữ được chấp nhận (cùng phân xử).
- Hiểu NL-30/NL-22 như trên: tự tin ~85% (khớp mô tả UAT của Chief: 397/300, chốt 1 trên 11).

## Giả thuyết
Nếu mọi số/nhãn lấy từ dữ liệu hiện tại của cặp đôi và ngày theo giờ VN thì UAT lần 3 không còn lỗi TC-HOME-01/02/03/05 và TC-PLAN-01. Chỉ số bảo vệ: thời gian hiện Trang chủ không tăng (không hiện skeleton lại mỗi lần quay về Trang chủ), số lần gọi API không tăng quá 1 lần `summary` cho mỗi lần quay về Trang chủ.

## Hành vi (người dùng thấy gì)
Thuật ngữ. **Hôm nay** = ngày lịch hiện tại ở Asia/Ho_Chi_Minh (UTC+7), không phụ thuộc múi giờ thiết bị. **Ngày cưới** = `wedding_date` hiệu lực của hồ sơ (phần `YYYY-MM-DD`). **N** = số ngày lịch từ hôm nay đến ngày cưới; ngày cưới là hôm nay hoặc đã qua thì N = 0; chưa có ngày cưới thì không có N. **Hạng mục ngân sách** = các dòng hạng mục của tab Ngân sách (mặc định 11; người dùng thêm/xoá thì đổi). Sửa ở front hay ở back đều được (Chief đã cho phép sửa back); chỉ số người dùng thấy phải đúng.

1. **Đếm ngược (NL-26).** Số lớn ở thẻ đếm ngược Trang chủ và "còn N ngày" ở đầu Kế hoạch đều bằng N. Thanh hành trình ghi `round((365 - N) / 365 * 100)`%. `GET /summary` của back cũng trả `days_left = N` và `done_days = max(0, 365 - N)` theo giờ VN (không còn hai số khác nhau giữa back và màn hình). Ví dụ: 02:00 ngày 16/12/2026 giờ VN, ngày cưới 20/12/2026 thì N = 4 (còn 180 ngày thì thanh ghi 51%), dù thiết bị đặt múi giờ nào.
2. **Menu trái (NL-01).** Khối cặp đôi ở đáy menu ghi `<tên cô dâu> & <tên chú rể>` và `Cưới · dd·mm·yyyy` (dấu chấm giữa) từ hồ sơ. Ô tròn viết tắt ghi `<chữ đầu của từ cuối tên cô dâu>&<chữ đầu của từ cuối tên chú rể>` viết hoa (Thu Hà & Văn Long thì "H&L"). Thiếu tên: ghi "Cô dâu" hoặc "Chú rể" cho phần thiếu; thiếu một trong hai tên thì ô tròn ghi "&". Thiếu ngày cưới: "Chưa chọn ngày cưới". Lúc hồ sơ chưa tải xong cũng theo quy tắc thiếu dữ liệu; không bao giờ hiện cặp đôi, ngày hay chữ viết tắt không thuộc hồ sơ.
3. **Đổi ngày cưới ở Trang chủ (NL-27).** Sau khi người dùng chọn ngày mới và lưu thành công, không cần tải lại trang, và vẫn đúng sau khi tải lại:
   a. Kế hoạch ghi "còn N ngày" theo ngày mới, thẻ ngày ở đầu ghi `dd.mm` mới và tab thứ hai ghi "Ngày cưới dd.mm" mới.
   b. Menu trái ghi `Cưới · dd·mm·yyyy` mới.
   c. Danh sách giai đoạn và việc của Kế hoạch (tên, thứ tự, việc đã tick, việc đã thêm, trạng thái giai đoạn đã lưu) không đổi: không tạo lại kế hoạch, không đổi mẫu, không đổi giai đoạn "Đang làm".
4. **Bốn ô Tổng quan (NL-30, NL-22).** Các ô ghi số theo dữ liệu hiện tại và cùng thước đo với tab tương ứng:
   a. Mỗi lần người dùng chuyển sang Trang chủ từ tab khác, trong vòng 3 giây các ô ghi số mới nhất (số cũ vẫn hiện trong lúc chờ, không quay lại màn chờ). Áp dụng cho cả bốn ô.
   b. **Ngân sách.** Số chính = mục tiêu ngân sách (như hiện nay, vd "300tr"). Dòng phụ giống hệt dòng trạng thái của tab Ngân sách, với `T` = tổng phân bổ các hạng mục (`Σ allocated_tr`) và `M` = mục tiêu: `M <= 0` thì "Chưa đặt mục tiêu"; `T = M` thì "Cân đối" (được kèm 👌); `T > M` thì "Vượt (T-M)tr"; `T < M` thì "Còn (M-T)tr". Ví dụ: Chụp ảnh sửa lên 127tr, tổng 397/300tr thì ô ghi "300tr" và "Vượt 97tr".
   c. **Kế hoạch.** Ô ghi `d/n` bằng đúng `d/n` ở dòng "d/n việc xong" của tab Kế hoạch, kể cả lần đầu kế hoạch vừa được tạo, và kể cả khi vừa tick một việc rồi về Trang chủ ngay (trong 3 giây).
   d. **Khách mời.** Ô ghi tổng số khách bằng số "N người" ở đầu tab Khách mời, kể cả khi vừa thêm khách rồi về Trang chủ ngay (trong 3 giây).
   e. **Nhà cung cấp.** Mẫu số là số hạng mục ngân sách `H`. Một hạng mục "đã chốt" khi nó có vendor đã chốt (tab Ngân sách ghi "Đã chốt" cho hạng mục đó); "đang xem" khi có vendor đã lưu mà chưa chốt (tab ghi "Đang xem k vendor"); còn lại là "chưa có". Gọi `c`, `s`, `e` là số hạng mục đã chốt / đang xem / chưa có (`c + s + e = H`). Ô ghi: số chính `H hạng mục`; ba chấm số theo thứ tự `c`, `s`, `e`; dòng phụ `(H - c) chưa chốt vendor` khi `H - c > 0`; "Đã đủ vendor" (được kèm 👌) chỉ khi `H > 0` và `c = H`; `H = 0` thì dòng phụ "Chưa có hạng mục". Ví dụ: chốt 1 trên 11 hạng mục, đang xem 1 hạng mục khác: "11 hạng mục", ba chấm 1 / 1 / 9, "10 chưa chốt vendor", không có "Đã đủ vendor".
5. **Nhãn giai đoạn (NL-19).** Mỗi giai đoạn ở tab Chuẩn bị ghi `<nhãn> · d/n` (d việc xong trên n việc):
   - giai đoạn đã qua (trạng thái đã lưu "done") mà `n >= 1` và `d = n`: "Đã xong · d/n";
   - giai đoạn đã qua mà `d < n`, hoặc `n = 0`: "Đã qua · d/n";
   - giai đoạn hiện tại: "Đang làm · d/n" (kể cả khi `d = n`);
   - giai đoạn sắp tới: chỉ "d/n", không nhãn.
   Nhãn đổi ngay khi người dùng tick hoặc bỏ tick việc (không cần tải lại).

## Ràng buộc (vòi)
- Repo: `tohong-front` (nhánh `t-285-du-lieu-trang-chu-ke-hoach`) và, nếu sửa ở back, `tohong-back` (nhánh cùng tên). Vùng: `planner/front`; phần sửa back nằm ở `planner/back` (Chief đã cho phép sửa `api/summary.js`).
- Hợp đồng API giữ nguyên hình dạng: `GET /summary` vẫn trả `profile, days_left, total_days, done_days, budget{total_tr,spent_tr,over}, timeline, vendors, guests`; được thêm trường (vd `vendors.total`) nhưng không bỏ trường nào. `PATCH /couples/:id`, `PUT /budget`, `PUT /timeline` không đổi.
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/front/**`, `planner/back/**`, `planner/profile/` (T-169: ngân sách tổng và ngày cưới một nguồn). Không mâu thuẫn. Điểm cần giữ: `planner/profile` (đọc ngày cưới và tổng ngân sách qua hàm chung `coupleProfile.js`), `loading/inv-001` (không chữ rỗng giả), `navigation/*` (không thêm bước lịch sử), `layout/inv-008`, `budget/*`, `onboarding/inv-001..005`.
- **Engineering phải tự chạy tay các bất biến sau trước khi bàn giao, vì `gate.py` chỉ chạy bất biến của đúng vùng và các cấp cha, không chạy vùng con (`planner/front/*`, `planner/back/*`):**
  - front: `cd /home/user/tohong-front && for f in $(find /home/user/tohong-hq/eval/invariants/planner/front -name 'inv-*.sh' | sort); do bash "$f" || echo "ĐỎ $f"; done` (cần `npm ci`);
  - back: `cd /home/user/tohong-back && npm test` và `for f in $(find /home/user/tohong-hq/eval/invariants/planner/back /home/user/tohong-hq/eval/invariants/planner/profile -name 'inv-*' | sort); do case $f in *.mjs) node "$f";; *.sh) TOHONG_BACK_REPO=/home/user/tohong-back bash "$f";; esac || echo "ĐỎ $f"; done`;
  - cả năm eval của spec này (bảng dưới) với `--repo` và `--back` trỏ vào nhánh đang làm.
- Không chạm thành phần được bảo vệ: `BotMarkdown`, `import Markdown`/`remarkGfm` trong `AppChat.jsx`, khối CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Không chạm: payment, auth, schema lưu trữ (không đổi khoá R2, không đổi định dạng `budget.json`/`timeline.json`/`profile.yaml`), không thêm trường dữ liệu người dùng mới.
- Bậc đề xuất: B (đúng với board): logic hiển thị và số liệu; có sửa logic tính ở back nhưng chỉ ở API đọc `summary`, không ghi dữ liệu. Nếu Engineering thấy phải đổi định dạng dữ liệu đã lưu: dừng, báo lại (nâng bậc C).
- T-285 và T-286 cùng sửa `src/App.jsx` (khác vùng hàm): rebase theo thứ tự merge.

## Tiêu chí chấp nhận và eval
Mọi eval chạy offline: vite dev của `tohong-front` + Chromium qua Playwright; mount `App` đã đăng nhập (không qua Clerk); máy chủ là **code thật của back** (`worker.fetch` + R2 giả trong bộ nhớ, repo back truyền bằng `--back`), dữ liệu dựng qua API thật (tạo couple, ghi hồ sơ, ngân sách, khách, kế hoạch); đồng hồ của trang và của Node cố định 02:00 ngày 16/12/2026 giờ VN (= 15/12/2026 19:00 UTC). Chạy từ `/home/user/tohong-hq`, in `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Chỉ đo chữ người dùng thấy và yêu cầu HTTP, không đọc mã, không bám class. Với ca ngân sách UAT, eval ghi dự toán bằng `PUT /budget` thật (đúng lời gọi màn Ngân sách gửi) thay vì lái nút sửa trên giao diện.

| # | Tiêu chí (có/không) | Eval | Đo trên main (front 62d0bad, back 24d91fe) |
| --- | --- | --- | --- |
| 1 | NL-01: menu trái ghi đúng tên, ngày, chữ viết tắt từ hồ sơ; hồ sơ trống hoặc đang tải thì không hiện cặp đôi giả (điều 2) | `cd /home/user/tohong-hq && node eval/T-285/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 1` | ĐỎ |
| 2 | NL-26: Trang chủ, Kế hoạch ghi N theo giờ VN ở 4 ngày cưới x 2 múi giờ thiết bị; thanh hành trình khớp; `GET /summary` trả `days_left`/`done_days` theo giờ VN (điều 1) | `... --only 2` | ĐỎ |
| 3 | NL-27: đổi ngày cưới ở Trang chủ thì Kế hoạch (nhãn ngày, "còn N ngày", tab "Ngày cưới") và menu trái đổi theo, đúng cả sau khi tải lại, giai đoạn và việc đã tick giữ nguyên (điều 3) | `... --only 3` | ĐỎ |
| 4 | NL-30 + NL-22: ô Ngân sách "Vượt 97tr / Còn 20tr / Cân đối" khớp tab (4e); ô Nhà cung cấp theo 11 hạng mục, không "Đã đủ vendor" khi mới chốt 1 (4f); bốn ô khớp dữ liệu hiện tại khi quay lại Trang chủ (4a); ô Kế hoạch khớp tab lúc mới tạo và sau khi tick (4b, 4c); ô Khách mời khớp tab sau khi thêm khách (4d) (điều 4) | `... --only 4` | ĐỎ |
| 5 | NL-19: nhãn giai đoạn "Đã xong / Đã qua / Đang làm / không nhãn" đúng quy tắc (kể cả n = 0) và đổi khi tick, bỏ tick (điều 5) | `... --only 5` | ĐỎ |

Ca 4f dựng "đã chốt" ở cả hai nơi mà bản hiện tại ghi (khoản vendor đã chốt trong ngân sách ở server, và `th_vendors_<couple>` trên máy); "đang xem" chỉ có trên máy (đúng như tab Ngân sách hiện nay), nên số ô "đang xem" phải đọc cùng nguồn với tab.

Kiểm trên bản thử tạm ngoài repo (sửa nhỏ trên bản chép của front và back, không đưa vào repo): cả 5 eval XANH. Riêng eval 2 XANH chỉ với sửa ở back. Chưa chạy bể bất biến `planner/**` trên bản thử (Engineering chạy theo danh sách ở mục Ràng buộc).

## Bất biến đề xuất (tầng 2)
Vùng `planner/front` (thư mục đề nghị `home/`), dạng script gọi `check.cjs`:
- INV-A "Số ngày còn lại luôn theo ngày lịch giờ Việt Nam, ở cả back (`/summary`) và màn hình" = eval 2.
- INV-B "Khối cặp đôi ở menu trái không bao giờ có chữ ghi cứng ngoài hồ sơ" = eval 1.
- INV-C "Bốn ô Tổng quan ở Trang chủ cùng thước đo với tab tương ứng (ngân sách vượt/còn, nhà cung cấp theo hạng mục ngân sách, kế hoạch, khách)" = eval 4.
Eval 3 và 5 phụ thuộc kế hoạch mẫu hiện tại nên không đề nghị làm bất biến.

## Không làm
- Màn gói/paywall; đăng xuất; onboarding (ngoài phạm vi theo board).
- Đổi giai đoạn "Đang làm" theo ngày mới, tạo lại hay đổi mẫu kế hoạch khi đổi ngày (đề xuất thành ý định riêng nếu Capu muốn, nêu rõ có lưu hay không và tải lại thì thấy gì).
- Đổi định dạng dữ liệu đã lưu hoặc khoá R2; lưu danh sách "đang xem" lên server.
- Cập nhật menu trái hoặc Trang chủ khi hồ sơ đổi qua chat AI (`update_profile`).
- Lái nút sửa dự toán trên giao diện trong eval (eval ghi bằng `PUT /budget` thật).

## Câu hỏi mở
Hạng mục "Dự phòng phát sinh" (`reserve`) nằm trong 11 hạng mục nhưng tab Ngân sách không có chỗ chốt vendor cho nó, nên theo điều 4e ô Nhà cung cấp chỉ ghi "Đã đủ vendor" khi người dùng xoá hạng mục này. Capu muốn giữ đúng thước 11 hạng mục như UAT (spec đang chọn vậy), hay loại hạng mục không có vendor ra khỏi mẫu số?
