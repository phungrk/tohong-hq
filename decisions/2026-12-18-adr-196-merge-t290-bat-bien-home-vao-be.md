# ADR-196: Merge T-290 (bậc B); bất biến Trang chủ vào bể, giữ INV-C chờ T-294

- Ngày: 2026-12-18
- Người quyết: Chief of Staff (policy bậc B: hết cửa sổ 48 giờ, Capu không phản đối)
- Việc: T-285, T-290, T-293, T-294

## Bằng chứng
- T-290 `done` qua `accepted` của adversary (2026-12-16); cửa sổ 48 giờ hết 2026-12-18T01:10Z; Capu không phản đối ("ok, báo anh khi merge T-290 xong").
- tohong-back#108 `clean` → merge 74e7a2e.
- tohong-front#96 xung đột `src/App.jsx` với #95/#97/#98 → engineering gộp main (merge commit, không rebase), Diff hành vi không đổi (handoffs/T-290-v2.md). Gate máy chạy lại trên head 8f04599 + back main 74e7a2e: GREEN 21 eval; `eval/T-285/bat-bien-cho-merge/inv-001..003` PASS. PR `clean`, chỉ chứa file của T-290 → merge 1e568e0.
- Trên main front 1e568e0 / back 74e7a2e: `planner/front/home/inv-001, inv-002, inv-005` PASS từ vị trí mới.

## Quyết định
1. `inv-001-dem-nguoc-theo-ngay-lich-gio-vn.sh`, `inv-002-menu-trai-chi-hien-ho-so.sh` → `eval/invariants/planner/front/home/` (git mv), `lib/t285/` chép theo (bản chụp giữ ở `eval/T-285/bat-bien-cho-merge/lib/` cho inv-003).
2. `inv-005-ghi-loi-khong-ket-bo-dem-cho.sh`: bọc `eval/T-290/adv-02.sh` (adversary đề xuất; tổng quát cho vùng).
3. `inv-003-bon-o-tong-quan-cung-thuoc-do-tab.sh` (INV-C, ca 4f cứng "11 hạng mục") **chưa vào bể**: ADR-195 đổi mẫu số sang hạng mục có vendor (T-293). Vào bể bây giờ thì T-294 đỏ tầng 2 vì một thay đổi ý định Capu đã duyệt. Khi T-294 merge, Chief cập nhật ca 4f sang thước T-293 bằng ADR, rồi đưa INV-C (số `inv-003`) và INV-D của T-293 (đổi số thành `inv-004`) vào bể cùng lúc.
