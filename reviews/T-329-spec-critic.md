# T-329 · Spec Gate (spec-critic) · 2026-12-24

**Kết luận: QUA.** Spec v1 `products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md`, eval `eval/T-329/check.cjs` `--only 1..5`.
Nhận xét viết trước khi đọc kỹ bàn giao. Có liếc qua bàn giao khi liệt kê file; nó không đổi nhận xét nào.

## 1. Cách hiểu thứ hai (ba cách cài cho mỗi câu)

| Câu | Ba cách cài | Người dùng thấy khác nhau? |
| --- | --- | --- |
| "5 hàng đầu (#1–#5; ít hơn 5 thì mọi hàng) đều ghi Vượt dự toán" | (a) front xét `over` của 5 hàng đầu đã tải; (b) back gửi cờ theo 5 hàng đầu của lần trả đầu; (c) xét theo các hàng **đang hiện** | (a), (b) giống nhau. (c) khác sau "Xem thêm", nhưng điều 3 cấm rõ và eval 3 bắt được. Trường hợp ít hơn 5 hàng mà không rơi vào T-312 điều 3 không xảy ra được: hạng mục ≤ 5 nơi thì mọi nơi đã hiện, nên "đều vượt" cũng là "cả hạng mục vượt". Không hỏng. |
| "thẻ không ở trạng thái cả hạng mục đều vượt" / "còn nơi vừa" | (a) dựa vào `noFit` sẵn có; (b) back tính lại; (c) front tự suy từ số hàng | Như nhau: định nghĩa dựa trên T-312 điều 3 đã cài và đã nằm trong bể (inv-013 (3)). Không hỏng. |
| Điều 1 "Không hiện đoạn tóm tắt. Không có câu nào thay vào" | (a) front ẩn chữ; (b) back trả `whyThoseVendors` rỗng; (c) back viết câu khác | (a), (b) giống nhau; (c) bị chữ "không có câu nào thay vào" loại, eval 1 đo. Không hỏng. |
| Điều 2 "Đầu thẻ ghi Để tham khảo … không thêm dòng nào" | (a) đổi chữ đầu thẻ; (b) đổi chữ đầu thẻ và ẩn luôn dòng "Dự toán đã đổi…/Chưa đọc được dự toán" (dòng này hiện ở trên hàng #1 sau "Xem thêm" khi số đã đổi); (c) như (a), giữ dòng đó | (b) khác (c) chỉ ở ca hiếm: bấm "Xem thêm" sau khi dự toán đã đổi. Điều 4 ("không đổi … nút Xem thêm") và "như hiện nay" cho thấy nên đọc theo (c). **Minor m1**, không chặn. |
| Điều 3 "Xem thêm / Thu gọn không đổi điểm 1 và 2" | (a) trạng thái cố định theo 5 hàng đầu; (b) tính lại theo hàng đang hiện; (c) tính lại sau khi tải thêm từ back | Spec chọn (a) và nói rõ; eval 3 có ca nơi vừa ở hàng 6–10 (ăn hỏi, nhẫn cưới). Đã thử cách (b) trong đầu: eval 3 đỏ. Không hỏng. |
| Nhà hàng tính theo bàn | Trạng thái dựa trên huy hiệu "Vượt dự toán" của T-312 điều 2, nên số bàn và "chưa có số khách thì không vượt" đi theo T-312 | Như nhau; eval có ca nhà hàng 49tr (20 bàn); eval 5 có ca 50tr bằng đúng dự toán. Không hỏng. |
| Dự toán 0 / chưa đặt | B = 0 hoặc không biết B thì theo T-312 không hàng nào vượt, nên trạng thái sai và thẻ giữ như cũ | Không có cách đọc thứ hai. Không có eval riêng; chấp nhận được vì đây là hệ quả của định nghĩa T-312, và inv-013 (2) đã giữ. |
| "Ngoài trạng thái này … giữ y như hiện nay; bằng đúng dự toán là không vượt" | — | Rõ; eval 5 có ba đối chứng (chỉ hạng 5 vừa, chỉ hạng 1 vừa, hạng 1 bằng đúng dự toán). |

## 2. Bất biến

Đã đọc `_shared/`, `planner/`, `planner/vendor/`, `planner/vendor/matching/` (đặc biệt inv-013, inv-009, inv-020) và inv-043 (`planner/vendor/images`, có đo câu tóm tắt).
- inv-013: spec bổ sung chứ không mâu thuẫn. Điều (3) "còn một nơi vừa thì không có câu Chưa tìm thấy…" được giữ, eval 4 đo.
- inv-009, inv-020: đo chữ tóm tắt do back sinh. Nếu Engineering làm ở back và trả rỗng thì hai bất biến này vẫn qua. Không mâu thuẫn.
- inv-043 (2): ca thử có một vendor vừa (priceMax 12 ≤ 20), nằm ngoài trạng thái này. Không mâu thuẫn.
- Gate trên main (`scripts/gate.py T-329`): cả 46 bất biến tầng 2 xanh. Tầng 1: 1–3 đỏ, 4–5 xanh. Không có ERROR hay MANUAL.

## 3. Eval đo hành vi

- Eval chỉ đọc chữ người dùng thấy (innerText) trên vite dev + Chromium + code thật của back. Nó gọi `/api/vendors/match` chỉ để dựng và kiểm điều kiện của ca thử (đủ 5 nơi, không phải `noFit`, câu tóm tắt đối chứng). Sai điều kiện thì thoát mã 2 chứ không tính là đạt, nên không ràng buộc cách cài.
- Chạy trên main (front b223f56, back 765c2bf), log ở `/tmp/claude-0/s/106576737155/scratchpad/t329-sc-{1..5}.log`. Kết quả: 1 đỏ (đoạn "… 5 lựa chọn sát nhu cầu nhất …" ở cả 4 ca), 2 đỏ ("GỢI Ý PHÙ HỢP" ở cả 4 ca), 3 đỏ (trước và sau "Xem thêm"/"Thu gọn"), 4 xanh, 5 xanh. Đỏ đúng lý do.
- Bản mẫu tạm do spec-critic dựng (worktree front, sửa 3 dòng: chỉ ẩn đoạn tóm tắt và đổi đầu thẻ khi 5 hàng đầu đều vượt, đã gỡ): eval 1, 3, 5 và bất biến mới đều xanh. Như vậy spec cài được chỉ ở front, đúng như Product nói.
- Mỗi tiêu chí có đúng một eval.

## 4. Phạm vi Product tự nêu

- (a) Đổi chữ đầu thẻ sang "Để tham khảo": **hợp ý định VEN-15** ("không gợi ý như thể phù hợp"). Chữ "Gợi ý phù hợp" đặt trên 5 nơi đều vượt chính là gợi ý như thể phù hợp. Chữ thay thế dùng lại chữ T-312 đã có. Thay đổi đã ghi trong Diff hành vi để Capu thấy ở bậc B. Không chạm ranh giới cứng.
- (b) Ca lẫn lộn (vd 4/5 vượt) vẫn có "sát nhu cầu nhất" và "vì sao mỗi nơi phù hợp với bạn": đây là phần còn lại đã biết, nằm ngoài brief ("các hàng đang hiện đều vượt"). **Đề nghị Chief mở việc tiếp** (VEN-15 phần 3). Bất biến mới cố ý không khoá ca này.
- (c) Câu chỉ đường: spec theo "chưa", không chặn. Bất biến mới không cấm chữ dưới danh sách, chỉ cấm chữ "tự nhận phù hợp".

## Minor (ghi nhận, không chặn)

- m1: điều 2 "không thêm dòng nào" và điều 1 "chỉ còn …" nên hiểu là không thêm dòng **mới**. Các dòng có sẵn "Dự toán đã đổi, không thêm được vendor…" và "Chưa đọc được dự toán. Thử lại" vẫn giữ như hiện nay. Engineering đừng ẩn chúng.
- m2: Bằng chứng ghi "200 khách", còn eval dựng 20 bàn qua thế giới T-285. Hai con số khớp nhau, nhưng câu trong spec dễ đọc nhầm. Không ảnh hưởng hành vi.

## Bất biến rút (chờ merge, ADR-028)

`eval/T-329/bat-bien-cho-merge/inv-014-dau-danh-sach-vuot-khong-tu-nhan-phu-hop.sh` + `lib/dau_danh_sach_vuot.cjs`. Vùng đích `planner/vendor/matching`; Chief đặt số khi đưa vào bể.
- Khẳng định: 5 hàng đầu đều "Vượt dự toán" và hạng mục còn nơi vừa thì chữ của thẻ ngoài các hàng không có "phù hợp", "sát nhu cầu", "hợp nhất", "hợp với bạn". Áp cho lúc mới hiện, sau "Xem thêm" và sau "Thu gọn".
- Cố ý không khoá: chữ đầu thẻ cụ thể, việc dưới danh sách trống, ca lẫn lộn.
- Kết quả: trên main ĐỎ (đúng); trên bản mẫu XANH. Gốc HQ dò ngược tới `scripts/gate.py`, không đếm cấp. Mã 2 tính là FAIL.
