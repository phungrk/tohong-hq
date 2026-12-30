# ADR-245: Đưa 12 bất biến T-355/T-357 vào bể planner/vendor/da-luu sau khi back#122 và front#122 merge

- Ngày: 2026-12-30
- Người quyết: Chief of Staff (theo ADR-028), adversary chạy và chép
- Việc: T-355 (spec), T-357 (engineering)
- Mẫu: `templates/` chưa có mẫu ADR; file này theo dạng ADR-243, ADR-244.

## Bối cảnh

- T-357 đã merge theo lệnh Capu:
  - back#122 thành `c4a66266313e273a2e4d5dfb0e0620ea9c675806` trên main tohong-back, deploy Cloudflare thành công;
  - front#122 thành `dc79e02d32407b01c5c87e64ee4941a0eee209e6` trên main tohong-front, Vercel thành công.
- Theo ADR-028, bất biến chỉ xanh sau merge thì phải xanh trên main rồi mới vào bể.
- Chờ vào bể:
  - 6 bất biến ở `eval/T-355/bat-bien-cho-merge/`;
  - eval đối kháng T-357 adv-01, adv-07, adv-08, adv-10, adv-11, adv-12. Trong sổ T-357, adversary ghi các eval này là tính chất chung của vùng.

## Quyết định

- Tạo vùng `eval/invariants/planner/vendor/da-luu/`. Đánh số từ inv-001 vì vùng này chưa có bất biến nào.
- Cả 12 file vào bể, vì cả 12 đều xanh 2/2 lần trên main:

| Bể | Bản gốc (giữ nguyên) |
| --- | --- |
| inv-001-bo-luu-go-khoan-vendor-khong-dung-khoan-khac.sh | eval/T-355/bat-bien-cho-merge/inv-bo-luu-go-khoan-vendor-khong-dung-khoan-khac.sh |
| inv-002-danh-sach-ho-so-la-khong-len-tai-khoan.sh | eval/T-355/bat-bien-cho-merge/inv-danh-sach-ho-so-la-khong-len-tai-khoan.sh |
| inv-003-doc-danh-sach-loi-co-bao-khong-coi-la-rong.sh | eval/T-355/bat-bien-cho-merge/inv-doc-danh-sach-loi-co-bao-khong-coi-la-rong.sh |
| inv-004-nguoi-ngoai-khong-doc-ghi-ghi-chu-khong-ra-ngoai.sh | eval/T-355/bat-bien-cho-merge/inv-nguoi-ngoai-khong-doc-ghi-ghi-chu-khong-ra-ngoai.sh |
| inv-005-thay-doi-vendor-len-tai-khoan-hoac-co-bao.sh | eval/T-355/bat-bien-cho-merge/inv-thay-doi-vendor-len-tai-khoan-hoac-co-bao.sh |
| inv-006-vendor-da-bo-khong-con-ghi-chu-o-may-chu.sh | eval/T-355/bat-bien-cho-merge/inv-vendor-da-bo-khong-con-ghi-chu-o-may-chu.sh |
| inv-007-chot-mat-mang-may-kia-bo-da-chot-khop-bang.sh | eval/T-357/adv-01.sh |
| inv-008-chot-va-bo-cung-luc-da-chot-khop-bang.sh | eval/T-357/adv-07.sh |
| inv-009-ghi-chu-di-kem-bang-khong-lot-ra-ngoai.sh | eval/T-357/adv-08.sh |
| inv-010-hai-ba-may-cung-luc-mot-hang-muc-da-chot-khop-bang.sh | eval/T-357/adv-10.sh |
| inv-011-hai-ba-may-cung-luc-hai-hang-muc-da-chot-khop-bang.sh | eval/T-357/adv-11.sh |
| inv-012-bon-may-cung-luc-hai-hang-muc-da-chot-khop-bang.sh | eval/T-357/adv-12.sh |

- Lib chép theo:
  - `lib/t355/check.cjs` và `lib/t355/lib.cjs` lấy từ `eval/T-355/bat-bien-cho-merge/lib/t355/`. Nội dung không đổi, lib tự tìm gốc HQ.
  - `lib/t357/adv.cjs` và `adv-back2.mjs` … `adv-back5.mjs` lấy từ `eval/T-357/lib/`.
- Chỉ sửa đường dẫn, không sửa cách đo:
  - wrapper inv-007 … inv-012: đổi `lib/<file>` thành `lib/t357/<file>`;
  - `lib/t357/adv.cjs`: đổi `require('../../T-355/lib.cjs')` thành `require('../t355/lib.cjs')`. Bản chụp `t355/lib.cjs` khác `eval/T-355/lib.cjs` đúng một chỗ, là cách tìm `eval/T-345/lib.cjs` theo gốc HQ (đã diff).
