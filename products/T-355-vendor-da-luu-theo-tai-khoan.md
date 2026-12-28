# Spec T-355: Vendor đã lưu đi theo tài khoản

## Ý định
Người đã đăng nhập thấy cùng một danh sách vendor đã lưu trên mọi máy và trình duyệt. Lời hứa "không mất vendor đã lưu" trong sheet Đăng ký thành sự thật.

## Sửa ở bản 3 (T-355-D2)
Luật hành vi (H1–H8) giữ nguyên chữ. Chỉ sửa bảng tiêu chí, eval và một bất biến đề xuất.
- G1: tiêu chí 6 đo hồ sơ khách đã gộp từ trước bản này.
- G2: tiêu chí 10 đo khoản người dùng tự thêm và khoản khác còn nguyên; câu tiêu chí viết lại theo H3.
- Tự rà thêm các câu đã hứa mà chưa đo: tiêu chí 13, 14, 15 mới; tiêu chí 1, 4, 5, 6, 7, 11 đo thêm.

## Sửa ở bản 2 (T-355-D1; ADR-240, ADR-241)
- B1: H4 tách luật cho hai nguồn. Danh sách khách vừa lưu trở lại dù tài khoản đã bỏ; danh sách cũ trên máy thì không.
- B2: H3 thêm luật "bỏ lưu thì khoản vendor cũng rời Ngân sách", kể cả máy bỏ chưa biết đã chốt.
- B3: H3 bỏ lưu xoá ghi chú; vendor sống lại không mang ghi chú cũ. "Huỷ chốt" gặp vendor đã bỏ thì bỏ qua.
- B4: eval chạy hai bản sao code back chung một kho.
- m1, m3: ghi chú không ra khỏi hồ sơ; trần 10.000 ký tự ở máy chủ; mở xem không cắt ghi chú dài (H8, H1).
- m2: nói rõ ca danh sách cũ mất "Đã chốt" (H4).
- m4: bảng nối tiếp đã đối chiếu với spec T-354 bản 3.
- ADR-240: bất biến `planner/front/auth`, `planner/front/budget` vào danh sách eval.
- ADR-241: Capu đồng ý lưu ghi chú, dấu đã chốt, dấu đã bỏ và tự đưa danh sách trên máy lên.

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
- Ghi chú dài tới 2.000 ký tự phải đi theo đủ. Ô ghi chú không cho gõ thêm quá 2.000 ký tự.
- Ghi chú đã dài hơn 2.000 (ghép ở H4, hoặc ghi từ trước) hiện đủ. Chỉ mở ô rồi đóng không đổi, không cắt nó.
- Máy chủ giữ tối đa **10.000 ký tự** cho ghi chú một vendor, dù lời ghi từ đâu tới. Dài hơn thì giữ 10.000 ký tự đầu, hoặc từ chối lời ghi từ máy. Ghi chú có sẵn trên máy đưa lên (H4) mà dài hơn thì tài khoản giữ 10.000 ký tự đầu.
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
**Bỏ lưu thắng cả dấu "Đã chốt" mà máy bỏ chưa biết.**
- B chốt X. A (chưa tải lại, thấy X chưa chốt) bỏ X: X rời danh sách ở mọi máy, và khoản vendor của X rời bảng ngân sách. Tab Ngân sách không còn tính X vào "Đã chốt vendor".
- Lần bỏ chờ gửi vì mất mạng, tới sau lần chốt của máy kia: cũng vậy.
- Chỉ khoản của X bị gỡ. Khoản của vendor khác, khoản người dùng tự thêm không đổi.
- Máy A không được hỏi thêm ngoài hộp xác nhận bỏ lưu đang có.

**Năm thay đổi gặp một vendor X đã bị bỏ** (máy bản cũ còn thấy X):

| Máy bản cũ làm | Kết quả |
| --- | --- |
| Bấm lưu X | X trở lại, chưa chốt |
| Bấm chốt X | X trở lại, đã chốt, ngân sách có khoản của X |
| Bấm huỷ chốt X | Bỏ qua: X không trở lại, không có khoản |
| Sửa ghi chú X | Bỏ qua: X không trở lại |
| Bỏ lưu X | Không đổi gì |

**Ghi chú đi theo việc bỏ.**
- Bỏ lưu X là xoá luôn ghi chú của X. Máy chủ không giữ ghi chú của vendor đã bỏ.
- X trở lại (lưu, hoặc chốt từ máy bản cũ) thì ghi chú rỗng, ở mọi máy sau tải lại, kể cả máy còn giữ ghi chú cũ.
- Ngoại lệ duy nhất: X trở lại từ danh sách khách (H4) thì mang ghi chú khách vừa viết.

