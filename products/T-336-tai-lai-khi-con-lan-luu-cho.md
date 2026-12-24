# Spec T-336: Tải lại trang khi còn lần lưu ngân sách đang chờ: màn và máy chủ không lệch

## Ý định
Đề xuất của adversary ở Code Gate T-331 (`eval/T-331/de-xuat-02-tai-lai-khi-con-lan-ghi-cho.sh`), tách khỏi T-334: cặp đôi tải lại hoặc đóng app đúng lúc lần lưu còn chờ thì sau đó màn phải khớp máy chủ, hoặc nói rõ phần chưa lưu.

## Bằng chứng
Đo trên tohong-front main `e0d0c63` + tohong-back main `9c7a566` (code thật, R2 giả), ngày 24/12. Lỗi còn.
- Bấm "Chốt" B (đang chốt A), tải lại khi máy chủ chưa nhận: thẻ nói B đã chốt, ngân sách vẫn là khoản A, không câu báo. Lệch này ở lại mãi qua các lần mở sau.
- Chốt mới, huỷ chốt, bỏ vendor đang chốt: cùng kiểu lệch.
- Tải lại ngay sau khi gõ số mục con: số mất, trình duyệt không hỏi gì.
- GIẢ ĐỊNH, tự tin ~50%: ca này ít gặp nhưng khi gặp thì cặp đôi không tự phát hiện. Không có số liệu người dùng.

## Giả thuyết
Nếu lúc mở lại màn theo máy chủ và báo phần chưa lưu thì không còn ca "thẻ nói đã chốt, ngân sách không có" do tải lại. Chỉ số bảo vệ: chốt, huỷ chốt, số đã lưu và trạng thái "Đã chốt" không dở dang không đổi.

## Hành vi (người dùng thấy gì)
Từ dùng chung:
- **Lần bấm vendor** = chốt (thẻ, chi tiết, đổi vendor, nhà hàng, "Thử lại"), huỷ chốt, hoặc bỏ vendor khỏi danh sách (đã xác nhận).
- **Lần bấm dở** = lần bấm vendor mà lúc trang bị rời, trang chưa nhận trả lời của máy chủ (kể cả lần còn xếp hàng, chưa gửi).
- **Rời trang** = tải lại, đóng tab hay app, đi sang địa chỉ ngoài app, hệ điều hành tắt trang. **Mở lại** = lần mở app kế tiếp trên cùng máy, cùng cặp đôi.
- **Máy chủ đã lưu** hay chưa: xét theo bản ngân sách máy chủ trả về lúc mở lại, không theo việc trang cũ có nhận trả lời hay không.

### H1. Trước khi rời trang: trình duyệt hỏi
- Đang ở bất cứ màn nào của app, khi tải lại hoặc đóng trang mà còn một trong ba thứ sau, trình duyệt hiện hộp hỏi chuẩn của nó (rời hay ở lại):
  - lần bấm vendor chưa có trả lời;
  - số sửa ở màn Ngân sách (đã Enter hoặc chạm ra ngoài) chưa lưu xong, kể cả đang chờ gộp;
  - số lưu lỗi còn trên màn (đang có câu "Chưa lưu được dự toán" kèm số chưa lưu).
- Chọn ở lại: trang không tải lại, việc lưu chạy tiếp như thường.
- Không còn thứ nào trong ba thứ đó thì không hỏi. Gồm cả khi một lần "Chốt" đã lỗi và màn đã trở về bản đã lưu (T-334).
- Không tự đặt chữ riêng cho hộp hỏi. Đổi tab trong app không hỏi.
- Trình duyệt không hỗ trợ hộp này (vd Safari trên iPhone) hoặc hệ điều hành tắt trang thì không có cảnh báo; H2 đến H4 vẫn áp.
- Lần lưu ngoài màn Ngân sách (khách mời, kế hoạch, hồ sơ, chat): spec không đòi, không cấm hỏi.

