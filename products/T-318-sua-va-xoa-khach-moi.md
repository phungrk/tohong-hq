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
Định nghĩa. **Hộp sửa** = hộp thoại có tên trợ năng và tiêu đề "Sửa khách"; phần tử mang vai trò hộp thoại là thân hộp, không gồm lớp tối. **Hộp hỏi lại** = hộp thoại (`dialog` hoặc `alertdialog`) có tên trợ năng và tiêu đề "Xoá khách này?". **Tổng** = con số "N người" ở đầu màn, "N người" ở đầu mỗi nhóm Nhà trai / Nhà gái, và "X xác nhận · Y chờ".

### H1. Mở hộp sửa
- Mỗi dòng khách có thêm đúng một nút, tên trợ năng `Sửa khách <tên khách>` (biểu tượng hay chữ tuỳ design system).
- Bấm nút đó mở hộp sửa của đúng khách đó, có ghi tên khách.
- Chạm tên vẫn đổi tên tại chỗ, chạm nhãn trạng thái vẫn đổi trạng thái; cả hai không mở hộp sửa. Hộp sửa không có ô tên, không có ô trạng thái.

### H2. Ba ô trong hộp sửa
- "Số người": điền sẵn số đang lưu. Hợp lệ khi chỉ gồm chữ số và từ 1 đến 999. Không hợp lệ (trống, 0, -1, 2.5, 1e2, 1000): hiện "Số người từ 1 đến 999", nút "Lưu" bị khoá.
- "Vai trò": ô chữ tự do, điền sẵn vai trò đang lưu. Ô chặn ngay khi gõ ở 40 ký tự (ký tự thứ 41 không hiện ra), không gõ được rồi bị cắt lúc lưu. Khoảng trắng hai đầu được bỏ khi lưu. Trống hoặc chỉ có khoảng trắng: hiện "Nhập vai trò", nút "Lưu" bị khoá.
- "Bên": hai lựa chọn một-trong-hai (radio) "Nhà trai" và "Nhà gái", chọn sẵn bên đang lưu.
- Ba nút: "Lưu", "Huỷ", "Xoá khách". Nhấn Enter khi "Lưu" đang khoá thì không lưu.

### H3. Lưu
- Bấm "Lưu": trong lúc chờ máy chủ, hộp còn mở, ba ô và "Lưu", "Huỷ", "Xoá khách" bị khoá (tên nút giữ nguyên), danh sách và tổng chưa đổi. Bấm nhiều lần chỉ gửi một lần ghi. Escape, chạm lớp tối, chạm ngoài khung không đóng hộp. Back vẫn đóng hộp (luật điều hướng), lần ghi vẫn chạy tiếp; thành công thì danh sách cập nhật; lỗi thì theo H4c.
- Thành công: hộp đóng; dòng khách ghi vai trò mới và số người mới (dạng cũ `<vai trò> · <n> người`, `n` = 1 thì chỉ ghi vai trò), nằm đúng nhóm bên mới; mọi tổng cập nhật ngay; tên và trạng thái không đổi; tải lại trang vẫn đúng.
- Đang lọc "Nhà trai" mà đổi khách sang "Nhà gái" (hoặc ngược lại): bộ lọc giữ nguyên, dòng rời danh sách đang lọc.
- Lỗi (mọi trả lời không thành công, kể cả mất mạng) khi hộp đã bấm "Lưu" còn mở: hộp còn mở, hiện "Chưa lưu được. Anh chị thử lại giúp em nhé.", giữ giá trị đang gõ, danh sách và tổng không đổi; bấm "Lưu" lại được.
- Không đổi gì rồi bấm "Lưu" (số người, vai trò sau khi bỏ khoảng trắng hai đầu, và bên đều bằng giá trị đang lưu, kể cả đã sửa rồi sửa về như cũ): hộp đóng ngay, **không gửi lệnh ghi nào**.

