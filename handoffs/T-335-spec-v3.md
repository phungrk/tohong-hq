---
type: handoff
task: T-335
from: product
to: reviewer
version: 3
fixes: [T-335-spec-return-1]
confidence: high
sources: [products/T-316-sua-ngan-sach-uat3.md, eval/T-316/check.cjs, eval/T-335/adv-01-thanh-pho-hcmc-hn-do-chat-ghi.sh, eval/T-335/adv-02-luu-loi-roi-tai-lai-du-phong-ve-dung.sh, decisions/2026-12-23-adr-214-t316-luat-muc-con-b-giu-tien-mung.md]
cost: "$0.00"
reversible: yes
---
Đã làm: spec T-316 v3 (người nhận: spec-critic). Sửa H5 và thêm một câu ở H4.

Cần spec-critic duyệt:
- H5, bộ nhận thành phố mức 1tr: theo `normaliseCity` của back (4db308a), liệt kê đủ trong spec. Danh sách trong spec là chuẩn cho việc này.
- H5, khác back một chỗ có chủ ý: hồ sơ không có thành phố là 0,5tr (back coi là TP.HCM). Giữ như v2.
- H5, đọc hồ sơ lỗi hay chưa đọc xong: không có dòng. Đã đọc được rồi, đọc lại lỗi khi còn ở tab: giữ dòng.
- H4: thêm câu N đi cùng số đang hiện (ca lưu lỗi). Không đổi hành vi.
- Đổi chữ INV-C (chưa vào bể): "có số khách VÀ đã đọc được hồ sơ thì có dòng; thiếu một trong hai thì không có dòng". Đã sửa chú thích `inv-C-*.sh`, `lib/t316/inv.cjs` và thêm ca đọc lỗi vào `--only C`.
- Đề xuất INV-D: mã chat ghi (HCMC/HN) và chữ đầy đủ cho cùng một dòng Tiền mừng.
- Mức tiền không đổi (ADR-214). Chief of Staff xác nhận đây là làm rõ.

Eval đổi:
- `eval/T-316/check.cjs` `--only 5`: bộ nhận theo v3; thêm 9 ca thành phố và ca đọc hồ sơ lỗi.
- `eval/T-335/adv-01`, `adv-02`: đăng ký vào việc, không đổi nội dung (kỳ vọng adv-01 đã khớp v3).
- Chưa đo: ca "đọc lại lỗi khi còn ở tab thì giữ dòng", và ví dụ "Ho Chi Minh".

Diff hành vi (Capu đọc mục này ở bậc B/C, không đọc code; ADR-201):
  - Trước: hồ sơ ghi "HCMC" hay "HN" thì tiền mừng bị tính một nửa.
  - Sau: tính đủ 1 triệu mỗi khách, như TP.HCM và Hà Nội.
  - Chưa đọc được hồ sơ thì chưa hiện dòng tiền mừng.
  - Lưu trăng mật bị lỗi rồi tải lại: dự phòng vẫn về đúng (cần sửa code).
  - Không đổi: mức tiền Capu đã chốt.

Code Gate: chưa chạy lại cả gate. Đo trên tohong-front#112 head 0c409a9 (worktree sạch, đã xoá), back 4db308a:
- Tầng 1: 1, 2, 3, 4 PASS. 5 FAIL: "HCMC", "HN", "Ha Noi", "Quận 1, TP.HCM", "Sai Gon" hiện +75tr, phải +150tr.
- adv-01 FAIL (HCMC, HN hiện +75tr). adv-02 FAIL (về 0: Dự phòng 0, phải 18; tổng 282, phải 300).
- inv-A, inv-B, inv-C (đã thêm ca đọc lỗi): PASS.
Còn lại: Engineering sửa bộ nhận thành phố và adv-02 trên PR #112.
Rủi ro:
  - Back thêm cách viết thành phố sau này thì danh sách ở front không tự theo, trừ khi cài dùng chung.
Kết quả nằm ở: products/T-316-sua-ngan-sach-uat3.md
