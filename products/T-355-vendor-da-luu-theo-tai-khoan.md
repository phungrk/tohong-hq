# Spec T-355: Vendor đã lưu đi theo tài khoản

## Ý định
Người đã đăng nhập thấy cùng một danh sách vendor đã lưu trên mọi máy và trình duyệt. Lời hứa "không mất vendor đã lưu" trong sheet Đăng ký thành sự thật.

## Bằng chứng
- Front main e91f36b: danh sách chỉ nằm ở localStorage của máy (`th_vendors_<hồ sơ>`, `src/screens/VendorCtx.jsx`). Đăng xuất là xoá.
- Back có `/api/couples/:id/shortlist` nhưng chỉ lưu mã vendor (không ghi chú, không dấu đã chốt), front chưa gọi.
- Ghi chú và "Đã chốt" chỉ ở máy. Khoản tiền của vendor đã chốt thì đã ở máy chủ (bảng ngân sách).
- Tài khoản đã có hồ sơ, khách lưu vendor rồi đăng nhập: app chỉ hiện hồ sơ đầu, vendor khách không hiện (T-354, "Phát hiện ngoài phạm vi" 1).
- Đầu sheet Đăng ký hứa "không mất ... các vendor đã lưu" (`src/ui/AuthSheet.jsx`).
- Bao nhiêu người dùng hai máy: không có số. GIẢ ĐỊNH là đáng kể vì cặp đôi có hai người và dùng cả điện thoại lẫn máy tính; tự tin ~60%.

## Giả thuyết
Nếu danh sách đi theo tài khoản thì đổi máy không còn lượt "mất vendor". Chỉ số bảo vệ: chốt, huỷ chốt, số ở Ngân sách không đổi; khách chưa đăng nhập không đổi gì.

## Hành vi (người dùng thấy gì)

### Từ dùng chung
- **Danh sách**: vendor đã lưu của hồ sơ app đang hiện, chia theo hạng mục.
- **Một vendor** = một cặp (hạng mục, vendor). Mỗi cặp xuất hiện tối đa một lần.
- **Thay đổi**: lưu, bỏ lưu, sửa ghi chú, chốt, huỷ chốt.
- **Tải lại**: mở app hoặc tải lại trang. Máy đang mở sẵn không cần tự cập nhật.

### H1. Cái gì đi theo tài khoản
- Với mỗi vendor: hạng mục, tên, chữ giá, ghi chú, dấu "Đã chốt". Máy khác hiện đúng như máy đã lưu.
- Vendor bị gỡ khỏi Tơ Hồng vẫn hiện, với "Không còn nhận đặt" như hiện nay.
- Ghi chú dài tới 2.000 ký tự phải đi theo đủ. Ô ghi chú không nhận quá 2.000 ký tự.
- Mạng tốt thì thay đổi lên tài khoản trong 10 giây, tính từ lúc bấm (ghi chú: từ lúc rời ô).
- Không đi theo: câu báo chốt lỗi (T-334), dấu lần bấm còn dở (T-336), thứ tự trong danh sách (không khoá).

### H2. Máy khác
- Đăng nhập cùng tài khoản, tải lại: thấy đúng danh sách, ghi chú, "Đã chốt". Số "Đã chốt vendor" khớp bảng ngân sách.
- Bỏ lưu ở máy A (vẫn hỏi lại như T-317) thì máy B tải lại không còn thấy.
- Máy B đang cầm bản cũ không làm vendor đã bỏ sống lại chỉ vì mở app, tải lại, hay đổi vendor khác.

### H3. Hai máy cùng sửa
Máy chủ áp **từng thay đổi** theo thứ tự nó nhận. Không máy nào ghi đè cả danh sách.
- A lưu X, B (chưa tải lại) lưu Y: cả hai còn.
- Hai thay đổi tới máy chủ cùng một lúc: cả hai đều được áp, không cái nào ghi đè mất cái kia.
- Cùng sửa ghi chú một vendor: bản máy chủ nhận sau thắng.
- Mỗi hạng mục có tối đa một "Đã chốt": lần chốt nhận sau thắng. Bảng ngân sách có đúng một khoản vendor, của vendor đó. Vendor chốt trước vẫn ở danh sách.
- Huỷ chốt X chỉ gỡ của X (như T-334).
- A đã bỏ X, sau đó B bấm chốt X: X trở lại, đã chốt. B sửa ghi chú X: bỏ qua, X không trở lại.
- A đã bỏ X, sau đó B bấm lưu X lại: X trở lại.