### H4. Xoá
- Bấm "Xoá khách" trong hộp sửa mở hộp hỏi lại, ghi tên khách và số người **đang lưu** (`<n> người`, kể cả khi n = 1); chưa xoá gì. Hộp hỏi lại có hai nút "Xoá" và "Huỷ".
- "Huỷ": về hộp sửa, giá trị đang gõ còn nguyên, không gửi gì.
- "Xoá": trong lúc chờ máy chủ, hai nút bị khoá, dòng khách còn đó, bấm nhiều lần chỉ gửi một lần xoá; Escape, chạm lớp tối, chạm ngoài khung không đóng hộp. Thành công: cả hai hộp đóng, dòng biến mất, mọi tổng giảm đúng theo số người của dòng đó; tải lại trang khách không quay lại.
- Back lúc đang chờ xoá: đóng hộp hỏi lại, lệnh xoá đã gửi vẫn chạy; hộp sửa còn lại theo H4b. Back lần nữa: đóng hộp sửa, không đổi trang. Dù Back hay mở lại bao nhiêu lần, chỉ có đúng một lệnh xoá được gửi.
- Máy chủ trả 404 cho lần xoá (khách đã bị xoá ở nơi khác): coi như xoá thành công.
- Lỗi khác hoặc mất mạng khi hộp hỏi lại đã bấm "Xoá" còn mở: hộp hỏi lại còn mở, hiện "Chưa xoá được. Anh chị thử lại giúp em nhé.", dòng và tổng giữ nguyên.
- Xoá khách cuối cùng: tổng "0 người" và hiện "Chưa có khách mời..." như hiện có.
- Không có hoàn tác.

### H4b. Hộp sửa của khách đang có lần ghi chưa xong
Áp dụng cho hộp sửa còn lại sau khi Back đóng hộp hỏi lại, và hộp mở lại (bấm nút sửa) sau khi Back đóng hộp đang chờ, khi lần lưu hoặc xoá của **khách đó** chưa có trả lời.
- Ba ô, "Lưu" và "Xoá khách" bị khoá; "Huỷ", Escape, chạm lớp tối, chạm ngoài khung, Back vẫn đóng hộp.
- Hộp mở lại điền sẵn giá trị **đang lưu** (máy chủ đã nhận), không phải giá trị đang gửi.
- Lần ghi thành công: mọi hộp của khách đó đóng, danh sách cập nhật (dòng đổi hoặc biến mất).
- Hộp **còn lại** sau Back ở hộp hỏi lại giữ nguyên giá trị người dùng đang gõ, cả khi đang khoá và sau khi mở khoá.
- Lần ghi lỗi: hộp còn mở và mở khoá; hộp mở lại vẫn hiện giá trị đang lưu, hộp còn lại vẫn hiện giá trị đang gõ; trong hộp không có dòng báo lỗi nào. Lỗi được báo theo H4c.
- Hộp của khách khác không bị khoá, không bị đóng, không mất giá trị đang gõ.

### H4c. Lỗi về sau khi đã Back
Áp dụng khi hộp đã gửi lệnh ghi (hộp sửa với "Lưu", hộp hỏi lại với "Xoá") đã đóng vì Back trước khi máy chủ trả lời, rồi lần ghi lỗi (mọi trả lời không thành công, kể cả mất mạng; riêng xoá gặp 404 là thành công).
- Màn Khách mời hiện một dòng báo, ngoài mọi hộp, đúng chữ:
  - Sửa: "Chưa lưu được thay đổi cho khách <tên>. Vui lòng thử lại."
  - Xoá: "Chưa xoá được khách <tên>. Vui lòng thử lại."
- `<tên>` là tên đang hiện trên dòng của khách đó (đổi tên tại chỗ thì câu báo theo tên mới). Dữ liệu trên màn giữ như trước lần ghi.
- Mỗi lần ghi lỗi một dòng báo, mỗi dòng có một nút tên trợ năng "Đóng báo"; bấm thì chỉ dòng đó mất.
- Dòng báo không tự mất theo giờ. Nó mất khi bấm "Đóng báo" của nó, hoặc khi người dùng mở hộp sửa của bất kỳ khách nào (mất hết). Hộp đã mở sẵn từ trước lúc lỗi về không tính là mở: dòng báo vẫn hiện ra, nằm dưới lớp tối, và còn đó khi đóng hộp. Tải lại trang thì mất.
- Đổi tên, đổi trạng thái, thêm khách, đổi bộ lọc, chuyển tab không làm mất dòng báo; lỗi về lúc đang ở tab khác thì quay lại Khách mời vẫn thấy.
- Dòng báo nằm trong khung nhìn ở mọi vị trí cuộn, không bị header hay thanh tab che, và hiện hay đóng đều không làm danh sách nhảy.

