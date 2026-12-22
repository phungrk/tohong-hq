# Spec T-317: Bỏ lưu vendor luôn hỏi lại; huỷ chốt rời "Đã chốt" ngay

## Ý định
Capu (22/12, sau UAT lần 3 ngày 21/12, ca TC-VEN-12): bỏ lưu vendor luôn hỏi lại; huỷ chốt thì khoản tiền rời "Đã chốt" ngay.

## Bằng chứng
Đối chiếu tohong-front main 1f55f37, tohong-back main 4db308a (UAT chạy 720aef9). Cả hai lỗi còn nguyên.
- Nút X trên thẻ vendor đã lưu (màn hạng mục ở Ngân sách) bỏ ngay, không hỏi (eval 1 đỏ). "Bỏ khỏi danh sách" trong màn chi tiết vendor đã có câu hỏi.
- Huỷ chốt: khoản còn ở Mục con và "Đã chốt vendor" còn nguyên cho tới khi máy chủ trả lời và màn tải lại (eval 2 đỏ: 35tr, phải 15tr).
- Sửa tiếp trong lúc chờ thì khoản sống lại (eval 4 đỏ). Máy chủ lỗi thì không báo gì (eval 5 đỏ).

## Giả thuyết
Nếu bỏ lưu luôn hỏi và huỷ chốt phản ánh ngay thì TC-VEN-12 đạt ở UAT lần sau. Chỉ số bảo vệ: chốt/huỷ chốt, số ở hạng mục (inv-001, 017) và "Dự toán" không đổi.

## Hành vi (người dùng thấy gì)
Từ dùng chung:
- **Khoản vendor** = mục con sinh ra khi chốt vendor đó.
- **Huỷ chốt** = bấm nút "Chốt" đang bật trên thẻ vendor đã chốt, hoặc "Huỷ chốt" trong màn chi tiết vendor.
- **Ngay** = trong 1 giây sau khi bấm, kể cả khi máy chủ chưa trả lời yêu cầu nào về ngân sách.

### H1. Bỏ lưu vendor luôn hỏi lại
- Áp cho mọi lối bỏ lưu: nút X trên thẻ và "Bỏ khỏi danh sách" trong màn chi tiết vendor, dù vendor đang chốt hay không.
- Bấm thì chưa đổi gì; hiện câu "Bỏ <tên vendor> khỏi danh sách?" với hai nút "Huỷ" và "Xác nhận xoá" (chữ "xóa" cũng được). Hỏi ở đâu trên màn do người làm chọn.
- "Huỷ": câu hỏi đóng, không gì đổi. Rời màn mà chưa trả lời: không gì đổi.
- "Xác nhận xoá": bỏ đúng vendor có tên trong câu hỏi. Vendor đang chốt thì khoản vendor của nó cũng bị bỏ (như hiện nay), theo H2.
- Nút X vẫn là nút biểu tượng, không thêm chữ nhìn thấy (nhãn trợ năng, nếu thêm, phải có chữ "Bỏ").

### H2. Huỷ chốt, hoặc xác nhận bỏ vendor đang chốt: cập nhật ngay
- Huỷ chốt không hỏi lại.
- Ngay: khoản vendor đó biến khỏi Mục con; "Đã chốt vendor" ở tab Ngân sách trừ đi số của nó (còn 0 thì ẩn, như hiện nay); thẻ vendor hết trạng thái đã chốt (huỷ chốt) hoặc biến khỏi danh sách (bỏ lưu).
- Rời hạng mục sang tab Ngân sách rồi quay lại, khoản vẫn không hiện.
- Chỉ khoản vendor đó mất. Mục con tự nhập, khoản thêm qua chat (dự kiến, T-322) và khoản của hạng mục khác còn nguyên. "Dự toán" không đổi.
- Máy chủ trả lời xong và tải lại: máy chủ và màn đều không còn khoản đó.
- Nhà hàng tiệc cưới theo cùng luật.

### H3. Cặp đôi làm tiếp khi máy chủ chưa xong
- Kéo thanh Dự toán hay sửa mục con khác: khoản đã huỷ không quay lại, và số vừa sửa được giữ, sau khi máy chủ xong và sau tải lại.
- Chốt lại ngay vendor vừa huỷ: sau cùng máy chủ có đúng một khoản đã chốt của vendor đó, màn hiện khoản đó.

