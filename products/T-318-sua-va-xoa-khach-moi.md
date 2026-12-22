# Spec T-318: sửa đủ thông tin khách và xoá khách

## Ý định
Cặp đôi sửa được số người, vai trò, bên của một khách đã nhập, và xoá được khách nhập nhầm (có hỏi lại), tổng số người đúng theo. Nguồn: UAT lần 3, TC-GST-05 và TC-GST-06 (Capu giao 22/12, `board/T-318.md`, NL-06).

## Bằng chứng
- UAT 21/12/2026 (app thật, chế độ khách, front 720aef9): dòng khách chỉ sửa được tên và trạng thái; không có nút xoá.
- Đã đọc `tohong-front` main 1f55f37, `src/screens/Guests.jsx`: `GkRow` chỉ có `EditName` (tên) và `GkBadge` (trạng thái). `api.deleteGuest` đã khai ở `src/api.js` nhưng không nơi nào gọi. Chắc chắn.
- Đã đọc `tohong-back` main: `PATCH /api/couples/:id/guests/:gid` nhận `count`, `role`, `side`; `DELETE` cùng đường dẫn đã có (`api/guests.js`, `lib/guestStore.js`); CORS cho cả hai. Đã chạy `eval/T-318/back_check.mjs` trên main: PASS. **Không cần đổi back, không đổi schema đã lưu.**

## Giả thuyết
Nếu sửa và xoá được thì TC-GST-05/06 đạt ở UAT sau, và con số tổng khách phản ánh đúng danh sách. Chỉ số bảo vệ: đổi tên, đổi trạng thái, thêm khách, lọc theo bên vẫn như cũ. Tác động tới hành vi dùng lâu dài: GIẢ ĐỊNH, tự tin ~50%, chưa có số đo.

## Hành vi (người dùng thấy gì)
Định nghĩa. **Hộp sửa** = hộp thoại có tên trợ năng và tiêu đề "Sửa khách". **Hộp hỏi lại** = hộp thoại (`dialog` hoặc `alertdialog`) có tên trợ năng và tiêu đề "Xoá khách này?". **Tổng** = con số "N người" ở đầu màn, "N người" ở đầu mỗi nhóm Nhà trai / Nhà gái, và "X xác nhận · Y chờ".

### H1. Mở hộp sửa
- Mỗi dòng khách có thêm đúng một nút, tên trợ năng `Sửa khách <tên khách>` (biểu tượng hay chữ tuỳ design system).
- Bấm nút đó mở hộp sửa của đúng khách đó, có ghi tên khách.
- Chạm tên vẫn đổi tên tại chỗ, chạm nhãn trạng thái vẫn đổi trạng thái; cả hai không mở hộp sửa. Hộp sửa không có ô tên, không có ô trạng thái.

### H2. Ba ô trong hộp sửa
- "Số người": điền sẵn số đang lưu. Hợp lệ khi chỉ gồm chữ số và từ 1 đến 999. Không hợp lệ (trống, 0, -1, 2.5, 1e2, 1000): hiện "Số người từ 1 đến 999", nút "Lưu" bị khoá.
- "Vai trò": ô chữ tự do, điền sẵn vai trò đang lưu. Cắt khoảng trắng hai đầu khi lưu; gõ tối đa 40 ký tự. Trống hoặc chỉ có khoảng trắng: hiện "Nhập vai trò", nút "Lưu" bị khoá.
- "Bên": hai lựa chọn một-trong-hai (radio) "Nhà trai" và "Nhà gái", chọn sẵn bên đang lưu.
- Ba nút: "Lưu", "Huỷ", "Xoá khách". Nhấn Enter khi "Lưu" đang khoá thì không lưu.