### H4. Đưa danh sách trên máy lên tài khoản
Áp khi app mở ở trạng thái đã đăng nhập, sau bước gộp dữ liệu khách (nếu có). Một luật cho cả hai nguồn: danh sách khách vừa lưu, và danh sách đã nằm trên máy từ trước bản này.
- Nguồn: danh sách trên máy của **những hồ sơ thuộc tài khoản** (`/api/me`), kể cả hồ sơ khách vừa gộp.
- Gồm cả danh sách chỉ nằm trong bộ nhớ trang (trình duyệt chặn lưu trữ, đăng nhập email theo T-354).
- Đích: hồ sơ app đang hiện. Nên tài khoản đã có hồ sơ cũng thấy vendor vừa lưu lúc làm khách.
- Danh sách của hồ sơ **không** thuộc tài khoản (người khác dùng chung máy) không bao giờ lên, không hiện.
- Mỗi danh sách trên máy đưa lên đúng một lần. Đăng nhập lại, tải lại không đưa lại.
- Gộp theo (hạng mục, vendor): không trùng, không mất.
- Vendor đã bị bỏ trên tài khoản thì lần đưa lên này không làm nó sống lại.
- Trùng vendor mà hai ghi chú khác nhau: giữ cả hai trong một ghi chú, của tài khoản trước, xuống dòng. Ghi chú ghép được phép dài hơn 2.000 ký tự.
- "Đã chốt" từ máy chỉ được nhận khi hạng mục của tài khoản chưa có vendor đã chốt **và** bảng ngân sách hồ sơ đích có khoản của đúng vendor đó. Không thì vendor được lưu, không chốt, kể cả trên chính máy đó.
- Lần đưa lên này không thêm, bớt hay sửa khoản nào trong bảng ngân sách.
- Gộp dữ liệu khách lỗi: chưa đưa danh sách khách lên; nó nằm yên trên máy cho lần gộp được sau. Cảnh báo và đăng xuất như hiện nay.

### H5. Mất mạng, máy chủ lỗi: không mất trong im lặng
Khi thay đổi (kể cả lần đưa lên ở H4) bị lỗi (mã không phải 2xx, mất mạng) hoặc chưa có trả lời sau 10 giây:
- Màn giữ đúng thay đổi đã bấm. Tải lại vẫn còn (trình duyệt không chặn lưu trữ).
- Có câu báo (`role="alert"`): "Chưa đưa được thay đổi vendor lên tài khoản. Thay đổi đang nằm trên máy này." Nút "Thử lại".
- Câu báo thấy được trên bốn màn tab khi trang ở đầu, và trên màn hạng mục. Không tự tắt, không ẩn được, còn sau tải lại.
- App tự gửi lại khi tải lại (được phép gửi lại sớm hơn); "Thử lại" gửi lại ngay. Gửi hết thì câu báo mất.
- Gửi lại là gửi đúng các thay đổi còn thiếu, theo thứ tự bấm, theo luật H3. Không gửi cả danh sách.

Khi đọc danh sách từ tài khoản bị lỗi (cùng định nghĩa):
- Có câu báo (`role="alert"`): "Chưa tải được vendor đã lưu từ tài khoản. Danh sách đang hiện có thể thiếu." Nút "Thử lại". Cùng chỗ như trên.
- Màn hiện bản trên máy (nếu có). Không xoá, không ghi đè gì trên tài khoản.
- "Thử lại" hoặc tải lại đọc được thì câu báo mất, danh sách đúng.

Bảng ngân sách không lưu được (chốt, huỷ chốt, bỏ vendor đang chốt): màn theo T-334, T-336, và tài khoản theo đúng kết quả màn đưa về.
- Kể cả khi kết quả chỉ biết ở lần mở lại (rời trang lúc đang chốt, T-336).
- Lần chốt không lưu được: máy khác không thấy vendor đó là "Đã chốt".
- Huỷ chốt hay bỏ không lưu được, vendor hiện lại là "Đã chốt": máy khác cũng thấy vendor đó, đã chốt.

### H6. Đăng xuất
- Bấm "Đăng xuất" khi còn thay đổi chưa lên: hộp xác nhận hiện ngay, có dòng "Còn thay đổi vendor chưa đưa lên tài khoản. Đăng xuất bây giờ sẽ mất thay đổi đó." App được thử gửi trong lúc hộp mở; gửi hết thì dòng này mất.
- Chữ chính của hộp đổi thành: "Danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá. Danh sách trong tài khoản và kế hoạch cưới vẫn còn, đăng nhập lại là thấy."
- Sau đăng xuất, máy không còn tên vendor, ghi chú, thay đổi chờ gửi nào của tài khoản (inv-004), dù bằng lý do nào.
- Đăng nhập lại: thấy lại danh sách. Đăng nhập tài khoản khác: không thấy gì của tài khoản trước, không gửi gì của nó.

