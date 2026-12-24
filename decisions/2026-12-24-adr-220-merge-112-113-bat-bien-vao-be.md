# ADR-220: Merge tohong-front#112 (T-335) và #113 (T-338); 6 bất biến vào bể planner/front/budget

- Ngày: 2026-12-24
- Người quyết: Capu ("Merge luôn 2", trước hạn 48 giờ bậc B); Chief of Staff merge theo câu đó

## Merge
- #112 head f795125 (base = main fde5216, gate T-335 GREEN 46/46) → main 341a885.
- #113: Chief gộp main 341a885 vào nhánh (xung đột duy nhất package.json `test:budget`, giữ cả hai danh sách test), test:budget 27/27, build OK, thành phần chat còn nguyên; gate T-335 GREEN 49, gate T-338 GREEN 52 (sau ADR-219). Head 86847a2 → main 5fe8997.

## Bất biến vào bể — mỗi file xanh trên main 5fe8997 trước khi chuyển (inv-022, inv-027 chạy lại từ vị trí mới, xanh)
- inv-022-du-toan-khong-duoi-tong-muc-con.sh (T-316 INV-A; chỉ áp màn Ngân sách)
- inv-023-tuan-trang-mat-len-roi-ve-du-phong-nhu-cu.sh (T-316 INV-B)
- inv-024-tien-mung-khong-am-khong-doan.sh (T-316 INV-C, chữ v3)
- inv-025-cung-thanh-pho-cung-tien-mung.sh (T-316 INV-D)
- inv-026-chot-loi-man-khop-may-chu-va-bao.sh (T-334 INV-A; thay INV-C T-317 theo ADR-217)
- inv-027-chot-loi-khong-mat-so-dang-sua.sh (T-334 INV-B)
- Kèm lib/t316/, lib/t334/.

## Còn lại
- T-336 (tải lại khi còn lần lưu chờ) chưa làm.
- T-337 adv-01 cần chụp lib trước khi vào bể (ADR-218).
