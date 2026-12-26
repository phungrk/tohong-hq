---
type: review
task: T-340
from: adversary
to: chief-of-staff
subject: tohong-front#115 head 78021b1 (5 hàng đầu đều vượt dự toán thì thẻ không gọi là "phù hợp")
verdict: CHẤP NHẬN (bậc B: Capu đọc diff hành vi trong handoffs/T-340-v1.md, 48 giờ không phản đối thì Chief of Staff merge)
gate: GREEN 56/56 (tầng 1 5/5 · tầng 2 46/46 · tầng 3 5/5), eval/T-340/gate-latest.json lúc 2026-12-24T10:01, worktree sạch /home/user/wt/t340-adv @ 78021b1
sources: [board/T-340.md, products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md, reviews/T-329-spec-critic.md, handoffs/T-340-v1.md, eval/T-340/gate-latest.json, eval/T-340/lib/adv.cjs]
---

## Kết luận
- Gate máy GREEN 56/56 trên worktree sạch. Bất biến chờ merge `eval/T-329/bat-bien-cho-merge/inv-014-*.sh` chạy riêng trên 78021b1: PASS.
- Không tìm được input phá. Không có evalplus, không có reject.
- Diff: `VendorChatCards.jsx` +3/-2, `listHead.js` mới (5 dòng), test đơn vị, script npm, hai ảnh chụp.
- Ảnh chụp chỉ có vendor của pool công khai. Không có bí mật, không có dữ liệu người dùng thật. Không tắt eval hay test nào. Không chạm `AppChat.jsx`, `index.css`.

## Ghi chú về lần gate đầu
- Lần chạy đầu (09:50) ĐỎ ở tầng 1 `--only 5`: "FAIL (không chạy được) không thấy thẻ danh sách (trang tự nạp lại?)".
- Nguyên nhân: adversary chạy eval tầng 3 cùng lúc với gate, máy bị quá tải. Đây là lỗi dựng ca thử, không phải lỗi code.
- `--only 5` chạy riêng hai lần: PASS cả hai. Gate chạy lại một mình: GREEN. Không phân loại thành code hay spec.

## Cách sửa (đọc code)
- `topAllOver(vendors)` xét `vendors.slice(0, 5)` của toàn bộ danh sách đã tải (không theo hàng đang hiện). Hàng tải thêm được nối vào sau, nên 5 hàng đầu không đổi khi "Xem thêm".
- `topOver = !noFit && …`: trạng thái T-312 điều 3 giữ nguyên.
- `over` lấy từ `match.overBudget` của back. Front không tự tính, nên ca nhà hàng theo bàn và "chưa có số khách" đi theo T-312.
- Dòng "Dự toán đã đổi…" và "Chưa đọc được dự toán" không bị đụng (minor m1 của spec-critic).

## Eval đối kháng đã thử (5, cả 5 XANH trên PR, cả 5 ĐỎ trên main b223f56 đúng lý do)
1. `eval/T-340/adv-01-it-hon-5-hang.cjs`: danh sách ít hơn 5 hàng (cắt phản hồi của back thật, total = số hàng, không noFit).
   - 3 hàng đều vượt: "Để tham khảo", không có tóm tắt.
   - 3 hàng, hàng 3 vừa: giữ "Gợi ý phù hợp" và tóm tắt.
   - 1 hàng vượt: "Để tham khảo".
2. `adv-02-du-toan-doi-giua-chung.cjs`: thẻ trang điểm 1tr đã in, lưu dự toán 30tr, bấm "Xem thêm" trên thẻ cũ.
   - Kết quả: vẫn "Để tham khảo", vẫn 5 hàng "Vượt dự toán", dòng "Dự toán đã đổi…" vẫn hiện.
   - "Tìm" lần hai in thẻ mới 30tr, có "Gợi ý phù hợp" và tóm tắt. Thẻ cũ không đổi.
3. `adv-03-chua-doc-duoc-du-toan.cjs`: ăn hỏi 1tr, đọc dự toán lỗi 500 khi bấm "Xem thêm".
   - Kết quả: dòng "Chưa đọc được dự toán. Thử lại" hiện, thẻ vẫn "Để tham khảo".
   - "Thử lại" thì ra hàng 6–10 có nơi vừa. Sau đó "Thu gọn": vẫn như vậy.
4. `adv-04-xem-them-thu-gon-nhieu-lan.cjs`: nhẫn cưới 1tr, ba vòng "Xem thêm"/"Thu gọn" (vòng 1 tải từ back, vòng 2–3 mở hàng đã có).
   - Mỗi lần: đầu thẻ đúng, không tóm tắt, 5 hàng đầu không đổi, nơi vừa ở hàng 6+ vẫn có %.
5. `adv-05-nha-hang-bien-ban.cjs`: nhà hàng 20 bàn, nơi rẻ nhất 2,5tr/bàn = 50tr.
   - 49,9tr (thiếu 100 nghìn): "Để tham khảo", kể cả sau "Xem thêm"/"Thu gọn".
   - 50,1tr: giữ "Gợi ý phù hợp" và tóm tắt.
- Khung chung: `eval/T-340/lib/adv.cjs`, cùng thế giới với `eval/T-329/check.cjs` (vite dev + Chromium + code thật của back + pool thật).
- Chạy trên main: cả 5 ĐỎ với "GỢI Ý PHÙ HỢP" và câu "… 5 lựa chọn sát nhu cầu nhất …". Eval phân biệt được code đúng và code sai.

## Ngoài phạm vi (không thử thành eval)
- Chat gợi ý vendor qua chat tự do, thẻ chi tiết ("Phân tích AI · n% phù hợp"), bảng so sánh: spec ghi "Không đổi thẻ chi tiết, so sánh, chat tự do".
- Ca lẫn lộn (vd 4/5 vượt) vẫn có "vì sao mỗi nơi phù hợp với bạn": phần còn lại đã biết, spec-critic đã đề nghị mở việc tiếp.

## Minor (ghi nhận, không chặn)
- Thẻ tự gọi lại back khi `coupleId` đổi (có từ trước, `useEffect [catId, coupleId]`). Khi đó trạng thái được tính lại theo dữ liệu mới. Không do diff này gây ra, không có ca thử thật.
- Rủi ro rebase với tohong-front#114 (T-333), như bàn giao đã nêu.

## Không đưa vào bể
- adv-01..05 đều cụ thể cho thẻ danh sách của việc này. inv-014 (chờ merge) đã khoá khẳng định chung của vùng. Không rút bất biến mới.
