---
type: decision
id: ADR-248
date: 2027-01-01
decided_by: chief-of-staff
tasks: [T-358, T-362]
---
# ADR-248: Đưa 5 bất biến của T-358/T-362 vào bể planner/front/vendor-images sau khi front#123 merge

- Ngày: 2027-01-01
- Người quyết: Chief of Staff (theo ADR-028). Adversary thực hiện và chạy kiểm.
- Việc: T-358 (spec), T-362 (code, PR phungrk/tohong-front#123, merge thành `0cedeaf`).

## Bối cảnh

- ADR-028: bất biến chỉ xanh sau merge thì chờ ở `eval/<T-xxx>/bat-bien-cho-merge/`. Sau khi merge và xanh trên main thì mới đưa vào bể.
- Chờ đưa vào bể:
  - 3 bất biến trong `eval/T-358/bat-bien-cho-merge/` (kèm `lib/t358/`);
  - 2 eval đối kháng của T-362: adv-01 (máy tính có thanh cuộn) và adv-05 (tin "Đã lưu" trong sheet chat thật).
- Cả 5 đều đỏ trên main cũ `dc79e02`. front#123 đã merge thành `0cedeaf`.

## Kiểm

- Clone front có `.git` ở `0cedeaf`, có commit [T-066], mã nguồn giống hệt head PR `5c96a90`.
- Chạy mỗi file 2 lần tại chỗ cũ: 10/10 PASS.
- Chạy mỗi file 1 lần tại chỗ mới, cwd khác gốc HQ: 5/5 PASS.
- Các bất biến `_shared` vẫn PASS: INV-002, INV-003, và INV-004 (không đếm cấp sai).

## Quyết định

- Đưa vào `eval/invariants/planner/front/vendor-images/`:
  - `inv-008-so-sanh-dau-cot-hien-du-ten.sh` (từ `inv-so-sanh-dau-cot-hien-du-ten.sh`)
  - `inv-009-so-sanh-khong-danh-dau-o-khong-co-danh-gia.sh` (từ `inv-so-sanh-khong-danh-dau-o-khong-co-danh-gia.sh`)
  - `inv-010-tin-da-luu-trong-khung-app.sh` (từ `inv-tin-da-luu-trong-khung-app.sh`)
  - `inv-011-tin-da-luu-trong-khung-khi-co-thanh-cuon.cjs` (từ `eval/T-362/adv-01.cjs`)
  - `inv-012-tin-da-luu-trong-sheet-chat.cjs` (từ `eval/T-362/adv-05.cjs`)
  - `lib/t358/` (`check.cjs`, `lib.cjs`), chép nguyên văn
- Mỗi file thêm một dòng ghi "Đã vào bể … (ADR-248)". Ở file `.sh`, dòng này nằm ngay sau dòng shebang để file vẫn chạy trực tiếp được.
- Chỉ sửa đường dẫn lib, và chỉ ở inv-011 và inv-012:
  - tìm gốc HQ bằng cách dò ngược tới `scripts/gate.py`, thay cho cách lùi 2 cấp;
  - dùng `lib/t358/lib.cjs` trong bể, thay cho `eval/T-358/lib.cjs`. Hai bản chỉ khác vị trí một dòng khai báo.
- Ba file `.sh` dùng `$HERE/lib/t358/check.cjs`, nên không phải sửa gì.
- Bản gốc giữ nguyên ở `eval/T-358/bat-bien-cho-merge/` và `eval/T-362/`.

## Hệ quả

- Mọi việc chạm `planner/front/vendor-images` từ nay chạy thêm 5 bất biến này, khoảng 2 phút máy.
- inv-011 và inv-012 giả lập thanh cuộn máy tính trong Chromium (bỏ `--hide-scrollbars`, tự vẽ thanh cuộn 15px).
- Không thuộc ADR này:
  - `eval/T-362/de-xuat-layout/` là lớp phủ `.ov-fixed` lệch khung khi có thanh cuộn. Lỗi có từ trước; đề nghị mở việc `planner/front/layout`.
  - INV-004 của vùng này chập chờn cả trên main; đề nghị việc riêng.
