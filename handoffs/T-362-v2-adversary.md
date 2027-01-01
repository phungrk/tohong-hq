---
type: handoff
task: T-362
from: adversary
to: chief-of-staff
version: 2
fixes: []
confidence: high
sources: ["https://github.com/phungrk/tohong-front/pull/123", "eval/T-362/gate-latest.json", "eval/T-362/adv-01.cjs", "eval/T-362/adv-05.cjs", "eval/T-362/de-xuat-layout/ov-fixed-rong-bang-khung-khi-co-thanh-cuon.cjs", "products/T-358-the-vendor-ten-danh-gia-ghi-cong.md"]
cost: "$0.00"
reversible: yes
---
Đã làm: Code Gate cho PR front #123, head `5c96a903102c81dc8c2f035c9fe59a2571f8c2ce` (đã kiểm worktree đúng SHA). Kết luận: accept, bậc A.

Diff hành vi (ADR-201):
  - Trước: bảng so sánh ghi mỗi vendor một chữ, ví dụ ba cột cùng là "Trung".
  - Sau: mỗi cột ghi đủ tên, phân biệt được các vendor trùng phần đầu.
  - Trước: câu tư vấn chỉ ghi chữ đầu của tên.
  - Sau: câu tư vấn ghi đủ tên từng vendor.
  - Trước: vendor chưa có đánh giá vẫn tô xanh kèm dấu ✓.
  - Sau: ô ghi "Chưa có", không tô xanh, không dấu ✓.
  - Trước: tên trên thẻ gợi ý bị cắt ngay ở dòng 1.
  - Sau: tên hiện tối đa 2 dòng rồi mới cắt.
  - Trước: tin "Đã lưu" tên dài tràn nhiều dòng.
  - Sau: tin chỉ 1 dòng, tên dài được rút gọn bằng "…", lề 16px hai bên khung.
  - Trước: dòng ghi công ảnh bị bó hẹp dưới ô ảnh.
  - Sau: dòng ghi công chạy hết bề ngang thẻ, chữ vẫn nguyên văn.
  - Lưu ý: tên rất dài làm đầu cột bảng so sánh cao hơn.
  - Không đổi: dữ liệu, điểm phù hợp, chữ ghi công, các màn khác.

Code Gate (eval/T-362/gate-latest.json): GREEN 33/33. Tầng 1 8/8 (eval 1–7 và adv-01) · tầng 2 21/21 · tầng 3 4/4 (adv-02..05).

Đối chiếu tiêu chí:
  1. Eval 1–7 xanh ở 320/390/1024px: đạt (gate tầng 1).
  2. Bể `planner/front/vendor-images` xanh: đạt (gate tầng 2).
  3. Thành phần bảo vệ giữ nguyên: đạt. BotMarkdown, react-markdown, remark-gfm, khối CSS `.md` và nhánh `typeof m.intro` còn nguyên; diff chỉ chạm `VendorChatCards.jsx`.
  4. Ghi công nguyên văn (T-156): đạt (eval 6, eval 7, INV-006, INV-007).

Eval đối kháng (đã thử 5 eval: adv-01 đỏ ở v1, đã sửa ở v2; còn lại xanh):
  - adv-01: máy tính có thanh cuộn ở 768 và 600px. v1 đỏ (dùng `100vw`), v2 xanh (dùng `100%`).
  - adv-02: tên có emoji, ký tự đặc biệt, và một từ 72 ký tự không dấu cách.
  - adv-03: bảng 4 vendor, 2 vendor trùng hẳn tên, hoà điểm đánh giá cao nhất.
  - adv-04: bấm lưu 3 vendor liên tiếp ở 320, 390 và 768px. Luôn chỉ 1 tin, đúng tên vừa bấm.
  - adv-05: tin "Đã lưu" khi thẻ nằm trong sheet chat thật (AIChatModal), ở 320, 390, 1024 và 768px có thanh cuộn.
    - Tấm sheet có `transform`, nên `100%` tính theo tấm sheet, không theo thẻ hay cột chat. Thẻ và cột chat không phải khối chứa của tin.

Còn lại:
  - Lỗi có từ trước, không thuộc T-362: lớp phủ `.ov-fixed` (`--ov-l`, `src/index.css:730`) dùng `100vw`.
    - Hệ quả trên máy tính có thanh cuộn, màn rộng hơn 783px: tấm chat hẹp hơn khung app 15px, tin "Đã lưu" rộng 721px thay vì 736px.
    - Bằng chứng: `eval/T-362/de-xuat-layout/ov-fixed-rong-bang-khung-khi-co-thanh-cuon.cjs` đỏ trên `5c96a90`. Ép `.ov-fixed` tính theo `100%` thì eval này và ca 1024 có thanh cuộn của tin "Đã lưu" đều xanh.
    - Ca 1024 có thanh cuộn được tách khỏi adv-05 vì nó đo lớp phủ, không đo tin "Đã lưu". Đề nghị mở việc vùng `planner/front/layout` dùng eval đề xuất này.
  - INV-004 chập chờn, không do PR: đỏ 2/10 lần trên main `dc79e02`. Đề nghị việc riêng làm ổn định (ghi ở board, lượt v1).
  - Lưu 2 thẻ khác nhau liền nhau thì 2 tin "Đã lưu" chồng một chỗ. Có từ trên main, spec không nói; nếu cần thì mở việc riêng.
  - Bất biến đề xuất đưa vào `eval/invariants/planner/front/vendor-images/` sau khi PR merge (hiện đỏ trên main):
    - 3 bất biến chờ trong `eval/T-358/bat-bien-cho-merge/` (3/3 PASS trên PR).
    - adv-01 (tin "Đã lưu" trong khung app khi có thanh cuộn).
    - adv-05 (tin "Đã lưu" trong sheet chat thật).
Rủi ro: thanh cuộn máy tính và sheet chat được dựng lại trong Chromium, chưa thử trên Windows thật.
Kết quả nằm ở: https://github.com/phungrk/tohong-front/pull/123