### H2. Mở lại sau khi có lần bấm dở: máy chủ đúng, phần chưa lưu được báo
- Số và trạng thái đúng là **bản máy chủ đang lưu**.
- Lần bấm dở mà máy chủ đã lưu coi là thành công. Lần máy chủ chưa lưu coi là **lỗi đứt mạng**.
- Màn sau đó đúng bằng màn T-317 H4 và T-334 H2 đến H5 khi mọi lần ghi đã có trả lời. Cụ thể:
  - khoản vendor, "Đã chốt vendor", thẻ, chi tiết, đầu màn hạng mục và tab Ngân sách theo bản máy chủ;
  - vendor cũ và số đã sửa tay giữ nguyên nếu lần đổi chưa lưu;
  - bỏ vendor đang chốt mà chưa lưu: vendor trở lại danh sách, vẫn đã chốt;
  - chốt chưa lưu: câu "Chưa chốt được <tên>" và "Chưa lưu được dự toán", có "Thử lại" và "Đóng";
  - huỷ hoặc bỏ chưa lưu: câu "Chưa lưu được dự toán", có "Thử lại" và "Đóng";
  - nhiều lần bấm liền trong một hạng mục: theo bảng T-334 H5 (vd "Chốt B rồi bấm lại B", không lần nào lưu: A đã chốt, không câu báo).
- Nhiều hạng mục cùng dở: áp riêng từng hạng mục, câu báo liệt kê đủ.
- Máy chủ đã lưu hết: màn theo bản mới, không câu báo.
- Áp dù lần mở lại đứng ở màn nào trước. Màn đúng trong 1 giây sau khi máy chủ trả ngân sách.
- Mở lại không tự ghi lên máy chủ và không tự làm lại lần bấm. Chỉ "Thử lại" mới ghi.
- "Thử lại", "Đóng", thao tác vendor mới: như T-317 H4 và T-334 H4.
- Câu báo chỉ hiện ở lần mở lại đó. Tải lại lần nữa (không còn lần bấm dở) thì mất, màn vẫn theo máy chủ.
- Lúc mở lại chưa đọc được ngân sách: chưa đối chiếu và không quên lần bấm dở. Áp H2 ở lần đọc được đầu tiên, kể cả ở một lần mở sau.

### H3. Máy chủ lưu muộn một lần "Chốt"
Lần mở lại đã coi "Chốt X" là chưa lưu, nhưng sau đó máy chủ mới lưu:
- ở lần mở sau, nếu máy chủ đang giữ khoản của X và từ đó cặp đôi chưa bấm vendor nào ở hạng mục đó, thì X là đã chốt, khớp máy chủ, không câu báo.

### H4. Số sửa ở màn Ngân sách chưa lưu (mục con, thanh, Reset)
- Mở lại: số trên màn là số máy chủ. Số chưa lưu bị mất; không tự ghi lại, không câu báo riêng cho số. Cảnh báo duy nhất là H1.
- Cùng lúc có lần bấm vendor dở: phần vendor vẫn theo H2.

### H5. Không đụng những gì không dở dang
Hạng mục không có lần bấm dở thì mở lại không đổi gì so với hiện nay, gồm:
- vendor đang "Đã chốt" mà khoản đã bị "Bỏ" ở Mục con: vẫn đã chốt, không số (T-301, inv-017);
- dữ liệu đã lệch từ trước khi có việc này (vd thẻ nói B, máy chủ giữ khoản A): không tự sửa, không báo (xem Câu hỏi mở).

Cùng luật khi hạng mục "Đã chốt không có khoản" có lần đổi sang B chưa lưu: A vẫn đã chốt, không số, có "Chưa chốt được B".

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-336-tai-lai-khi-con-lan-luu-cho` · Vùng: `planner/front/budget`. Không sửa back.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/`, `planner/front/budget/` inv-001..027. Spec không vi phạm, không đề nghị đổi:
  - inv-003: mở màn không tự ghi (H2).
  - inv-005, 027: khoản ghi xen không mất.
  - inv-017: "Bỏ" mục con thì vẫn đã chốt, không số (H5).
  - inv-020, 021, 026: hỏi lại khi bỏ, huỷ chốt ngay, chốt lỗi thì báo; giữ nguyên.