### H4. Đưa danh sách trên máy lên tài khoản
Áp khi app mở ở trạng thái đã đăng nhập, sau bước gộp dữ liệu khách (nếu có). Đích là hồ sơ app đang hiện.

**Hai nguồn, hai luật.**

| Nguồn | Là danh sách nào | Vendor tài khoản đã bỏ trước đó |
| --- | --- | --- |
| **Danh sách khách** | Danh sách của hồ sơ mà app **bản này** đã hiện ở trạng thái khách trên máy này, chưa đưa lên lần nào. Vendor trong đó lưu lúc nào cũng được | **Trở lại.** Khách lưu là ý muốn mới |
| **Danh sách cũ** | Mọi danh sách khác trên máy của hồ sơ thuộc tài khoản (`/api/me`). Gồm cả hồ sơ khách đã gộp từ trước bản này | **Không trở lại** |

Chung cho cả hai:
- Chỉ đưa lên danh sách của hồ sơ thuộc tài khoản. Danh sách của hồ sơ khác (người khác dùng chung máy) không bao giờ lên, không hiện.
- Gồm cả danh sách chỉ nằm trong bộ nhớ trang (trình duyệt chặn lưu trữ, đăng nhập email theo T-354).
- Tài khoản đã có hồ sơ cũng thấy vendor vừa lưu lúc làm khách.
- Mỗi danh sách đưa lên đúng một lần. Đăng nhập lại, tải lại không đưa lại.
- Gộp theo (hạng mục, vendor): không trùng, không mất.
- Trùng vendor đang có ở tài khoản mà hai ghi chú khác nhau: giữ cả hai trong một ghi chú, của tài khoản trước, xuống dòng.
- Vendor trở lại từ danh sách khách mang ghi chú khách, không mang ghi chú đã bỏ.
- "Đã chốt" từ máy chỉ được nhận khi hạng mục của tài khoản chưa có vendor đã chốt **và** bảng ngân sách hồ sơ đích có khoản của đúng vendor đó. Không thì vendor được lưu, không chốt, kể cả trên chính máy đó.
- Vì luật trên, một vendor cũ còn "Đã chốt" mà khoản của nó đã bị bấm "Bỏ" ở Ngân sách (INV-017 cho phép) sẽ mất dấu "Đã chốt". Vendor và ghi chú vẫn còn.
- Lần đưa lên này không thêm, bớt hay sửa khoản nào trong bảng ngân sách.

Gộp dữ liệu khách lỗi:
- Chưa đưa danh sách khách lên; nó nằm yên trên máy cho lần gộp được sau. Gộp được sau thì vẫn là danh sách khách.
- Danh sách khách chưa lên tính là "thay đổi chưa lên" ở H6: hộp đăng xuất phải nói trước khi xoá.
- Cảnh báo gộp lỗi giữ như hiện nay.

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
- Bấm "Đăng xuất" khi còn thay đổi chưa lên (kể cả danh sách khách chưa đưa được, H4): hộp xác nhận hiện ngay, có dòng "Còn thay đổi vendor chưa đưa lên tài khoản. Đăng xuất bây giờ sẽ mất thay đổi đó." App được thử gửi trong lúc hộp mở; gửi hết thì dòng này mất.
- Chữ chính của hộp đổi thành: "Danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá. Danh sách trong tài khoản và kế hoạch cưới vẫn còn, đăng nhập lại là thấy."
- Sau đăng xuất, máy không còn tên vendor, ghi chú, thay đổi chờ gửi nào của tài khoản (inv-004), dù bằng lý do nào.
- Đăng nhập lại: thấy lại danh sách. Đăng nhập tài khoản khác: không thấy gì của tài khoản trước, không gửi gì của nó.

### H7. Khách chưa đăng nhập
Không đổi: danh sách chỉ ở máy, không gửi lên máy chủ, không câu báo mới.

### H8. Ai đọc, ghi được
- Đọc: thành viên của hồ sơ. Ghi: thành viên có quyền sửa (như các dữ liệu khác của hồ sơ). Người khác, kể cả mã khách khác: bị từ chối, không lộ tên hay ghi chú.
- Ghi chú không đi đâu ngoài: kho dữ liệu của hồ sơ, và máy của thành viên. Không vào AI, analytics, log, console, trang admin.
- Việc lưu danh sách theo tài khoản cũng không được thêm tên vendor đã lưu (chưa chốt) vào các chỗ đó. Khoản vendor đã chốt trong ngân sách giữ như hiện nay.
- Thành viên được mời: **ngoài phạm vi**. Hôm nay lời mời chưa được nhận (`acceptInvitesForEmail` là khung rỗng) nên không ai vào được hồ sơ người khác. Khi làm tính năng mời phải quyết họ có thấy ghi chú không.

