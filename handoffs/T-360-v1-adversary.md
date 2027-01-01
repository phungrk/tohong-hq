---
type: handoff
task: T-360
from: adversary
to: chief-of-staff
version: 1
fixes: []
confidence: high
sources: ["https://github.com/phungrk/tohong-back/pull/123", "eval/T-360/gate-latest.json", "eval/T-360/adv-01.sh"]
cost: "$0.00"
reversible: yes
---
Đã làm: Code Gate cho PR https://github.com/phungrk/tohong-back/pull/123 (head `5653e7ac125ff035843ee0173e23c2bb5c27e926`). Kết luận: chấp nhận, bậc A.
Diff hành vi:
  - Trước: kiểm tra tự động của máy chủ đỏ từ cuối 12/2026, chặn đẩy ảnh vendor.
  - Sau: kiểm tra tự động xanh dù chạy ngày nào, múi giờ nào.
  - Không đổi: nhãn giá người dùng thấy, gồm "Giá cũ" sau 180 ngày.
Code Gate (eval/T-360/gate-latest.json): GREEN — tầng 1 1/1 · tầng 2 14/14 · tầng 3 1/1 (adv-01)
Đối chiếu tiêu chí:
  1. npm test 0 fail: đạt — 302/302 hôm nay; và 302/302 ở 6 ngày/TZ giả lập (28/12/2026 UTC, 27/12 17:30Z VN, 01/01/2027 16:59Z VN, 30/06/2027 LA, 29/02/2028 Kiritimati, 31/12/2030).
  2. Thứ tự nguồn giá không bị nới: đạt — chỉ ca legacy nhận ngày cố định 15/07/2026; ba ca admin xác minh / admin / ước tính giữ nguyên.
  3. Nhãn "Giá cũ" vẫn kiểm bằng dữ liệu cũ thật: đạt — ca ranh giới 27/12 vs 28/12/2026 giữ nguyên; đột biến 180→179, 180→181 và bỏ nhánh "Giá cũ" đều làm test đỏ.
  4. Không đổi code sản phẩm: đạt — diff chỉ `test/test_vendor_price.js` (+2 −1); không có skip/only, không bí mật.
Eval đối kháng đã thử (xanh hết, không evalplus):
  - adv-01: 9 ngày giả lập (ranh giới 180 ngày từng giây, năm nhuận, 2035) × 5 TZ; tự kiểm preload có tác dụng.
  - Đối chứng: bản test trước PR đỏ ở 01/01/2027, xanh ở 01/07/2026 — preload giả ngày thật sự tác dụng.
  - 3 đột biến quy tắc 180 ngày (ở bản sao nháp) đều bị bắt.
  - Cả npm test ở 6 ngày/TZ giả lập.
Còn lại: sau merge chạy lại sync-vendor-pool, xác nhận ảnh đã lên.
Rủi ro: thấp. Ghi chú ngoài phạm vi: `test_vendor_price.js` dòng 73–75 vẫn dùng `Date.now()` nhưng cho nguồn không phụ thuộc ngày, nên vô hại.
Kết quả nằm ở: https://github.com/phungrk/tohong-back/pull/123
