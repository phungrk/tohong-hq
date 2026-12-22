# Spec T-312: Vendor vượt dự toán không được gọi là "phù hợp"; giá đoán ghi "(ước tính)"

## Ý định
UAT lần 3 (TC-VEN-04, TC-VEN-15): không đưa con số như chắc chắn khi không có nguồn; không vendor nào vừa dự toán thì nói rõ, không gợi ý như thể phù hợp. Nguồn: `board/T-312.md`.

## Hai phần, giao khác nhau
| Phần | Gồm | Khi nào làm |
| --- | --- | --- |
| **P** (VEN-15) | điều 2, điều 3, tiêu chí 4–5, eval `--only 4..5` | **Giao Engineering ngay**, không chờ Capu |
| **E** (VEN-04) | điều 1, tiêu chí 1–3, eval `--only 1..3` | **Chờ Capu trả lời "có"** (đảo một phần ADR-099). Chưa trả lời thì không làm; im lặng không tính là đồng ý |

Khi mới giao P, eval 1–3 còn đỏ là đúng. Chief of Staff quyết cách ghi E vào sổ (chờ chung việc này hay tách việc).

**Nếu Capu nói "không"**, bỏ đúng các mục sau:
- điều 1 (kể cả hậu tố "(ước tính)" trong câu của điều 3);
- tiêu chí 1, 2, 3;
- ba eval `--only 1`, `--only 2`, `--only 3` gỡ khỏi trường `eval` của board;
- bất biến đề xuất thứ nhất;
- VEN-04 ghi là **không sửa theo quyết định của Capu**;
- giả thuyết E và chỉ số của nó;
- việc không còn chạm vùng `planner/front/budget`.

Điều 2–3, tiêu chí 4–5, eval 4–5, bất biến đề xuất thứ hai giữ nguyên. Đã kiểm: bản mẫu không có "(ước tính)" vẫn xanh eval 4–5.

## Bằng chứng
Đo trên front main `1f55f37` + code thật back main `4db308a`, pool vendor thật (UAT chạy front `720aef9`; hai hiện tượng vẫn tái hiện trên main).
- **VEN-04 tái hiện.** Trong 50 vendor chụp ảnh TP.HCM đã xác minh của pool, 25 có cùng khoảng mẫu `estimate_category` 5–16,2tr. Danh sách chat, thẻ chọn, bảng so sánh, đầu thẻ chi tiết, "Vendor đã lưu" và sheet đều ghi "5tr–16,2tr" trơn. Chỗ duy nhất báo là đoán: dòng phép so ở chi tiết ("Giá ước tính: …").
- Khoảng mẫu chung còn ở hạng mục khác: trang điểm 224/233 (1,5–5tr), thiệp 62/64, ăn hỏi 50/58, xe hoa 21/22 (3–8tr).
- **VEN-15 tái hiện.** Dự toán xe hoa 1tr: danh sách ghi 45% / 25% kèm chữ "Phù hợp", "PHÙ HỢP NHẤT", "đây là 5 lựa chọn sát nhu cầu nhất", giá 3tr–8tr. Vendor rẻ nhất toàn hạng mục từ 3tr. Điểm Ngân sách là 0% nhưng nhãn chữ chỉ suy từ tổng điểm (dưới 80 là "Phù hợp").
- Lệnh tái hiện: các eval dưới đây, đỏ trên main.

## Giả thuyết
- **P:** nếu cặp đôi thấy "Vượt dự toán" thay cho "Phù hợp", họ không tưởng vendor quá tầm là gợi ý hợp. Chỉ số bảo vệ: số lượt chốt vendor/ngày không giảm.
- **E:** nếu giá đoán kèm "(ước tính)", cặp đôi không lấy nó làm giá thật. Chỉ số bảo vệ: số `vendor_viewed`/ngày không giảm.

Tự tin ~60% cho cả hai (chỉ có UAT, chưa có dữ liệu người dùng thật).

## Hành vi (người dùng thấy gì)

### Điều 1 · (phần E, chờ Capu) Giá đoán luôn kèm "(ước tính)"
**Giá đoán** = giá back đánh dấu `price_basis` là `estimate_category` hoặc `estimate_default`. Mọi loại khác (`legacy_marry`, `verified`/`source_verified`, `admin`, `admin_verified`, không có `price_basis`) không là giá đoán.