## Nối tiếp T-354 (câu phải đổi khi T-355 xong)
| Chỗ (spec T-354) | Câu của T-354 | Sau T-355 |
| --- | --- | --- |
| Dải khách chặn lưu trữ | "... để chuyển hồ sơ, ngân sách, khách mời vào tài khoản. Vendor đã lưu thì không giữ được qua lần tải lại." | "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để chuyển hồ sơ, ngân sách, khách mời, vendor đã lưu vào tài khoản." |
| Đầu sheet Đăng ký khi bị chặn | "... chuyển ngân sách và khách mời vào tài khoản. Vendor đã lưu không giữ được qua lần tải lại trang." | "Đăng ký bằng email ngay tại đây để chuyển ngân sách, khách mời và vendor đã lưu vào tài khoản." Tiêu đề giữ nguyên "Tạo tài khoản của bạn" |
| Dải người đã đăng nhập bị chặn | "Trình duyệt đang chặn lưu trữ nên danh sách vendor đã lưu sẽ mất khi tải lại hoặc đóng trang." | Bỏ dải này. |
| "Vendor khách đã lưu ... sẽ mất khi tải lại" | còn đến khi tải lại | còn cả sau tải lại |

Khi trình duyệt bị chặn mà thay đổi vendor chưa lên được, câu báo ở H5 đổi vế sau: "Chưa đưa được thay đổi vendor lên tài khoản. Thay đổi sẽ mất khi tải lại hoặc đóng trang."

Đã đối chiếu câu chữ với spec T-354 bản 3 ngày 28/12 (lúc đó T-354 đang ở Spec Gate). Nếu T-354 đổi chữ sau đó thì bảng này đổi theo. Giữ nguyên: dòng Google/Facebook, cảnh báo gộp lỗi, dải "Đăng ký miễn phí", tiêu đề "Tạo tài khoản của bạn" (inv-009), trình duyệt thường.

**Eval T-354 thành lỗi thời khi T-355 merge:** `--only 6`, `--only 8`, và vế "cảnh báo cùng thấy với dải vendor" của `--only 4`. Bất biến T-354 đề xuất (`--only 1,2,4,8`) chỉ nên vào bể với `1`, `2`; xem "Bất biến đề xuất".

## Dữ liệu lưu thêm (vì sao bậc C)
- Máy chủ lưu thêm theo hồ sơ: vendor đã lưu (đủ để hiện lại), ghi chú riêng của cặp đôi, dấu đã chốt, và việc đã bỏ vendor (để bản cũ không sống lại).
- Đã được Capu đồng ý (ADR-241).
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
- Bất biến `planner/front/auth/` và `planner/front/budget/` nằm trong danh sách eval (ADR-240). Đỏ ở đó là bất biến đỏ (spec rework), không phải code rework.
- Ô ghi chú lưu lúc rời ô: cắt về 2.000 ở bước đó thì mở xem một ghi chú ghép cũng làm mất phần sau.
- Máy bản cũ không biết X đã chốt thì hôm nay không ghi gì vào ngân sách khi bỏ X (H3).
- Bỏ vendor đang chốt: chỉ báo tài khoản sau khi biết ngân sách đã ghi được. Báo sớm rồi hoàn lại thì mất ghi chú.
- Production chạy nhiều isolate: khoá bằng biến trong bộ nhớ không giữ được hai lần ghi cùng lúc (eval 3).
- Claim thành công rồi mới đọc `/api/me`; danh sách khách nằm dưới mã hồ sơ khách, không phải hồ sơ đang hiện.
- Bộ nhớ đệm trên máy không được là nguồn "thêm" sau khi đã đưa lên, nếu không vendor đã bỏ sống lại.

