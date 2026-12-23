# Spec T-334: Báo lỗi khi "Chốt" vendor không lưu được

## Ý định
Capu (23/12, ADR-215): "Chốt vendor bị lỗi thì báo lỗi".

## Bằng chứng
Đối chiếu tohong-front main 81a0042 và PR #111 head 5790282 (T-331, chưa merge), back thật với R2 giả.
- Cả hai bản: máy chủ từ chối lần ghi "Chốt" thì không có câu báo, thẻ vẫn là đã chốt, ngân sách không có khoản đó.
- Đổi vendor A sang B bị lỗi: thẻ nói B đã chốt, máy chủ còn giữ khoản A.
- Huỷ A rồi chốt B, cả hai lỗi: như trên (eval/T-331/de-xuat-01).
- Bấm đúp "Chốt" B khi A đang chốt (khoản sửa tay 18tr), lần ghi B bị từ chối (đo 23/12):
  - main 81a0042: máy chủ còn khoản A 18tr; màn còn khoản nhưng không nói A đã chốt; không câu báo.
  - #111 5790282: **khoản A bị xoá** ở máy chủ và màn, không câu báo. Lỗi mới do #111, main không có.
  - #111, mọi lần ghi lỗi: khoản A còn, có câu báo; bấm "Thử lại" thì khoản A bị xoá.
- GIẢ ĐỊNH, tự tin ~70%: cặp đôi tin màn đã chốt nên không tự phát hiện. Không có số liệu người dùng.

## Giả thuyết
Nếu lỗi được báo rõ và màn trở về bản đã lưu thì không còn ca "màn nói đã chốt, ngân sách không có". Chỉ số bảo vệ: chốt thành công, huỷ chốt và số đang sửa không đổi.

## Hành vi (người dùng thấy gì)
Việc này thay câu "Không đổi cách báo lỗi khi 'Chốt' không lưu được" của T-317. Mọi luật khác của T-317 giữ nguyên.

Từ dùng chung:
- **Chốt** = nút "Chốt" trên thẻ vendor chưa chốt, hoặc "Chốt vendor" trong màn chi tiết. Gồm chốt mới, đổi vendor đang chốt, chốt lại.
- **Thao tác vendor** = chốt, huỷ chốt, hoặc bỏ vendor khỏi danh sách.
- **Lỗi** = máy chủ trả mã lỗi, hoặc đứt mạng trước khi máy chủ lưu; ở bước đọc hay bước ghi ngân sách.
- **Khoản vendor** = mục con sinh ra khi chốt vendor.

### H1. Trong lúc chờ
Giữ như sau T-317: thẻ được phép hiện là đã chốt ngay khi bấm. Việc này không đòi "Chốt" cập nhật ngay.

### H2. Lỗi: màn theo đúng những gì máy chủ đã nhận
Luật tính kết quả, dùng cho mọi chuỗi bấm trong một hạng mục:
- Lấy bản máy chủ lưu trước lần bấm đầu, áp lần lượt theo thứ tự bấm **chỉ những lần bấm ghi được**. Lần bấm ghi lỗi coi như chưa bấm.
- Chốt X ghi được: khoản X thay khoản vendor đang có, X là vendor đã chốt.
- Huỷ chốt hoặc bỏ X chỉ gỡ khoản và trạng thái chốt **của chính X**. Lúc đó bản đã lưu không có khoản X thì khoản và trạng thái chốt không đổi (bỏ: X vẫn ra khỏi danh sách).

Khi mọi lần ghi vendor của hạng mục đã có trả lời:
- Khoản vendor và trạng thái chốt trên màn đúng bằng kết quả đó: vendor có khoản là đã chốt; không có khoản nào thì không ai chốt.
- Vendor bấm chốt bị lỗi không còn là đã chốt ở bất cứ đâu (thẻ, chi tiết, đầu màn hạng mục, tab Ngân sách). Nó vẫn ở "Vendor đã lưu", trừ khi cặp đôi đã bỏ nó.
- Đổi A sang B bị lỗi: A vẫn đã chốt, khoản A giữ đúng số đang lưu (kể cả số đã sửa tay), không có khoản B.
- "Đã chốt vendor" và Mục con khớp máy chủ. Mục con khác còn nguyên. Tải lại trang vẫn vậy.
- Nhà hàng tiệc cưới theo cùng luật.