### H7. Khách chưa đăng nhập
Không đổi: danh sách chỉ ở máy, không gửi lên máy chủ, không câu báo mới.

### H8. Ai đọc, ghi được
- Đọc: thành viên của hồ sơ. Ghi: thành viên có quyền sửa (như các dữ liệu khác của hồ sơ). Người khác, kể cả mã khách khác: bị từ chối, không lộ tên hay ghi chú.
- Ghi chú và danh sách không vào AI, analytics, log, trang admin.
- Thành viên được mời: **ngoài phạm vi**. Hôm nay lời mời chưa được nhận (`acceptInvitesForEmail` là khung rỗng) nên không ai vào được hồ sơ người khác. Khi làm tính năng mời phải quyết họ có thấy ghi chú không.

## Nối tiếp T-354 (câu phải đổi khi T-355 xong)
| Chỗ (spec T-354) | Câu của T-354 | Sau T-355 |
| --- | --- | --- |
| Dải khách chặn lưu trữ | "... để chuyển hồ sơ, ngân sách, khách mời vào tài khoản. Vendor đã lưu thì không giữ được qua lần tải lại." | "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để chuyển hồ sơ, ngân sách, khách mời, vendor đã lưu vào tài khoản." |
| Đầu sheet Đăng ký khi bị chặn | "... chuyển ngân sách và khách mời vào tài khoản. Vendor đã lưu không giữ được qua lần tải lại trang." | "Đăng ký bằng email ngay tại đây để chuyển ngân sách, khách mời và vendor đã lưu vào tài khoản." |
| Dải người đã đăng nhập bị chặn | "Trình duyệt đang chặn lưu trữ nên danh sách vendor đã lưu sẽ mất khi tải lại hoặc đóng trang." | Bỏ dải này. |
| "Vendor khách đã lưu ... sẽ mất khi tải lại" | còn đến khi tải lại | còn cả sau tải lại |

Khi trình duyệt bị chặn mà thay đổi vendor chưa lên được, câu báo ở H5 đổi vế sau: "Chưa đưa được thay đổi vendor lên tài khoản. Thay đổi sẽ mất khi tải lại hoặc đóng trang."

Bảng theo spec T-354 bản 3. Giữ nguyên: dòng Google/Facebook, cảnh báo gộp lỗi, dải "Đăng ký miễn phí", tiêu đề "Tạo tài khoản của bạn" (inv-009), trình duyệt thường.

**Eval T-354 thành lỗi thời khi T-355 merge:** `--only 6`, `--only 8`, và vế "cảnh báo cùng thấy với dải vendor" của `--only 4`. Bất biến T-354 đề xuất (`--only 1,2,4,8`) chỉ nên vào bể với `1`, `2`; xem "Bất biến đề xuất".

## Dữ liệu lưu thêm (vì sao bậc C)
- Máy chủ lưu thêm theo hồ sơ: vendor đã lưu (đủ để hiện lại), ghi chú riêng của cặp đôi, dấu đã chốt, và việc đã bỏ vendor (để bản cũ không sống lại).
- Phần thêm mới. Không đổi dạng `profile.yaml`, `budget.json` hay dữ liệu đang có.
- Nằm dưới `data/couples/<id>/` (planner/back inv-001; lệnh xoá dữ liệu T-282 xoá luôn).
- Không chạy script di trú trên kho thật. Dữ liệu cũ chỉ lên khi chính người dùng mở app (H4).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` và `phungrk/tohong-back`, nhánh `t-355-vendor-theo-tai-khoan`. Back merge và deploy trước front.
- Làm sau khi T-354 và front#120 đã merge.
- Đường đọc, ghi danh sách nằm dưới `/api/couples/:id/shortlist` (đã có, mở rộng). Eval dựa vào đó để giả lỗi đọc.
- Không đổi cấu hình Clerk, `/api/claim`, cách chọn, so sánh, xếp hạng vendor. Không thêm thư viện.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/vendor/` (kể cả inv-007, inv-009), `planner/back/`, `planner/profile/`, `planner/front/auth/` (inv-001..016), `planner/front/budget/` (inv-017, 020, 026, 028, 029). Không đề nghị đổi.
- Bậc lưới lọc: C (dữ liệu người dùng, dữ liệu lưu mới).