### H5. Đóng hộp và kích thước màn hình
- Khi không chờ máy chủ: "Huỷ", Escape, chạm lớp tối, chạm ngoài khung app (màn rộng), Back đều đóng **đúng một hộp trên cùng** (hỏi lại trước, rồi hộp sửa), không đổi trang, không gửi gì. Đóng hộp sửa thì bỏ mọi giá trị chưa lưu.
- Sau khi đóng hết hộp, một lần Back rời màn Khách mời như khi chưa từng mở hộp.
- Ở 390 x 780 và ở 320 x 568, kể cả khi đang hiện cả hai dòng báo, thân hộp sửa cách mép trên khung nhìn ít nhất 24 px; dải đó là lớp tối và chạm vào đó đóng hộp.
- Hai hộp nằm trong khung app. Ở 320 x 568 mọi ô và nút với tới được (cuộn trong hộp nếu cần), không bị thanh tab che, không cuộn ngang.
- Khi hộp sửa hoặc hộp hỏi lại đang mở, lăn chuột hay vuốt (trên lớp tối hoặc giữa màn) không làm danh sách phía sau trôi. Mở hộp, đóng hộp bằng mọi cách, lưu xong, xoá xong đều không làm danh sách nhảy khỏi vị trí đang cuộn; đóng hết hộp thì lăn lại được.

### H6. Tải lại, Back, Forward
- Tải lại trang khi đang mở hộp: vẫn ở màn Khách mời, không hộp nào mở lại.
- Forward sau khi đã đóng hộp (bằng bất cứ cách nào): không mở lại hộp, không đổi trang.
- Sau mọi trường hợp trên, và sau khi lưu xong hay xoá xong, **một** lần Back rời màn Khách mời. Không lần nào trong số này gửi thêm lệnh ghi.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (chủ yếu `src/screens/Guests.jsx`) · Nhánh: `t-318-sua-xoa-khach` · Vùng (`area`): `planner/front/guests` (vùng mới, đúng cách đặt `planner/front/<màn>`).
- Bất biến đã đọc: `_shared/`, `planner/`, và vì thêm lớp phủ mới: `planner/front/layout` INV-003, 005, 009 và `planner/front/navigation` INV-002. Spec không mâu thuẫn bất biến nào. Các bất biến này **không chạy** trong gate của việc (không phải cấp cha của `guests`), nên hành vi tương ứng được đo bằng eval tầng 1 của chính việc: `E 5`, `E 7`, `E 8`.
- Lớp phủ và lịch sử theo cách app đang dùng cho sheet khác (`nav.js`, chạm ngoài khung).
- Không chạm: `tohong-back`, schema `guests.json`, auth, payment.
- Bậc lưới lọc đề xuất: **B** (bậc Chief of Staff đã đặt). Lưu ý cho Chief: xoá khách là xoá dữ liệu người dùng, không hoàn tác; lý do vẫn đề xuất B: do chính người dùng bấm, có hỏi lại, API xoá đã chạy sẵn trên production, code chỉ thêm giao diện.