### H3. Câu báo
- Một khung báo, có dòng **"Chưa chốt được <tên vendor>"**, dòng **"Chưa lưu được dự toán"**, nút "Thử lại" và nút "Đóng". Thứ tự và xuống dòng tuỳ người làm.
- Lỗi ở nhiều hạng mục: chung một khung, mỗi vendor một dòng "Chưa chốt được <tên>".
- Khung có ở tab Ngân sách và màn hạng mục; rời rồi quay lại vẫn còn. Lỗi xảy ra khi đang ở màn khác thì thấy khi quay lại Ngân sách.
- Lúc khung xuất hiện hay đang hiện mà không có màn chi tiết hay hộp thoại nào che: các dòng "Chưa chốt được" nằm trọn trong phần đang nhìn thấy, ở mọi vị trí cuộn.
- Tên dài hiện đủ (xuống dòng), không cắt, không tràn ngang ở màn rộng 320px.
- Tải lại trang thì khung mất.
- Lần bấm cuối là huỷ chốt hoặc bỏ **vendor máy chủ đang lưu khoản** mà lỗi: khung như T-317, không có dòng "Chưa chốt được". Vendor mà máy chủ chưa lưu khoản: xem H5.

### H4. Thử lại, Đóng, làm tiếp
Theo đúng H4 của T-317, áp thêm cho "Chốt":
- Không tự thử lại. "Thử lại" làm lại mọi thao tác lỗi đang báo, theo thứ tự bấm. Thành công thì vendor thành đã chốt, khoản đúng, khung tắt. Lại lỗi thì theo H2, khung còn.
- "Đóng": tắt khung; không ghi gì; màn giữ bản đã lưu.
- Sau khi khung đã hiện, thao tác vendor mới cùng hạng mục (kể cả chốt lại hay bỏ chính vendor lỗi) bỏ thao tác lỗi của hạng mục đó: dòng của nó tắt, "Thử lại" không làm lại nó.
- Thao tác ở hạng mục khác vẫn lưu bình thường, không kéo theo thao tác lỗi; khung còn.
- Lưu thêm vendor, sửa ghi chú, sửa số mục con hay kéo thanh không tắt dòng "Chưa chốt được".
- Bỏ một vendor **khác, chưa chốt** cùng hạng mục, có chủ ý khác nhau theo thời điểm:
  - Câu báo **đã hiện**: cặp đôi đã thấy rồi mới làm tiếp, nên dòng "Chưa chốt được" tắt, không còn "Thử lại" cho nó (đúng T-317 H4).
  - Lần chốt **còn chờ** (chưa ai thấy lỗi): dòng đó vẫn hiện khi lỗi về (H5).

### H5. Nhiều lần bấm liền trong một hạng mục
Chỉ lần bấm cuối cùng trong số chốt, huỷ chốt, bỏ vendor đang chốt quyết có báo "Chưa chốt được" hay không; màn luôn theo H2.

**Cặp đôi tự rút lần chốt** (bấm đúp): huỷ chốt hoặc bỏ X khi lần chốt X còn chờ, rồi lần chốt X lỗi.
- Lần huỷ/bỏ đó không còn gì để ghi: không phải thao tác lỗi, dù máy chủ đang lỗi mọi thứ.
- Không có dòng "Chưa chốt được" cho X hay cho vendor bấm trước.
- Không có khung, không có "Thử lại", trừ khi trước đó còn một lần huỷ/bỏ vendor đang lưu khoản cũng lỗi (hàng cuối bảng).
- Vendor cũ A và số đã sửa tay giữ nguyên. Bỏ X: X vẫn ra khỏi danh sách.