Chữ giá của vendor giá đoán = chữ giá `G(v)` của T-301, rồi một dấu cách và `(ước tính)`: "5tr–16,2tr (ước tính)", "3,2tr–7,3tr/bàn (ước tính)", "Đến 7tr (ước tính)", "Từ 3tr (ước tính)". **"Chưa có giá" không bao giờ kèm chữ này.** Vendor không phải giá đoán: chữ giá y như hiện nay, không có chữ "ước tính".

Áp ở mọi chỗ in giá riêng của một vendor:
1. hàng trong danh sách vendor ở chat;
2. đầu thẻ chi tiết;
3. hàng trong thẻ chọn so sánh;
4. ô "Giá" của bảng so sánh;
5. câu "Nếu ưu tiên tiết kiệm, X (…)" (theo vendor X);
6. hàng "Vendor đã lưu" ở Ngân sách;
7. dòng giá đầu sheet vendor đã lưu;
8. câu "Giá hiện tại trên Tơ Hồng: …" trong sheet: thêm " (ước tính)" khi **giá hiện tại** là giá đoán. Phần "Bạn đã lưu lúc Xtr" giữ nguyên.

Ở (6), (7): chữ "(ước tính)" đi theo loại giá lúc lưu. Vendor lưu **từ trước** thay đổi này (bản ghi không có loại giá) thì theo loại giá hiện tại do back trả; back không trả được thì không thêm chữ.

9. câu "Giá thấp nhất hiện có từ {m}tr" của điều 3: thêm " (ước tính)" sau "{m}tr" khi **mọi** vendor có đầu thấp bằng `m` đều là giá đoán. Vế "tăng dự toán … ít nhất {m}tr" không thêm.

Không thêm tên nguồn, ngày, icon hay nhãn nào khác. Số tiền trong ngân sách (khoản vendor, "Còn dư", "Đã chốt") không đổi và không kèm chữ này.

### Điều 2 · (phần P) Vendor "vượt dự toán"
`B` (dự toán hạng mục) và số bàn của một bề mặt lấy từ **cùng phản hồi của back mà điểm của bề mặt đó dùng**:
- danh sách: phản hồi đã tạo ra danh sách đó (đúng số ở "Theo dự toán Xtr"); danh sách đã in không đổi về sau;
- thẻ chi tiết, thẻ chọn so sánh, bảng so sánh: phản hồi mới theo số đã lưu lúc mở (T-179 H4), không phải hàng đã bấm, không phải số của danh sách cũ. Trước khi phản hồi về thì không hiện "Vượt dự toán" cũng không hiện điểm (inv-010).

Một vendor **vượt** khi `B > 0` và **đầu thấp** của giá lớn hơn hẳn `B` (bằng `B` là chưa vượt). Nhà hàng giá theo bàn: đầu thấp nhân số bàn (`ceil(số khách / 10)`). **Không** coi là vượt khi: không có đầu thấp (chưa có giá, hoặc chỉ "Đến Ytr", kể cả `Y > B`); phản hồi không cho biết `B`; nhà hàng theo bàn mà chưa có số khách.

Với vendor vượt:
- danh sách, thẻ chọn so sánh, bảng so sánh (đầu cột và dòng "Phù hợp"): chữ **"Vượt dự toán"** thay cho điểm % và nhãn "Phù hợp / Khá phù hợp / Rất phù hợp";
- dải "PHÙ HỢP NHẤT" không bao giờ ở hàng vượt: nó chuyển sang **nơi không vượt đầu tiên theo thứ tự đang xếp**; nơi đang hiện nào cũng vượt thì không có dải;
- ô "Vượt dự toán" trong dòng "Phù hợp" không mang dấu/màu của ô cao nhất, kể cả khi điểm của nó bằng hoặc hơn cột khác; dấu đó xét trong các vendor không vượt;
- thẻ chi tiết: tiêu đề khối phân tích là "Phân tích AI · Vượt dự toán" (không "N% phù hợp"), không hiện câu nhận xét dưới các thanh điểm; các thanh điểm và dòng phép so giữ nguyên;
- khối "Tơ Hồng tư vấn" của bảng so sánh chỉ xếp hạng vendor không vượt; không còn vendor nào không vượt thì không có khối đó, và bảng không có dòng "Phù hợp".

