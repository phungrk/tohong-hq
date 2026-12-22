# ADR-212: Merge T-330 (tohong-front#110) và đưa bất biến T-319 vào bể

- Ngày: 2026-12-22
- Người quyết: Capu ("A merge ngay", trả lời inbox/capu/T-330-so-khach-ho-so-cu.md); Chief of Staff merge theo câu đó
- Việc: T-330 (spec T-319), xử lý như bậc C theo ADR-211

## Quyết định
- Capu chọn phương án A: merge như hiện tại, chấp nhận rủi ro số khách lệch ở hồ sơ cũ (trước T-173) bị thay bằng số của hồ sơ ở lần chỉnh ngân sách đầu.
- Merge tohong-front#110 head 7c77f5e → main e8140d8 (mergeable clean, gate GREEN 34/34 trên head).

## Bất biến vào bể (ADR-028) — chạy xanh trên main e8140d8 trước khi chuyển
- eval/invariants/planner/front/inv-001-giao-dien-khong-gui-ngay-cuoi-da-qua.sh (từ inv-T319-a) + lib/t319/
- eval/invariants/planner/front/inv-002-so-khach-vua-luu-khong-bi-ghi-de.sh (từ inv-T319-c) + lib/t319/
- eval/invariants/planner/front/home/inv-006-trang-chu-noi-ro-ngay-cuoi-da-qua-theo-vai-tro.sh (từ inv-T319-b) + lib/t319/
- planner/front/ gốc giờ có bất biến: mọi việc front chạy chúng.

## Còn lại
- Đề nghị của adversary gộp ca T-330 adv-05 vào inv-002: để lần sau (cần spec-critic).
- PR front#105, #106, #108, #111 phải merge main mới vào nhánh và chạy lại gate trước khi merge (cùng chạm App.jsx, coupleView.js, useBudget.js, VendorCtx.jsx). T-331 (#111): khối baseRef/savedGuests phải viết lại theo ADR-211.