### H3. Lưu
- Bấm "Lưu": trong lúc chờ máy chủ, hộp còn mở, "Lưu", "Huỷ", "Xoá khách" bị khoá (tên nút giữ nguyên), danh sách và tổng chưa đổi. Bấm nhiều lần chỉ gửi một lần ghi. Escape, chạm lớp tối, chạm ngoài khung không đóng hộp. Back vẫn đóng hộp (luật điều hướng), lần ghi vẫn chạy tiếp; thành công thì danh sách cập nhật, lỗi thì danh sách giữ nguyên, không cần báo.
- Thành công: hộp đóng; dòng khách ghi vai trò mới và số người mới (dạng cũ `<vai trò> · <n> người`, `n` = 1 thì chỉ ghi vai trò), nằm đúng nhóm bên mới; mọi tổng cập nhật ngay; tên và trạng thái không đổi; tải lại trang vẫn đúng.
- Đang lọc "Nhà trai" mà đổi khách sang "Nhà gái" (hoặc ngược lại): bộ lọc giữ nguyên, dòng rời danh sách đang lọc.
- Lỗi (mọi trả lời không thành công, kể cả mất mạng): hộp còn mở, hiện "Chưa lưu được. Anh chị thử lại giúp em nhé.", giữ giá trị đang gõ, danh sách và tổng không đổi; bấm "Lưu" lại được.
- Không đổi gì rồi bấm "Lưu": hộp đóng, dữ liệu không đổi.

### H4. Xoá
- Bấm "Xoá khách" trong hộp sửa mở hộp hỏi lại, ghi tên khách và số người **đang lưu** (`<n> người`, kể cả khi n = 1); chưa xoá gì. Hộp hỏi lại có hai nút "Xoá" và "Huỷ".
- "Huỷ": về hộp sửa, giá trị đang gõ còn nguyên, không gửi gì.
- "Xoá": trong lúc chờ máy chủ, hai nút bị khoá, dòng khách còn đó, bấm nhiều lần chỉ gửi một lần xoá; Escape, chạm lớp tối, chạm ngoài khung không đóng hộp. Thành công: cả hai hộp đóng, dòng biến mất, mọi tổng giảm đúng theo số người của dòng đó; tải lại trang khách không quay lại.
- Back lúc đang chờ xoá: đóng hộp hỏi lại (luật điều hướng), lần xoá vẫn chạy; hộp sửa còn mở và khoá nút tới khi có trả lời. Thành công thì dòng biến mất và hộp sửa đóng; lỗi thì dòng giữ nguyên, hộp sửa mở khoá, không cần báo.
- Máy chủ trả 404 cho lần xoá (khách đã bị xoá ở nơi khác): coi như xoá thành công.
- Lỗi khác hoặc mất mạng: hộp hỏi lại còn mở, hiện "Chưa xoá được. Anh chị thử lại giúp em nhé.", dòng và tổng giữ nguyên.
- Xoá khách cuối cùng: tổng "0 người" và hiện "Chưa có khách mời..." như hiện có.
- Không có hoàn tác.

### H5. Đóng hộp và kích thước màn hình
- Khi không chờ máy chủ: "Huỷ", Escape, chạm lớp tối, chạm ngoài khung app (màn rộng), Back đều đóng **đúng một hộp trên cùng** (hỏi lại trước, rồi hộp sửa), không đổi trang, không gửi gì. Đóng hộp sửa thì bỏ mọi giá trị chưa lưu.
- Sau khi đóng hết hộp, một lần Back rời màn Khách mời như khi chưa từng mở hộp.
- Hộp sửa luôn chừa phía trên một dải lớp tối ít nhất 24 px để chạm đóng được.
- Hai hộp nằm trong khung app. Ở 320 x 568 mọi ô và nút với tới được (cuộn trong hộp nếu cần), không bị thanh tab che, không cuộn ngang.
- Hộp mở thì nền không trôi, như mọi lớp phủ khác (bất biến `layout/inv-009`).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (chủ yếu `src/screens/Guests.jsx`) · Nhánh: `t-318-sua-xoa-khach` · Vùng (`area`): `planner/front/guests` (vùng mới, đúng cách đặt `planner/front/<màn>`).
- Bất biến đã đọc: `_shared/`, `planner/`, và vì thêm lớp phủ mới: `planner/front/layout` INV-003, 005, 009 và `planner/front/navigation` INV-002. Spec không mâu thuẫn bất biến nào. Các lib đó chỉ đo lớp chúng mở được; thêm hộp mới vào lib phải qua Chief of Staff (xem Bất biến đề xuất).
- Lớp phủ và lịch sử theo cách app đang dùng cho sheet khác (`nav.js`, chạm ngoài khung).
- Không chạm: `tohong-back`, schema `guests.json`, auth, payment.
- Bậc lưới lọc đề xuất: **B** (bậc Chief of Staff đã đặt). Lưu ý cho Chief: xoá khách là xoá dữ liệu người dùng, không hoàn tác; lý do vẫn đề xuất B: do chính người dùng bấm, có hỏi lại, API xoá đã chạy sẵn trên production, code chỉ thêm giao diện.

