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

### H3. Mọi lần ghi dự toán từ màn Ngân sách xếp một hàng
- Áp cho mọi thay đổi trên màn Ngân sách: huỷ chốt, chốt, bỏ vendor, kéo thanh, sửa/thêm/bỏ mục con, Reset; cùng hay khác hạng mục.
- Cặp đôi làm tiếp được khi lần trước chưa xong. Các lần ghi theo thứ tự bấm, mỗi lần áp lên kết quả lần trước.
- Sau cùng (máy chủ xong, và sau tải lại) máy chủ và màn bằng đúng kết quả làm lần lượt: không khoản đã huỷ nào sống lại, không khoản hay số nào bị mất.
- "Ngay" ở H2 vẫn đúng khi còn lần ghi trước đang chờ.

### H4. Ghi lỗi: màn trở về đúng bản máy chủ đang lưu
- Áp cho huỷ chốt (thẻ hoặc chi tiết) và xác nhận bỏ vendor đang chốt (nút X hoặc chi tiết).
- Ghi lỗi thì thao tác đó được trả lại: khoản hiện lại, vendor ở trong danh sách với trạng thái đã chốt, "Đã chốt vendor" như trước. Tải lại trang cũng vậy.
- Hiện "Chưa lưu được dự toán" cùng hai nút "Thử lại" và "Đóng".
- Câu báo có ở hạng mục và ở tab; rời hạng mục rồi quay lại vẫn còn. Tải lại trang thì câu báo mất.
- Câu báo tắt khi: "Thử lại" thành công; hoặc bấm "Đóng".
- Mọi thao tác vendor mới trong cùng hạng mục — chốt, huỷ chốt, bỏ, kể cả với chính vendor vừa lỗi — bỏ thao tác lỗi của hạng mục đó: câu báo tắt, "Thử lại" của hạng mục đó không còn. Thao tác mới được lưu theo hàng ghi như mọi thao tác khác. (còn thao tác lỗi ở hạng mục khác thì câu báo ở lại cho các thao tác đó, và "Thử lại" chỉ làm lại các thao tác đó)
- "Thử lại" làm lại mọi thao tác lỗi đang báo, theo thứ tự bấm. "Đóng" chỉ tắt câu báo.
- Thao tác ở hạng mục khác vẫn lưu bình thường, không kéo theo thao tác lỗi; câu báo còn.
- Đang có số sửa tay chưa lưu (câu báo sẵn có của màn): số đó vẫn trên màn, chỉ thao tác vendor được trả lại; không có "Đóng"; "Thử lại" lưu cả hai.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-317-bo-luu-co-hoi` · Vùng: `planner/front/budget`. Không sửa back.
- Bất biến đã đọc: `_shared/`, `planner/` (cấp gốc), `planner/front/budget/` inv-001..019. Không đề nghị đổi bất biến nào:
  - inv-001, 017: huỷ chốt thì khoản và số mất; spec chỉ đòi sớm hơn.
  - inv-005 (không xoá khoản ghi xen), inv-012 (không ép hạng mục không chỉnh): giữ nguyên.
- Cùng file với T-316 (đang sửa spec): nút xoá, câu hỏi và nút "Huỷ" / "Xác nhận xoá" cùng khuôn; khoản vendor không đổi "Dự toán" ở cả hai spec; "Bỏ" của từng mục con vẫn không hỏi.
- Không chạm: schema `budget.json`, API, auth, payment, dữ liệu đã lưu.
- Bậc: B. H3 và H4 đổi cách các lần ghi ngân sách phối hợp với nhau. Không lên C: không đổi schema, API, auth, payment, không di trú.

## Tiêu chí chấp nhận và eval
Chung: `node eval/T-317/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only N` (offline, code back thật với R2 giả; in PASS/FAIL; cần `npm ci` ở hai repo).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Nút X và "Bỏ khỏi danh sách" đều hỏi; chưa xác nhận, rời màn khi đang hỏi và "Huỷ" không đổi gì; xác nhận bỏ đúng một vendor (H1) | `--only 1` |
| 2 | Huỷ chốt (thẻ, chi tiết, nhà hàng): không hỏi, khoản và "Đã chốt" cập nhật ngay, đúng sau tải lại (H2) | `--only 2` |
| 3 | Xác nhận bỏ vendor đang chốt (thẻ, chi tiết): cập nhật ngay, đúng sau tải lại (H2) | `--only 3` |
| 4 | Huỷ A rồi: huỷ M, chốt B, kéo thanh và sửa mục con, bỏ mục con và Reset, chốt lại A; câu trả lời máy chủ bị giữ; máy chủ và màn đúng (H3) | `--only 4` |
| 5 | Ghi lỗi (cả huỷ chốt và bỏ vendor): màn trả về bản đã lưu, câu báo còn khi rời/quay lại, "Thử lại", "Đóng" (H4) | `--only 5` |

Trên main (front 1f55f37, worktree sạch): cả 5 đỏ; eval 3 đỏ vì chưa có câu hỏi ở nút X. Trên bản dựng thử ở thư mục tạm (không commit): cả 5 xanh.

Eval 4 cho yêu cầu tới máy chủ ngay nhưng giữ câu trả lời, để lộ cách cài đọc bản cũ rồi ghi đè.

Eval tìm nút X là nút không chữ (hoặc nhãn chứa "Bỏ") trên thẻ có nút "Chốt".

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget): mọi lối bỏ lưu vendor đều hỏi lại; chưa xác nhận thì vendor và khoản vendor còn nguyên. Đo bằng check.cjs --only 1.
- INV-B (planner/front/budget): sau huỷ chốt hoặc bỏ vendor, khoản vendor không còn hiện trước cả khi máy chủ trả lời; không sống lại và không làm mất khoản khác khi chồng các thao tác eval 4 đo. Đo bằng --only 2 và --only 4.
- INV-C (planner/front/budget): huỷ chốt hoặc bỏ vendor đang chốt mà ghi lỗi thì màn khớp bản máy chủ lưu, trừ số sửa tay chưa lưu được giữ trên màn, và có câu báo với "Thử lại". Đo bằng --only 5.

## Không làm
- Không hỏi khi huỷ chốt hay khi "Bỏ" một mục con.
- Không đòi "Chốt" (kể cả đổi sang vendor khác) cập nhật ngay.
- Huỷ chốt làm mất số khoản đã sửa tay; chốt lại ra trung điểm như cũ (hành vi có từ trước).
- Không đổi cách báo lỗi khi "Chốt" không lưu được, hay khi ghi từ chat.
- Không đổi nơi lưu danh sách vendor (NL-04). Không sửa `Vendors.jsx` (màn này không còn lối vào; nếu mở lại phải theo H1).
- TC-PAY-01, TC-ONB-06.

## Câu hỏi mở
không

## Đã sửa (T-317-D1)
- H3: danh sách thao tác chồng thành luật chung một hàng; eval 4 thêm ca giữ câu trả lời máy chủ.
- H4: bỏ "thẻ vẫn ở trạng thái mới"; màn trở về bản máy chủ; nói rõ rời/quay lại; eval 5 đo cả hai lối.
- Bậc A thành B; eval 1 đo rời màn khi đang hỏi; thêm dòng "Không làm" về số sửa tay.

## Đã sửa (T-317-D2)
- H4: "vendor khác cùng hạng mục" thành mọi thao tác vendor mới cùng hạng mục, kể cả chính vendor vừa lỗi; eval 5 thêm ca huỷ A lần nữa rồi chốt lại A.
- INV-C: ghi ngoại lệ số sửa tay chưa lưu.