### H4. Ghi lỗi thì không im lặng
- Máy chủ lỗi khi huỷ chốt hoặc bỏ vendor đang chốt: màn vẫn không hiện khoản, thẻ vẫn ở trạng thái mới, và hiện câu "Chưa lưu được dự toán" cùng nút "Thử lại" (câu đã có của màn Ngân sách).
- Máy chủ ổn lại, bấm "Thử lại": máy chủ bỏ khoản đó, câu báo tắt.
- Tải lại trước khi thử lại được: không yêu cầu gì thêm (khoản có thể hiện lại như đang lưu trên máy chủ).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-317-bo-luu-co-hoi` · Vùng: `planner/front/budget`. Không sửa back.
- Bất biến đã đọc: `_shared/`, `planner/` (cấp gốc), `planner/front/budget/` inv-001..019. Không đề nghị đổi bất biến nào:
  - inv-001, 017: huỷ chốt thì khoản và số mất; spec chỉ đòi sớm hơn.
  - inv-005 (không xoá khoản ghi xen), inv-012 (không ép hạng mục không chỉnh): giữ nguyên.
- Cùng file với T-316 (đang sửa spec): nút xoá, câu hỏi và nút "Huỷ" / "Xác nhận xoá" cùng khuôn; khoản vendor không đổi "Dự toán" ở cả hai spec; "Bỏ" của từng mục con vẫn không hỏi.
- Không chạm: schema `budget.json`, API, auth, payment, dữ liệu đã lưu.
- Bậc: A (đã giao). Chỉ đổi lúc màn cập nhật và thêm câu hỏi; chốt lại được. Đề nghị nâng B nếu PR đổi cách ghép hoặc ghi `budget.json` ngoài hai thao tác này.

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-317/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (offline, code back thật với R2 giả; in PASS/FAIL; cần `npm ci` ở hai repo).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Nút X và "Bỏ khỏi danh sách" đều hỏi; chưa xác nhận và "Huỷ" không đổi gì; xác nhận bỏ đúng một vendor (H1) | `--only 1` |
| 2 | Huỷ chốt (thẻ, chi tiết, nhà hàng): không hỏi, khoản và "Đã chốt" cập nhật ngay, đúng sau tải lại (H2) | `--only 2` |
| 3 | Xác nhận bỏ vendor đang chốt (thẻ, chi tiết): cập nhật ngay, đúng sau tải lại (H2) | `--only 3` |
| 4 | Kéo thanh, sửa mục con, chốt lại khi máy chủ chưa xong: kết quả đúng (H3) | `--only 4` |
| 5 | Ghi lỗi: có câu báo và "Thử lại" bỏ được khoản (H4) | `--only 5` |

Trên main (front 1f55f37): cả 5 đỏ; eval 3 đỏ vì chưa có câu hỏi ở nút X. Trên bản dựng thử ở thư mục tạm (không commit): cả 5 xanh, chạy hai lượt.

Eval tìm nút X là nút không chữ (hoặc nhãn chứa "Bỏ") trên thẻ có nút "Chốt".

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget): mọi lối bỏ lưu vendor đều hỏi lại; chưa xác nhận thì vendor và khoản vendor còn nguyên. Đo bằng check.cjs --only 1.
- INV-B (planner/front/budget): sau huỷ chốt hoặc bỏ vendor, khoản vendor không còn hiện trước cả khi máy chủ trả lời, và không sống lại do thao tác tiếp theo của cặp đôi. Đo bằng --only 2 và --only 4.

## Không làm
- Không hỏi khi huỷ chốt hay khi "Bỏ" một mục con.
- Không đòi "Chốt" (kể cả đổi sang vendor khác) cập nhật ngay.
- Không đổi nơi lưu danh sách vendor (NL-04). Không sửa `Vendors.jsx` (màn này không còn lối vào; nếu mở lại phải theo H1).
- TC-PAY-01, TC-ONB-06.

## Câu hỏi mở
không