- Mỗi file trong bể có thêm dòng đầu `Đã vào bể 2026-12-30 (ADR-245) …`. Dòng này nằm sau shebang nếu file có shebang.
- Bản gốc ở `eval/T-355/bat-bien-cho-merge/` và `eval/T-357/` giữ nguyên, làm lịch sử.

## Bằng chứng xanh

- Worktree sạch, detached:
  - `/home/user/wt/main-front` ở `dc79e02`;
  - `/home/user/wt/main-back` ở `c4a6626`.
  - Cả hai đã `npm ci`.
- Biến môi trường: `TOHONG_FRONT_REPO=/home/user/wt/main-front`, `TOHONG_BACK_REPO=/home/user/wt/main-back`. Chạy bằng `bash <file>` với cwd là repo front, tuần tự, mỗi file có trần 600 giây.
- Chạy bản gốc 2 lượt, mỗi file thoát 0 cả 2 lượt (24/24):

| Eval | Lượt 1 | Lượt 2 |
| --- | --- | --- |
| T-355 inv-bo-luu-go-khoan… | PASS 234 s | PASS 230 s |
| T-355 inv-danh-sach-ho-so-la… | PASS 238 s | PASS 239 s |
| T-355 inv-doc-danh-sach-loi… | PASS 146 s | PASS 148 s |
| T-355 inv-nguoi-ngoai… (ca 7 + 12) | PASS 261 s | PASS 262 s |
| T-355 inv-thay-doi-vendor… | PASS 267 s | PASS 270 s |
| T-355 inv-vendor-da-bo… | PASS 211 s | PASS 212 s |
| T-357 adv-01 | PASS 81 s | PASS 82 s |
| T-357 adv-07 | PASS | PASS |
| T-357 adv-08 | PASS | PASS |
| T-357 adv-10 (7 cặp x 40 thứ tự) | PASS 19 s | PASS 19 s |
| T-357 adv-11 (7 bộ x 120 thứ tự) | PASS 85 s | PASS 84 s |
| T-357 adv-12 (7 bộ x 60 thứ tự) | PASS 62 s | PASS 62 s |

- Chạy lại cả 12 file ở vị trí mới trong bể một lần trên main, để kiểm đường dẫn lib: 12/12 thoát 0. Tổng khoảng 1.610 giây.
- Không còn file tạm `__*` trong hai worktree. `git status --ignored` sạch, chỉ còn node_modules.

## Eval cũ lỗi thời (T-356 adv-01, adv-02)

- Không nằm trong bể:
  - trong `eval/invariants/` không file nào trỏ tới `T-356`;
  - cả hai chỉ chạy ở tầng 3 của chính T-356.
- Trên main `dc79e02`:
  - T-356 adv-01 và adv-02 ĐỎ, đúng như dự đoán: dải "vendor sẽ mất" đã bỏ, và câu Đăng ký đã đổi theo T-355;
  - bản thay thế T-357 adv-05 và adv-06 XANH.
- `planner/front/auth/inv-017` dùng `lib/t354_inv.cjs`, lib này còn câu chữ cũ. Nhưng inv-017 chỉ chạy ca 1, 2, không đo câu chữ đó, và nó XANH trên main `dc79e02`. Không cần xử lý.
- Đề xuất, chưa làm:
  - giữ nguyên hai file T-356;
  - ghi một dòng vào sổ T-356: "adv-01/02 lỗi thời từ T-355, thay bằng T-357 adv-05/06";
  - nếu sau này chạy lại gate T-356, coi hai dòng đó là eval cũ, không phải hồi quy.

## Rủi ro và việc còn treo

- Wrapper dùng repo mặc định `/home/user/tohong-front` và `/home/user/tohong-back`. Hai checkout này đang cũ:
  - front ở `e0d0c63`, back ở `9c7a566`;
  - gate của việc mới trong vùng `planner/vendor/da-luu` sẽ đỏ oan, trừ khi đặt `TOHONG_FRONT_REPO`/`TOHONG_BACK_REPO` tới main mới hoặc cập nhật hai checkout đó.
- Vùng này thêm khoảng 27 phút chạy máy cho mỗi việc chạm `planner/vendor/da-luu`, vì 6 file T-355 mỗi file mất 150–270 giây.
- Bất biến T-355 chạy trên Clerk giả và R2 giả trong bộ nhớ; chưa đo với Clerk thật hay R2 thật.
- `eval/T-354/check.cjs` (tầng 1 của T-354/T-356) có thể đỏ trên main vì câu chữ T-355 đã đổi. Đây là đoán, độ tin trung bình: chưa chạy, và file này không nằm trong bể.