| Bấm (A đang chốt, khoản sửa tay) | Kết quả ghi | Màn đã chốt | Câu báo |
| --- | --- | --- | --- |
| Huỷ A, chốt B | cả hai lỗi | A | Chưa chốt được B |
| Huỷ A, chốt B | huỷ được, chốt lỗi | không ai | Chưa chốt được B |
| Chốt B, chốt C | B lỗi, C được | C | không |
| Chốt B, chốt C | B được, C lỗi | B | Chưa chốt được C |
| Chốt B, chốt C | cả hai lỗi | A | chỉ Chưa chốt được C |
| Chốt B, huỷ B | chốt B lỗi | A, số cũ | không |
| Chốt B, huỷ B | mọi lần ghi lỗi | A, số cũ | không, không "Thử lại" |
| Chốt B, bỏ B | chốt B lỗi, hoặc mọi lần ghi lỗi | A, số cũ; B ra khỏi danh sách | không, không "Thử lại" |
| Chốt B, huỷ B | cả hai được | không ai (khoản A mất, như hiện nay) | không |
| Chốt B, chốt C, huỷ C | mọi lần ghi lỗi | A, số cũ | không |
| Huỷ A, chốt B, huỷ B | huỷ A được, chốt B lỗi | không ai | không |
| Huỷ A, chốt B, huỷ B | mọi lần ghi lỗi | A | khung T-317 (huỷ A lỗi), không "Chưa chốt được"; "Thử lại" huỷ A: không ai chốt |

- "Huỷ A, chốt B cả hai lỗi" rồi "Thử lại": làm lại lần cuối, B thành đã chốt, khoản A mất.
- Bỏ một vendor **khác, chưa chốt** khi lần chốt còn chờ: vendor đó vẫn bị bỏ, lần chốt lỗi vẫn được báo.

**Vì sao không báo khi bấm đúp** (quyết 23/12, sau defect T-334-D1):
- Lần bấm cuối (huỷ B) đã đúng ý: B không được chốt, không còn gì chưa lưu.
- Xoá khoản A (cách 1) làm mất im lặng số sửa tay, trái ADR-215 và tinh thần inv-005.
- Báo "Chưa chốt được B" (cách 3) thì "Thử lại" sẽ chốt B, ngược lần bấm cuối.
- Đánh đổi: lúc chờ màn có thể hiện "không ai chốt", sau đó A hiện lại mà không có câu báo.

### H6. Không mất số đang sửa
- Số cặp đôi đang gõ hoặc vừa gõ (trước, trong, sau lần chốt lỗi) không bị đè, không biến mất.
- Số đó lưu được thì được lưu, dù lần chốt lỗi; lần chốt lỗi không được lưu kèm.
- Số đó chưa lưu được: còn trên màn, khung không có "Đóng", "Thử lại" lưu cả số lẫn lần chốt (như T-317).

## Tải lại trang khi còn lần ghi chờ (de-xuat-02): để việc riêng
Không gộp, vì:
- Trang bị tải lại thì không còn phản hồi lỗi nào để báo; đây là ca mất lần ghi, không phải ca "Chốt bị lỗi".
- Sửa nó phải đối chiếu danh sách vendor trên máy với ngân sách lúc mở màn. Việc đó đụng cả dữ liệu đã lệch từ trước, cần quyết riêng bên nào thắng.
- Ca này vẫn đỏ sau T-334 (đã thử trên bản dựng thử).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-334-bao-loi-chot` · Vùng: `planner/front/budget`. Không sửa back.
- Làm trên main **sau khi #111 (T-331) merge**.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/` inv-001..002, `planner/front/budget/` inv-001..019. Spec không vi phạm bất biến nào:
  - inv-005, H6: khoản ghi xen và số đang sửa không mất.
  - inv-001, 017: khoản vendor là nguồn số; lỗi thì không có khoản mới nên không có số mới.
  - planner/front inv-002: "Thử lại" không ghi đè số khách vừa lưu.