## Tiêu chí chấp nhận và eval
Đặt `E = cd "${TOHONG_HQ:-/home/user/tohong-hq}" && node eval/T-318/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Sửa được số người, vai trò, bên; hộp điền sẵn; dòng và mọi tổng đúng; tải lại còn; lọc theo bên đúng; tên và trạng thái không đổi (H1-H3) | `E 1` |
| 2 | Giá trị không hợp lệ bị chặn kèm đúng câu báo, không gửi gì; vai trò chặn ở 40 ký tự khi gõ; không đổi gì thì không gửi lệnh ghi (H2, H3) | `E 2` |
| 3 | Xoá có hỏi lại (tên, số người); Huỷ không xoá; Xoá thì dòng mất, tổng giảm, tải lại không quay lại; xoá hết thì "Chưa có khách mời" (H4) | `E 3` |
| 4 | Lỗi và chờ máy chủ: không báo thành công giả, giữ giá trị, thử lại được, không gửi hai lần; 404 khi xoá = đã xoá; hộp mở lại hoặc còn lại lúc đang ghi thì khoá đúng; Back hai lần lúc xoá chỉ một lệnh xoá; lỗi về sau Back được báo đúng câu trên màn Khách mời; hộp còn lại giữ giá trị đang gõ (H3, H4, H4b, H4c) | `E 4` |
| 5 | Đóng hộp đúng một lớp mỗi lần, không đổi trang, không bước lịch sử chết; dải lớp tối 24 px ở 390x780 và 320x568; dùng được ở 320 px và trong khung ở 1280 px (H5) | `E 5` |
| 6 | Đổi tên, đổi trạng thái, thêm khách, lọc vẫn chạy; dòng vừa thêm sửa và xoá được ngay | `E 6` |
| 7 | Máy chủ thật lưu đúng sửa/xoá, Trang chủ đọc cùng tổng, người khác không xoá được (đã xanh trên main, giữ để chống lùi) | `cd "${TOHONG_HQ:-/home/user/tohong-hq}" && node eval/T-318/back_check.mjs --repo "${TOHONG_BACK_REPO:-/home/user/tohong-back}"` |
| 8 | Nền không trôi khi hộp mở, mở/đóng/lưu/xoá không nhảy vị trí cuộn, đóng xong lăn lại được (H5) | `E 7` |
| 9 | Tải lại, Back, Forward khi có hộp không mở lại hộp, không bước lịch sử chết, không gửi thêm lệnh ghi (H6) | `E 8` |

Eval front dùng máy chủ giả trong bộ nhớ theo đúng hợp đồng mà eval 7 kiểm trên back thật; offline, không dữ liệu thật.

## Bất biến đề xuất (tầng 2)
- INV-A (`planner/front/guests`): sau mọi thêm, sửa, xoá, đổi trạng thái thành công, "N người" ở đầu màn = tổng hai nhóm = tổng số người các dòng máy chủ đang lưu. Đo bằng `E 1`, `E 3`, `E 6`.
- INV-B (`planner/front/guests`): không có lần xoá khách nào được gửi khi người dùng chưa bấm "Xoá" ở hộp hỏi lại. Đo bằng `E 3`, `E 5`.
- INV-C (`planner/front/guests`): sửa hay xoá mà máy chủ không nhận thì màn hình không hiện như đã làm, và người dùng được báo: trong hộp đã gửi nếu hộp còn mở, không thì trên màn Khách mời bằng "Chưa lưu được thay đổi cho khách <tên>. Vui lòng thử lại." hoặc "Chưa xoá được khách <tên>. Vui lòng thử lại.". Đo bằng `E 4`. Phạm vi chỉ sửa trong hộp và xoá; đổi tên, đổi trạng thái hiện vẫn nuốt lỗi (xem Không làm).
- Mở rộng phạm vi (không thay eval tầng 1): thêm hộp sửa vào lib của `navigation/inv-002`, `layout/inv-003`, `inv-005`, `inv-009` (cần Chief of Staff, ghi ADR).

## Không làm
- Đổi back, đổi schema, thêm trường khách (số điện thoại, ghi chú, bàn).
- Hoàn tác xoá, xoá nhiều dòng cùng lúc, vuốt để xoá, xoá khách bằng chat AI.
- Danh sách vai trò cố định.
- Sửa việc đổi tên / đổi trạng thái / thêm khách đang nuốt lỗi máy chủ (lỗi có sẵn, nên tách việc riêng).
- Đổi "sức chứa" hay số khách trong hồ sơ khi sửa/xoá khách.
- Danh sách nháp khi chưa có hồ sơ cưới: không có yêu cầu riêng, không chấm.

## Lịch sử sửa
- v2 (T-318-D1): H5 "nền không trôi" và "24 px" trước không có eval chạy trong gate của việc, thêm `E 7`, đo 24 px ở hai cỡ trong `E 5`, thêm H6 + `E 8`. Chốt: chặn 40 ký tự khi gõ; không đổi gì thì không gửi; thêm H4b.

- v3 (T-318-D2): lỗi về sau Back trước đây có thể im lặng, thêm H4c với hai câu báo cố định; chốt hộp còn lại giữ giá trị đang gõ. `E 4` đo cả hai.

## Câu hỏi mở
không
