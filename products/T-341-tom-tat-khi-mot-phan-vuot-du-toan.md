# Spec T-341: một phần 5 hàng đầu vượt dự toán thì đoạn tóm tắt chỉ gọi nơi không vượt là "phù hợp"

## Ý định
Phần còn lại của VEN-15: khi trong 5 hàng đầu có nơi vượt dự toán và có nơi không, đoạn tóm tắt không được gọi những nơi vượt là phù hợp; những nơi còn lại vẫn được gọi là phù hợp. Nguồn: `board/T-341.md`, `reviews/T-329-spec-critic.md` điểm (b).

## Bằng chứng
Đo trên front main `4069b7c` + code back cây main `d4c22e6`, pool vendor thật, 20 bàn.
- **Đoạn tóm tắt không do AI/LLM sinh.** Đó là câu ghép theo khuôn cố định trong back (`lib/vendorMatcher.js`, `whyThoseVendors`); front chỉ hiện ra với hiệu ứng gõ chữ. Eval không gọi dịch vụ trả phí nào.
- Nhẫn cưới 4tr: 4/5 hàng "Vượt dự toán" mà dưới danh sách ghi "… đây là 5 lựa chọn sát nhu cầu nhất ở TP.HCM. Giá dao động 3,8–8,4tr. Mở chi tiết để xem vì sao mỗi nơi phù hợp với bạn."
- Ăn hỏi 9tr: hạng 1 vượt mà đoạn ghi "Nơi đứng đầu hợp với bạn nhất".
- Tái hiện: eval 1–3, đỏ trên main.
- Tác động tới người dùng thật: GIẢ ĐỊNH, tự tin ~60% (chưa có dữ liệu sử dụng).

## Giả thuyết
Nếu đoạn tóm tắt tách rõ nơi vượt và nơi còn lại, cặp đôi không tưởng nơi quá tầm là gợi ý hợp túi tiền. Chỉ số bảo vệ: số `vendor_viewed`/ngày không giảm.

## Hành vi (người dùng thấy gì)

**Phạm vi:** đoạn chữ dưới danh sách vendor trong khung chat (thẻ mở bằng nút "Tìm …" của hạng mục).