- Không chạm: schema `budget.json`, API, auth, payment, dữ liệu đã lưu, thành phần được bảo vệ (AppChat.jsx, index.css).
- Bậc: B. Chỉ đổi phản hồi trên màn khi ghi lỗi; không đổi dữ liệu gửi đi khi thành công.

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-334/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (offline; in PASS/FAIL; cần `npm ci` ở hai repo).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Chốt mới lỗi (thẻ, chi tiết; từ chối ghi, đứt mạng, lỗi cả đọc): có khung đủ 2 dòng 2 nút; không nói đã chốt; đúng sau rời màn và tải lại (H2, H3) | `--only 1` |
| 2 | Đổi vendor lỗi (thẻ, chi tiết, nhà hàng): vendor cũ và số cũ giữ nguyên, không có khoản mới (H2) | `--only 2` |
| 3 | "Thử lại" (lỗi lại, rồi được), "Đóng", chốt lại, chốt vendor khác, bỏ vendor lỗi, hạng mục khác (H4) | `--only 3` |
| 4 | Khung thấy được khi đã cuộn xuống cuối (tab, hạng mục), ở 320px tên dài, và khi quay lại từ Trang chủ (H3) | `--only 4` |
| 5 | Số mục con đang sửa không mất và được lưu đúng, ba ca (H6) | `--only 5` |
| 6 | Chuỗi nhiều lần bấm theo bảng H5 (gồm bấm đúp huỷ/bỏ chính vendor đang chờ), "Thử lại" sau chuỗi, hai hạng mục cùng lỗi (H2, H3, H5) | `--only 6` |

Kết quả 23/12:
- main 81a0042 và #111 5790282: cả 6 đỏ, vì chưa có câu "Chưa chốt được" và màn vẫn nói đã chốt.
- Sau sửa vòng 2: eval 3 và 6 chạy lại, vẫn đỏ trên main và #111. Riêng các ca bấm đúp của eval 6: xanh trên bản vá thử tối thiểu của #111 (đã xoá).
- Bản dựng thử vòng 1 trên #111 (thư mục tạm, không commit): cả 6 xanh; T-317 check 1..5 vẫn xanh; de-xuat-01 xanh. Cùng bản đó bỏ ghim khung thì eval 4 đỏ.

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget), **thay INV-C của T-317** (ADR-215): sau khi các lần ghi vendor của một hạng mục đã có trả lời, trạng thái chốt, khoản vendor và "Đã chốt vendor" khớp máy chủ (trừ số sửa tay chưa lưu, vẫn trên màn). Lần bấm cuối của hạng mục còn việc phải ghi mà không được lưu thì có "Chưa lưu được dự toán" và "Thử lại"; là lần chốt thì có thêm "Chưa chốt được <tên>". Đo bằng check.cjs --only 1, 2, 6 và eval/T-317/check.cjs --only 5.

## Không làm
- Không đổi máy chủ. Không giới hạn thời gian cho lần ghi treo (việc riêng).
- Không xử lý ca máy chủ đã lưu nhưng mất câu trả lời, hay đọc ngân sách trả "chưa có" (404).
- Không xử lý tải lại hay đóng app khi còn lần ghi chờ; không đối chiếu dữ liệu đã lệch từ trước.
- Không đổi lỗi khi ghi từ chat. Không tự thử lại. Không sửa `Vendors.jsx` (không còn lối vào).

## Câu hỏi mở
không

## Lịch sử sửa
- 23/12, v2 (T-334-D1): H2 viết lại thành luật "chỉ áp lần bấm ghi được" (câu cũ có hai cách đọc); H3, H5 thêm ca bấm đúp; H4 nói rõ bỏ vendor khác trước/sau câu báo; eval 3, 6 thêm ca.