Vendor không vượt: giữ nguyên điểm % và nhãn như hiện nay. Thứ tự danh sách và điểm số không đổi.

### Điều 3 · (phần P) Không vendor nào vừa dự toán
Khi hạng mục có ít nhất một vendor và **mọi** vendor của hạng mục đều vượt (xét toàn bộ vendor mà back có thể trả cho cặp đôi, **kể cả những nơi chưa hiện trên danh sách**), thẻ danh sách hiện hai câu, với `m` = đầu thấp nhỏ nhất (nhà hàng: nhân số bàn), số viết theo khuôn chung ("1", "1,2"):

> Chưa tìm thấy vendor phù hợp với dự toán {B}tr cho hạng mục này.
> Giá thấp nhất hiện có từ {m}tr. Bạn thử tăng dự toán hạng mục lên ít nhất {m}tr.

(Phần E thêm "(ước tính)" vào câu này theo điều 1.9; phần P viết đúng như trên.)

Ở trạng thái này:
- các vendor vẫn được liệt kê bên dưới để tham khảo (mỗi hàng theo điều 2), nút xem thêm vẫn dùng được;
- ngoài câu thứ nhất, thẻ danh sách không có chữ "phù hợp" nào (kể cả tiêu đề thẻ);
- không hiện đoạn tóm tắt dưới danh sách ("… lựa chọn sát nhu cầu nhất …").

Còn ít nhất một vendor không vượt thì không hiện hai câu trên, dù các hàng đang thấy đều vượt.

Danh sách đã in trước đó giữ nguyên nội dung (như hiện nay); trạng thái tính theo dự toán của lần in đó.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` và `phungrk/tohong-back`. Back chỉ cần cho phép front biết điều kiện của điều 3 trên **toàn bộ** hạng mục (danh sách chỉ tải 5 nơi); tên trường do Engineering chọn.
- Vùng: `planner/vendor/matching`; chỉ phần E chạm thêm `planner/front/budget` (điều 1.6–1.8). Back chỉ cần cho phần P (điều 3); phần E chỉ cần back cho biết loại giá thấp nhất ở điều 1.9.
- Không đổi: pool, giá, điểm, thứ tự, lọc, `price_label`/`price_basis`, admin, `budget.json`, số tiền chốt (ADR-200), số lần gọi LLM.
- Không chạm payment, auth, schema, dữ liệu người dùng. Bậc **B**.
- Bất biến đã đọc: `_shared/`; `planner/`; `planner/vendor/`; `planner/vendor/matching/`; `planner/front/budget`. **Không sửa khẳng định của bất biến nào.** Theo ADR-207, chỉ **dữ liệu** thế giới thử `eval/T-171/_lib.cjs` đổi: Alpha Hall thành 1,9–3,9tr/bàn (đầu thấp × 20 bàn = 38tr ≤ 40tr, không vượt; điểm và phép so vẫn theo đầu cao), để inv-006/inv-010 matching không vô tình đo "vượt". Thế giới thử đó không trả số `B`; vì vậy hành vi vượt đo bằng eval 4–5 của T-312 trên back thật, không dựa vào Alpha.
- `planner/vendor/inv-003` (giá đoán không làm bằng chứng cho "Trong ngân sách"/"Rẻ hơn") giữ nguyên: spec này chỉ cho giá đoán làm cơ sở **cảnh báo** vượt, không làm cơ sở khen.
- T-301 (một chữ giá ở mọi màn) giữ nguyên, chỉ thêm hậu tố. Eval T-301 `--only 1..3` xanh trên bản mẫu ở 2 và 3; `--only 1` đỏ như trên main vì lý do có sẵn ("back không trả vendor CEM Bridal Studio").

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`; cần `node_modules` ở hai repo. Offline: vite dev + Chromium + code thật của back + pool thật. Chỉ đo chữ người dùng thấy.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | (E) Danh sách chat và chi tiết: giá đoán kèm "(ước tính)" (chụp ảnh, nhà hàng theo bàn, chỉ một đầu); giá có nguồn và "Chưa có giá" không kèm ; câu "Giá thấp nhất" (điều 1.1–1.2, 1.9; cần phần P đã cài) | `node eval/T-312/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 1` |
| 2 | (E) Thẻ chọn, bảng so sánh, câu tiết kiệm theo đúng quy tắc (điều 1.3–1.5) | `node eval/T-312/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 2` |
| 3 | (E) Vendor đã lưu, sheet, "Giá hiện tại", vendor lưu từ trước (điều 1.6–1.8) | `node eval/T-312/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 3` |
| 4 | (P) Không vendor nào vừa (xe hoa 1tr; nhà hàng 40tr, 200 khách): hai câu đúng chữ, không "phù hợp"/% ở danh sách, chi tiết, so sánh; dự toán đổi 6tr → 1tr sau khi in danh sách thì chi tiết/so sánh mới ghi "Vượt dự toán", danh sách cũ giữ nguyên (điều 2, 3) | `node eval/T-312/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 4` |
| 5 | (P) Ngưỡng: còn vendor vừa (bằng dự toán; hoặc ngoài 5 nơi đang hiện) thì không báo; chỉ vendor vượt mang "Vượt dự toán" kể cả khi so sánh lẫn lộn; dải "PHÙ HỢP NHẤT"; dấu cao nhất; "Đến Ytr" và nhà hàng chưa có số khách không tính vượt (điều 2, 3) | `node eval/T-312/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 5` |