**Trạng thái "lẫn lộn":** đúng khi cả hai điều sau đúng với **5 hàng đầu** của danh sách (#1–#5; ít hơn 5 hàng thì mọi hàng):
- có ít nhất một hàng ghi "Vượt dự toán" (theo T-312 điều 2);
- có ít nhất một hàng không ghi "Vượt dự toán" (bằng đúng dự toán, chưa có giá, hay chỉ có "Đến Ytr" đều thuộc nhóm này, theo T-312).

Ở trạng thái "lẫn lộn":
1. **Cả đoạn tóm tắt hiện nay được thay** bằng đúng một đoạn sau, không kèm câu nào khác (không giữ câu về gu, lịch, khoảng giá):

   > Trong {n} nơi đầu, {m} nơi vượt dự toán, bạn xem để tham khảo. {k} nơi còn lại là gợi ý phù hợp với bạn.

   `n` = số hàng được xét (tối đa 5); `m` = số hàng trong đó ghi "Vượt dự toán"; `k` = n − m. Số viết bằng chữ số. Vị trí và hiệu ứng gõ chữ như đoạn hiện nay.
2. Đoạn này chỉ tính theo 5 hàng đầu. Bấm "Xem thêm" (dù hàng 6 trở đi vượt hay không) hay "Thu gọn" không đổi chữ nào trong đoạn.
3. Mọi thứ khác giữ nguyên: đầu thẻ "Gợi ý phù hợp", tên hạng mục, dòng "Theo dự toán …", các hàng và thứ tự, "Vượt dự toán" hay % và nhãn của từng hàng, dải "PHÙ HỢP NHẤT", "Chạm card để xem chi tiết", nút "Xem thêm"/"Thu gọn", và các dòng báo có sẵn ("Dự toán đã đổi…", "Chưa đọc được dự toán…").

**Ngoài trạng thái "lẫn lộn"**, giữ y như hiện nay:
- không hàng nào trong 5 hàng đầu vượt: đoạn tóm tắt cũ, nguyên văn;
- cả 5 hàng đầu vượt (T-329): không có đoạn nào, đầu thẻ "Để tham khảo";
- cả hạng mục vượt (T-312 điều 3): hai câu "Chưa tìm thấy vendor phù hợp…", không có đoạn tóm tắt.

Trạng thái thuộc về từng thẻ, theo dữ liệu thẻ đó đã hiện: dự toán đổi sau đó không sửa thẻ đã in (như hiện nay).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (bản mẫu chỉ sửa front là đủ xanh cả 5 eval) · Nhánh: `t-341-tom-tat-lan-lon` · Vùng: `planner/vendor/matching`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/vendor/` (gồm inv-003, inv-020, inv-022, inv-023), `planner/vendor/matching/` (gồm inv-009, inv-013, inv-014). Spec không đổi khẳng định nào. Câu mới cố ý không nói "trong dự toán"/"vừa túi tiền": nhóm còn lại có thể gồm nơi giá đoán hoặc chưa có giá (inv-003). Bản mẫu xanh inv-013 và inv-014.
- Không chạm: xếp hạng, điểm, lọc (ADR-026, ADR-183), giá, dự toán, payment, auth, schema, dữ liệu người dùng. Không thêm lời gọi LLM.
- Bậc lưới lọc đề xuất: **B** (theo brief): đổi điều người dùng thấy ở gợi ý vendor.
- `eval/T-329/check.cjs --only 5` khẳng định đoạn cũ còn nguyên ở ca lẫn lộn. Spec này **thay** đúng điểm đó của T-329 ("Không làm", ca lẫn lộn), nên eval ấy sẽ đỏ sau khi ship: đúng như dự kiến, không sửa file cũ. Nó không nằm trong bể.

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`; cần `node_modules` ở front. Offline: vite dev + Chromium + code thật của back + pool thật. Chỉ đo chữ người dùng thấy. Mã 2 = dữ liệu pool đổi làm ca thử hết đúng. Chạy lần lượt, không song song. Repo lấy từ `TOHONG_FRONT_REPO` / `TOHONG_BACK_REPO` (hoặc `--repo` / `--back`), mặc định `/home/user/tohong-front`, `/home/user/tohong-back`.

| # | Tiêu chí (có/không) | Eval | Trên main |
| --- | --- | --- | --- |
| 1 | 4/5 vượt (nhẫn cưới 4tr; ăn hỏi 1,5tr; nhà hàng 50tr, có hàng bằng đúng dự toán): đoạn dưới danh sách đúng từng chữ | `node eval/T-341/check.cjs --only 1` | ĐỎ |
| 2 | 1 hoặc 2 nơi vượt (chỉ hạng 1; chỉ hạng 5; nhà hàng theo bàn hạng 4–5): đúng chữ, đúng số | `node eval/T-341/check.cjs --only 2` | ĐỎ |
| 3 | "Xem thêm" rồi "Thu gọn": đoạn không đổi | `node eval/T-341/check.cjs --only 3` | ĐỎ |
| 4 | Không đổi ở ca lẫn lộn: đầu thẻ, thứ tự hàng, huy hiệu/% và nhãn, dải "PHÙ HỢP NHẤT", nút "Xem thêm" | `node eval/T-341/check.cjs --only 4` | xanh (giữ) |
| 5 | Đối chứng: không hàng nào vượt giữ đoạn cũ; cả 5 vượt vẫn không đoạn, "Để tham khảo" | `node eval/T-341/check.cjs --only 5` | xanh (giữ) |

Đã kiểm 2026-12-25: trên main 1–3 đỏ đúng lý do, 4–5 xanh; trên bản mẫu (dựng tạm ngoài repo) cả 5 xanh.

Không có eval riêng cho: danh sách ít hơn 5 hàng mà lẫn lộn (pool hiện không có ca); thẻ đã in khi dự toán đổi (inv-013 điểm 4 đã đo việc giữ danh sách cũ); cả hạng mục vượt (inv-013 điểm 3).

## Bất biến đề xuất (tầng 2)
**planner/vendor/matching · danh sách lẫn lộn không gọi chung là phù hợp:** khi 5 hàng đầu có cả hàng "Vượt dự toán" lẫn hàng không vượt, chữ dưới danh sách không gọi cả nhóm hay nơi đứng đầu là phù hợp: không có "sát nhu cầu", "hợp nhất", "mỗi nơi phù hợp", "đứng đầu hợp"; lúc mới hiện, sau "Xem thêm", sau "Thu gọn". Đo trên các ca của `--only 1..3` bằng cấm chữ, không khoá nguyên văn câu mới (để Capu còn chỉnh lời).

## Không làm
- Không đổi đầu thẻ ở ca lẫn lộn (xem câu hỏi mở).
- Không đổi xếp hạng, không đẩy nơi không vượt lên đầu, không ẩn vendor vượt.
- Không đổi đoạn tóm tắt khi không hàng nào vượt, không đổi thẻ chi tiết, so sánh, chat tự do.

## Câu hỏi mở
Capu: ở ca lẫn lộn, đầu thẻ vẫn ghi "Gợi ý phù hợp" trên cả danh sách, được không? Đề xuất: giữ (ý định chỉ nói đoạn tóm tắt, và danh sách còn nơi phù hợp). Không chặn việc: spec làm theo "giữ".
