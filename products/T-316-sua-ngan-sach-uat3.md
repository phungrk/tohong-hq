# Spec T-316: Sửa ngân sách (đổi tên, mục con cộng vào tổng, xoá có hỏi, Dự phòng về đúng, Tiền mừng dự kiến)

## Ý định
Capu (22/12, sau UAT lần 3 ngày 21/12): sửa các ca fail TC-BUD-04, 06, 07 để ngân sách sửa được và tổng luôn đúng.

## Bằng chứng
Đối chiếu trên tohong-front main 1f55f37 và tohong-back main 4db308a (UAT chạy 720aef9). Cả ba ca còn nguyên.
- BUD-04 đổi tên: màn chi tiết hạng mục hiện tên là chữ thường, chạm không sửa được (eval 1 đỏ). Hạng mục tự thêm vì thế mãi tên "Hạng mục mới".
- BUD-04 mục con: thêm hay sửa tiền mục con không đổi Dự toán hạng mục và tổng (eval 2 đỏ: thêm 5tr, vẫn 30/300).
- BUD-04 xoá: "Xoá hạng mục" xoá ngay (eval 3 đỏ). Nút này chỉ có ở hạng mục tự thêm (T-297).
- BUD-07: Tuần trăng mật lên 150 thì Dự phòng 18 xuống 0 (chỉ rút được 18); về 0 thì trả đủ 150. Tổng 300, sau một vòng thành 432 (eval 4 đỏ). Ca UAT 401, lên 533 khớp 401 + 150 - 18.
- BUD-06: dòng "Tiền mừng dự kiến" đã có khung trong màn nhưng chỉ hiện khi số đã lưu `mung_tr` > 0, và không nơi nào tính số đó (eval 5 đỏ).
- Mức tiền mừng: GIẢ ĐỊNH, tự tin ~40%. Nguồn duy nhất là `tohong-back/agents/budget-agent.md` (ví dụ: 200 khách, 75% tham dự, TP.HCM ~1tr/khách = 150tr). Mức "nơi khác 0,5tr" lấy trong khoảng "Tỉnh lớn" của bảng đó. Chưa có số liệu người dùng.

## Giả thuyết
Nếu tổng luôn phản ánh đúng việc cặp đôi vừa làm thì TC-BUD-04, 06, 07 đạt ở UAT lần sau. Chỉ số bảo vệ: số khoản vendor đã chốt, "Ban đầu"/Reset (T-303) và Trang chủ = tab Ngân sách không đổi.

## Hành vi (người dùng thấy gì)
Từ dùng chung:
- **Dự toán** = số của một hạng mục (thanh trượt, dòng danh sách). "Đã phân bổ" = tổng Dự toán. Đây là số được lưu, nên tab, Trang chủ và chat cùng thấy một số.
- **Mục con tự nhập** = mục con không phải khoản vendor (khoản sinh ra khi chốt vendor). Gọi tổng tiền của chúng trong một hạng mục là S.

### H1. Đổi tên hạng mục
- Ở màn chi tiết của mọi hạng mục (mẫu và tự thêm), chạm vào tên ở đầu màn thì mở ô nhập chứa tên đó.
- Enter hoặc chạm ra ngoài: lưu tên đã bỏ khoảng trắng hai đầu. Ô tối đa 60 ký tự, phần thừa bị cắt.
- Để trống, chỉ có khoảng trắng, hoặc bấm Esc: giữ tên cũ.
- Tên mới hiện ở màn chi tiết và danh sách, còn nguyên sau tải lại. Đổi tên không đổi số, không đổi việc hạng mục có nút xoá hay không.

