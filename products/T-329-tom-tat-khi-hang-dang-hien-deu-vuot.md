# Spec T-329: 5 hàng đầu đều vượt dự toán thì thẻ danh sách không gọi là "phù hợp"

## Ý định
Phần tiếp của VEN-15 (UAT lần 3): không gợi ý như thể phù hợp khi vendor vượt dự toán. T-312 điều 3 chỉ xử lý ca **cả hạng mục** vượt. Ca còn lại: 5 hàng đầu đều "Vượt dự toán" nhưng hạng mục còn nơi vừa nằm ngoài. Nguồn: `board/T-329.md`, phát hiện của adversary ở Code Gate T-328.

## Bằng chứng
Đo trên front main `b223f56` + code thật back main `765c2bf`, pool vendor thật, 200 khách.
- Trang điểm 1tr (233 nơi): 5/5 hàng "Vượt dự toán", đầu thẻ ghi "GỢI Ý PHÙ HỢP", dưới danh sách ghi "Với khoảng 1tr cho làm đẹp, đây là 5 lựa chọn sát nhu cầu nhất ở TP.HCM. Bạn mở chi tiết từng nơi để xem Tơ Hồng đánh giá nhé."
- Cùng hiện tượng: ăn hỏi 1tr (nơi vừa đầu tiên ở hạng 9), nhẫn cưới 1tr (hạng 6), nhà hàng 49tr.
- Các câu kết khác của đoạn này là "Nơi đứng đầu hợp với bạn nhất …" và "… vì sao mỗi nơi phù hợp với bạn." (`tohong-back/lib/vendorMatcher.js`, `whyThoseVendors`).
- Lệnh tái hiện: eval 1–3 dưới đây, đỏ trên main.
- Tác động tới người dùng thật: GIẢ ĐỊNH, tự tin ~60% (chỉ có UAT và Code Gate, chưa có dữ liệu sử dụng).

## Giả thuyết
Nếu thẻ không còn gọi một danh sách toàn vượt dự toán là "phù hợp", cặp đôi không tưởng đó là gợi ý hợp túi tiền. Chỉ số bảo vệ: số `vendor_viewed`/ngày không giảm.

## Hành vi (người dùng thấy gì)

**Phạm vi:** thẻ danh sách vendor trong khung chat (thẻ mở bằng nút "Tìm …" của hạng mục).

