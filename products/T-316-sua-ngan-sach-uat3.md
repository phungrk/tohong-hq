# Spec T-316: Sửa ngân sách (đổi tên, mục con cộng vào tổng, xoá có hỏi, Dự phòng về đúng, Tiền mừng dự kiến)

## Ý định
Capu (22/12, sau UAT lần 3 ngày 21/12): sửa các ca fail TC-BUD-04, 06, 07 để ngân sách sửa được và tổng luôn đúng.

## Bằng chứng
Đối chiếu trên tohong-front main 81a0042 (đã gồm #109, #110) và tohong-back main 4db308a (UAT chạy 720aef9). Cả ba ca còn nguyên.
- BUD-04 đổi tên: màn chi tiết hạng mục hiện tên là chữ thường, chạm không sửa được (eval 1 đỏ). Hạng mục tự thêm vì thế mãi tên "Hạng mục mới".
- BUD-04 mục con: thêm hay sửa tiền mục con không đổi Dự toán hạng mục và tổng (eval 2 đỏ: mục con cộng lại 35tr, Dự toán vẫn 30, tổng vẫn 300).
- BUD-04 xoá: "Xoá hạng mục" xoá ngay (eval 3 đỏ). Nút này chỉ có ở hạng mục tự thêm (T-297).
- BUD-07: Tuần trăng mật lên 150 thì Dự phòng 18 xuống 0 (chỉ rút được 18); về 0 thì trả đủ 150. Tổng 300, sau một vòng thành 432 (eval 4 đỏ). Ca UAT 401, lên 533 khớp 401 + 150 - 18.
- BUD-06: dòng "Tiền mừng dự kiến" đã có khung trong màn nhưng chỉ hiện khi số đã lưu `mung_tr` > 0, và không nơi nào tính số đó (eval 5 đỏ).
- Mức tiền mừng: GIẢ ĐỊNH, tự tin ~40%. Nguồn duy nhất là `tohong-back/agents/budget-agent.md` (ví dụ: 200 khách, 75% tham dự, TP.HCM ~1tr/khách = 150tr). Mức "nơi khác 0,5tr" lấy trong khoảng "Tỉnh lớn" của bảng đó. Chưa có số liệu người dùng. Capu giữ mức này (ADR-214), dùng làm số tạm tính của sản phẩm.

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

### H2. Mục con tự nhập tính vào Dự toán và tổng
- **Luật L (Capu chọn B, ADR-214):** khi tiền mục con tự nhập đổi (thêm, sửa tiền, xoá), Dự toán mới = số lớn hơn giữa Dự toán cũ và S mới.
  - Ví dụ Dự toán 30: chia thành 3 mục con 10tr thì vẫn 30; thêm mục con thứ tư 5tr thì thành 35.
  - Nhập 99999tr thì thành 100029 (99999 + 30 của ba mục kia). Sửa về 5 thì Dự toán **không tự giảm**; cặp đôi kéo thanh hoặc Reset.
  - Xoá mục con không làm Dự toán giảm.
- Chỉ áp cho thao tác trên màn Ngân sách, và chỉ khi tiền mục con thật sự đổi (đổi tên, hay thêm mục con 0tr, không đổi Dự toán).
- "Đã phân bổ" và trạng thái "Cân đối / Còn / Vượt" đổi theo Dự toán, ở tab và ở Trang chủ. Không giới hạn trên.
- Kéo thanh xuống dưới S thì Dự toán dừng ở S.
- Reset đưa Dự toán về số lớn hơn giữa "Ban đầu" và S. Reset tắt khi Dự toán đã bằng số đó. Chữ "Ban đầu Xtr" giữ nghĩa của T-303 (phân bổ mẫu, không gồm mục con). Không có mục con thì y như hiện nay.
- Khoản vendor (chốt, huỷ chốt, bỏ, sửa tiền khoản đó) không làm đổi Dự toán, như hiện nay.
- Số đã lưu từ trước không bị sửa khi chỉ mở màn hay tải lại (không di trú). Luật L chỉ chạy ở lần cặp đôi sửa tiền mục con tiếp theo.

### H3. Xoá hạng mục phải hỏi
- Bấm "Xoá hạng mục" thì chưa xoá; hiện câu "Xoá hạng mục <tên>?" với hai nút "Huỷ" và "Xác nhận xoá".
- "Huỷ": câu hỏi đóng, không có gì đổi. "Xác nhận xoá": xoá hạng mục cùng mục con của nó, về danh sách Ngân sách.
- Không đổi nơi nào có nút: chỉ hạng mục tự thêm (inv-015). Nút "Bỏ" của từng mục con không đổi (không hỏi).

### H4. Tuần trăng mật lên rồi về không làm phồng Dự phòng
- Giữ luật hiện có: tăng Dự toán Tuần trăng mật bằng thanh hoặc Reset thì rút phần tăng từ Dự phòng, Dự phòng không âm.
- Nhớ "phần chưa rút được" N (ban đầu 0). Tăng d khi Dự phòng còn r: rút x = số nhỏ hơn giữa d và r; N tăng thêm d - x.
- Giảm d: trừ vào N trước (y = số nhỏ hơn giữa d và N), chỉ trả d - y về Dự phòng.
- N không bao giờ lớn hơn Dự toán Tuần trăng mật hiện tại. Cặp đôi sửa tay Dự phòng không đổi N.
- N thuộc về cặp đôi đang dùng (tài khoản hay khách), không bao giờ áp cho cặp đôi khác trên cùng máy.
- Đăng xuất vì bất kỳ lý do nào (nút, tab khác, phiên hết hạn) thì N bị xoá (planner/front/auth INV-004). Khách mới sau đó có N = 0; đăng nhập lại cùng tài khoản cũng có N = 0.
- Kết quả: lên rồi về đúng số cũ thì Dự phòng và "Đã phân bổ" đúng như trước, kể cả khi đang "Vượt" sẵn, và kể cả khi tải lại trang giữa chừng trên cùng máy, cùng trình duyệt. Ví dụ 401: lên 150 thành 533 (Dự phòng 0), về 0 thành 401 (Dự phòng 18).
- Mục con thêm vào Tuần trăng mật theo Luật L của H2, không rút hay trả Dự phòng.
- Đổi máy, xoá dữ liệu trình duyệt, đăng xuất, hoặc số đã kéo từ trước khi có bản này: N = 0 (giảm bao nhiêu trả bấy nhiêu, như luật hiện có). Mở tab mới hay đóng rồi mở lại trình duyệt không làm mất N.

### H5. Tiền mừng dự kiến
- Tỷ lệ tới, hai mức và danh sách thành phố dưới đây: Capu giữ (ADR-214).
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
- Số khách để tính Tiền mừng là số khách đã tính mà lần đọc ngân sách của hồ sơ trả về (cùng số ở đầu tab). Không đọc số khách lưu trong bảng ngân sách: từ lần ghi ngân sách đầu tiên sau T-330, số đó là 0 (ADR-211).
- tohong-front#111 (T-331, chưa merge) viết lại đường ghi ngân sách (`useBudget.js`). Nếu #111 merge trước, code T-316 làm trên bản main đã có #111. Hành vi trong spec không đổi.
- Bất biến đã đọc: `_shared/`, `planner/front/` inv-001, 002 (từ T-330), `planner/front/budget/` inv-001..019, `planner/front/auth/` inv-004 (gate không chạy bể auth cho vùng này, nên eval 4 chạy kèm). Spec không đề nghị đổi bất biến nào:
  - inv-001, 017 (một số cho khoản vendor): H2 loại khoản vendor.
  - inv-013 (rút/trả Dự phòng): H4 giữ nguyên khi N = 0.
  - inv-012 (không ép hạng mục không chỉnh): H2 chỉ đổi hạng mục đang sửa; H4 chỉ thêm Dự phòng như luật cũ.
  - inv-014 (Trang chủ = tab): Dự toán là số được lưu, không có số tính riêng ở màn.
  - inv-015 (hạng mục mẫu không xoá), inv-018/019 (Ban đầu, phân bổ mẫu): không đổi khi chưa có mục con.
  - inv-008 (khuôn số): X là số nguyên.
- N nhớ ở localStorage, khoá có tiền tố `th_` và kèm id cặp đôi (để đăng xuất xoá theo INV-004 auth).
- Không chạm: schema `budget.json` (N không thêm trường lưu server), auth, payment, dữ liệu đã lưu (không migrate).
- T-296 (PUT /budget kiểm hình dạng): **để riêng**. Khác vùng (`planner/back`), khác loại lỗi (độ bền server), không thuộc ca UAT nào; T-316 không cần đổi PUT.
- Bậc đề xuất: B (logic hiển thị và tính toán ngân sách, eval tự động phủ cả 5 tiêu chí, không chạm ranh giới cứng).

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-316/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (offline, code back thật với R2 giả; in PASS/FAIL; cần `npm ci` ở hai repo).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đổi tên hạng mục mẫu và tự thêm (H1) | `--only 1` |
| 2 | Mục con tự nhập cộng vào hạng mục và tổng theo Luật L; khoản vendor không cộng (H2) | `--only 2` |
| 3 | Xoá hạng mục hỏi lại (H3) | `--only 3` |
| 4 | Tuần trăng mật lên rồi về: Dự phòng và tổng về đúng; đăng xuất xoá N; auth INV-004 xanh (H4) | `--only 4` |
| 5 | Tiền mừng dự kiến theo số khách và thành phố, không âm (H5) | `--only 5` |

Trên main 81a0042: cả 5 ĐỎ. Với bản vá thử ở thư mục tạm (không commit, làm trên main 1f55f37): cả 5 XANH.

Eval 2 tìm ô tiền mục con theo `inputmode="numeric"` và nút xoá mục con theo title "Bỏ" (giao diện sẵn có).

Phần eval chưa đo (Code Gate/adversary xem): chạm ra ngoài để lưu tên; lưu lỗi rồi "Thử lại" khi đang sửa mục con; vendor huỷ chốt/bỏ khi có mục con; N sau khi cặp đôi sửa tay Dự phòng; đăng xuất từ tab khác hay hết phiên (INV-004 đo việc xoá khoá `th_`).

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
Không còn. Hai câu ở `inbox/capu/T-316-muc-con-va-tien-mung.md` đã chốt (ADR-214): Luật L theo B; giữ mức tiền mừng ở H5.

## Đã sửa (T-316-D1)
- H2: bỏ luật "cộng phần chênh" đã tự chọn; thành Luật L, Capu chọn B (ADR-214).
- H4: nói rõ N thuộc cặp đôi nào và xoá khi đăng xuất; eval 4 thêm ca đăng xuất và chạy auth INV-004.
- Eval 5: mức tiền mừng thành hằng số đầu `check.cjs`; bỏ đoạn thừa.

## Đã sửa (v2, sau ADR-214)
- H2, H5: gỡ nhãn chờ. Ràng buộc: thêm nguồn số khách cho Tiền mừng (ADR-211) và lưu ý #111. Không đổi hành vi, không đổi eval.