## Tiêu chí chấp nhận và eval
Đặt `E = cd "${TOHONG_HQ:-/home/user/tohong-hq}" && node eval/T-318/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Sửa được số người, vai trò, bên; hộp điền sẵn; dòng và mọi tổng đúng; tải lại còn; lọc theo bên đúng; tên và trạng thái không đổi (H1-H3) | `E 1` |
| 2 | Giá trị không hợp lệ bị chặn kèm đúng câu báo, không gửi gì; vai trò tối đa 40 ký tự; không đổi gì thì lưu không đổi dữ liệu (H2) | `E 2` |
| 3 | Xoá có hỏi lại (tên, số người); Huỷ không xoá; Xoá thì dòng mất, tổng giảm, tải lại không quay lại; xoá hết thì "Chưa có khách mời" (H4) | `E 3` |
| 4 | Lỗi và chờ máy chủ: không báo thành công giả, giữ giá trị, thử lại được, không gửi hai lần; 404 khi xoá = đã xoá (H3, H4) | `E 4` |
| 5 | Đóng hộp đúng một lớp mỗi lần, không đổi trang, không bước lịch sử chết; dùng được ở 320 px và trong khung ở 1280 px (H5; riêng "nền không trôi" do `layout/inv-009` sau khi thêm hộp vào lib) | `E 5` |
| 6 | Đổi tên, đổi trạng thái, thêm khách, lọc vẫn chạy; dòng vừa thêm sửa và xoá được ngay | `E 6` |
| 7 | Máy chủ thật lưu đúng sửa/xoá, Trang chủ đọc cùng tổng, người khác không xoá được (đã xanh trên main, giữ để chống lùi) | `cd "${TOHONG_HQ:-/home/user/tohong-hq}" && node eval/T-318/back_check.mjs --repo "${TOHONG_BACK_REPO:-/home/user/tohong-back}"` |

Eval front dùng máy chủ giả trong bộ nhớ theo đúng hợp đồng mà eval 7 kiểm trên back thật; offline, không dữ liệu thật.

## Bất biến đề xuất (tầng 2)
- INV-A (`planner/front/guests`): sau mọi thêm, sửa, xoá, đổi trạng thái thành công, "N người" ở đầu màn = tổng hai nhóm = tổng số người các dòng máy chủ đang lưu. Đo bằng `E 1`, `E 3`, `E 6`.
- INV-B (`planner/front/guests`): không có lần xoá khách nào được gửi khi người dùng chưa bấm "Xoá" ở hộp hỏi lại. Đo bằng `E 3`, `E 5`.
- INV-C (`planner/front/guests`): sửa hay xoá mà máy chủ không nhận thì màn hình không hiện như đã làm. Đo bằng `E 4`. Phạm vi chỉ sửa trong hộp và xoá; đổi tên, đổi trạng thái hiện vẫn nuốt lỗi (xem Không làm).
- Thêm hộp sửa vào lib của `navigation/inv-002`, `layout/inv-003`, `inv-005`, `inv-009` (cần Chief of Staff, ghi `decisions/`).

## Không làm
- Đổi back, đổi schema, thêm trường khách (số điện thoại, ghi chú, bàn).
- Hoàn tác xoá, xoá nhiều dòng cùng lúc, vuốt để xoá, xoá khách bằng chat AI.
- Danh sách vai trò cố định.
- Sửa việc đổi tên / đổi trạng thái / thêm khách đang nuốt lỗi máy chủ (lỗi có sẵn, nên tách việc riêng).
- Đổi "sức chứa" hay số khách trong hồ sơ khi sửa/xoá khách.
- Danh sách nháp khi chưa có hồ sơ cưới: không có yêu cầu riêng, không chấm.

## Câu hỏi mở
không
