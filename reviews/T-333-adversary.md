---
type: review
task: T-333
from: adversary
to: chief-of-staff
subject: tohong-back#120 head 3afb4e9 (merge trước) + tohong-front#114 head 69ee916 (merge sau), giá đoán kèm "(ước tính)" (T-312 phần E)
verdict: CHẤP NHẬN (bậc B: Capu đọc diff hành vi trong handoffs/T-333-v1.md, không phản đối trong 48 giờ thì Chief of Staff merge)
gate: GREEN 52/52 (tầng 1 3/3 · tầng 2 46/46 · tầng 3 3/3), eval/T-333/gate-latest.json lúc 2026-12-24T09:24, worktree sạch /home/user/wt/t333-adv-f @ 69ee916 và /home/user/wt/t333-adv-b @ 3afb4e9
sources: [handoffs/T-333-v1.md, products/T-312-gia-uoc-tinh-va-vuot-du-toan.md, decisions/2026-12-23-adr-215-t312-uoc-tinh-co-va-bao-loi-chot-vendor.md, eval/T-312/check.cjs, eval/T-333/gate-latest.json]
---

## Kết luận
- Gate máy GREEN 52/52 trên worktree sạch, chạy hai lần (lần một 49/49 trước khi có eval tầng 3, lần hai 52/52).
- Không tìm được input phá: 3 eval đối kháng, cả 3 XANH. Không có evalplus, không có reject.
- Hai PR đều dựng thẳng trên main hiện tại (front b223f56, back 765c2bf), không xung đột. Mỗi PR chỉ chứa thay đổi của việc này.
- Diff: không có bí mật, không tắt test hay eval. Hai ảnh chụp chỉ có tên vendor của pool, không có dữ liệu người dùng.

## Đã soát mọi bề mặt in giá (đọc code, đối chiếu điều 1.1–1.9)
- Mọi vendor ở chat đi qua `adaptVendor`: danh sách, xem thêm, chi tiết, thẻ chọn, bảng so sánh. Hàm này giữ `priceBasis`; chữ giá đi qua `vendorPriceText`, có hậu tố.
- Câu tiết kiệm, ô Giá, đầu thẻ chi tiết (`HeadPrice`, hậu tố in nhỏ hơn, innerText giữ đủ chữ): có hậu tố.
- Ngân sách: hàng đã lưu và đầu sheet dùng `savedPriceBasis`, tức loại giá lúc lưu, còn bản ghi từ trước thì theo `/status`. Câu "Giá hiện tại" theo `info.price_basis`.
- Bản ghi trên máy là JSON, nên `priceBasis: null` vẫn còn khoá. Vì vậy vendor lưu khi chưa là giá đoán không bị gắn nhầm.
- Câu "Giá thấp nhất" dùng `noFit.minPriceEstimated` của back. Back xét toàn bộ `results` (cả ngoài trang đang trả), làm tròn 1e-6 như `isOverBudget`.
- Không còn bề mặt nào khác in giá riêng của vendor phía cặp đôi:
  - tóm tắt dưới danh sách đã bỏ giá đoán khỏi "giá dao động" (H5);
  - chip theo bàn không ra với giá đoán;
  - số "Đã chốt", "Còn dư", "Vượt" là số ngân sách, spec không cho thêm hậu tố;
  - khối AI và đường chat Python nằm ngoài phạm vi theo spec;
  - Dashboard, ConnectSheet không in giá.

## Eval đối kháng đã thử (3, eval/T-333/adv-*, cả 3 XANH, gate tự chạy ở tầng 3)
1. `adv-01-chu-gia-bien.mjs`: chữ giá ở biên, đo trên hàm thật của front.
   - Hai đầu cùng chữ sau làm tròn (4,04/3,96 thành "4tr (ước tính)"); theo bàn; chỉ đầu trên theo bàn.
   - Giá rỗng hoặc không phải số thì "Chưa có giá", không hậu tố. Đầu dưới 0 vẫn là giá đoán.
   - Loại giá lạ ("estimate", viết hoa, có dấu cách, rỗng) không bị gắn "(ước tính)".
   - Lúc lưu khác hiện tại theo cả hai chiều; back trả null hoặc chưa trả. XANH.
   - Trên main: không chạy được (thiếu hàm), nên chỉ dùng cho việc này, không làm bất biến.