- Không chạm: schema `budget.json`, API, auth, payment, thành phần được bảo vệ (AppChat.jsx, index.css).
- Được phép lưu thêm trên máy dấu về lần bấm dở. Không đổi nơi lưu danh sách vendor (NL-04).
- Bậc lưới lọc đề xuất: **B** (giữ như lúc tạo việc). Lý do:
  - Có chạm dữ liệu ngân sách người dùng: trạng thái đã chốt lưu trên máy được đưa về bản máy chủ.
  - Chỉ cho lần bấm vừa dở; máy chủ không bị ghi nếu cặp đôi không bấm "Thử lại"; không đổi schema, API, auth; lùi bằng revert.
  - Cùng loại với T-317, T-334 (B).
  - Hiểu chữ "dữ liệu người dùng" theo nghĩa chặt thì là C; Chief of Staff quyết. Nếu Capu cho tự sửa dữ liệu lệch từ trước thì nên nâng C.

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-336/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (chạy từ gốc tohong-hq; offline; in PASS/FAIL; cần `npm ci` ở hai repo; mỗi ca 1 đến 2 phút).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Trình duyệt hỏi khi còn chưa lưu (vendor, số chờ gộp, số đang gửi, số lỗi); ở lại thì lưu tiếp; không hỏi khi không còn gì (H1) | `--only 1` |
| 2 | Mở lại, máy chủ chưa lưu (đổi, chốt mới, huỷ, bỏ; mở từ hạng mục hoặc tab): màn theo máy chủ, báo đúng, không tự ghi (H2) | `--only 2` |
| 3 | Mở lại, máy chủ đã lưu: màn theo bản mới, không câu báo (H2). Eval bảo vệ, main đang xanh | `--only 3` |
| 4 | Sau câu báo: "Thử lại", "Đóng", tải lần nữa, máy chủ lưu muộn, lần mở không đọc được ngân sách (H2, H3) | `--only 4` |
| 5 | Chuỗi nhiều lần bấm dở và hai hạng mục cùng dở (H2) | `--only 5` |
| 6 | Không đụng cái không dở dang; số chưa lưu theo máy chủ (H4, H5) | `--only 6` |

Kết quả (24/12):
- Main front `e0d0c63` + back `9c7a566`: 1, 2, 4, 5, 6 **đỏ**; 3 xanh.
- Bản dựng thử ở thư mục tạm (không commit, không nộp): cả 6 xanh, nên eval không đòi điều bất khả.

Chưa đo (chấp nhận): hộp hỏi trên Safari iPhone; chữ trong hộp hỏi; nhà hàng theo bàn (đi cùng đường lần bấm, T-334 đã đo).

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget): rời trang khi còn lần bấm vendor chưa có trả lời, mở lại thì khoản vendor, trạng thái chốt và "Đã chốt vendor" khớp máy chủ; lần máy chủ chưa lưu được báo; mở lại không tự ghi. Đo bằng `check.cjs --only 2`, `--only 3`, `--only 5`.
- INV-B (planner/front/budget): còn thay đổi ngân sách chưa lưu thì tải lại trang bị trình duyệt hỏi; không còn thì không hỏi. Đo bằng `--only 1`.

## Không làm
- Không tự ghi lại hay tự thử lại phần chưa lưu; không giữ số gõ dở qua lần tải lại.
- Không tự sửa dữ liệu đã lệch từ trước.
- Máy chủ lưu muộn một lần huỷ hoặc bỏ (sau khi trang mới đã đọc): không xử lý; khi đó hạng mục là "đã chốt, không số", bấm "Thử lại" hoặc huỷ chốt lại thì khớp.
- Không đồng bộ danh sách vendor giữa nhiều máy hay nhiều tab (NL-04).
- Không sửa back; không đổi lần lưu của khách mời, kế hoạch, hồ sơ, chat.

## Câu hỏi mở
Cho Capu: máy đã lệch từ trước (thẻ ghi một vendor, ngân sách giữ vendor khác hoặc không có khoản) thì có cho app tự sửa theo máy chủ khi mở không? Spec đang để **không**: không phân biệt chắc được với ca cặp đôi tự "Bỏ" khoản, và là tự đổi dữ liệu người dùng. Trả lời "có" thì làm việc riêng hoặc respec; không chặn việc này.