### H2. Mục con tự nhập cộng vào Dự toán
- Chỉ áp cho thao tác trên màn Ngân sách, và chỉ khi tiền mục con thật sự đổi (đổi tên, hay thêm mục con 0tr, không đổi Dự toán).
- Khi cặp đôi thêm, sửa tiền hoặc xoá một mục con tự nhập, Dự toán của hạng mục đổi đúng bằng phần chênh đó. Ví dụ Dự toán 30: thêm 5 thành 35, sửa 5 thành 99999 thành 100029, sửa về 5 thành 35, xoá thành 30.
- "Đã phân bổ" và trạng thái "Cân đối / Còn / Vượt" đổi theo, ở tab và ở Trang chủ. Không giới hạn trên.
- Dự toán không bao giờ nhỏ hơn S sau một lần sửa của cặp đôi. Công thức khi sửa mục con: Dự toán mới = số lớn hơn giữa S mới và (Dự toán cũ + phần chênh).
- Kéo thanh xuống dưới S thì Dự toán dừng ở S.
- Reset đưa Dự toán về số lớn hơn giữa "Ban đầu" và S. Reset tắt khi Dự toán đã bằng số đó. Chữ "Ban đầu Xtr" giữ nghĩa của T-303 (phân bổ mẫu, không gồm mục con). Không có mục con thì y như hiện nay.
- Khoản vendor (chốt, huỷ chốt, bỏ, sửa tiền khoản đó) không làm đổi Dự toán, như hiện nay.
- Số đã lưu từ trước không bị sửa khi chỉ mở màn hay tải lại (không di trú). Công thức chỉ chạy ở lần cặp đôi sửa tiếp theo.

### H3. Xoá hạng mục phải hỏi
- Bấm "Xoá hạng mục" thì chưa xoá; hiện câu "Xoá hạng mục <tên>?" với hai nút "Huỷ" và "Xác nhận xoá".
- "Huỷ": câu hỏi đóng, không có gì đổi. "Xác nhận xoá": xoá hạng mục cùng mục con của nó, về danh sách Ngân sách.
- Không đổi nơi nào có nút: chỉ hạng mục tự thêm (inv-015). Nút "Bỏ" của từng mục con không đổi (không hỏi).

### H4. Tuần trăng mật lên rồi về không làm phồng Dự phòng
- Giữ luật hiện có: tăng Dự toán Tuần trăng mật bằng thanh hoặc Reset thì rút phần tăng từ Dự phòng, Dự phòng không âm.
- Nhớ "phần chưa rút được" N (ban đầu 0). Tăng d khi Dự phòng còn r: rút x = số nhỏ hơn giữa d và r; N tăng thêm d - x.
- Giảm d: trừ vào N trước (y = số nhỏ hơn giữa d và N), chỉ trả d - y về Dự phòng.
- N không bao giờ lớn hơn Dự toán Tuần trăng mật hiện tại. Cặp đôi sửa tay Dự phòng không đổi N.
- Kết quả: lên rồi về đúng số cũ thì Dự phòng và "Đã phân bổ" đúng như trước, kể cả khi đang "Vượt" sẵn, và kể cả khi tải lại trang giữa chừng trên cùng máy, cùng trình duyệt. Ví dụ 401: lên 150 thành 533 (Dự phòng 0), về 0 thành 401 (Dự phòng 18).
- Mục con thêm vào Tuần trăng mật theo H2 (cộng vào tổng), không rút hay trả Dự phòng.
- Đổi máy, xoá dữ liệu trình duyệt, hoặc số đã kéo từ trước khi có bản này: ngoài phạm vi, chỉ cần Dự phòng không âm.

