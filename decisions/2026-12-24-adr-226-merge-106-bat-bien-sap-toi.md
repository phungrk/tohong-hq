# ADR-226: Merge tohong-front#106 (T-325) và đưa bất biến T-321 vào bể planner/front/home

- Ngày: 2026-12-24 · Bậc B, hết 48 giờ từ 2026-12-22; Capu không phản đối (PR và inbox không có ghi chú).
- Engineering gộp front main 271a376 vào nhánh (head 93c80d4), không logic mới ngoài ghép tham số hai bên (handoffs/T-325-gop-main.md).
- Adversary soát riêng bước gộp (rút kinh nghiệm ADR-223): không lỗi; thêm adv-08..10 (ngày cưới đã qua + "Sắp tới"; số khách vừa sửa; chat thêm việc khi đang ở Trang chủ). Gate T-325 GREEN 34; T-330 GREEN 36. reviews/T-325-gop-main-adversary.md.
- Merge → front main dc6a043.

## Bất biến vào bể — PASS trên dc6a043 từ vị trí mới
- eval/invariants/planner/front/home/inv-007-sap-toi-chi-viec-that-chua-tick.sh (từ inv-T321-a)
- eval/invariants/planner/front/home/inv-008-trang-chu-khong-ghi-ke-hoach.sh (từ inv-T321-c)
- lib/t321/ (tự dò gốc HQ).
- adv-08 (cùng một "hôm nay" giờ VN) chưa vào bể: chờ T-327/T-320 đổi bảng giai đoạn.