2. `adv-02-gia-thap-nhat-bien.mjs`: điều 1.9 trên `computeMatches` thật của back.
   - Bằng nhau chỉ do sai số (0,1+0,2 với 0,3); rẻ nhất nằm ngoài trang đang trả, theo cả hai chiều; trộn estimate_category với estimate_default.
   - Pool cũ không có loại giá; nhà hàng theo bàn (2,2 × 20 = 44); vendor giá đoán rẻ nhất bị lọc (khác thành phố, chưa xác minh, sao thấp). XANH.
   - Trên main ĐỎ, vì chưa có trường `minPriceEstimated`.
3. `adv-03-loai-gia-luc-luu.cjs`: chạy trình duyệt với back thật. Ba bản ghi đã lưu:
   - lưu lúc chưa là giá đoán, nay back trả giá đoán: hàng và sheet không có "ước tính";
   - lưu lúc là giá đoán 0,7tr, nay có nguồn và giá khác: hàng và đầu sheet ghi "0,7tr (ước tính)", còn câu "Giá hiện tại" không có "ước tính";
   - vendor đã lưu từ trước nhưng không còn ở back (`/status` trả null): vẫn hiện "5tr–8tr" trơn, không lỗi.
   - XANH trên PR, ĐỎ trên main. Eval 3 của T-312 không chạm hai chiều "lúc lưu khác hiện tại" này.

## Rủi ro Engineering nêu: đã kiểm
- Front merge trước back: câu "Giá thấp nhất" thiếu hậu tố vì `minPriceEstimated` không có. Đúng như bàn giao, không hỏng gì khác. Phải giữ đúng thứ tự merge: back#120 trước, front#114 sau.
- Vendor lưu từ trước mà lỗi mạng thì không có chữ: spec cho phép. adv-03 đo ca gần nhất (back không còn vendor).
- Tab Vendor (`Vendors.jsx`) không gắn vào app và nằm ngoài phạm vi. Code dùng cùng hàm nên không lệch.

## Minor (ghi nhận, không chặn)
- Bản ghi lưu từ trước T-193 mà lúc lưu chưa có giá thì `priceTotal = 0`, `priceMax = null`, và màn hiện "Từ 0tr".
  - Có thêm việc này, màn hiện "Từ 0tr (ước tính)".
  - Gốc là khuôn T-301/T-193 (bản ghi cũ mất phân biệt null với 0), không do diff này.
  - Nếu muốn sửa, đó là ý định mới cho `product`.

## Bất biến đề xuất (chờ merge, ADR-028)
- `eval/T-333/bat-bien-cho-merge/inv-022-gia-doan-khong-dung-tron.sh`, vùng `planner/vendor`, nội dung "giá đoán không đứng trơn".
  - Cách đo: chạy eval T-312 `--only 1, 2, 3`.
  - Tìm gốc HQ bằng cách dò ngược tới `scripts/gate.py`, không đếm cấp. `_shared/inv-004` vẫn đạt.
- Đã kiểm trên main hiện tại (front b223f56 + back 765c2bf): ĐỎ, mã thoát 1, cả ba `--only` đều FAIL đúng lý do (giá đoán đứng trơn ở danh sách, chi tiết, thẻ chọn, bảng, hàng đã lưu, sheet, "Giá hiện tại", "Giá thấp nhất").
- Trên PR: XANH (cùng ba eval tầng 1 của gate).
- Số 022 là số trống kế tiếp trong `eval/invariants/planner/vendor/`. Chief of Staff đổi số nếu cần khi chép vào bể sau khi cả hai PR merge.
- Đề nghị chép kèm `adv-03` thành bất biến thứ hai của cùng vùng: nó đo hành vi chung "loại giá lúc lưu" cho mọi việc chạm vendor đã lưu, và đỏ trên main.

## Việc tiếp theo
- Bậc B: Capu đọc Diff hành vi trong handoffs/T-333-v1.md. Không phản đối trong 48 giờ thì Chief of Staff merge back#120 trước, front#114 sau. Adversary không merge.
- Các worktree /home/user/wt/t333-adv-{f,b,fmain,bmain} đã xoá.