Ghi cho Engineering (bẫy đã gặp trên bản dựng thử):
- Chốt ở máy cầm bản cũ chỉ gỡ khoản của vendor nó biết, nên ngân sách có hai khoản vendor (H3).
- Máy chủ đọc rồi ghi cả tài liệu thì hai yêu cầu cùng lúc làm mất một (H3).
- Bỏ vendor đang chốt mà ghi ngân sách lỗi: màn đưa vendor trở lại, tài khoản cũng phải vậy (bản thử đầu làm inv-028 của `planner/front/budget` đỏ).
- Code Gate của vùng `planner/vendor` không chạy bất biến front. Trước khi bàn giao, chạy thêm `planner/front/auth/` và `planner/front/budget/` (nhất là 017, 026, 028).
- Claim thành công rồi mới đọc `/api/me`; danh sách khách nằm dưới mã hồ sơ khách, không phải hồ sơ đang hiện.
- Bộ nhớ đệm trên máy không được là nguồn "thêm" sau khi đã đưa lên, nếu không vendor đã bỏ sống lại.

## Tiêu chí chấp nhận và eval
Chạy từng cái, không song song. Lệnh: `node eval/T-355/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N`.
Thế giới đo: front thật (vite), clerk-js thật với máy chủ Clerk giả, **code back thật** với R2 giả. Hai máy = hai trình duyệt riêng cùng một máy chủ.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Máy A lưu, ghi chú, chốt; máy B cùng tài khoản thấy đúng tên, giá, ghi chú, "Đã chốt" (H1, H2) | `--only 1` |
| 2 | Khách lưu rồi đăng nhập: vào tài khoản mới và tài khoản đã có hồ sơ; không trùng, không mất; chốt của tài khoản giữ nguyên; danh sách hồ sơ lạ không lên (H4) | `--only 2` |
| 3 | Bỏ lưu đi theo; bản cũ không làm sống lại; hai máy cùng thêm, sửa ghi chú, chốt theo H3 | `--only 3` |
| 4 | Ghi lỗi (500, mất mạng, treo): giữ trên máy qua tải lại, câu báo, "Thử lại", tự gửi khi tải lại (H5) | `--only 4` |
| 5 | Đọc lỗi: câu báo, không coi là rỗng, không ghi đè (H5) | `--only 5` |
| 6 | Danh sách có sẵn trên máy trước bản này được đưa lên một lần; máy cũ thứ hai không làm sống lại vendor đã bỏ (H4) | `--only 6` |
| 7 | Đăng xuất: dòng cảnh báo khi còn chờ, máy sạch, đăng nhập lại thấy, tài khoản khác và mã khách khác không đọc được (H6, H8) | `--only 7` |
| 8 | Khách không đổi; trình duyệt chặn lưu trữ: vendor còn sau tải lại, câu chữ theo bảng nối tiếp T-354, câu báo lỗi đúng vế (H7) | `--only 8` |

## Bất biến đề xuất (tầng 2)
Chỉ vào bể sau khi merge (đang đỏ trên main).
- Người đã đăng nhập: thay đổi vendor đã lưu hoặc có trên tài khoản, hoặc người dùng thấy câu báo chưa lên. Đo bằng `--only 4`, `5`.
- Danh sách của hồ sơ không thuộc tài khoản không bao giờ lên tài khoản đó; người không thuộc hồ sơ không đọc, ghi được. Đo bằng `--only 2`, `7`.

## Không làm
- Chia sẻ danh sách cho thành viên khác; đổi cách chọn, so sánh, xếp hạng vendor.
- Tự cập nhật khi máy đang mở (không realtime).
- Đồng bộ cho khách chưa đăng nhập.
- Gộp ngân sách, hồ sơ khách vào hồ sơ cũ của tài khoản.
- Giữ thay đổi chờ gửi qua đăng xuất cưỡng bức (hết phiên, đăng xuất từ tab khác): inv-004 bắt xoá; câu báo H5 đã nói thay đổi mới nằm trên máy.
- Dựng lại lịch sử cho vendor đã bỏ trước bản này: máy cũ còn giữ thì lần đưa lên đầu tiên đưa nó trở lại.

## Câu hỏi mở
Đồng ý để máy chủ lưu thêm ghi chú riêng và dấu đã chốt của cặp đôi, và tự đưa danh sách đang nằm trên máy người dùng lên tài khoản khi họ mở app? Khuyến nghị: đồng ý cả hai; thiếu vế đầu thì máy khác mất ghi chú, thiếu vế sau thì người dùng hiện tại đổi máy vẫn không thấy gì.