### H5. Tiền mừng dự kiến
- Ở thẻ tổng của tab Ngân sách, khi số khách (số đang hiện ở đầu tab) > 0: hiện "Tiền mừng dự kiến +Xtr → thực ~Ytr".
- X = số khách × 75% × mức mỗi người dự, làm tròn tới triệu (0,5 làm tròn lên).
- Mức: 1tr nếu thành phố trong hồ sơ là một trong "TP.HCM", "TP HCM", "HCM", "Hồ Chí Minh", "TP. Hồ Chí Minh", "TP Hồ Chí Minh", "Thành phố Hồ Chí Minh", "Sài Gòn", "Hà Nội" (không phân biệt hoa thường, bỏ khoảng trắng hai đầu). Mọi giá trị khác, kể cả chưa có thành phố: 0,5tr.
- Y = số lớn hơn giữa 0 và ("Đã phân bổ" - X).
- Số khách, thành phố hay "Đã phân bổ" đổi thì dòng đổi theo (chậm nhất sau khi tải lại). Số `mung_tr` đã lưu từ trước bị bỏ qua.
- Chưa có số khách: không có dòng này.
- Ví dụ TP.HCM, 200 khách, phân bổ 300: "+150tr → thực ~150tr". 500 khách, phân bổ 200: "+375tr → thực ~0tr".
- Chỉ là số hiển thị: không trừ vào "Đã phân bổ", không đổi trạng thái Còn/Vượt, không lên Trang chủ.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (H1-H5), `phungrk/tohong-back` (chỉ nếu cần đưa thành phố hoặc số tiền mừng ra cho màn) · Nhánh: `t-316-sua-ngan-sach` · Vùng: `planner/front/budget`
- Bất biến đã đọc: `_shared/`, `planner/front/budget/` inv-001..019. Spec không đề nghị đổi bất biến nào:
  - inv-001, 017 (một số cho khoản vendor): H2 loại khoản vendor.
  - inv-013 (rút/trả Dự phòng): H4 giữ nguyên khi N = 0.
  - inv-012 (không ép hạng mục không chỉnh): H2 chỉ đổi hạng mục đang sửa; H4 chỉ thêm Dự phòng như luật cũ.
  - inv-014 (Trang chủ = tab): Dự toán là số được lưu, không có số tính riêng ở màn.
  - inv-015 (hạng mục mẫu không xoá), inv-018/019 (Ban đầu, phân bổ mẫu): không đổi khi chưa có mục con.
  - inv-008 (khuôn số): X là số nguyên.
- Không chạm: schema `budget.json` (N chỉ nhớ trên máy, không thêm trường lưu server), auth, payment, dữ liệu đã lưu (không migrate).
- T-296 (PUT /budget kiểm hình dạng): **để riêng**. Khác vùng (`planner/back`), khác loại lỗi (độ bền server), không thuộc ca UAT nào; T-316 không cần đổi PUT.
- Bậc đề xuất: B (logic hiển thị và tính toán ngân sách, eval tự động phủ cả 5 tiêu chí, không chạm ranh giới cứng).

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-316/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (offline, code back thật với R2 giả; in PASS/FAIL; cần `npm ci` ở hai repo).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đổi tên hạng mục mẫu và tự thêm (H1) | `--only 1` |
| 2 | Mục con tự nhập cộng vào hạng mục và tổng; khoản vendor không cộng (H2) | `--only 2` |
| 3 | Xoá hạng mục hỏi lại (H3) | `--only 3` |
| 4 | Tuần trăng mật lên rồi về: Dự phòng và tổng về đúng (H4) | `--only 4` |
| 5 | Tiền mừng dự kiến theo số khách và thành phố, không âm (H5) | `--only 5` |

Trên main: cả 5 ĐỎ đúng lý do. Cả 5 XANH với một bản vá thử ở thư mục tạm (không commit, không để trong repo).

Phần eval chưa đo (Code Gate/adversary xem): chạm ra ngoài để lưu tên; lưu lỗi rồi "Thử lại" khi đang sửa mục con; vendor huỷ chốt/bỏ khi có mục con; N sau khi cặp đôi sửa tay Dự phòng.

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget): sau mọi lần cặp đôi sửa một hạng mục (mục con, thanh, Reset), Dự toán >= tổng mục con tự nhập của nó; khoản vendor không làm đổi Dự toán.
- INV-B (planner/front/budget): Tuần trăng mật đi từ h lên bất kỳ rồi về h (cùng máy, không sửa gì khác) thì Dự phòng và "Đã phân bổ" bằng đúng trước đó; Dự phòng không âm.
- INV-C (planner/front/budget): dòng Tiền mừng không bao giờ có số âm; không có số khách thì không có dòng; "thực" = max(0, Đã phân bổ - mừng).

## Không làm
- Không hỏi khi xoá mục con; không cho xoá hạng mục mẫu.
- Không sửa số đã lưu, không migrate; không đổi tỷ lệ template.
- Không cho sửa mức mừng, không ước theo quan hệ khách hay RSVP, không đưa số tiền mừng mới vào chat AI.
- TC-PAY-01, TC-ONB-06, NL-04 (Capu loại); T-296.

## Câu hỏi mở
Tiền mừng tạm tính: 75% khách tới, mỗi người 1 triệu ở TP.HCM và Hà Nội, 500 nghìn nơi khác. Anh giữ mức này hay đổi?
(Không chặn: làm theo mức tạm; Capu đổi số thì sửa H5 và eval 5.)