**Trạng thái "đầu danh sách đều vượt":** đúng khi cả ba điều sau đúng:
- thẻ có ít nhất một hàng;
- **5 hàng đầu** của danh sách (#1–#5; ít hơn 5 hàng thì mọi hàng) đều ghi "Vượt dự toán" (theo T-312 điều 2);
- thẻ không ở trạng thái "cả hạng mục đều vượt" (T-312 điều 3; trạng thái đó giữ nguyên như hiện nay).

Ở trạng thái "đầu danh sách đều vượt":
1. Không hiện đoạn tóm tắt. Không có câu nào thay vào: dưới các hàng chỉ còn "Chạm card để xem chi tiết" và nút "Xem thêm …" hoặc "Thu gọn".
2. Đầu thẻ ghi **"Để tham khảo"** thay cho "Gợi ý phù hợp" (đúng chữ đang dùng ở T-312 điều 3). Tên hạng mục và dòng "Theo dự toán …" giữ nguyên; không thêm dòng nào.
3. Trạng thái chỉ tính theo 5 hàng đầu. Bấm "Xem thêm" (kể cả khi hàng 6 trở đi có nơi vừa dự toán) hay "Thu gọn" không làm đổi điểm 1 và 2.
4. Các hàng, thứ tự, huy hiệu "Vượt dự toán", dải "PHÙ HỢP NHẤT" (theo T-312) và nút "Xem thêm" không đổi. Nơi vừa dự toán ở hàng 6 trở đi vẫn hiện điểm % và nhãn như thường.

**Ngoài trạng thái này** (ít nhất một trong 5 hàng đầu không ghi "Vượt dự toán", dù chỉ một hàng, ở vị trí nào; bằng đúng dự toán là không vượt): đầu thẻ và đoạn tóm tắt giữ y như hiện nay.

Trạng thái thuộc về từng thẻ, theo dữ liệu thẻ đó đã hiện: dự toán đổi sau đó không sửa thẻ đã in (như hiện nay).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (bản mẫu chỉ sửa front là đủ xanh cả 5 eval) · Nhánh: `t-329-tom-tat-vuot-du-toan` · Vùng: `planner/vendor/matching`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/vendor/`, `planner/vendor/matching/`. Spec không đổi khẳng định nào. Bản mẫu (dựng tạm ngoài repo) xanh cả 13 bất biến của `planner/vendor/matching` và `eval/T-300/check_4`.
- Không chạm: xếp hạng, điểm, lọc (ADR-026, ADR-183), giá, dự toán, payment, auth, schema, dữ liệu người dùng, số lần gọi LLM.
- Bậc lưới lọc đề xuất: **B** (theo brief): đổi điều người dùng thấy ở gợi ý vendor.

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`; cần `node_modules` ở hai repo. Offline: vite dev + Chromium + code thật của back + pool thật. Chỉ đo chữ người dùng thấy. Mã 2 = dữ liệu pool đổi làm ca thử hết đúng.

| # | Tiêu chí (có/không) | Eval | Trên main |
| --- | --- | --- | --- |
| 1 | Đầu danh sách đều vượt (trang điểm, ăn hỏi, nhẫn cưới 1tr; nhà hàng 49tr): không đoạn tóm tắt, không chữ thay thế | `node eval/T-329/check.cjs --only 1` | ĐỎ |
| 2 | Cùng bốn ca: đầu thẻ ghi "Để tham khảo", không thêm dòng nào | `node eval/T-329/check.cjs --only 2` | ĐỎ |
| 3 | "Xem thêm" rồi "Thu gọn", kể cả khi lộ ra nơi vừa: vẫn như tiêu chí 1 và 2 | `node eval/T-329/check.cjs --only 3` | ĐỎ |
| 4 | Không đổi: hàng đúng thứ tự back trả, mỗi hàng "Vượt dự toán", còn nút "Xem thêm", không có hai câu "Chưa tìm thấy vendor…" | `node eval/T-329/check.cjs --only 4` | xanh (giữ) |
| 5 | Đối chứng: chỉ hạng 5 vừa; chỉ hạng 1 vừa; hạng 1 bằng đúng dự toán thì giữ "Gợi ý phù hợp" và đoạn tóm tắt | `node eval/T-329/check.cjs --only 5` | xanh (giữ) |

Repo lấy từ `TOHONG_FRONT_REPO` / `TOHONG_BACK_REPO` (hoặc `--repo` / `--back`), mặc định `/home/user/tohong-front`, `/home/user/tohong-back`.

Đã kiểm 2026-12-24: trên main 1–3 đỏ đúng lý do, 4–5 xanh; trên bản mẫu cả 5 xanh.

Không có eval riêng cho: danh sách ít hơn 5 hàng (pool không có ca vừa "ít hơn 5 hàng" vừa không rơi vào T-312 điều 3); thẻ đã in khi dự toán đổi (inv-013 điểm 4 đã đo việc giữ nguyên danh sách cũ).

## Bất biến đề xuất (tầng 2)
**planner/vendor/matching · đầu danh sách đều vượt thì thẻ không tự nhận là phù hợp:** khi 5 hàng đầu của thẻ danh sách đều "Vượt dự toán", phần chữ của thẻ ngoài các hàng không có "phù hợp", "sát nhu cầu", "hợp nhất", "hợp với bạn"; còn một trong 5 hàng đầu vừa thì luật này không áp. Đo bằng `--only 2..3` cộng phần cấm chữ của `--only 1`. Khi rút vào bể, không đưa phần "không có chữ nào dưới danh sách" vào bất biến (để câu chỉ đường sau này, nếu Capu muốn, không bị chặn).

## Không làm
- Không đổi xếp hạng, không đẩy nơi vừa dự toán lên đầu, không ẩn vendor vượt.
- Không đổi nhãn "(ước tính)" (T-312 phần E, T-333).
- Không sửa ca lẫn lộn (một số trong 5 hàng đầu vượt, một số vừa): đoạn tóm tắt giữ nguyên, kể cả câu "vì sao mỗi nơi phù hợp với bạn". Đây là phần còn lại đã biết.
- Không đổi thẻ chi tiết, so sánh, chat tự do.

## Câu hỏi mở
Capu: ở trạng thái này có muốn thêm một câu chỉ đường, ví dụ "Còn nơi vừa dự toán, bạn bấm Xem thêm"? Đề xuất: chưa (nơi vừa có thể ở rất xa trong danh sách nên một lần "Xem thêm" chưa chắc thấy). Không chặn việc: spec làm theo "chưa".