Đã kiểm: cả 5 đỏ trên main (`1f55f37`), đúng lý do; cả 5 xanh trên bản mẫu dựng tạm ngoài repo; eval 4–5 xanh cả trên bản mẫu chỉ có phần P. Eval 5 dùng ghi đè giá một vendor trong bộ nhớ của back (ca "Đến 7tr").

Không có eval riêng cho: back không trả được loại giá cho vendor lưu từ trước.

## Bất biến đề xuất (tầng 2)
Rút sau khi PR của phần tương ứng merge (ADR-028); cái thứ nhất chỉ khi Capu nói "có".
- **planner/vendor · giá đoán không đứng trơn:** mọi chỗ app cặp đôi in giá riêng của vendor có `price_basis` estimate_* đều kèm "(ước tính)". Đo bằng `--only 1..3`. (phần E)
- **planner/vendor/matching · vượt thì không phù hợp:** vendor có đầu thấp vượt dự toán hạng mục không bao giờ mang điểm % hay chữ "phù hợp"; cả hạng mục đều vượt thì danh sách nói rõ. Đo bằng `--only 4..5`. (phần P)

## Không làm
- TC-PAY-01, TC-ONB-06 (NL-09), NL-04.
- Không ẩn vendor vượt, không đổi thứ tự hay điểm.
- Không thêm nút mới; gợi ý điều chỉnh là câu chữ, dự toán chỉnh ở màn hạng mục như hiện nay.
- Không đổi lời AI ở chat tự do, đường chat Python, tab Vendor không được gắn vào app.
- Không bỏ tiền tố "Giá ước tính:" của dòng phép so.

## Câu hỏi mở
Capu: cho hiện chữ "(ước tính)" cạnh giá đoán không? (đề xuất: có; chỉ chặn phần E)

## Đã sửa v2 (defect T-312-D1)
- B1: điều 2 ghi rõ `B` và số bàn lấy từ cùng phản hồi mà điểm của bề mặt dùng; dữ liệu Alpha đổi theo ADR-207; eval 4 thêm ca vendor vượt thật sau khi dự toán đổi.
- B2: tách phần P (làm ngay) và phần E (chờ Capu), ghi đủ danh sách bỏ khi "không", tách giả thuyết.
- M1: dải "PHÙ HỢP NHẤT" sang nơi không vượt đầu tiên; không có thì không dải.
- M2: điều 1.9, "(ước tính)" cho giá thấp nhất khi là giá đoán.
- M3: ô "Vượt dự toán" không mang dấu cao nhất; thêm eval cho "Đến Ytr" và nhà hàng chưa có số khách (không tính vượt).
