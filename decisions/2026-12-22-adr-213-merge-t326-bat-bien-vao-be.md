# ADR-213: Merge T-326 (tohong-front#109, bậc C) và đưa bất biến T-315 vào bể

- Ngày: 2026-12-22
- Người quyết: Capu ("merge #109 đi"); Chief of Staff merge theo câu đó
- Việc: T-326 (spec T-315), bậc C

## Trước khi merge
- #110 vừa merge chạm cùng App.jsx, api.js, package.json → Chief gộp thử main e8140d8 + head fa1a8ce: không xung đột, build qua, thành phần bảo vệ chat còn nguyên, gate T-326 GREEN 32 eval (gồm planner/front inv-001/002 mới).
- Merge head fa1a8ce → main 81a0042.

## Bất biến vào bể (ADR-028) — chạy xanh trên main 81a0042 trước khi chuyển
- eval/invariants/planner/front/paywall/inv-005-man-goi-dong-duoc.sh (từ inv-T315-man-goi-dong-duoc)
- eval/invariants/planner/front/paywall/inv-006-yeu-cau-chat-khong-vuot-so-lan-bam.sh (từ inv-T315-yeu-cau-chat-...)
- eval/invariants/planner/front/auth/inv-008-chu-chat-tren-may-xoa-khi-doi-dang-nhap.sh (từ inv-T315-chu-chat-...; đặt ở auth theo đề xuất spec-critic để chạy cả khi sửa đăng nhập)
- Kèm lib/ (t315_inv.cjs, fake_clerk.cjs) ở paywall/ và auth/.

## Còn lại
- Gộp ca T-326 adv-01 (token khách còn, câu của tài khoản giữ) vào auth/inv-008: để lần sau qua spec-critic.
- Khe spec: tải lại khi câu còn chờ máy chủ thì câu mất — đề xuất việc product sau.
