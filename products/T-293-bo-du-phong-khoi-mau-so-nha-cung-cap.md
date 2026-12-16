# Spec T-293: Ô Nhà cung cấp, bỏ Dự phòng phát sinh khỏi mẫu số

## Ý định
Capu 2026-12-16 (nguyên văn): "bỏ dự phòng phát sinh khỏi mẫu số". Đây là câu trả lời cho câu hỏi mở ở `products/T-285-trang-chu-ke-hoach-menu-dung-du-lieu.md` dòng 86: ô Nhà cung cấp ở Trang chủ chỉ đếm các hạng mục có chỗ chốt vendor, để ghi "Đã đủ vendor" khi chốt hết các hạng mục đó. Spec này **thay riêng điều 4e của T-285** (mẫu số và các số kéo theo); mọi điều khác của T-285 giữ nguyên.

## Bằng chứng
Đọc nhánh T-290 chưa merge: `tohong-back` và `tohong-front` `origin/fix/t290-trang-chu-dung-du-lieu` (PR back#108, front#96), bằng `git show`, không đổi nhánh.
- Tab Ngân sách chỉ cho chốt vendor ở 10 hạng mục: `venue, ceremony, photography, jewelry, attire, decor, makeup, transport, stationery, honeymoon` (`VENDOR_CATEGORIES` ở `src/screens/VendorCtx.jsx`; `Budget.jsx` `isVendorCat` quyết định nút "Tìm vendor" và nhãn "Đã chốt / Đang xem" theo **id** hạng mục, không theo tên). Back cũng ghi `BUDGET_TO_VENDOR_CATEGORIES.reserve = []` (`lib/budgetCategories.js`).
- Hiện `api/summary.js` đặt `vendors.total = số hạng mục` và `category_ids` = mọi id, nên có `reserve`: mẫu số 11, không bao giờ chốt đủ. Dashboard dựng mẫu số từ `category_ids`/`total` của back (rơi về 10 id vendor nếu back cũ), nên sửa ở back là đủ cho front; nếu front tự sửa thì cũng được (xem "Ràng buộc").
- **Hạng mục người dùng tự thêm** (id `c<số>` do nút thêm sinh ra) cũng không có chỗ chốt vendor (id không nằm trong 10 id), nên cùng lỗi với `reserve`. Capu chỉ nêu Dự phòng; mở rộng sang hạng mục tự thêm là **suy từ ý định** ("hạng mục có vendor"), tự tin ~75%. Đây là điểm cần Capu xác nhận (xem "Câu hỏi mở").
- Ba thứ cứng "11" hiện có sẽ đỏ vì đổi mẫu số (nêu ở "Ràng buộc").

## Giả thuyết
Nếu mẫu số chỉ gồm hạng mục có chỗ chốt vendor thì ô Nhà cung cấp ghi "Đã đủ vendor" được khi cặp đôi chốt hết các hạng mục đó (trước đây không thể, trừ khi xoá Dự phòng). Chỉ số bảo vệ: ô vẫn khớp tab Ngân sách (T-285 4e), không thêm lần gọi API.

## Hành vi (người dùng thấy gì)
Thuật ngữ như T-285. Thêm: **hạng mục có vendor** = hạng mục ngân sách hiện có mà tab Ngân sách cho chốt vendor (mục "Tìm vendor", nhãn "Đã chốt / Đang xem"). Nhận diện bằng **id** hạng mục, không bằng tên hiển thị. Hiện là 10 id: `venue, ceremony, photography, jewelry, attire, decor, makeup, transport, stationery, honeymoon`. `reserve` (mặc định tên "Dự phòng phát sinh") và mọi hạng mục người dùng tự thêm **không** phải hạng mục có vendor.

1. **Mẫu số.** `H` = số hạng mục có vendor đang có trong ngân sách của cặp đôi (tối đa 10, mặc định 10). Hạng mục không có vendor không được tính vào `H`, `c`, `s`, `e` và không bao giờ làm ô ghi "chưa chốt vendor". Công thức ô Nhà cung cấp giữ như T-285 4e với `H` mới: số chính `H hạng mục`; ba chấm `c`, `s`, `e` (`c + s + e = H`); dòng phụ `(H - c) chưa chốt vendor` khi `H - c > 0`; "Đã đủ vendor" (kèm 👌) chỉ khi `H > 0` và `c = H`; `H = 0` thì dòng phụ "Chưa có hạng mục".
2. **Người dùng sửa ngân sách.** Mẫu số đổi theo hạng mục có vendor hiện có, trong 3 giây khi quay lại Trang chủ (như T-285 4a):
   a. Xoá hạng mục Dự phòng hoặc đổi tên nó: `H` không đổi (10).
   b. Thêm hạng mục tự đặt, kể cả đặt tên "Dự phòng phát sinh" hay tên trùng một hạng mục có vendor: `H` không đổi.
   c. Đổi tên một hạng mục có vendor: vẫn tính, `H` không đổi.
   d. Xoá một hạng mục có vendor: `H` giảm 1; vendor đã chốt/đang xem ghi trên máy cho hạng mục đã xoá không được tính vào `c` hay `s`.
   e. Chỉ còn hạng mục không có vendor (hoặc ngân sách trống): "0 hạng mục", ba chấm 0 / 0 / 0, dòng phụ "Chưa có hạng mục", không "Đã đủ vendor".
3. **Số liệu từ máy chủ.** `GET /summary` trả `vendors.total = H`, `vendors.category_ids` = đúng tập id của `H` hạng mục có vendor (không có `reserve`, không có hạng mục tự đặt), `vendors.confirmed` = số hạng mục trong tập đó có khoản vendor đã chốt (cả `status` lẫn `vendor_status` như T-290), `vendors.empty = total - confirmed`. Khoản vendor đã chốt nằm trong hạng mục không có vendor (dữ liệu cũ) không được tính. Vẫn đủ mọi trường hợp đồng cũ.
4. **Khớp nhau.** Số chính của ô bằng `vendors.total` của `GET /summary` cùng lúc, và chấm đầu bằng `vendors.confirmed` khi vendor trên máy khớp server.
5. **Không đổi.** Ô Ngân sách, Kế hoạch, Khách mời; tab Ngân sách (vẫn hiện Dự phòng và hạng mục tự đặt, vẫn tính vào tổng phân bổ `Σ allocated_tr`); dữ liệu lưu; nhãn "Đang xem" lấy từ vendor lưu trên máy.

## Ràng buộc (vòi)
- Repo: `tohong-back` (`api/summary.js`) và, nếu cần, `tohong-front` (`src/screens/Dashboard.jsx`). Dựng trên nhánh T-290 / `main` sau khi back#108 và front#96 merge; **không sửa PR của T-290**. Nhánh `t-293-...`. Vùng: `planner/front/home` (chính); sửa back ở `planner/back`.
- Hợp đồng API: chỉ đổi giá trị `vendors.total`/`category_ids`/`confirmed`/`empty`, không bỏ trường.
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/front/**`, `planner/back/**`, `planner/profile/`. Không mâu thuẫn. `planner/front/home/` hiện chưa có file; 3 bất biến chờ merge của T-285 (`eval/T-285/bat-bien-cho-merge/`) **sẽ đỏ ở inv-003** (xem dưới).
- **Eval và test cứng "11" sẽ đỏ khi spec này ship. Chief xử lý qua ADR (spec này không sửa eval/bất biến của việc khác):**
  1. `eval/T-285/check.cjs` ca 4f (dòng 159-167): cứng "11 hạng mục 1 1 9 10 chưa chốt vendor"; theo T-293 phải là "10 hạng mục 1 1 8 9 chưa chốt vendor". **Chỉ ca này đỏ**; đã chạy 5 eval T-285 trên T-290 + back thử: 1, 2, 3, 5 XANH, 4 chỉ đỏ ở 4f.
  2. `eval/T-285/bat-bien-cho-merge/inv-003-…sh` (chạy `check.cjs --only 4` bản chụp, `lib/t285/`): đỏ cùng ca 4f; chưa vào bể nên chỉ cần cập nhật bản chụp trước khi đưa vào `planner/front/home/`.
  3. `eval/T-290/adv.cjs` ca 5 (`adv-05.sh`): `vendors.total !== H` với `H = b.categories.length` (11); và `vendors.empty !== H - 2`: đỏ.
  4. `tohong-back/test/test_summary_t290.js` (PR back#108): `vendors.total == 11`, `vendors.empty == 11`, `category_ids.length == 11` (dòng 71, 73, 82): đỏ; Engineering của T-293 sửa test này (là test của việc, không phải bất biến).
  Đề xuất ADR: "thước đo ô Nhà cung cấp = hạng mục có vendor (T-293), thay 11 hạng mục của T-285 4e"; sau ADR các eval 1-3 trên (và test) đổi sang số 10. Eval T-293 dưới đây là bản đúng để thay.
- Engineering tự chạy tay bất biến của vùng con như T-285 (front `planner/front/**`, back `planner/back/**` + `planner/profile` + `npm test`), vì `gate.py` không chạy vùng con.
- Không chạm: `BotMarkdown` và thành phần được bảo vệ; payment, auth, schema lưu trữ (`budget.json` không đổi), dữ liệu người dùng.
- Bậc B (đúng với board): logic hiển thị/số liệu ở API đọc, không ghi dữ liệu.

## Tiêu chí chấp nhận và eval
Eval dùng lại thế giới của T-285 (`eval/T-285/lib.cjs`: vite dev + Chromium + code thật của back, R2 giả, đồng hồ 02:00 16/12/2026 giờ VN). Chạy từ `/home/user/tohong-hq`, in `PASS`/`FAIL <lý do>`, thoát 0/1 (2 = không chạy được). Mỗi tiêu chí đúng một eval. Dạng 2 (script), vì cần giả vendor trên máy cùng trình duyệt.

| # | Tiêu chí (có/không) | Eval | Đo trên T-290 (back#108, front#96) |
| --- | --- | --- | --- |
| 1 | Ngân sách mặc định: chốt 1, đang xem 1 thì ô ghi "10 hạng mục", chấm 1 / 1 / 8, "9 chưa chốt vendor"; chưa chốt gì thì 0 / 0 / 10, "10 chưa chốt vendor" (điều 1) | `cd /home/user/tohong-hq && node eval/T-293/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 1` | ĐỎ (ghi 11) |
| 2 | Chốt đủ 10 hạng mục có vendor (Dự phòng không chốt được) thì ghi "Đã đủ vendor", không dòng "chưa chốt vendor"; chốt 9 thì "1 chưa chốt vendor", không "Đã đủ vendor" (điều 1) | `... --only 2` | ĐỎ |
| 3 | Đổi tên/xoá Dự phòng, thêm hạng mục tự đặt (kể cả tên "Dự phòng phát sinh"), đổi tên/xoá hạng mục có vendor, vendor cũ của hạng mục đã xoá, chỉ còn hạng mục không vendor: mẫu số đúng (điều 2) | `... --only 3` | ĐỎ |
| 4 | Back `GET /summary`: `vendors.total`, `category_ids` (đúng tập, không `reserve`, không hạng mục tự đặt), `confirmed` (không tính khoản chốt trong hạng mục không vendor), `empty`, đủ trường hợp đồng, trong 6 ca ngân sách (điều 3) | `... --only 4` | ĐỎ |
| 5 | Số ở ô Nhà cung cấp khớp `vendors.total`/`confirmed` của `GET /summary` trong 4 ca (mặc định, xoá Dự phòng, thêm tự đặt, xoá hai hạng mục) (điều 4) | `... --only 5` | XANH (T-290 hai bên đã khớp nhau ở 11; eval này giữ lại để sửa một phía không làm lệch) |

Kiểm trên bản thử tạm ngoài repo (worktree detach của hai nhánh T-290, thêm lọc id vendor ở `api/summary.js` của bản chép back, front giữ nguyên; đã gỡ): 5 eval T-293 XANH; 5 eval T-285 XANH trừ 4f như đã nêu. Chưa chạy bể bất biến `planner/**` trên bản thử.

## Bất biến đề xuất (tầng 2)
INV-D (vùng `planner/front/home`, script gọi `eval/T-293/check.cjs --only 4` và `--only 5`): "Mẫu số ô Nhà cung cấp chỉ gồm hạng mục có chỗ chốt vendor, nhận bằng id; back và màn hình cùng số." Eval 1-3 phụ thuộc danh sách 10 hạng mục mặc định nên không đề nghị. Khi ADR thay 4f của T-285, INV-C nên trỏ về số mới.

## Không làm
- Đổi tab Ngân sách (vẫn hiện Dự phòng, hạng mục tự đặt; tổng phân bổ giữ nguyên).
- Cho phép chốt vendor ở Dự phòng hay hạng mục tự đặt; thêm danh mục vendor mới.
- Sửa PR T-290, eval T-285/T-290 hay bất biến; lưu danh sách "đang xem" lên server.

## Câu hỏi mở
Spec mở rộng "bỏ Dự phòng" thành "bỏ mọi hạng mục không có chỗ chốt vendor" (gồm hạng mục cặp đôi tự thêm), vì hạng mục tự thêm cũng không chốt vendor được nên sẽ chặn "Đã đủ vendor" y như Dự phòng. Capu có đồng ý, hay chỉ bỏ riêng Dự phòng? (Mặc định nếu không hỏi lại: đồng ý, tự tin ~75%; nếu chỉ bỏ Dự phòng thì sửa điều 1, 2b, 3 và eval 3, 4.)