## Tiêu chí chấp nhận và eval
Chạy từng cái, không song song. Lệnh: `node eval/T-355/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N`.
Thế giới đo: front thật (vite), clerk-js thật với máy chủ Clerk giả, **code back thật** với R2 giả. Hai máy = hai trình duyệt riêng; back chạy hai bản sao code chung một kho, mỗi máy gọi một bản.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Máy A lưu, ghi chú, chốt; máy B cùng tài khoản thấy đúng tên, giá, ghi chú, "Đã chốt" (H1, H2) | `--only 1` |
| 2 | Khách lưu rồi đăng nhập: vào tài khoản mới và tài khoản đã có hồ sơ; không trùng, không mất; chốt của tài khoản giữ nguyên; danh sách hồ sơ lạ không lên (H4) | `--only 2` |
| 3 | Bỏ lưu đi theo; bản cũ không làm sống lại; hai máy cùng thêm, sửa ghi chú, chốt theo H3 | `--only 3` |
| 4 | Ghi lỗi (500, mất mạng, treo): giữ trên máy qua tải lại, câu báo không ẩn được, "Thử lại", tự gửi khi tải lại (H5) | `--only 4` |
| 5 | Đọc lỗi (500, mất mạng, treo): câu báo, không coi là rỗng, không ghi đè (H5) | `--only 5` |
| 6 | Danh sách có sẵn trên máy trước bản này (kể cả của hồ sơ khách đã gộp từ trước) được đưa lên một lần, không làm sống lại vendor đã bỏ, không đổi bảng ngân sách; đưa lên bị lỗi thì có câu báo, hộp đăng xuất nói, gửi lại được (H4, H5) | `--only 6` |
| 7 | Đăng xuất: hộp hiện ngay kèm dòng cảnh báo khi còn chờ, máy sạch, đăng nhập lại thấy, tài khoản khác và mã khách khác không đọc được (H6, H8) | `--only 7` |
| 8 | Khách không đổi; trình duyệt chặn lưu trữ: vendor còn sau tải lại, câu chữ theo bảng nối tiếp T-354, câu báo lỗi đúng vế (H7) | `--only 8` |
| 9 | Khách lưu lại vendor tài khoản đã bỏ: trở lại, ghi chú khách; cả khi gộp lỗi rồi gộp được sau; hộp đăng xuất nói khi chưa lên (H4) | `--only 9` |
| 10 | Máy bản cũ bỏ vendor vừa được chốt (ngay, hoặc gửi chậm): danh sách và tab Ngân sách cùng bỏ; mọi khoản khác (tự thêm, của vendor khác, ở mọi hạng mục) còn nguyên (H3) | `--only 10` |
| 11 | Vendor sống lại không mang ghi chú đã bỏ, lưu lại thì chưa chốt; "Huỷ chốt" và "Bỏ lưu" gặp vendor đã bỏ không đổi gì (H3) | `--only 11` |
| 12 | Ghi chú không vào AI, log, admin, analytics; trần 10.000 ở máy chủ; mở xem không cắt ghi chú dài (H1, H8) | `--only 12` |
| 13 | Gửi lại sau lỗi chỉ gửi thay đổi còn thiếu: việc máy kia làm trong lúc đó (bỏ vendor, sửa ghi chú) không bị ghi đè (H5) | `--only 13` |
| 14 | Chỉ bảng ngân sách lỗi (huỷ chốt, chốt, bỏ vendor đang chốt): máy khác thấy đúng như màn đã đưa về (H5) | `--only 14` |
| 15 | Danh sách khách lưu từ trước bản này, và danh sách khách đưa lên bị lỗi rồi gửi lại: vẫn theo luật danh sách khách (H4) | `--only 15` |

### Bất biến front chạy như eval của việc này (ADR-240)
Mỗi file trong `eval/invariants/planner/front/auth/` và `eval/invariants/planner/front/budget/` là một dòng eval trên board, chạy bằng đúng lệnh gate dùng (`bash <file>`). Đạt khi thoát 0. Đỏ thì phân loại `--kind spec`.

## Bất biến đề xuất (tầng 2)
Chỉ vào bể sau khi merge (đang đỏ trên main).
- Người đã đăng nhập: thay đổi vendor đã lưu hoặc có trên tài khoản, hoặc người dùng thấy câu báo chưa lên. Đo bằng `--only 4`, `5`.
- Danh sách của hồ sơ không thuộc tài khoản không bao giờ lên tài khoản đó; người không thuộc hồ sơ không đọc, ghi được; ghi chú riêng không vào AI, log, admin. Đo bằng `--only 2`, `7`, `12`.
- Khi mọi thay đổi đã lên, vendor đã bị bỏ lưu không còn khoản trong bảng ngân sách và không còn ghi chú ở máy chủ; mọi khoản khác của bảng ngân sách không đổi. Đo bằng `--only 10`, `11`.

## Không làm
- Chia sẻ danh sách cho thành viên khác; đổi cách chọn, so sánh, xếp hạng vendor.
- Tự cập nhật khi máy đang mở (không realtime).
- Đồng bộ cho khách chưa đăng nhập.
- Gộp ngân sách, hồ sơ khách vào hồ sơ cũ của tài khoản.
- Bảng ngân sách đang mở sẵn ở máy khác (chưa tải lại) mà người dùng sửa và lưu: giữ cách ghi ngân sách hiện nay.
- Giữ thay đổi chờ gửi qua đăng xuất cưỡng bức (hết phiên, đăng xuất từ tab khác): inv-004 bắt xoá; câu báo H5 đã nói thay đổi mới nằm trên máy.
- Dựng lại lịch sử cho vendor đã bỏ trước bản này: máy cũ còn giữ thì lần đưa lên đầu tiên đưa nó trở lại.

## Câu hỏi mở
không
